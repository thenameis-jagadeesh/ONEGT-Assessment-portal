"""
Database helper – mirrors every function from the original lib/db.ts
All queries use parameterised statements (%s placeholders).
"""
from __future__ import annotations
import json
import uuid
from datetime import datetime, timezone
from typing import Any

import psycopg2.extras
from database import get_conn, put_conn

# ──────────────────── helpers ────────────────────
psycopg2.extras.register_uuid()


def _now_iso() -> str:
    return datetime.now(timezone.utc).isoformat()


def _gen_id() -> str:
    return str(uuid.uuid4())


def _parse_json(val: Any) -> Any:
    if isinstance(val, str):
        return json.loads(val)
    return val


# ──────────────────── User Management ────────────────────

def create_user(user: dict) -> dict:
    conn = get_conn()
    try:
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute(
                """INSERT INTO users
                   (id, name, email, password, role, created_at,
                    is_first_login, assigned_assessments, created_assessments)
                   VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s) RETURNING *""",
                (
                    user["id"], user["name"], user["email"], user["password"],
                    user["role"], user.get("created_at", _now_iso()),
                    user.get("is_first_login", True),
                    user.get("assigned_assessments"),
                    user.get("created_assessments"),
                ),
            )
            row = cur.fetchone()
        conn.commit()
        return dict(row)
    finally:
        put_conn(conn)


def get_user_by_email(email: str) -> dict | None:
    conn = get_conn()
    try:
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute("SELECT * FROM users WHERE email = %s", (email,))
            row = cur.fetchone()
        return dict(row) if row else None
    finally:
        put_conn(conn)


def get_user_by_id(uid: str) -> dict | None:
    conn = get_conn()
    try:
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute("SELECT * FROM users WHERE id = %s", (uid,))
            row = cur.fetchone()
        return dict(row) if row else None
    finally:
        put_conn(conn)


def get_all_users() -> list[dict]:
    conn = get_conn()
    try:
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute("SELECT * FROM users")
            return [dict(r) for r in cur.fetchall()]
    finally:
        put_conn(conn)


def get_users_by_role(role: str) -> list[dict]:
    conn = get_conn()
    try:
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute("SELECT * FROM users WHERE role = %s", (role,))
            return [dict(r) for r in cur.fetchall()]
    finally:
        put_conn(conn)


def update_user(uid: str, updates: dict) -> dict | None:
    if not updates:
        return None
    fields = list(updates.keys())
    values = list(updates.values())
    set_clause = ", ".join(f"{f} = %s" for f in fields)
    conn = get_conn()
    try:
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute(
                f"UPDATE users SET {set_clause} WHERE id = %s RETURNING *",
                (*values, uid),
            )
            row = cur.fetchone()
        conn.commit()
        return dict(row) if row else None
    finally:
        put_conn(conn)


def delete_user(uid: str) -> bool:
    conn = get_conn()
    try:
        with conn.cursor() as cur:
            cur.execute(
                "UPDATE assessments SET assigned_to = array_remove(assigned_to, %s) "
                "WHERE %s = ANY(assigned_to)",
                (uid, uid),
            )
            cur.execute("DELETE FROM users WHERE id = %s", (uid,))
        conn.commit()
        return True
    finally:
        put_conn(conn)


# ──────────────────── Assessment Management ────────────────────

def save_assessment(a: dict) -> None:
    conn = get_conn()
    try:
        with conn.cursor() as cur:
            cur.execute(
                """INSERT INTO assessments
                   (assessment_id, title, description, difficulty, questions,
                    created_by, created_at, scheduled_for, scheduled_from,
                    scheduled_to, duration_minutes, assigned_to, retake_permissions)
                   VALUES (%s,%s,%s,%s,%s::jsonb,%s,%s,%s,%s,%s,%s,%s,%s)""",
                (
                    a["assessment_id"], a["title"],
                    a.get("description"), a.get("difficulty"),
                    json.dumps(a["questions"]),
                    a["created_by"], a.get("created_at", _now_iso()),
                    a.get("scheduled_for"), a.get("scheduled_from"),
                    a.get("scheduled_to"), a.get("duration_minutes"),
                    a.get("assigned_to", []),
                    a.get("retake_permissions", []),
                ),
            )
        conn.commit()
    finally:
        put_conn(conn)


def _normalise_questions(questions: Any) -> list:
    qs = _parse_json(questions)
    if not isinstance(qs, list):
        return []
    for q in qs:
        if q.get("correctAnswer") and not q.get("correct_option_id"):
            q["correct_option_id"] = q["correctAnswer"]
        if isinstance(q.get("options"), list) and q["options"] and isinstance(q["options"][0], str):
            q["options"] = [{"id": o, "text": o} for o in q["options"]]
        if not q.get("correct_option_id") and isinstance(q.get("options"), list) and q["options"]:
            q["correct_option_id"] = q["options"][0]["id"] if isinstance(q["options"][0], dict) else q["options"][0]
    return qs


def get_assessment(aid: str) -> dict | None:
    conn = get_conn()
    try:
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute("SELECT * FROM assessments WHERE assessment_id = %s", (aid,))
            row = cur.fetchone()
        if not row:
            return None
        d = dict(row)
        d["questions"] = _normalise_questions(d["questions"])
        return d
    finally:
        put_conn(conn)


def get_all_assessments() -> list[dict]:
    conn = get_conn()
    try:
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute("SELECT * FROM assessments ORDER BY created_at DESC")
            rows = cur.fetchall()
        out = []
        for r in rows:
            d = dict(r)
            d["questions"] = _parse_json(d["questions"])
            out.append(d)
        return out
    finally:
        put_conn(conn)


def get_assessments_by_candidate(candidate_id: str) -> list[dict]:
    conn = get_conn()
    try:
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute(
                "SELECT * FROM assessments WHERE %s = ANY(assigned_to) ORDER BY created_at DESC",
                (candidate_id,),
            )
            rows = cur.fetchall()
        return [{**dict(r), "questions": _parse_json(r["questions"])} for r in rows]
    finally:
        put_conn(conn)


def get_assessments_by_examiner(examiner_id: str) -> list[dict]:
    conn = get_conn()
    try:
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute("SELECT id FROM users WHERE role = %s", ("admin",))
            admin_ids = [r["id"] for r in cur.fetchall()]
            ids = [examiner_id] + admin_ids
            cur.execute(
                "SELECT * FROM assessments WHERE created_by = ANY(%s) ORDER BY created_at DESC",
                (ids,),
            )
            rows = cur.fetchall()
        return [{**dict(r), "questions": _parse_json(r["questions"])} for r in rows]
    finally:
        put_conn(conn)


def update_assessment(aid: str, updates: dict) -> dict | None:
    if not updates:
        return None
    fields = list(updates.keys())
    values = list(updates.values())
    parts = []
    for i, f in enumerate(fields):
        if f == "questions":
            values[i] = json.dumps(values[i])
            parts.append(f"{f} = %s::jsonb")
        else:
            parts.append(f"{f} = %s")
    set_clause = ", ".join(parts)
    conn = get_conn()
    try:
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute(
                f"UPDATE assessments SET {set_clause} WHERE assessment_id = %s RETURNING *",
                (*values, aid),
            )
            row = cur.fetchone()
        conn.commit()
        if not row:
            return None
        d = dict(row)
        d["questions"] = _parse_json(d["questions"])
        return d
    finally:
        put_conn(conn)


def delete_assessment(aid: str) -> bool:
    conn = get_conn()
    try:
        with conn.cursor() as cur:
            cur.execute("DELETE FROM assessments WHERE assessment_id = %s", (aid,))
        conn.commit()
        return True
    finally:
        put_conn(conn)


# ──────────────────── Results Management ────────────────────

def save_result(result: dict) -> None:
    conn = get_conn()
    try:
        with conn.cursor() as cur:
            # Check for placeholder
            cur.execute(
                "SELECT id FROM results WHERE assessment_id = %s AND user_id = %s "
                "AND (result->>'total_questions')::int = 0",
                (result["assessment_id"], result["user_id"]),
            )
            placeholder = cur.fetchone()
            if placeholder:
                cur.execute(
                    "UPDATE results SET result = %s::jsonb, timestamp = %s WHERE id = %s",
                    (json.dumps(result), _now_iso(), placeholder[0]),
                )
            else:
                cur.execute(
                    "INSERT INTO results (assessment_id, user_id, result, timestamp) "
                    "VALUES (%s, %s, %s::jsonb, %s)",
                    (result["assessment_id"], result["user_id"],
                     json.dumps(result), _now_iso()),
                )
        conn.commit()
    finally:
        put_conn(conn)


def get_results(assessment_id: str) -> list[dict]:
    conn = get_conn()
    try:
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute(
                "SELECT * FROM results WHERE assessment_id = %s ORDER BY timestamp DESC",
                (assessment_id,),
            )
            rows = cur.fetchall()
        return [{**dict(r), "result": _parse_json(r["result"])} for r in rows]
    finally:
        put_conn(conn)


def get_results_by_user(user_id: str) -> list[dict]:
    conn = get_conn()
    try:
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute(
                "SELECT * FROM results WHERE user_id = %s ORDER BY timestamp DESC",
                (user_id,),
            )
            rows = cur.fetchall()
        return [{**dict(r), "result": _parse_json(r["result"])} for r in rows]
    finally:
        put_conn(conn)


def get_all_results() -> list[dict]:
    conn = get_conn()
    try:
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute("SELECT * FROM results ORDER BY timestamp DESC")
            rows = cur.fetchall()
        return [{**dict(r), "result": _parse_json(r["result"])} for r in rows]
    finally:
        put_conn(conn)


def get_user_attempt_count(assessment_id: str, user_id: str) -> int:
    conn = get_conn()
    try:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT COUNT(*) FROM results "
                "WHERE assessment_id = %s AND user_id = %s "
                "AND (result->>'total_questions')::int > 0",
                (assessment_id, user_id),
            )
            return cur.fetchone()[0]
    finally:
        put_conn(conn)


def mark_assessment_started(assessment_id: str, user_id: str) -> None:
    conn = get_conn()
    try:
        with conn.cursor() as cur:
            cur.execute(
                "SELECT id FROM results WHERE assessment_id = %s AND user_id = %s",
                (assessment_id, user_id),
            )
            if cur.fetchone():
                return
            placeholder = {
                "assessment_id": assessment_id,
                "user_id": user_id,
                "score": 0, "max_score": 100,
                "total_questions": 0, "correct_count": 0,
                "detailed": [],
                "analytics": {
                    "time_taken_seconds": 0,
                    "accuracy_percent": 0,
                    "avg_time_per_question_seconds": 0,
                },
                "graded_at": _now_iso(),
            }
            cur.execute(
                "INSERT INTO results (assessment_id, user_id, result, timestamp) "
                "VALUES (%s, %s, %s::jsonb, %s)",
                (assessment_id, user_id, json.dumps(placeholder), _now_iso()),
            )
        conn.commit()
    finally:
        put_conn(conn)


# ──────────────────── Learning Resources ────────────────────

def create_learning_resource(resource: dict) -> dict:
    now = _now_iso()
    conn = get_conn()
    try:
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute(
                """INSERT INTO learning_resources
                   (id, title, description, course_url, url_type, image_url,
                    created_by, created_at, updated_at)
                   VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s) RETURNING *""",
                (
                    resource["id"], resource["title"], resource["description"],
                    resource["course_url"], resource["url_type"],
                    resource.get("image_url"), resource["created_by"], now, now,
                ),
            )
            row = cur.fetchone()
        conn.commit()
        return dict(row)
    finally:
        put_conn(conn)


def get_all_learning_resources() -> list[dict]:
    conn = get_conn()
    try:
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute("SELECT * FROM learning_resources ORDER BY created_at DESC")
            return [dict(r) for r in cur.fetchall()]
    finally:
        put_conn(conn)


def get_learning_resource(rid: str) -> dict | None:
    conn = get_conn()
    try:
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute("SELECT * FROM learning_resources WHERE id = %s", (rid,))
            row = cur.fetchone()
        return dict(row) if row else None
    finally:
        put_conn(conn)


def update_learning_resource(rid: str, updates: dict) -> dict | None:
    if not updates:
        return None
    updates["updated_at"] = _now_iso()
    fields = list(updates.keys())
    values = list(updates.values())
    set_clause = ", ".join(f"{f} = %s" for f in fields)
    conn = get_conn()
    try:
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute(
                f"UPDATE learning_resources SET {set_clause} WHERE id = %s RETURNING *",
                (*values, rid),
            )
            row = cur.fetchone()
        conn.commit()
        return dict(row) if row else None
    finally:
        put_conn(conn)


def delete_learning_resource(rid: str) -> bool:
    conn = get_conn()
    try:
        with conn.cursor() as cur:
            cur.execute("DELETE FROM learning_resources WHERE id = %s", (rid,))
        conn.commit()
        return True
    finally:
        put_conn(conn)


def record_learning_view(user_id: str, resource_id: str) -> dict:
    conn = get_conn()
    try:
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute(
                """INSERT INTO learning_progress (id, user_id, resource_id, viewed_at, updated_at)
                   VALUES (%s, %s, %s, NOW(), NOW())
                   ON CONFLICT (user_id, resource_id) DO UPDATE SET updated_at = NOW()
                   RETURNING *""",
                (_gen_id(), user_id, resource_id),
            )
            row = cur.fetchone()
        conn.commit()
        return dict(row)
    finally:
        put_conn(conn)


def get_resource_viewers(resource_id: str) -> list[dict]:
    conn = get_conn()
    try:
        with conn.cursor(cursor_factory=psycopg2.extras.RealDictCursor) as cur:
            cur.execute(
                """SELECT u.name, lp.viewed_at
                   FROM learning_progress lp
                   JOIN users u ON lp.user_id = u.id
                   WHERE lp.resource_id = %s
                   ORDER BY lp.viewed_at DESC""",
                (resource_id,),
            )
            return [dict(r) for r in cur.fetchall()]
    finally:
        put_conn(conn)
