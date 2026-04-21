"""
NeuralHire — Dashboard Router
All protected endpoints for the company dashboard.
Routes: /api/v1/dashboard/*   (all require valid JWT)
"""
from fastapi import APIRouter, Depends, HTTPException, status
from bson import ObjectId
from ..utils.jwt_handler import get_current_company
from ..services.company_service import (
    get_company_by_id,
    get_dashboard_stats,
    get_recent_interviewees,
    get_paginated_interviewees,
    update_company,
)
from ..services.api_key_service import regenerate_company_api_key
from ..database import get_db
from ..models.company import CompanyUpdateRequest

router = APIRouter(
    prefix="/api/v1/dashboard",
    tags=["Dashboard"],
)


def _serialize_for_json(value):
    """Recursively convert Mongo values to JSON-safe primitives."""
    if isinstance(value, ObjectId):
        return str(value)
    if isinstance(value, list):
        return [_serialize_for_json(v) for v in value]
    if isinstance(value, dict):
        return {k: _serialize_for_json(v) for k, v in value.items()}
    if hasattr(value, "isoformat"):
        try:
            return value.isoformat()
        except Exception:
            return value
    return value


@router.get("/stats")
async def dashboard_stats(current: dict = Depends(get_current_company)):
    """
    Returns aggregate stats + company metadata for the dashboard.
    Used to populate stat cards and API key panel.
    """
    company_id = current["sub"]
    stats = await get_dashboard_stats(company_id)
    company = await get_company_by_id(company_id)
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    return {
        **stats,
        "company_name": company["company_name"],
        "email": company["email"],
        "plan": company["plan"],
        "industry": company.get("industry"),
        "company_size": company.get("company_size"),
        "country": company.get("country"),
        "website": company.get("website"),
        "monthly_count": company["monthly_count"],
        "monthly_limit": company["monthly_limit"],
        "api_key": company["api_key"],
        "webhook_url": company.get("webhook_url"),
    }


@router.get("/interviewees")
async def list_interviewees(
    status: str = None,
    limit: int = 20,
    skip: int = 0,
    current: dict = Depends(get_current_company),
):
    """
    Paginated interviewees list for the pipeline table.
    Filter by: status=queued|scheduled|in_progress|completed|failed
    """
    company_id = current["sub"]
    total, docs = await get_paginated_interviewees(
        company_id=company_id,
        status_filter=status,
        limit=min(limit, 100),  # cap at 100
        skip=skip,
    )
    # Serialize ObjectIds and datetimes
    for doc in docs:
        doc["_id"] = str(doc["_id"])
        for date_field in ("created_at", "updated_at", "scheduled_at", "started_at", "completed_at"):
            if doc.get(date_field):
                doc[date_field] = doc[date_field].isoformat()
    return {"total": total, "skip": skip, "limit": limit, "interviewees": docs}


@router.get("/activity")
async def recent_activity(current: dict = Depends(get_current_company)):
    """Last 10 events for the live activity feed."""
    company_id = current["sub"]
    items = await get_recent_interviewees(company_id, limit=10)
    for item in items:
        item["_id"] = str(item["_id"])
        if item.get("created_at"):
            item["created_at"] = item["created_at"].isoformat()
    return {"activity": items}


@router.get("/api-key")
async def get_api_key(current: dict = Depends(get_current_company)):
    """Returns the company API key + usage stats."""
    company = await get_company_by_id(current["sub"])
    if not company:
        raise HTTPException(status_code=404, detail="Company not found")
    return {
        "api_key": company["api_key"],
        "monthly_count": company["monthly_count"],
        "monthly_limit": company["monthly_limit"],
    }


@router.post("/api-key/regenerate")
async def regenerate_key(current: dict = Depends(get_current_company)):
    """
    Instantly generates a new API key for the company.
    The old key stops working immediately.
    """
    new_key = await regenerate_company_api_key(current["sub"])
    return {"success": True, "new_api_key": new_key}


@router.put("/profile")
async def update_profile(
    data: CompanyUpdateRequest,
    current: dict = Depends(get_current_company),
):
    """Update company profile fields (name, industry, webhook URL, etc.)."""
    fields = {k: v for k, v in data.model_dump().items() if v is not None}
    if not fields:
        raise HTTPException(status_code=400, detail="No fields to update")
    success = await update_company(current["sub"], fields)
    return {"success": success}


@router.get("/webhook/status")
async def webhook_status(current: dict = Depends(get_current_company)):
    """
    Returns recent webhook delivery logs from the interviewees collection.
    (Simplified — in production, a separate webhook_logs collection would be used.)
    """
    db = get_db()
    company_id = current["sub"]
    company = await get_company_by_id(company_id)

    # Recent ingest events as proxy for webhook activity
    cursor = (
        db.interviewees
        .find({"company_id": company_id}, {"name": 1, "email": 1, "status": 1, "created_at": 1})
        .sort("created_at", -1)
        .limit(20)
    )
    docs = await cursor.to_list(20)
    for d in docs:
        d["_id"] = str(d["_id"])
        if d.get("created_at"):
            d["created_at"] = d["created_at"].isoformat()

    return {
        "webhook_url": company.get("webhook_url"),
        "recent_events": docs,
    }


@router.get("/interviewees/{interviewee_id}/playback")
async def interview_playback(interviewee_id: str, current: dict = Depends(get_current_company)):
    """
    Detailed session playback payload for one interviewee.
    """
    if not ObjectId.is_valid(interviewee_id):
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Invalid interviewee id")

    db = get_db()
    doc = await db.interviewees.find_one(
        {"_id": ObjectId(interviewee_id), "company_id": current["sub"]},
        {
            "name": 1,
            "email": 1,
            "status": 1,
            "created_at": 1,
            "started_at": 1,
            "completed_at": 1,
            "session_questions": 1,
            "session_answers": 1,
            "emotion_data.timeline": 1,
            "voice_data.ser_results": 1,
            "score_report": 1,
        },
    )
    if not doc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Interviewee not found")

    safe_doc = _serialize_for_json(doc)
    safe_doc["_id"] = str(doc["_id"])
    return {"playback": safe_doc}
