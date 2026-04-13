"""
NeuralHire — Interview Session Service
Lightweight interview engine for candidate-side live sessions.
"""
from __future__ import annotations

from datetime import datetime
from statistics import mean
from typing import Any
import re

from openai import OpenAI

from ..config import settings
from ..database import get_db
from ..services.rag_service import get_cv_context_for_interviewee

MAX_QUESTIONS = 5
_openai_client: OpenAI | None = None


async def get_interviewee_by_token(token: str) -> dict | None:
    db = get_db()
    return await db.interviewees.find_one({"interview_token": token})


def _get_openai_client() -> OpenAI:
    global _openai_client
    if _openai_client is None:
        if not settings.openai_api_key:
            raise ValueError("OPENAI_API_KEY is missing for interview agent.")
        _openai_client = OpenAI(api_key=settings.openai_api_key)
    return _openai_client


def _fallback_question(doc: dict, question_index: int) -> str:
    role = doc.get("additional_info") or "this role"
    name = doc.get("name") or "candidate"
    seeds = [
        f"Hi {name}, can you introduce yourself and why you applied for {role}?",
        f"Tell me about one project in your CV most relevant to {role}.",
        "What was the toughest challenge in that project and how did you solve it?",
        "How do you collaborate with a team under pressure?",
        "Why should this company hire you for this role?",
    ]
    return seeds[min(question_index, len(seeds) - 1)]


def _build_context_block(chunks: list[str]) -> str:
    if not chunks:
        return "No CV context found."
    return "\n\n".join(f"- {c[:450]}" for c in chunks[:8])


def _format_answer_history(answers: list[dict]) -> str:
    if not answers:
        return "No previous answers yet."
    lines = []
    for a in answers[-4:]:
        q = a.get("question", "")
        an = a.get("answer", "")
        lines.append(f"Q: {q}\nA: {an}")
    return "\n\n".join(lines)


def _seed_questions(doc: dict) -> list[str]:
    role = doc.get("additional_info") or "this role"
    return [
        f"Please introduce yourself and explain why you are interested in {role}.",
        "Tell me about one project from your CV that you are most proud of.",
        "What was a difficult technical challenge you faced, and how did you solve it?",
        "How do you work in a team when deadlines are tight?",
        f"Why should we select you for {role}?",
    ]


def _extract_score_and_summary(text: str) -> tuple[int, str]:
    """
    Parse a model response in the format:
    SCORE: <0-100>
    SUMMARY: <text>
    """
    content = (text or "").strip()
    m = re.search(r"SCORE\s*:\s*(\d{1,3})", content, flags=re.IGNORECASE)
    score = int(m.group(1)) if m else 60
    score = max(0, min(100, score))
    sm = re.search(r"SUMMARY\s*:\s*(.+)", content, flags=re.IGNORECASE | re.DOTALL)
    summary = sm.group(1).strip() if sm else content[:350]
    return score, summary[:800]


def _llm_score_answers(doc: dict, cv_chunks: list[str], answers: list[dict]) -> tuple[int, str]:
    if not answers:
        return 40, "Candidate did not provide enough answers for evaluation."
    try:
        client = _get_openai_client()
        role = doc.get("additional_info") or "the target role"
        prompt = (
            "You are an interview evaluator.\n"
            f"Role: {role}\n\n"
            "CV context:\n"
            f"{_build_context_block(cv_chunks)}\n\n"
            "Interview Q/A:\n"
            f"{_format_answer_history(answers)}\n\n"
            "Evaluate answer quality, relevance to CV, clarity, and confidence.\n"
            "Return strict format:\n"
            "SCORE: <0-100>\n"
            "SUMMARY: <2-4 concise sentences>"
        )
        resp = client.chat.completions.create(
            model=settings.interview_agent_model,
            temperature=0.2,
            messages=[
                {"role": "system", "content": "You are strict and concise in evaluation."},
                {"role": "user", "content": prompt},
            ],
        )
        text = (resp.choices[0].message.content if resp.choices else "") or ""
        return _extract_score_and_summary(text)
    except Exception:
        return 65, "Interview completed with moderate quality responses. Manual review is recommended."


async def start_interview_session(token: str) -> dict[str, Any]:
    db = get_db()
    doc = await get_interviewee_by_token(token)
    if not doc:
        raise ValueError("Invalid interview link")

    if doc.get("status") in {"completed", "failed"}:
        raise ValueError("This interview session is no longer active")

    interviewee_id = str(doc["_id"])
    cv_chunks = get_cv_context_for_interviewee(interviewee_id, limit=8)
    questions = _seed_questions(doc)
    now = datetime.utcnow()
    await db.interviewees.update_one(
        {"_id": doc["_id"]},
        {
            "$set": {
                "status": "in_progress",
                "started_at": now,
                "updated_at": now,
                "session_questions": questions,
                "session_current_index": 0,
                "session_answers": [],
                "session_cv_context": cv_chunks,
                "session_mode": "voice_rag_agent",
                "emotion_data": {"frames": []},
                "voice_data": {"samples": []},
            }
        },
    )
    return {
        "candidate_name": doc.get("name"),
        "question_index": 0,
        "question": questions[0],
        "total_questions": MAX_QUESTIONS,
    }


async def append_live_metrics(token: str, face_visible: bool, voice_energy: float) -> None:
    db = get_db()
    doc = await get_interviewee_by_token(token)
    if not doc:
        raise ValueError("Invalid interview link")

    now = datetime.utcnow().isoformat()
    await db.interviewees.update_one(
        {"_id": doc["_id"]},
        {
            "$push": {
                "emotion_data.frames": {
                    "ts": now,
                    "face_visible": bool(face_visible),
                },
                "voice_data.samples": {
                    "ts": now,
                    "energy": float(voice_energy),
                },
            },
            "$set": {"updated_at": datetime.utcnow()},
        },
    )


async def submit_answer_and_get_next(
    token: str,
    answer_text: str,
) -> dict[str, Any]:
    db = get_db()
    doc = await get_interviewee_by_token(token)
    if not doc:
        raise ValueError("Invalid interview link")

    questions = doc.get("session_questions") or _seed_questions(doc)
    current_idx = int(doc.get("session_current_index") or 0)
    capped_idx = min(current_idx, len(questions) - 1)

    answer_doc = {
        "question_index": capped_idx,
        "question": questions[capped_idx],
        "answer": answer_text.strip(),
        "answered_at": datetime.utcnow().isoformat(),
    }

    next_idx = capped_idx + 1
    is_complete = next_idx >= MAX_QUESTIONS

    update_payload: dict[str, Any] = {
        "$push": {"session_answers": answer_doc},
        "$set": {
            "session_current_index": next_idx,
            "updated_at": datetime.utcnow(),
        },
    }

    if is_complete:
        updated_doc = await get_interviewee_by_token(token)
        emotion_frames = (((updated_doc or {}).get("emotion_data") or {}).get("frames") or [])
        voice_samples = (((updated_doc or {}).get("voice_data") or {}).get("samples") or [])
        all_answers = ((updated_doc or {}).get("session_answers") or []) + [answer_doc]
        cv_chunks = (updated_doc or {}).get("session_cv_context") or []

        visible_rate = (
            round((sum(1 for f in emotion_frames if f.get("face_visible")) / len(emotion_frames)) * 100)
            if emotion_frames else 0
        )
        avg_voice_energy = mean([float(v.get("energy", 0.0)) for v in voice_samples]) if voice_samples else 0.0
        voice_score = max(0, min(100, round(avg_voice_energy * 150)))
        llm_score, llm_summary = _llm_score_answers(doc, cv_chunks, all_answers)
        ai_score = round((llm_score * 0.7) + (voice_score * 0.2) + (visible_rate * 0.1))

        dominant = "engaged" if visible_rate >= 70 else "neutral" if visible_rate >= 40 else "distracted"
        update_payload["$set"].update({
            "status": "completed",
            "completed_at": datetime.utcnow(),
            "ai_score": ai_score,
            "voice_score": voice_score,
            "emotion_dominant": dominant,
            "summary": llm_summary,
        })
    else:
        next_question = questions[next_idx]

    await db.interviewees.update_one({"_id": doc["_id"]}, update_payload)

    if is_complete:
        return {"completed": True, "message": "Interview completed successfully."}

    return {
        "completed": False,
        "question_index": next_idx,
        "question": next_question,
        "total_questions": MAX_QUESTIONS,
    }
