from fastapi import APIRouter, Depends
from sqlalchemy.orm import Session
from ..database import get_db
from ..utils.auth import get_current_user
from ..models.user import User
from ..models.resume import Resume
from ..models.analysis import AnalysisReport

router = APIRouter(prefix="/api/history", tags=["history"])


@router.get("")
def get_history(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    # Return analysis history for user's resumes
    rows = (
        db.query(AnalysisReport, Resume)
        .join(Resume, AnalysisReport.resume_id == Resume.id)
        .filter(Resume.user_id == current_user.id)
        .order_by(AnalysisReport.created_at.desc())
        .limit(100)
        .all()
    )
    items = []
    for report, resume in rows:
        items.append({
            "report_id": report.id,
            "resume_id": resume.id,
            "resume_title": resume.title,
            "overall_score": report.overall_score,
            "ats_score": (report.ats_report or {}).get("overall_ats_score"),
            "created_at": str(report.created_at),
        })
    return {"history": items}
