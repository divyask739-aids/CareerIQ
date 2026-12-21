import os
import io
import sys
import tempfile

# Ensure backend package is importable
sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

# Use a temp DB for tests before importing app
fd, db_path = tempfile.mkstemp(suffix=".db")
os.close(fd)
os.environ["DATABASE_URL"] = f"sqlite:///{db_path}"
os.environ["UPLOAD_DIR"] = tempfile.mkdtemp()

from fastapi.testclient import TestClient  # noqa: E402
from app.main import app  # noqa: E402

client = TestClient(app)


def auth_headers():
    # register
    email = f"user_{os.urandom(4).hex()}@example.com"
    r = client.post("/api/auth/register", json={"name": "Test User", "email": email, "password": "password123"})
    assert r.status_code == 200, r.text
    token = r.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_health():
    r = client.get("/api/health")
    assert r.status_code == 200
    assert r.json()["status"] == "ok"


def test_register_login_me():
    email = f"user_{os.urandom(4).hex()}@example.com"
    r = client.post("/api/auth/register", json={"name": "Test User", "email": email, "password": "password123"})
    assert r.status_code == 200
    token = r.json()["access_token"]
    r2 = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert r2.status_code == 200
    assert r2.json()["email"] == email


def test_upload_analyze_and_job_match():
    headers = auth_headers()

    # Create a simple DOCX in memory for upload
    from docx import Document
    doc = Document()
    doc.add_paragraph("Jane Doe")
    doc.add_paragraph("jane.doe@example.com | +1 555 123 4567 | linkedin.com/in/janedoe | github.com/janedoe")
    doc.add_paragraph("Summary")
    doc.add_paragraph("Software engineer with experience building web applications using Python and React. Seeking to build impactful products.")
    doc.add_paragraph("Skills")
    doc.add_paragraph("Python, React, TypeScript, FastAPI, SQL, Git, Docker")
    doc.add_paragraph("Experience")
    doc.add_paragraph("Software Intern - Acme Corp (2024 - 2025)")
    doc.add_paragraph("- Developed a dashboard using React and FastAPI to track metrics.")
    doc.add_paragraph("- Improved API response time by 20% through query optimization.")
    doc.add_paragraph("Projects")
    doc.add_paragraph("Resume Analyzer")
    doc.add_paragraph("Built a resume analysis tool using Python and NLP techniques. Technologies: Python, FastAPI, React")
    doc.add_paragraph("Education")
    doc.add_paragraph("B.Tech in Computer Science, ABC University, 2025")

    buf = io.BytesIO()
    doc.save(buf)
    buf.seek(0)

    files = {"file": ("resume.docx", buf, "application/vnd.openxmlformats-officedocument.wordprocessingml.document")}
    r = client.post("/api/resumes/upload", headers=headers, files=files)
    assert r.status_code == 200, r.text
    resume = r.json()["resume"]
    resume_id = resume["id"]
    assert resume["parsed_json"]["contact"]["email"] == "jane.doe@example.com"
    assert len(resume["sections"]) >= 5

    # Analyze
    r2 = client.post(f"/api/resumes/{resume_id}/analyze", headers=headers)
    assert r2.status_code == 200, r2.text
    report = r2.json()["report"]
    assert "overall_score" in report
    assert report["overall_score"] > 0
    assert "section_scores" in report
    assert "score_explanations" in report
    assert report["ats_report"]["overall_ats_score"] >= 0

    # Enhance
    r3 = client.post(f"/api/resumes/{resume_id}/enhance", headers=headers, json={"text": "Worked on a dashboard for tracking metrics", "section": "experience"})
    assert r3.status_code == 200, r3.text
    assert len(r3.json()["suggestions"]) >= 1

    # Job match
    jd = "We are looking for a Software Engineer with experience in Python, React, FastAPI, SQL, Docker and REST APIs. Responsibilities include building web applications and improving performance."
    r4 = client.post(f"/api/resumes/{resume_id}/job-match", headers=headers, json={"job_title": "Software Engineer", "job_description": jd})
    assert r4.status_code == 200, r4.text
    result = r4.json()["result"]
    assert result["match_score"] > 0
    assert "python" in [k.lower() for k in result["matching_keywords"]]
