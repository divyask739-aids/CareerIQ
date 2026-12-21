import os
import uuid
import json
from typing import List
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form
from fastapi.responses import FileResponse
from sqlalchemy.orm import Session
from ..database import get_db
from ..utils.auth import get_current_user
from ..models.user import User
from ..models.resume import Resume, ResumeSection, ResumeVersion
from ..models.analysis import AnalysisReport
from ..models.job import JobDescription
from ..models.export import ExportHistory
from ..schemas.resume import ResumeOut, ResumeUpdate, ResumeVersionCreate, ResumeVersionOut
from ..services.parser import extract_text, parse_resume, build_sections_from_parsed
from ..services.analyzer import analyze_resume
from ..services.ats import analyze_ats
from ..services.quality import check_quality
from ..services.enhancer import enhance_text
from ..services.job_matcher import match_job
from ..services.pdf_export import generate_resume_pdf
from ..config import get_settings

router = APIRouter(prefix="/api/resumes", tags=["resumes"])
settings = get_settings()

ALLOWED_EXT = {".pdf", ".docx"}
ALLOWED_MIME = {
    "application/pdf",
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    "application/octet-stream",  # sometimes browsers send this
}


def _ensure_owner(resume: Resume, user: User):
    if resume.user_id != user.id:
        raise HTTPException(status_code=404, detail="Resume not found")


def _resume_to_dict(resume: Resume) -> dict:
    return {
        "id": resume.id,
        "title": resume.title,
        "original_filename": resume.original_filename,
        "file_type": resume.file_type,
        "raw_text": resume.raw_text,
        "parsed_json": resume.parsed_json or {},
        "created_at": str(resume.created_at) if resume.created_at else None,
        "updated_at": str(resume.updated_at) if resume.updated_at else None,
        "sections": [
            {"id": s.id, "key": s.key, "label": s.label, "content": s.content, "order_index": s.order_index}
            for s in sorted(resume.sections, key=lambda x: x.order_index)
        ],
    }


@router.post("/upload")
async def upload_resume(
    file: UploadFile = File(...),
    title: str = Form(None),
    db: Session = Depends(get_db),
    current_user: User = Depends(get_current_user),
):
    filename = file.filename or "resume"
    ext = os.path.splitext(filename)[1].lower()
    if ext not in ALLOWED_EXT:
        raise HTTPException(status_code=400, detail="Only PDF and DOCX files are supported.")
    if file.content_type and file.content_type not in ALLOWED_MIME:
        # allow through if extension is ok; some browsers are inconsistent
        pass

    content = await file.read()
    max_bytes = settings.max_upload_mb * 1024 * 1024
    if len(content) > max_bytes:
        raise HTTPException(status_code=400, detail=f"File too large. Maximum size is {settings.max_upload_mb} MB.")
    if len(content) == 0:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    user_dir = os.path.join(settings.upload_dir, str(current_user.id))
    os.makedirs(user_dir, exist_ok=True)
    safe_name = f"{uuid.uuid4().hex}{ext}"
    file_path = os.path.join(user_dir, safe_name)
    with open(file_path, "wb") as f:
        f.write(content)

    file_type = ext.lstrip(".")
    try:
        raw_text = extract_text(file_path, file_type)
    except Exception as e:
        # clean up
        try:
            os.remove(file_path)
        except Exception:
            pass
        raise HTTPException(status_code=400, detail=f"Could not extract text from the document. Please ensure the file is not corrupted. ({str(e)[:120]})")

    if not raw_text.strip():
        # still keep file but warn
        raw_text = ""

    parsed = parse_resume(raw_text)
    section_rows = build_sections_from_parsed(parsed)

    resume = Resume(
        user_id=current_user.id,
        title=title.strip() if title and title.strip() else os.path.splitext(filename)[0][:120],
        original_filename=filename,
        file_path=file_path,
        file_type=file_type,
        raw_text=raw_text,
        parsed_json=parsed,
    )
    db.add(resume)
    db.commit()
    db.refresh(resume)

    for s in section_rows:
        db.add(ResumeSection(resume_id=resume.id, **s))
    db.commit()
    db.refresh(resume)

    return {"resume": _resume_to_dict(resume), "message": "Resume uploaded and parsed successfully."}


@router.get("")
def list_resumes(db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    resumes = db.query(Resume).filter(Resume.user_id == current_user.id).order_by(Resume.updated_at.desc()).all()
    result = []
    for r in resumes:
        latest = db.query(AnalysisReport).filter(AnalysisReport.resume_id == r.id).order_by(AnalysisReport.created_at.desc()).first()
        result.append({
            "id": r.id,
            "title": r.title,
            "original_filename": r.original_filename,
            "file_type": r.file_type,
            "created_at": str(r.created_at),
            "updated_at": str(r.updated_at),
            "latest_score": latest.overall_score if latest else None,
        })
    return {"resumes": result}


@router.post("/compare")
def compare_resumes(payload: dict, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    left_id = payload.get("left_resume_id")
    right_id = payload.get("right_resume_id")
    if not left_id or not right_id:
        raise HTTPException(status_code=400, detail="left_resume_id and right_resume_id are required")
    left = db.query(Resume).filter(Resume.id == int(left_id)).first()
    right = db.query(Resume).filter(Resume.id == int(right_id)).first()
    if not left or not right:
        raise HTTPException(status_code=404, detail="One or both resumes not found")
    _ensure_owner(left, current_user)
    _ensure_owner(right, current_user)

    left_report = db.query(AnalysisReport).filter(AnalysisReport.resume_id == left.id).order_by(AnalysisReport.created_at.desc()).first()
    right_report = db.query(AnalysisReport).filter(AnalysisReport.resume_id == right.id).order_by(AnalysisReport.created_at.desc()).first()

    # If missing analysis, compute lightweight on the fly (not persisted as full report except maybe not necessary)
    left_data = _comparison_data(left, left_report)
    right_data = _comparison_data(right, right_report)

    section_keys = ["contact","summary","education","skills","experience","projects","certifications","achievements"]
    section_comparison = []
    for key in section_keys:
        ls = left_data["section_scores"].get(key, 0)
        rs = right_data["section_scores"].get(key, 0)
        section_comparison.append({
            "section": key,
            "left_score": ls,
            "right_score": rs,
            "delta": rs - ls,
        })

    # content diff summary
    left_sections = {s.key: s.content for s in left.sections}
    right_sections = {s.key: s.content for s in right.sections}
    content_changes = []
    for key in section_keys:
        lt = (left_sections.get(key) or "").strip()
        rt = (right_sections.get(key) or "").strip()
        if lt == rt:
            status = "unchanged"
        elif not lt and rt:
            status = "added"
        elif lt and not rt:
            status = "removed"
        else:
            status = "modified"
        content_changes.append({
            "section": key,
            "status": status,
            "left_word_count": len(lt.split()) if lt else 0,
            "right_word_count": len(rt.split()) if rt else 0,
        })

    return {
        "left": left_data,
        "right": right_data,
        "section_comparison": section_comparison,
        "content_changes": content_changes,
        "overall_delta": right_data["overall_score"] - left_data["overall_score"],
    }



@router.get("/exports/{export_id}/download")
def download_export(export_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    record = db.query(ExportHistory).filter(ExportHistory.id == export_id).first()
    if not record:
        raise HTTPException(status_code=404, detail="Export not found")
    resume = db.query(Resume).filter(Resume.id == record.resume_id).first()
    if not resume or resume.user_id != current_user.id:
        raise HTTPException(status_code=404, detail="Export not found")
    if not os.path.exists(record.file_path):
        raise HTTPException(status_code=404, detail="Export file is missing")
    filename = f"{resume.title.replace(' ', '_')}_{record.template}.pdf"
    return FileResponse(record.file_path, media_type="application/pdf", filename=filename)


@router.get("/{resume_id}")
def get_resume(resume_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    resume = db.query(Resume).filter(Resume.id == resume_id).first()
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
    _ensure_owner(resume, current_user)
    return {"resume": _resume_to_dict(resume)}


@router.put("/{resume_id}")
def update_resume(resume_id: int, payload: ResumeUpdate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    resume = db.query(Resume).filter(Resume.id == resume_id).first()
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
    _ensure_owner(resume, current_user)

    if payload.title is not None:
        resume.title = payload.title.strip() or resume.title

    if payload.sections is not None:
        # replace sections
        db.query(ResumeSection).filter(ResumeSection.resume_id == resume.id).delete()
        for s in payload.sections:
            db.add(ResumeSection(
                resume_id=resume.id,
                key=s.key,
                label=s.label,
                content=s.content,
                order_index=s.order_index,
            ))
        # also update raw_text as a concatenation for downstream analysis
        combined = []
        for s in sorted(payload.sections, key=lambda x: x.order_index):
            if s.content.strip():
                combined.append(f"{s.label}\n{s.content}")
        resume.raw_text = "\n\n".join(combined)
        # update parsed_json basic fields
        parsed = resume.parsed_json or {}
        parsed["raw_section_text"] = {s.key: s.content for s in payload.sections}
        # update some parsed fields for consistency
        for s in payload.sections:
            if s.key == "summary":
                parsed["summary"] = s.content
            elif s.key == "skills":
                parsed["skills"] = [x.strip() for x in s.content.replace("\n", ",").split(",") if x.strip()]
            elif s.key == "certifications":
                parsed["certifications"] = [x.strip(" -*•") for x in s.content.split("\n") if x.strip()]
            elif s.key == "achievements":
                parsed["achievements"] = [x.strip(" -*•") for x in s.content.split("\n") if x.strip()]
        resume.parsed_json = parsed

    db.commit()
    db.refresh(resume)
    return {"resume": _resume_to_dict(resume)}


@router.delete("/{resume_id}")
def delete_resume(resume_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    resume = db.query(Resume).filter(Resume.id == resume_id).first()
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
    _ensure_owner(resume, current_user)
    # delete file
    try:
        if resume.file_path and os.path.exists(resume.file_path):
            os.remove(resume.file_path)
    except Exception:
        pass
    db.delete(resume)
    db.commit()
    return {"ok": True}


@router.post("/{resume_id}/analyze")
def analyze(resume_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    resume = db.query(Resume).filter(Resume.id == resume_id).first()
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
    _ensure_owner(resume, current_user)

    parsed = resume.parsed_json or {}
    # if sections were edited, refresh parsed from sections for more accurate analysis
    parsed = _merge_sections_into_parsed(resume, parsed)
    raw_text = resume.raw_text or ""

    analysis = analyze_resume(parsed, raw_text)
    ats = analyze_ats(parsed, raw_text)
    quality = check_quality(raw_text, parsed)
    heatmap = build_heatmap(parsed, raw_text, analysis, ats, quality)

    report = AnalysisReport(
        resume_id=resume.id,
        overall_score=analysis["overall_score"],
        section_scores=analysis["section_scores"],
        strengths=analysis["strengths"],
        weaknesses=analysis["weaknesses"],
        recommendations=analysis["recommendations"],
        ats_report=ats,
        heatmap=heatmap,
        quality_issues=quality,
        score_explanations=analysis["score_explanations"],
    )
    db.add(report)
    db.commit()
    db.refresh(report)

    return {"report": _report_to_dict(report)}


@router.get("/{resume_id}/analysis/latest")
def latest_analysis(resume_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    resume = db.query(Resume).filter(Resume.id == resume_id).first()
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
    _ensure_owner(resume, current_user)
    report = db.query(AnalysisReport).filter(AnalysisReport.resume_id == resume.id).order_by(AnalysisReport.created_at.desc()).first()
    if not report:
        raise HTTPException(status_code=404, detail="No analysis found yet. Run analysis first.")
    return {"report": _report_to_dict(report)}


@router.post("/{resume_id}/enhance")
def enhance(resume_id: int, payload: dict, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    resume = db.query(Resume).filter(Resume.id == resume_id).first()
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
    _ensure_owner(resume, current_user)
    text = (payload.get("text") or "").strip()
    section = payload.get("section") or "general"
    if not text:
        raise HTTPException(status_code=400, detail="Text is required")
    if len(text) > 2000:
        raise HTTPException(status_code=400, detail="Text is too long. Please select a single statement or bullet.")
    return enhance_text(text, section)


@router.post("/{resume_id}/job-match")
def job_match(resume_id: int, payload: dict, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    resume = db.query(Resume).filter(Resume.id == resume_id).first()
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
    _ensure_owner(resume, current_user)

    job_title = (payload.get("job_title") or "Target Role").strip()[:255]
    job_description = (payload.get("job_description") or "").strip()
    if len(job_description) < 30:
        raise HTTPException(status_code=400, detail="Please provide a more detailed job description (at least 30 characters).")

    # Save job description
    jd = JobDescription(user_id=current_user.id, title=job_title, content=job_description)
    db.add(jd)
    db.commit()

    parsed = _merge_sections_into_parsed(resume, resume.parsed_json or {})
    result = match_job(resume.raw_text or "", parsed, job_title, job_description)
    return {"result": result}


@router.post("/{resume_id}/versions")
def create_version(resume_id: int, payload: ResumeVersionCreate, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    resume = db.query(Resume).filter(Resume.id == resume_id).first()
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
    _ensure_owner(resume, current_user)
    latest = db.query(AnalysisReport).filter(AnalysisReport.resume_id == resume.id).order_by(AnalysisReport.created_at.desc()).first()
    snapshot = _resume_to_dict(resume)
    version = ResumeVersion(
        resume_id=resume.id,
        version_name=payload.version_name.strip(),
        snapshot_json=snapshot,
        score_snapshot={"overall_score": latest.overall_score, "section_scores": latest.section_scores} if latest else {},
    )
    db.add(version)
    db.commit()
    db.refresh(version)
    return {"version": _version_to_dict(version)}


@router.get("/{resume_id}/versions")
def list_versions(resume_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    resume = db.query(Resume).filter(Resume.id == resume_id).first()
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
    _ensure_owner(resume, current_user)
    versions = db.query(ResumeVersion).filter(ResumeVersion.resume_id == resume.id).order_by(ResumeVersion.created_at.desc()).all()
    return {"versions": [_version_to_dict(v) for v in versions]}


@router.post("/{resume_id}/export")
def export_pdf(resume_id: int, payload: dict = None, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    payload = payload or {}
    resume = db.query(Resume).filter(Resume.id == resume_id).first()
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
    _ensure_owner(resume, current_user)

    template = (payload.get("template") or "classic").lower()
    if template not in ("classic", "modern", "minimal"):
        template = "classic"

    sections = [
        {"key": s.key, "label": s.label, "content": s.content, "order_index": s.order_index}
        for s in sorted(resume.sections, key=lambda x: x.order_index)
    ]
    if not sections:
        # fallback from parsed
        sections = build_sections_from_parsed(resume.parsed_json or {})

    out_dir = os.path.join(settings.upload_dir, str(current_user.id), "exports")
    os.makedirs(out_dir, exist_ok=True)
    out_path = os.path.join(out_dir, f"{resume.id}_{uuid.uuid4().hex[:8]}_{template}.pdf")
    generate_resume_pdf(sections, out_path, template=template, title=resume.title)

    record = ExportHistory(resume_id=resume.id, file_path=out_path, template=template)
    db.add(record)
    db.commit()
    db.refresh(record)

    return {"export": {"id": record.id, "template": template, "created_at": str(record.created_at), "download_url": f"/api/resumes/exports/{record.id}/download"}}


@router.get("/{resume_id}/exports")
def list_exports(resume_id: int, db: Session = Depends(get_db), current_user: User = Depends(get_current_user)):
    resume = db.query(Resume).filter(Resume.id == resume_id).first()
    if not resume:
        raise HTTPException(status_code=404, detail="Resume not found")
    _ensure_owner(resume, current_user)
    exports = db.query(ExportHistory).filter(ExportHistory.resume_id == resume.id).order_by(ExportHistory.created_at.desc()).all()
    return {"exports": [{"id": e.id, "template": e.template, "created_at": str(e.created_at), "download_url": f"/api/resumes/exports/{e.id}/download"} for e in exports]}




# ---- helpers ----

def _merge_sections_into_parsed(resume: Resume, parsed: dict) -> dict:
    parsed = dict(parsed or {})
    sections = sorted(resume.sections, key=lambda x: x.order_index)
    raw_section_text = {}
    for s in sections:
        raw_section_text[s.key] = s.content
        if s.key == "summary":
            parsed["summary"] = s.content
        elif s.key == "skills":
            parsed["skills"] = [x.strip() for x in s.content.replace("\n", ",").split(",") if x.strip()]
        elif s.key == "certifications":
            parsed["certifications"] = [x.strip(" -*•") for x in s.content.split("\n") if x.strip()]
        elif s.key == "achievements":
            parsed["achievements"] = [x.strip(" -*•") for x in s.content.split("\n") if x.strip()]
        elif s.key == "contact":
            # re-extract contact from content
            from ..services.parser import _extract_contact
            parsed["contact"] = _extract_contact(s.content + "\n" + (resume.raw_text or ""))
        elif s.key == "education":
            from ..services.parser import _extract_education
            parsed["education"] = _extract_education(s.content)
        elif s.key == "experience":
            from ..services.parser import _extract_experience
            parsed["experience"] = _extract_experience(s.content)
        elif s.key == "projects":
            from ..services.parser import _extract_projects
            parsed["projects"] = _extract_projects(s.content)
    parsed["raw_section_text"] = raw_section_text
    parsed["sections_found"] = [s.key for s in sections if s.content.strip()]
    return parsed


def build_heatmap(parsed: dict, raw_text: str, analysis: dict, ats: dict, quality: list) -> list:
    items = []
    section_scores = analysis.get("section_scores", {})
    for key, label in [
        ("contact","Contact Information"),("summary","Professional Summary"),("education","Education"),
        ("skills","Skills"),("experience","Work Experience"),("projects","Projects"),
        ("certifications","Certifications"),("achievements","Achievements")
    ]:
        score = section_scores.get(key, 0)
        content = (parsed.get("raw_section_text", {}) or {}).get(key, "")
        if not content:
            # try from parsed
            val = parsed.get(key, "")
            if isinstance(val, list):
                content = ", ".join([str(v) for v in val[:5]])
            elif isinstance(val, dict):
                content = " ".join(str(v) for v in val.values() if v)
            else:
                content = str(val or "")
        status = "strong" if score >= 75 else ("moderate" if score >= 45 else "weak")
        issues = []
        if score < 45:
            issues.append("This section needs more detail or clearer structure.")
        if not content.strip():
            status = "missing"
            issues.append("Section content was not detected.")
        # check vague phrases in this section
        vague = [p for p in ["responsible for","worked on","helped with","various"] if p in content.lower()]
        if vague:
            issues.append(f"Contains vague phrasing (e.g. '{vague[0]}').")
        # repetition
        words = re_words(content.lower())
        repeats = find_repeats(words)
        if repeats:
            issues.append(f"Repeated words detected: {', '.join(repeats[:3])}.")
        items.append({
            "section_key": key,
            "label": label,
            "status": status,  # strong/moderate/weak/missing
            "score": score,
            "preview": content[:220] + ("..." if len(content) > 220 else ""),
            "issues": issues,
            "suggestion": _heatmap_suggestion(key, status),
        })
    return items


def re_words(text: str):
    import re
    return re.findall(r"[a-z]{4,}", text)


def find_repeats(words: list) -> list:
    from collections import Counter
    stop = {"with","that","this","from","have","were","your","work","project","using","and","for","the"}
    c = Counter(w for w in words if w not in stop)
    return [w for w, n in c.items() if n >= 4]


def _heatmap_suggestion(key: str, status: str) -> str:
    if status == "strong":
        return "This section looks solid. Consider adding measurable outcomes if available."
    suggestions = {
        "contact": "Add missing contact details (email, phone, LinkedIn).",
        "summary": "Write a clear 2-4 sentence summary with your role, strengths, and direction.",
        "education": "Include degree, institution, and dates clearly.",
        "skills": "List relevant skills and tools you actually use.",
        "experience": "Use action verbs and include specific responsibilities and outcomes.",
        "projects": "Describe what you built, technologies used, and the result.",
        "certifications": "Add real certifications that support your target role.",
        "achievements": "Add concrete achievements or awards with context.",
    }
    return suggestions.get(key, "Improve clarity and completeness.")


def _report_to_dict(report: AnalysisReport) -> dict:
    return {
        "id": report.id,
        "resume_id": report.resume_id,
        "overall_score": report.overall_score,
        "section_scores": report.section_scores or {},
        "strengths": report.strengths or [],
        "weaknesses": report.weaknesses or [],
        "recommendations": report.recommendations or [],
        "ats_report": report.ats_report or {},
        "heatmap": report.heatmap or [],
        "quality_issues": report.quality_issues or [],
        "score_explanations": report.score_explanations or {},
        "created_at": str(report.created_at),
    }


def _version_to_dict(v: ResumeVersion) -> dict:
    return {
        "id": v.id,
        "version_name": v.version_name,
        "snapshot_json": v.snapshot_json,
        "score_snapshot": v.score_snapshot,
        "created_at": str(v.created_at),
    }


def _comparison_data(resume: Resume, report) -> dict:
    if report:
        return {
            "resume_id": resume.id,
            "title": resume.title,
            "overall_score": report.overall_score,
            "section_scores": report.section_scores or {},
            "ats_score": (report.ats_report or {}).get("overall_ats_score", 0),
        }
    # compute lightweight
    parsed = _merge_sections_into_parsed(resume, resume.parsed_json or {})
    analysis = analyze_resume(parsed, resume.raw_text or "")
    ats = analyze_ats(parsed, resume.raw_text or "")
    return {
        "resume_id": resume.id,
        "title": resume.title,
        "overall_score": analysis["overall_score"],
        "section_scores": analysis["section_scores"],
        "ats_score": ats["overall_ats_score"],
    }
