"""
Assessment Portal – FastAPI Backend
====================================
Direct 1:1 port of every Next.js API route under app/api/.

Run:  uvicorn main:app --reload --port 8000
"""
from __future__ import annotations

import json
import os
import random
import re
import shutil
import uuid
from datetime import datetime, timezone
from typing import Any

import bcrypt
from fastapi import FastAPI, File, Form, HTTPException, Query, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles

import db as database
from ai_service import generate_questions
from database import init_db

# ────────────────────────────────────────────────────────────
# App init
# ────────────────────────────────────────────────────────────
app = FastAPI(
    title="Assessment Portal API",
    description="Python backend for the OneGT Assessment Portal",
    version="1.0.0",
)

# CORS – allow the Next.js frontend (dev on 3000)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://localhost:5000", "*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Serve uploaded files
UPLOAD_DIR = os.path.join(os.path.dirname(os.path.dirname(__file__)), "public", "uploads")
os.makedirs(UPLOAD_DIR, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=UPLOAD_DIR), name="uploads")


@app.on_event("startup")
def on_startup():
    init_db()


def _gen_id() -> str:
    return str(uuid.uuid4())


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _serialise(obj: Any) -> Any:
    """Make arbitrary objects JSON-safe."""
    if isinstance(obj, datetime):
        return obj.isoformat()
    if isinstance(obj, uuid.UUID):
        return str(obj)
    return obj


# ────────────────────────────────────────────────────────────
#  HEALTH
# ────────────────────────────────────────────────────────────
@app.get("/api/health")
def health():
    from database import get_conn, put_conn
    import time

    checks = {"database": "unknown", "application": "healthy"}
    details: dict = {}

    try:
        start = time.time()
        conn = get_conn()
        with conn.cursor() as cur:
            cur.execute("SELECT NOW()")
            cur.fetchone()
        put_conn(conn)
        checks["database"] = "healthy"
        details["databaseLatency"] = round((time.time() - start) * 1000)
    except Exception:
        checks["database"] = "unhealthy"
        return JSONResponse(
            {"status": "unhealthy", "checks": checks},
            status_code=503,
        )

    return {
        "status": "healthy",
        "timestamp": _now_iso(),
        "checks": checks,
        "details": details,
    }


# ════════════════════════════════════════════════════════════
#  AUTH ROUTES
# ════════════════════════════════════════════════════════════

@app.post("/api/auth/signup")
async def auth_signup(request: Request):
    body = await request.json()
    name = body.get("name")
    email = body.get("email")
    password = body.get("password")
    role = body.get("role")

    if not name or not email or not role:
        raise HTTPException(400, "Name, email, and role are required")

    final_password = password or uuid.uuid4().hex[:8]

    existing = database.get_user_by_email(email)
    if existing:
        raise HTTPException(400, "User with this email already exists")

    if role not in ("candidate", "examiner", "admin"):
        raise HTTPException(400, "Invalid role")

    user_id = _gen_id()
    user: dict[str, Any] = {
        "id": user_id,
        "name": name,
        "email": email,
        "password": final_password,
        "role": role,
        "created_at": _now_iso(),
        "is_first_login": True,
        "assigned_assessments": [] if role == "candidate" else None,
        "created_assessments": [] if role == "examiner" else None,
    }
    database.create_user(user)

    safe = {k: v for k, v in user.items() if k != "password"}
    return {"message": "Account created successfully", "user": safe}


@app.post("/api/auth/login")
async def auth_login(request: Request):
    body = await request.json()
    email = body.get("email")
    password = body.get("password")

    if not email or not password:
        raise HTTPException(400, "Email and password are required")

    user = database.get_user_by_email(email)
    if not user:
        raise HTTPException(401, "Invalid email or password")

    # Compare password (supports both plain and bcrypt)
    stored = user["password"]
    try:
        valid = bcrypt.checkpw(password.encode(), stored.encode())
    except Exception:
        valid = password == stored  # plain-text fallback

    if not valid:
        raise HTTPException(401, "Invalid email or password")

    safe = {k: _serialise(v) for k, v in user.items() if k != "password"}
    return {"message": "Login successful", "user": safe, "is_first_login": user.get("is_first_login")}


@app.post("/api/auth/reset-password")
async def auth_reset_password(request: Request):
    body = await request.json()
    user_id = body.get("userId")
    old_password = body.get("oldPassword")
    new_password = body.get("newPassword")

    if not user_id or not new_password:
        raise HTTPException(400, "User ID and new password are required")

    user = database.get_user_by_id(user_id)
    if not user:
        raise HTTPException(404, "User not found")

    if old_password and user["password"] != old_password:
        raise HTTPException(400, "Invalid current password")

    database.update_user(user_id, {"password": new_password, "is_first_login": False})
    return {"message": "Password updated successfully"}


# ════════════════════════════════════════════════════════════
#  ADMIN ROUTES
# ════════════════════════════════════════════════════════════

@app.get("/api/admin/users")
def admin_get_users():
    users = database.get_all_users()
    formatted = [
        {"id": u["id"], "name": u["name"], "email": u["email"],
         "role": u["role"], "created_at": _serialise(u.get("created_at"))}
        for u in users
    ]
    return {"users": formatted}


@app.delete("/api/admin/users")
async def admin_delete_user(request: Request):
    body = await request.json()
    user_id = body.get("user_id")
    admin_id = body.get("admin_id")

    if not user_id or not admin_id:
        raise HTTPException(400, "user_id and admin_id are required")

    admin_user = database.get_user_by_id(admin_id)
    if not admin_user:
        raise HTTPException(404, "Admin user not found")

    user_to_delete = database.get_user_by_id(user_id)
    if not user_to_delete:
        raise HTTPException(404, "User not found")

    database.delete_user(user_id)
    role = user_to_delete["role"]
    return {
        "message": f"{role[0].upper()}{role[1:]} deleted successfully",
        "deleted_user": {
            "id": user_to_delete["id"],
            "name": user_to_delete["name"],
            "email": user_to_delete["email"],
            "role": role,
        },
    }


@app.get("/api/admin/users/{user_id}/results")
def admin_user_results(user_id: str):
    user = database.get_user_by_id(user_id)
    if not user:
        raise HTTPException(404, "User not found")

    results = database.get_results_by_user(user_id)
    formatted = []
    for r in results:
        assessment = database.get_assessment(r["assessment_id"])
        res = r["result"]
        formatted.append({
            **{k: _serialise(v) for k, v in r.items()},
            "assessment_title": assessment["title"] if assessment else "Unknown Assessment",
            "max_score": res.get("max_score", 100),
            "score": res.get("score", 0),
            "percentage": round((res.get("score", 0) / max(res.get("max_score", 100), 1)) * 100),
            "graded_at": res.get("graded_at"),
        })

    return {
        "user": {"id": user["id"], "name": user["name"],
                 "email": user["email"], "role": user["role"]},
        "results": formatted,
    }


@app.get("/api/admin/assessments")
def admin_get_assessments():
    assessments = database.get_all_assessments()
    formatted = []
    for a in assessments:
        qs = a.get("questions", [])
        if isinstance(qs, str):
            qs = json.loads(qs)
        formatted.append({
            "id": a["assessment_id"],
            "assessment_id": a["assessment_id"],
            "title": a["title"],
            "description": a.get("description"),
            "difficulty": a.get("difficulty"),
            "created_at": _serialise(a.get("created_at")),
            "assigned_to": a.get("assigned_to", []),
            "duration_minutes": a.get("duration_minutes"),
            "questions_count": len(qs) if isinstance(qs, list) else 0,
        })
    return {"assessments": formatted}


@app.get("/api/admin/analytics")
def admin_analytics():
    all_results = database.get_all_results()

    groups: dict[str, list] = {}
    for r in all_results:
        aid = r["assessment_id"]
        groups.setdefault(aid, []).append(r)

    analytics = []
    for aid, results in groups.items():
        scores = [r["result"].get("score", 0) for r in results]
        times = [r["result"].get("analytics", {}).get("time_taken_seconds", 0) for r in results]
        avg_tpq = [r["result"].get("analytics", {}).get("avg_time_per_question_seconds", 0) for r in results]

        unique = len(set(r["user_id"] for r in results))
        avg = lambda arr: sum(arr) / len(arr) if arr else 0
        sorted_scores = sorted(scores)

        analytics.append({
            "assessment_id": aid,
            "admin_analytics": {
                "total_attempts": len(results),
                "unique_users_attempted": unique,
                "avg_time_per_question_seconds": avg(avg_tpq),
                "avg_total_time_seconds": avg(times),
                "score_distribution": {
                    "min": sorted_scores[0] if sorted_scores else 0,
                    "max": sorted_scores[-1] if sorted_scores else 0,
                    "mean": avg(scores),
                    "median": sorted_scores[len(sorted_scores) // 2] if sorted_scores else 0,
                },
            },
        })
    return analytics


# ════════════════════════════════════════════════════════════
#  ASSESSMENT ROUTES
# ════════════════════════════════════════════════════════════

@app.post("/api/assessments/create")
async def create_assessment(
    title: str = Form("Untitled Assessment"),
    description: str = Form(""),
    createdBy: str = Form(""),
    assignedTo: str = Form("[]"),
    scheduledFrom: str = Form(""),
    scheduledTo: str = Form(""),
    durationMinutes: str = Form("30"),
    timePerQuestion: str = Form("0"),
    difficulty: str = Form("medium"),
    prompt: str = Form(""),
    file: UploadFile | None = File(None),
):
    file_content = ""
    if file and file.filename:
        raw = await file.read()
        fname = file.filename.lower()

        if fname.endswith(".pdf"):
            try:
                from PyPDF2 import PdfReader
                import io as _io
                reader = PdfReader(_io.BytesIO(raw))
                file_content = "\n".join(p.extract_text() or "" for p in reader.pages)
                if not file_content.strip():
                    raise HTTPException(400, "The PDF appears to be empty or scanned.")
            except HTTPException:
                raise
            except Exception as e:
                raise HTTPException(400, f"PDF parsing failed: {e}")

        elif fname.endswith((".xlsx", ".xls")):
            try:
                from openpyxl import load_workbook
                import io as _io
                wb = load_workbook(_io.BytesIO(raw), read_only=True)
                ws = wb.active
                rows = list(ws.iter_rows(values_only=True))
                if rows:
                    header = [str(c or "") for c in rows[0]]
                    lines = [",".join(header)]
                    for row in rows[1:]:
                        lines.append(",".join(str(c or "") for c in row))
                    file_content = "\n".join(lines)
            except Exception as e:
                raise HTTPException(400, f"Excel read failed: {e}")
        else:
            file_content = raw.decode("utf-8", errors="replace")

    questions = generate_questions(prompt, file_content or None)
    if not questions:
        raise HTTPException(400, "No questions could be extracted or generated.")

    random.shuffle(questions)
    if len(questions) > 150:
        questions = questions[:150]

    tpq = int(timePerQuestion)
    if tpq > 0:
        for q in questions:
            q["time_limit_seconds"] = tpq

    assessment_id = _gen_id()
    try:
        assigned = json.loads(assignedTo)
    except Exception:
        assigned = []

    # Verify creator exists
    final_creator = createdBy
    if createdBy:
        u = database.get_user_by_id(createdBy)
        if not u:
            all_users = database.get_all_users()
            fallback = next((u for u in all_users if u["role"] in ("admin", "examiner")), None)
            if fallback:
                final_creator = fallback["id"]

    database.save_assessment({
        "assessment_id": assessment_id,
        "title": title,
        "description": description,
        "difficulty": difficulty,
        "questions": questions,
        "created_by": final_creator,
        "created_at": _now_iso(),
        "scheduled_from": scheduledFrom or None,
        "scheduled_to": scheduledTo or None,
        "duration_minutes": int(durationMinutes),
        "assigned_to": assigned,
    })

    return {"assessment_id": assessment_id, "question_count": len(questions)}


@app.get("/api/assessments/{assessment_id}")
def get_assessment(assessment_id: str, user_id: str | None = Query(None)):
    assessment = database.get_assessment(assessment_id)
    if not assessment:
        raise HTTPException(404, "Assessment not found")

    if user_id:
        assigned_to = assessment.get("assigned_to", [])
        if user_id not in assigned_to:
            raise HTTPException(403, "You are not assigned to this assessment.")

        attempts = database.get_user_attempt_count(assessment_id, user_id)
        retake = assessment.get("retake_permissions", [])
        if attempts > 0 and user_id not in retake:
            return JSONResponse(
                {"error": "You have already attempted this assessment.",
                 "already_attempted": True, "attempt_count": attempts},
                status_code=403,
            )

    # Strip correct answers
    safe_qs = []
    for q in assessment.get("questions", []):
        sq = {k: v for k, v in q.items() if k not in ("correct_option_id", "explanation")}
        safe_qs.append(sq)

    return {
        "assessment_id": assessment.get("assessment_id") or assessment.get("id"),
        "title": assessment["title"],
        "description": assessment.get("description"),
        "questions": safe_qs,
        "duration_minutes": assessment.get("duration_minutes"),
        "instructions": "Select one option per question. Submit answers as an array of {question_id, option_id}.",
    }


@app.post("/api/assessments/{assessment_id}/start")
async def start_assessment(assessment_id: str, request: Request):
    body = await request.json()
    user_id = body.get("user_id")
    if not user_id:
        raise HTTPException(400, "user_id is required")

    assessment = database.get_assessment(assessment_id)
    if not assessment:
        raise HTTPException(404, "Assessment not found")

    database.mark_assessment_started(assessment_id, user_id)
    return {"success": True, "message": "Assessment started"}


@app.post("/api/assessments/{assessment_id}/grade")
async def grade_assessment(assessment_id: str, request: Request):
    body = await request.json()
    assessment = database.get_assessment(assessment_id)
    if not assessment:
        raise HTTPException(404, "Assessment not found")

    user_id = body["user_id"]
    attempts = database.get_user_attempt_count(assessment_id, user_id)
    retake_perms = assessment.get("retake_permissions", [])
    has_retake = user_id in retake_perms

    if attempts > 0 and not has_retake:
        raise HTTPException(403, "You have already attempted this assessment.")

    if attempts > 0 and has_retake:
        updated = [uid for uid in retake_perms if uid != user_id]
        database.update_assessment(assessment_id, {"retake_permissions": updated})

    correct_count = 0
    detailed = []

    for q in assessment["questions"]:
        user_answer = next((a for a in body["answers"] if a["question_id"] == q["id"]), None)
        submitted = user_answer["option_id"] if user_answer else ""
        is_correct = submitted == q.get("correct_option_id", "")
        if is_correct:
            correct_count += 1
        detailed.append({
            "question_id": q["id"],
            "submitted": submitted,
            "correct": q.get("correct_option_id", ""),
            "is_correct": is_correct,
            "points_awarded": 1 if is_correct else 0,
            "explanation": q.get("explanation"),
        })

    total = min(100, len(assessment["questions"]))
    score = (correct_count / total) * 100 if total else 0

    t_start = datetime.fromisoformat(body["time_started"].replace("Z", "+00:00")).timestamp()
    t_end = datetime.fromisoformat(body["time_submitted"].replace("Z", "+00:00")).timestamp()
    time_taken = max(0, t_end - t_start)

    result = {
        "assessment_id": assessment_id,
        "user_id": user_id,
        "score": score,
        "max_score": 100,
        "total_questions": total,
        "correct_count": correct_count,
        "detailed": detailed,
        "analytics": {
            "time_taken_seconds": time_taken,
            "accuracy_percent": score,
            "avg_time_per_question_seconds": time_taken / total if total else 0,
        },
        "graded_at": _now_iso(),
        "tab_switch_count": body.get("tab_switch_count", 0),
        "termination_reason": body.get("termination_reason"),
    }

    database.save_result(result)
    return result


@app.delete("/api/assessments/{assessment_id}/delete")
def delete_assessment(assessment_id: str):
    assessment = database.get_assessment(assessment_id)
    if not assessment:
        raise HTTPException(404, "Assessment not found")
    database.delete_assessment(assessment_id)
    return {"success": True, "message": "Assessment deleted successfully"}


# ════════════════════════════════════════════════════════════
#  CANDIDATE ROUTES
# ════════════════════════════════════════════════════════════

@app.get("/api/candidate/assessments")
def candidate_assessments(userId: str = Query(...)):
    assessments = database.get_assessments_by_candidate(userId)
    user_results = database.get_results_by_user(userId)

    formatted = []
    for a in assessments:
        aid = a.get("assessment_id") or a.get("id")
        has_result = any(r["assessment_id"] == aid for r in user_results)
        retake = userId in (a.get("retake_permissions") or [])
        status = "completed" if has_result and not retake else "upcoming"
        formatted.append({
            "id": aid,
            "title": a["title"],
            "description": a.get("description"),
            "difficulty": a.get("difficulty"),
            "scheduled_for": _serialise(a.get("scheduled_for")),
            "scheduled_from": _serialise(a.get("scheduled_from")),
            "scheduled_to": _serialise(a.get("scheduled_to")),
            "duration_minutes": a.get("duration_minutes"),
            "status": status,
        })
    return {"assessments": formatted}


@app.get("/api/candidate/results")
def candidate_results(userId: str = Query(...)):
    results = database.get_results_by_user(userId)
    formatted = []
    for r in results:
        assessment = database.get_assessment(r["assessment_id"])
        res = r["result"]
        formatted.append({
            "assessment_id": r["assessment_id"],
            "assessment_title": assessment["title"] if assessment else "Unknown Assessment",
            "score": res.get("score", 0),
            "max_score": res.get("max_score", 100),
            "graded_at": res.get("graded_at"),
        })
    return {"results": formatted}


# ════════════════════════════════════════════════════════════
#  EXAMINER ROUTES
# ════════════════════════════════════════════════════════════

@app.get("/api/examiner/assessments")
def examiner_assessments(examinerId: str = Query(...)):
    assessments = database.get_assessments_by_examiner(examinerId)

    total_candidates = len(set(
        cid for a in assessments for cid in (a.get("assigned_to") or [])
    ))

    all_results = database.get_all_results()
    assessment_ids = {a.get("assessment_id") or a.get("id") for a in assessments}
    relevant = [r for r in all_results if r["assessment_id"] in assessment_ids]

    avg_score = 0
    if relevant:
        avg_score = sum(
            (r["result"].get("score", 0) / max(r["result"].get("max_score", 100), 1)) * 100
            for r in relevant
        ) / len(relevant)

    formatted = [{
        "id": a.get("assessment_id") or a.get("id"),
        "title": a["title"],
        "description": a.get("description"),
        "difficulty": a.get("difficulty"),
        "created_at": _serialise(a.get("created_at")),
        "assigned_to": a.get("assigned_to", []),
        "questions_count": len(a.get("questions", [])),
    } for a in assessments]

    return {"assessments": formatted, "totalCandidates": total_candidates, "avgScore": avg_score}


@app.get("/api/examiner/candidates")
def examiner_candidates():
    candidates = database.get_users_by_role("candidate")
    return {"candidates": [
        {"id": c["id"], "name": c["name"], "email": c["email"]}
        for c in candidates
    ]}


@app.get("/api/examiner/assessment/{assessment_id}")
def examiner_assessment_detail(assessment_id: str):
    assessment = database.get_assessment(assessment_id)
    if not assessment:
        raise HTTPException(404, "Assessment not found")

    results = database.get_results(assessment_id)
    sorted_results = sorted(results, key=lambda r: r["result"].get("graded_at", ""))

    user_attempts: dict[str, int] = {}
    formatted = []
    for r in sorted_results:
        user = database.get_user_by_id(r["user_id"])
        retake_granted = r["user_id"] in (assessment.get("retake_permissions") or [])
        user_attempts[r["user_id"]] = user_attempts.get(r["user_id"], 0) + 1
        attempt_num = user_attempts[r["user_id"]]
        formatted.append({
            "user_id": r["user_id"],
            "user_name": user["name"] if user else f"Unknown ({r['user_id'][:8]})",
            "user_email": user["email"] if user else "N/A",
            "score": r["result"].get("score", 0),
            "max_score": r["result"].get("max_score", 100),
            "graded_at": r["result"].get("graded_at"),
            "retake_granted": retake_granted,
            "attempt_number": attempt_num,
            "is_reattempt": attempt_num > 1,
        })

    # serialise assessment datetimes
    safe_assessment = {}
    for k, v in assessment.items():
        safe_assessment[k] = _serialise(v)

    return {"assessment": safe_assessment, "results": formatted}


@app.patch("/api/examiner/assessment/{assessment_id}")
async def examiner_update_assignments(assessment_id: str, request: Request):
    body = await request.json()
    assigned_to = body.get("assigned_to")
    if not isinstance(assigned_to, list):
        raise HTTPException(400, "assigned_to must be an array")

    updated = database.update_assessment(assessment_id, {"assigned_to": assigned_to})
    if not updated:
        raise HTTPException(404, "Assessment not found")

    safe = {k: _serialise(v) for k, v in updated.items()}
    return {"message": "Assignments updated successfully", "assessment": safe}


@app.get("/api/examiner/assessment/{assessment_id}/result/{user_id}")
def examiner_candidate_result(assessment_id: str, user_id: str):
    assessment = database.get_assessment(assessment_id)
    if not assessment:
        raise HTTPException(404, "Assessment not found")

    user = database.get_user_by_id(user_id)
    if not user:
        raise HTTPException(404, "User not found")

    all_results = database.get_results(assessment_id)
    user_results = sorted(
        [r for r in all_results if r["user_id"] == user_id],
        key=lambda r: r.get("timestamp", ""),
    )

    safe_assessment = {k: _serialise(v) for k, v in assessment.items()}
    safe_results = []
    for r in user_results:
        safe_results.append({k: _serialise(v) for k, v in r.items()})

    return {
        "assessment": safe_assessment,
        "user": {"id": user["id"], "name": user["name"], "email": user["email"]},
        "results": safe_results,
    }


@app.post("/api/examiner/assessment/{assessment_id}/retake")
async def grant_retake(assessment_id: str, request: Request):
    body = await request.json()
    candidate_id = body.get("candidate_id")
    examiner_id = body.get("examiner_id")

    if not candidate_id or not examiner_id:
        raise HTTPException(400, "candidate_id and examiner_id are required")

    assessment = database.get_assessment(assessment_id)
    if not assessment:
        raise HTTPException(404, "Assessment not found")

    examiner = database.get_user_by_id(examiner_id)
    if assessment["created_by"] != examiner_id and (not examiner or examiner.get("role") != "admin"):
        raise HTTPException(403, "Only the creator or an admin can grant retake permissions")

    attempts = database.get_user_attempt_count(assessment_id, candidate_id)
    if attempts == 0:
        raise HTTPException(400, "Candidate has not attempted this assessment yet")

    perms = assessment.get("retake_permissions") or []
    if candidate_id in perms:
        return {"message": "Candidate already has retake permission"}

    database.update_assessment(assessment_id, {"retake_permissions": perms + [candidate_id]})
    return {"message": "Retake permission granted successfully",
            "candidate_id": candidate_id, "assessment_id": assessment_id}


@app.delete("/api/examiner/assessment/{assessment_id}/retake")
async def revoke_retake(assessment_id: str, request: Request):
    body = await request.json()
    candidate_id = body.get("candidate_id")
    examiner_id = body.get("examiner_id")

    if not candidate_id or not examiner_id:
        raise HTTPException(400, "candidate_id and examiner_id are required")

    assessment = database.get_assessment(assessment_id)
    if not assessment:
        raise HTTPException(404, "Assessment not found")

    examiner = database.get_user_by_id(examiner_id)
    if assessment["created_by"] != examiner_id and (not examiner or examiner.get("role") != "admin"):
        raise HTTPException(403, "Only the creator or an admin can revoke retake permissions")

    perms = assessment.get("retake_permissions") or []
    database.update_assessment(assessment_id, {
        "retake_permissions": [uid for uid in perms if uid != candidate_id]
    })
    return {"message": "Retake permission revoked successfully",
            "candidate_id": candidate_id, "assessment_id": assessment_id}


# ════════════════════════════════════════════════════════════
#  LEARNING RESOURCES
# ════════════════════════════════════════════════════════════

def _determine_url_type(url: str) -> str:
    patterns = [
        r"(?:youtube\.com/watch\?v=|youtu\.be/)([^&\n?#]+)",
        r"youtube\.com/embed/([^&\n?#]+)",
        r"youtube\.com/v/([^&\n?#]+)",
    ]
    for p in patterns:
        if re.search(p, url):
            return "youtube"
    return "generic"


@app.get("/api/learning")
def get_learning_resources():
    resources = database.get_all_learning_resources()
    safe = [{k: _serialise(v) for k, v in r.items()} for r in resources]
    return {"resources": safe}


@app.post("/api/learning", status_code=201)
async def create_learning_resource(request: Request):
    body = await request.json()
    title = body.get("title")
    description = body.get("description")
    course_url = body.get("course_url")
    image_url = body.get("image_url")
    created_by = body.get("created_by")
    user_role = body.get("user_role")

    if not title or not description or not course_url or not created_by:
        raise HTTPException(400, "Missing required fields")
    if user_role not in ("admin", "examiner"):
        raise HTTPException(403, "Unauthorized")

    url_type = _determine_url_type(course_url)

    # verify creator
    final_creator = created_by
    if not database.get_user_by_id(created_by):
        admins = database.get_users_by_role("admin")
        if admins:
            final_creator = admins[0]["id"]
        else:
            raise HTTPException(500, "User system not initialised")

    resource = database.create_learning_resource({
        "id": _gen_id(),
        "title": title,
        "description": description,
        "course_url": course_url,
        "url_type": url_type,
        "image_url": image_url,
        "created_by": final_creator,
    })
    safe = {k: _serialise(v) for k, v in resource.items()}
    return {"resource": safe}


@app.get("/api/learning/{resource_id}")
def get_learning_resource(resource_id: str):
    resource = database.get_learning_resource(resource_id)
    if not resource:
        raise HTTPException(404, "Learning resource not found")
    safe = {k: _serialise(v) for k, v in resource.items()}
    return {"resource": safe}


@app.put("/api/learning/{resource_id}")
async def update_learning_resource(resource_id: str, request: Request):
    body = await request.json()
    if body.get("user_role") not in ("admin", "examiner"):
        raise HTTPException(403, "Unauthorized")

    updates: dict = {}
    for key in ("title", "description", "image_url"):
        if body.get(key) is not None:
            updates[key] = body[key]
    if body.get("course_url") is not None:
        updates["course_url"] = body["course_url"]
        updates["url_type"] = _determine_url_type(body["course_url"])

    resource = database.update_learning_resource(resource_id, updates)
    if not resource:
        raise HTTPException(404, "Learning resource not found")
    safe = {k: _serialise(v) for k, v in resource.items()}
    return {"resource": safe}


@app.delete("/api/learning/{resource_id}")
def delete_learning_resource(resource_id: str, user_role: str = Query(...)):
    if user_role not in ("admin", "examiner"):
        raise HTTPException(403, "Unauthorized")
    database.delete_learning_resource(resource_id)
    return {"message": "Learning resource deleted successfully"}


@app.get("/api/learning/{resource_id}/analytics")
def learning_analytics(resource_id: str):
    viewers = database.get_resource_viewers(resource_id)
    safe = [{k: _serialise(v) for k, v in v_row.items()} for v_row in viewers]
    return {"viewers": safe}


@app.post("/api/learning/progress", status_code=201)
async def record_learning_progress(request: Request):
    body = await request.json()
    resource_id = body.get("resourceId")
    user_id = body.get("userId")
    if not resource_id or not user_id:
        raise HTTPException(400, "Missing required fields")
    progress = database.record_learning_view(user_id, resource_id)
    safe = {k: _serialise(v) for k, v in progress.items()}
    return {"progress": safe}


# ════════════════════════════════════════════════════════════
#  FILE UPLOAD
# ════════════════════════════════════════════════════════════

@app.post("/api/upload", status_code=201)
async def upload_file(file: UploadFile = File(...)):
    ext = file.filename.rsplit(".", 1)[-1] if file.filename else "bin"
    filename = f"{uuid.uuid4()}.{ext}"
    filepath = os.path.join(UPLOAD_DIR, filename)

    with open(filepath, "wb") as f:
        content = await file.read()
        f.write(content)

    return {"url": f"/uploads/{filename}"}
