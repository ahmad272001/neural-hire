"""
NeuralHire — MongoDB Connection via Motor (async).

Defers index creation to AFTER the client successfully responds
so the server starts cleanly even if MongoDB is temporarily unreachable.
The first real request will fail gracefully rather than crashing startup.
"""
from motor.motor_asyncio import AsyncIOMotorClient
from .config import settings

client: AsyncIOMotorClient = None
db = None


async def connect_db():
    """Called during FastAPI lifespan startup."""
    global client, db
    client = AsyncIOMotorClient(
        settings.mongodb_url,
        serverSelectionTimeoutMS=5000,   # 5 s — don't hang startup
    )
    db = client[settings.db_name]

    # Ping to verify connectivity (non-blocking failure)
    try:
        await client.admin.command("ping")
        print(f"✓ MongoDB connected → {settings.db_name}")
        await _create_indexes()
    except Exception as e:
        print(f"⚠  MongoDB not reachable at startup: {e}")
        print("   Server will start. Connect MongoDB and restart to enable DB operations.")


async def _create_indexes():
    """Create all required indexes. Called only when DB is reachable."""
    # companies
    await db.companies.create_index("email", unique=True)
    await db.companies.create_index("api_key", unique=True)

    # credentials
    await db.credentials.create_index("company_id")
    await db.credentials.create_index("email", unique=True)

    # interviewees
    await db.interviewees.create_index("api_key")
    await db.interviewees.create_index("company_id")
    await db.interviewees.create_index("interview_token", unique=True, sparse=True)
    await db.interviewees.create_index("email")
    await db.interviewees.create_index("status")
    print("  ✓ Indexes created")


async def close_db():
    """Called during FastAPI lifespan shutdown."""
    if client:
        client.close()


def get_db():
    """Dependency / direct accessor for the database instance."""
    return db
