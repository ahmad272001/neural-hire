"""
NeuralHire — Speech Service
Model-backed STT and TTS using OpenAI audio APIs.
"""
from __future__ import annotations

from io import BytesIO
import requests

from openai import OpenAI

from ..config import settings

_openai_client: OpenAI | None = None


def _client() -> OpenAI:
    global _openai_client
    if _openai_client is None:
        if not settings.openai_api_key:
            raise ValueError("OPENAI_API_KEY is missing.")
        _openai_client = OpenAI(api_key=settings.openai_api_key)
    return _openai_client


def transcribe_audio_bytes(audio_bytes: bytes, filename: str = "audio.webm") -> str:
    client = _client()
    bio = BytesIO(audio_bytes)
    bio.name = filename
    transcript = client.audio.transcriptions.create(
        model=settings.stt_model,
        file=bio,
    )
    return (getattr(transcript, "text", "") or "").strip()


def synthesize_speech_bytes(text: str) -> bytes:
    provider = (settings.tts_provider or "openai").strip().lower()
    if provider == "elevenlabs":
        return _synthesize_elevenlabs(text)
    return _synthesize_openai(text)


def _synthesize_openai(text: str) -> bytes:
    client = _client()
    with client.audio.speech.with_streaming_response.create(
        model=settings.tts_model,
        voice=settings.tts_voice,
        input=text,
    ) as response:
        return response.read()


def _synthesize_elevenlabs(text: str) -> bytes:
    if not settings.elevenlabs_api_key:
        raise ValueError("ELEVENLABS_API_KEY is missing.")

    url = f"https://api.elevenlabs.io/v1/text-to-speech/{settings.elevenlabs_voice_id}"
    headers = {
        "xi-api-key": settings.elevenlabs_api_key,
        "Content-Type": "application/json",
        "Accept": "audio/mpeg",
    }
    payload = {
        "text": text,
        "model_id": "eleven_multilingual_v2",
        "voice_settings": {
            "stability": 0.45,
            "similarity_boost": 0.8,
        },
    }
    resp = requests.post(url, headers=headers, json=payload, timeout=45)
    if resp.status_code >= 400:
        raise ValueError(f"ElevenLabs TTS failed: {resp.status_code} {resp.text[:300]}")
    return resp.content
