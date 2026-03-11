from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from dotenv import load_dotenv
import os

load_dotenv()

from database import Base, engine
from routers import activities, niyam, sessions, analytics, labels

app = FastAPI(title="Kālsangati", description="Personal Time Coherence App")

# CORS
origins = os.getenv("CORS_ORIGINS", "http://localhost:5173").split(",")
app.add_middleware(
    CORSMiddleware,
    allow_origins=origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(activities.router)
app.include_router(niyam.router)
app.include_router(sessions.router)
app.include_router(analytics.router)
app.include_router(labels.router)


# Create tables and seed on startup
@app.on_event("startup")
async def startup():
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    # Seed default activities
    from sqlalchemy import select
    from database import AsyncSessionLocal
    from models import Activity

    async with AsyncSessionLocal() as db:
        result = await db.execute(select(Activity))
        if not result.scalars().first():
            defaults = [
                Activity(name="Deep Work", color_hex="#6366f1"),
                Activity(name="Exercise", color_hex="#10b981"),
                Activity(name="Reading", color_hex="#f59e0b"),
                Activity(name="Admin", color_hex="#94a3b8"),
                Activity(name="Learning", color_hex="#ec4899"),
                Activity(name="Break", color_hex="#64748b"),
            ]
            db.add_all(defaults)
            await db.commit()


@app.get("/")
async def root():
    return {"message": "Kālsangati API", "docs": "/docs"}
