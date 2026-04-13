"""
NeuralHire — Company Service
CRUD and aggregation operations for the companies & interviewees collections.
"""
from datetime import datetime
from bson import ObjectId
from ..database import get_db


def _latest_per_candidate_pipeline(company_id: str) -> list:
    """
    Collapse multiple rows per candidate into latest one.
    Candidate identity key: email (fallback to _id when email missing).
    """
    return [
        {"$match": {"company_id": company_id}},
        {"$sort": {"created_at": -1}},
        {
            "$group": {
                "_id": {"$ifNull": ["$email", {"$toString": "$_id"}]},
                "doc": {"$first": "$$ROOT"},
            }
        },
        {"$replaceRoot": {"newRoot": "$doc"}},
    ]


async def get_company_by_id(company_id: str) -> dict | None:
    db = get_db()
    return await db.companies.find_one({"_id": ObjectId(company_id)})


async def get_company_by_email(email: str) -> dict | None:
    db = get_db()
    return await db.companies.find_one({"email": email})


async def update_company(company_id: str, fields: dict) -> bool:
    """Update arbitrary fields on a company document."""
    db = get_db()
    fields["updated_at"] = datetime.utcnow()
    result = await db.companies.update_one(
        {"_id": ObjectId(company_id)},
        {"$set": fields},
    )
    return result.modified_count > 0


async def get_dashboard_stats(company_id: str) -> dict:
    """
    Returns aggregate stats for the company dashboard:
    total applicants, completed, in_progress, queued, avg_score.
    """
    db = get_db()

    latest_docs = await db.interviewees.aggregate(_latest_per_candidate_pipeline(company_id)).to_list(None)
    total = len(latest_docs)
    completed = sum(1 for d in latest_docs if d.get("status") == "completed")
    in_progress = sum(1 for d in latest_docs if d.get("status") == "in_progress")
    queued = sum(1 for d in latest_docs if d.get("status") == "queued")
    scheduled = sum(1 for d in latest_docs if d.get("status") == "scheduled")

    completed_scores = [d.get("ai_score") for d in latest_docs if d.get("status") == "completed" and d.get("ai_score") is not None]
    avg_score = round(sum(completed_scores) / len(completed_scores), 1) if completed_scores else None

    return {
        "total_applicants": total,
        "completed": completed,
        "in_progress": in_progress,
        "queued": queued,
        "scheduled": scheduled,
        "avg_score": avg_score,
    }


async def get_recent_interviewees(company_id: str, limit: int = 10) -> list:
    """Returns the most recently created interviewees, newest first."""
    db = get_db()
    pipeline = _latest_per_candidate_pipeline(company_id) + [
        {"$sort": {"created_at": -1}},
        {"$limit": limit},
    ]
    return await db.interviewees.aggregate(pipeline).to_list(limit)


async def get_paginated_interviewees(
    company_id: str,
    status_filter: str | None = None,
    limit: int = 20,
    skip: int = 0,
) -> tuple[int, list]:
    """
    Returns (total_count, page_of_docs) for the interviews table.
    Optionally filtered by status.
    """
    db = get_db()
    pipeline = _latest_per_candidate_pipeline(company_id)
    if status_filter:
        pipeline.append({"$match": {"status": status_filter}})
    pipeline.append({"$sort": {"created_at": -1}})
    pipeline.append(
        {
            "$facet": {
                "meta": [{"$count": "total"}],
                "docs": [{"$skip": skip}, {"$limit": limit}],
            }
        }
    )
    result = await db.interviewees.aggregate(pipeline).to_list(1)
    if not result:
        return 0, []
    meta = result[0].get("meta", [])
    docs = result[0].get("docs", [])
    total = meta[0]["total"] if meta else 0
    return total, docs
