import os
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from .database import Base, engine
from .config import get_settings
from .routers import auth, resumes, history
from . import models  # noqa: F401 - ensure models are registered

settings = get_settings()

# Create tables (simple bootstrap; for production use migrations)
Base.metadata.create_all(bind=engine)

os.makedirs(settings.upload_dir, exist_ok=True)

app = FastAPI(title=settings.app_name, version="1.0.0", description="CareerIQ - AI-Powered Resume Intelligence & Optimization Platform")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
        "http://localhost:3000",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(resumes.router)
app.include_router(history.router)


@app.get("/api/health")
def health():
    return {"status": "ok", "app": settings.app_name}
