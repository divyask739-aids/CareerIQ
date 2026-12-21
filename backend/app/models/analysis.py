from sqlalchemy import DateTime, ForeignKey, Integer, JSON, func, Text
from sqlalchemy.orm import Mapped, mapped_column, relationship
from ..database import Base


class AnalysisReport(Base):
    __tablename__ = "analysis_reports"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    resume_id: Mapped[int] = mapped_column(ForeignKey("resumes.id", ondelete="CASCADE"), index=True)
    overall_score: Mapped[int] = mapped_column(Integer, default=0)
    section_scores: Mapped[dict] = mapped_column(JSON, default=dict)
    strengths: Mapped[list] = mapped_column(JSON, default=list)
    weaknesses: Mapped[list] = mapped_column(JSON, default=list)
    recommendations: Mapped[list] = mapped_column(JSON, default=list)
    ats_report: Mapped[dict] = mapped_column(JSON, default=dict)
    heatmap: Mapped[list] = mapped_column(JSON, default=list)
    quality_issues: Mapped[list] = mapped_column(JSON, default=list)
    score_explanations: Mapped[dict] = mapped_column(JSON, default=dict)
    created_at: Mapped[str] = mapped_column(DateTime(timezone=True), server_default=func.now())

    resume = relationship("Resume", back_populates="analyses")
    suggestions = relationship("OptimizationSuggestion", back_populates="report", cascade="all, delete-orphan")


class OptimizationSuggestion(Base):
    __tablename__ = "optimization_suggestions"

    id: Mapped[int] = mapped_column(primary_key=True, index=True)
    report_id: Mapped[int] = mapped_column(ForeignKey("analysis_reports.id", ondelete="CASCADE"), index=True)
    section_key: Mapped[str] = mapped_column(Text)
    original_text: Mapped[str] = mapped_column(Text)
    suggested_text: Mapped[str] = mapped_column(Text)
    rationale: Mapped[str] = mapped_column(Text, default="")
    status: Mapped[str] = mapped_column(Text, default="pending")  # pending/accepted/rejected

    report = relationship("AnalysisReport", back_populates="suggestions")
