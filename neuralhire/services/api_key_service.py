"""
NeuralHire — API Key Service
Thin service for API key management operations.
"""
from datetime import datetime
from bson import ObjectId
from ..database import get_db
from ..utils.api_key_generator import generate_api_key


async def regenerate_company_api_key(company_id: str) -> str:
    """
    Generate a new API key for a company and persist it.
    Old key is immediately invalidated (not stored).
    Returns the new key.
    """
    db = get_db()

    new_key = generate_api_key()
    # Ensure uniqueness (collision probability essentially zero)
    while await db.companies.find_one({"api_key": new_key}):
        new_key = generate_api_key()

    await db.companies.update_one(
        {"_id": ObjectId(company_id)},
        {"$set": {"api_key": new_key, "updated_at": datetime.utcnow()}},
    )
    return new_key


async def validate_api_key(api_key: str) -> dict | None:
    """
    Look up a company by API key.
    Returns company document or None.
    """
    db = get_db()
    return await db.companies.find_one({"api_key": api_key, "is_active": True})
