"""PawMatch - Tinder for Pets (DBMS Project 11, Group 11). Flask + MySQL backend.

Run:  pip install -r requirements.txt  &&  python app.py
Uses the same public/ front end and db/*.sql files as the Node version.
"""
import decimal
import datetime
import os
import re
from urllib.parse import urlparse, unquote

import pymysql
import pymysql.cursors
from flask import Flask, jsonify, request, send_from_directory
from flask.json.provider import DefaultJSONProvider

BASE = os.path.dirname(os.path.abspath(__file__))


# ---------------------------------------------------------------- config / db
def db_config():
    url = os.getenv("DATABASE_URL") or os.getenv("MYSQL_URL") or os.getenv("MYSQL_PUBLIC_URL")
    if url:
        u = urlparse(url)
        cfg = dict(host=u.hostname, port=u.port or 3306, user=unquote(u.username or ""),
                   password=unquote(u.password or ""), database=u.path.lstrip("/"))
    else:
        cfg = dict(host=os.getenv("DB_HOST") or os.getenv("MYSQLHOST") or "localhost",
                   port=int(os.getenv("DB_PORT") or os.getenv("MYSQLPORT") or 3306),
                   user=os.getenv("DB_USER") or os.getenv("MYSQLUSER") or "root",
                   password=os.getenv("DB_PASSWORD") or os.getenv("MYSQLPASSWORD") or "",
                   database=os.getenv("DB_NAME") or os.getenv("MYSQLDATABASE") or "pet_adoption")
    if os.getenv("DB_SSL") == "true":
        cfg["ssl"] = {"check_hostname": False}
    return cfg


def connect():
    return pymysql.connect(cursorclass=pymysql.cursors.DictCursor, autocommit=True,
                           charset="utf8mb4", **db_config())


def run_sql_file(conn, name):
    text = open(os.path.join(BASE, "db", name), encoding="utf8").read()
    text = re.sub(r"^\s*--.*$", "", text, flags=re.M)
    with conn.cursor() as cur:
        for stmt in re.split(r";\s*(?:\r?\n|$)", text):
            if stmt.strip():
                cur.execute(stmt)


def setup_database():
    conn = connect()
    try:
        run_sql_file(conn, "schema.sql")
        run_sql_file(conn, "seed.sql")
    finally:
        conn.close()
    print("Database ready: schema created and sample data loaded.")


def tables_exist():
    conn = connect()
    try:
        with conn.cursor() as cur:
            cur.execute("SHOW TABLES LIKE 'pets'")
            return cur.fetchone() is not None
    finally:
        conn.close()


def query(sql, args=None):
    """Run one SELECT and return all rows."""
    conn = connect()
    try:
        with conn.cursor() as cur:
            cur.execute(sql, args)
            return cur.fetchall()
    finally:
        conn.close()


def execute(sql, args=None):
    """Run one INSERT/UPDATE/DELETE. Returns (lastrowid, rowcount)."""
    conn = connect()
    try:
        with conn.cursor() as cur:
            cur.execute(sql, args)
            return cur.lastrowid, cur.rowcount
    finally:
        conn.close()


class Tx:
    """Context manager for a real transaction: commit on success, rollback on any error."""
    def __enter__(self):
        self.conn = connect()
        self.conn.autocommit(False)
        self.cur = self.conn.cursor()
        return self.cur

    def __exit__(self, exc_type, exc, tb):
        try:
            if exc_type:
                self.conn.rollback()
            else:
                self.conn.commit()
        finally:
            self.cur.close()
            self.conn.close()
        return False


# ---------------------------------------------------------------- flask setup
class Provider(DefaultJSONProvider):
    @staticmethod
    def default(o):
        if isinstance(o, decimal.Decimal):
            return str(o)
        if isinstance(o, (datetime.datetime, datetime.date)):
            return str(o)  # '2026-11-19 10:00:00' / '2026-11-19', same shape the front end expects
        if isinstance(o, datetime.timedelta):
            return str(o)
        return DefaultJSONProvider.default(o)


app = Flask(__name__, static_folder="public", static_url_path="")
app.json = Provider(app)
app.json.sort_keys = False


class ApiError(Exception):
    def __init__(self, message, status=400):
        super().__init__(message)
        self.message, self.status = message, status


@app.errorhandler(ApiError)
def on_api_error(e):
    return jsonify(error=e.message), e.status


@app.errorhandler(pymysql.err.IntegrityError)
def on_integrity(e):
    code = e.args[0]
    if code == 1062:
        return jsonify(error="That record already exists."), 409
    if code in (1451, 1452):
        return jsonify(error="This record is linked to other data, so the operation is not allowed."), 409
    return jsonify(error=str(e.args[1])), 400


@app.errorhandler(Exception)
def on_error(e):
    if hasattr(e, "code") and isinstance(getattr(e, "code"), int) and e.code < 500:  # HTTP errors (404 etc.)
        return jsonify(error=getattr(e, "description", str(e))), e.code
    app.logger.exception(e)
    msg = e.args[1] if isinstance(e, pymysql.MySQLError) and len(e.args) > 1 else str(e)
    return jsonify(error=msg), 500


def body():
    return request.get_json(silent=True) or {}


@app.route("/")
def index():
    return send_from_directory(app.static_folder, "index.html")


@app.route("/healthz")
def healthz():
    return "ok"


# ---------------------------------------------------------------- lookups
@app.get("/api/meta")
def meta():
    return jsonify(breeds=query("SELECT * FROM breeds ORDER BY category, breed_name"),
                   shelters=query("SELECT * FROM shelters ORDER BY name"))


# ---------------------------------------------------------------- users (CRUD)
@app.get("/api/users")
def users_list():
    return jsonify(query("SELECT * FROM users ORDER BY full_name"))


@app.post("/api/users")
def users_create():
    b = body()
    if not (b.get("full_name") and b.get("email") and b.get("city")):
        raise ApiError("Name, email and city are required.")
    new_id, _ = execute(
        """INSERT INTO users (full_name, email, phone, city, housing_type, has_garden, preferred_category, preferred_size)
           VALUES (%s,%s,%s,%s,%s,%s,%s,%s)""",
        (b["full_name"], b["email"], b.get("phone") or None, b["city"], b.get("housing_type") or "Apartment",
         bool(b.get("has_garden")), b.get("preferred_category") or None, b.get("preferred_size") or None))
    return jsonify(user_id=new_id), 201


@app.put("/api/users/<int:uid>")
def users_update(uid):
    b = body()
    execute("""UPDATE users SET full_name=%s, email=%s, phone=%s, city=%s, housing_type=%s, has_garden=%s,
               preferred_category=%s, preferred_size=%s WHERE user_id=%s""",
            (b.get("full_name"), b.get("email"), b.get("phone") or None, b.get("city"), b.get("housing_type"),
             bool(b.get("has_garden")), b.get("preferred_category") or None, b.get("preferred_size") or None, uid))
    return jsonify(ok=True)


ADOPTION_BY_USER = """SELECT 1 FROM adoptions ad
    JOIN adoption_applications ap ON ap.application_id = ad.application_id
    JOIN matches m ON m.match_id = ap.match_id JOIN likes l ON l.like_id = m.like_id
    WHERE l.{col} = %s LIMIT 1"""


@app.delete("/api/users/<int:uid>")
def users_delete(uid):
    if query(ADOPTION_BY_USER.format(col="user_id"), (uid,)):
        raise ApiError("This user has completed adoptions and cannot be deleted.", 409)
    execute("DELETE FROM users WHERE user_id=%s", (uid,))
    return jsonify(ok=True)


# ---------------------------------------------------------------- pets (search + CRUD)
@app.get("/api/pets")
def pets_list():
    a = request.args
    where, args = [], []
    for key, col in (("category", "b.category"), ("size", "b.size"), ("status", "p.status"),
                     ("city", "s.city"), ("shelter_id", "p.shelter_id")):
        if a.get(key):
            where.append(f"{col} = %s")
            args.append(a[key])
    if a.get("max_fee"):
        where.append("p.adoption_fee <= %s")
        args.append(a["max_fee"])
    if a.get("q"):
        where.append("(p.name LIKE %s OR b.breed_name LIKE %s OR p.description LIKE %s)")
        args += [f"%{a['q']}%"] * 3
    order = {"fee": "p.adoption_fee ASC", "age": "p.age_months ASC", "new": "p.listed_on DESC"}.get(
        a.get("sort"), "p.listed_on DESC")
    uid = int(a.get("user_id") or 0)
    sql = f"""SELECT p.*, b.category, b.breed_name, b.size, b.energy_level, b.temperament,
                     s.name AS shelter_name, s.city AS shelter_city,
                     (SELECT COUNT(*) FROM likes l WHERE l.pet_id = p.pet_id) AS like_count,
                     (SELECT l.like_id FROM likes l WHERE l.pet_id = p.pet_id AND l.user_id = %s) AS my_like_id
              FROM pets p JOIN breeds b ON b.breed_id = p.breed_id JOIN shelters s ON s.shelter_id = p.shelter_id
              {'WHERE ' + ' AND '.join(where) if where else ''} ORDER BY {order}"""
    return jsonify(query(sql, [uid] + args))


@app.get("/api/pets/<int:pid>")
def pets_get(pid):
    rows = query("""SELECT p.*, b.category, b.breed_name, b.size, b.energy_level, b.temperament, b.avg_lifespan_years,
                           s.name AS shelter_name, s.city AS shelter_city, s.phone AS shelter_phone, s.email AS shelter_email
                    FROM pets p JOIN breeds b ON b.breed_id = p.breed_id JOIN shelters s ON s.shelter_id = p.shelter_id
                    WHERE p.pet_id = %s""", (pid,))
    if not rows:
        raise ApiError("Pet not found.", 404)
    pet = rows[0]
    pet["medical"] = query("SELECT * FROM medical_records WHERE pet_id=%s ORDER BY record_date DESC", (pid,))
    return jsonify(pet)


def pet_values(b):
    return (b.get("name"), b.get("breed_id"), b.get("shelter_id"), b.get("gender"), b.get("age_months"),
            b.get("color") or None, b.get("description") or None, bool(b.get("vaccinated")),
            bool(b.get("neutered")), b.get("adoption_fee") or 0, b.get("status") or "Available")


@app.post("/api/pets")
def pets_create():
    b = body()
    if not (b.get("name") and b.get("breed_id") and b.get("shelter_id") and b.get("gender")) \
            or b.get("age_months") in (None, ""):
        raise ApiError("Name, breed, shelter, gender and age are required.")
    new_id, _ = execute(
        """INSERT INTO pets (name, breed_id, shelter_id, gender, age_months, color, description,
                             vaccinated, neutered, adoption_fee, status)
           VALUES (%s,%s,%s,%s,%s,%s,%s,%s,%s,%s,%s)""", pet_values(b))
    return jsonify(pet_id=new_id), 201


@app.put("/api/pets/<int:pid>")
def pets_update(pid):
    execute("""UPDATE pets SET name=%s, breed_id=%s, shelter_id=%s, gender=%s, age_months=%s, color=%s,
               description=%s, vaccinated=%s, neutered=%s, adoption_fee=%s, status=%s WHERE pet_id=%s""",
            pet_values(body()) + (pid,))
    return jsonify(ok=True)


@app.delete("/api/pets/<int:pid>")
def pets_delete(pid):
    if query(ADOPTION_BY_USER.format(col="pet_id"), (pid,)):
        raise ApiError("This pet has an adoption record and cannot be deleted.", 409)
    execute("DELETE FROM pets WHERE pet_id=%s", (pid,))
    return jsonify(ok=True)


@app.post("/api/pets/<int:pid>/medical")
def medical_create(pid):
    b = body()
    if not (b.get("record_date") and b.get("record_type") and b.get("description")):
        raise ApiError("Date, type and description are required.")
    execute("""INSERT INTO medical_records (pet_id, record_date, record_type, description, vet_name, cost)
               VALUES (%s,%s,%s,%s,%s,%s)""",
            (pid, b["record_date"], b["record_type"], b["description"], b.get("vet_name") or None, b.get("cost") or 0))
    return jsonify(ok=True), 201


@app.delete("/api/medical/<int:rid>")
def medical_delete(rid):
    execute("DELETE FROM medical_records WHERE record_id=%s", (rid,))
    return jsonify(ok=True)


# ---------------------------------------------------------------- likes
@app.post("/api/likes")
def likes_create():
    b = body()
    rows = query("SELECT status FROM pets WHERE pet_id=%s", (b.get("pet_id"),))
    if not rows:
        raise ApiError("Pet not found.", 404)
    if rows[0]["status"] == "Adopted":
        raise ApiError("This pet has already been adopted.", 409)
    new_id, _ = execute("INSERT INTO likes (user_id, pet_id) VALUES (%s,%s)", (b.get("user_id"), b["pet_id"]))
    return jsonify(like_id=new_id), 201


@app.delete("/api/likes/<int:lid>")
def likes_delete(lid):
    execute("DELETE FROM likes WHERE like_id=%s", (lid,))
    return jsonify(ok=True)


@app.get("/api/users/<int:uid>/journey")
def journey(uid):
    return jsonify(query("""
        SELECT l.like_id, l.liked_at, p.pet_id, p.name AS pet_name, p.status AS pet_status, p.adoption_fee,
               b.breed_name, b.category, s.name AS shelter_name,
               m.match_id, m.status AS match_status, m.interest_message, m.shelter_reply,
               ap.application_id, ap.status AS application_status, ap.reviewer_notes,
               ad.adoption_id, ad.adoption_date, r.review_id, r.rating
        FROM likes l
        JOIN pets p ON p.pet_id = l.pet_id
        JOIN breeds b ON b.breed_id = p.breed_id
        JOIN shelters s ON s.shelter_id = p.shelter_id
        LEFT JOIN matches m ON m.like_id = l.like_id
        LEFT JOIN adoption_applications ap ON ap.match_id = m.match_id
        LEFT JOIN adoptions ad ON ad.application_id = ap.application_id
        LEFT JOIN reviews r ON r.adoption_id = ad.adoption_id
        WHERE l.user_id = %s ORDER BY l.liked_at DESC""", (uid,)))


# ---------------------------------------------------------------- matches
@app.post("/api/matches")
def matches_create():
    b = body()
    new_id, _ = execute("INSERT INTO matches (like_id, interest_message) VALUES (%s,%s)",
                        (b.get("like_id"), b.get("interest_message") or None))
    return jsonify(match_id=new_id), 201


@app.put("/api/matches/<int:mid>/respond")
def matches_respond(mid):
    b = body()
    if b.get("status") not in ("Matched", "Declined"):
        raise ApiError("Status must be Matched or Declined.")
    execute("UPDATE matches SET status=%s, shelter_reply=%s, responded_at=NOW() WHERE match_id=%s",
            (b["status"], b.get("shelter_reply") or None, mid))
    return jsonify(ok=True)


# ---------------------------------------------------------------- applications
@app.post("/api/applications")
def applications_create():
    b = body()
    if not b.get("reason"):
        raise ApiError("Please tell the shelter why you would be a good adopter.")
    rows = query("SELECT status FROM matches WHERE match_id=%s", (b.get("match_id"),))
    if not rows or rows[0]["status"] != "Matched":
        raise ApiError("You can only apply after the shelter has accepted your interest (status: Matched).", 409)
    new_id, _ = execute("INSERT INTO adoption_applications (match_id, reason) VALUES (%s,%s)",
                        (b["match_id"], b["reason"]))
    return jsonify(application_id=new_id), 201


@app.put("/api/applications/<int:aid>/withdraw")
def applications_withdraw(aid):
    execute("""UPDATE adoption_applications SET status='Withdrawn'
               WHERE application_id=%s AND status IN ('Submitted','Under Review')""", (aid,))
    return jsonify(ok=True)


@app.put("/api/applications/<int:aid>/review")
def applications_review(aid):
    b = body()
    status = b.get("status")
    if status not in ("Under Review", "Approved", "Rejected"):
        raise ApiError("Invalid status.")
    with Tx() as cur:
        cur.execute("""UPDATE adoption_applications SET status=%s, reviewer_notes=%s, reviewed_at=NOW()
                       WHERE application_id=%s""", (status, b.get("reviewer_notes") or None, aid))
        cur.execute("""SELECT l.pet_id FROM adoption_applications ap
                       JOIN matches m ON m.match_id = ap.match_id JOIN likes l ON l.like_id = m.like_id
                       WHERE ap.application_id = %s""", (aid,))
        row = cur.fetchone()
        if status == "Approved" and row:
            cur.execute("UPDATE pets SET status='Pending' WHERE pet_id=%s AND status='Available'", (row["pet_id"],))
    return jsonify(ok=True)


# ---------------------------------------------------------------- TRANSACTION: complete an adoption
@app.post("/api/adoptions")
def adoptions_create():
    b = body()
    aid = b.get("application_id")
    with Tx() as cur:
        cur.execute("""SELECT ap.status, l.pet_id, p.status AS pet_status, p.adoption_fee
                       FROM adoption_applications ap
                       JOIN matches m ON m.match_id = ap.match_id
                       JOIN likes l ON l.like_id = m.like_id
                       JOIN pets p ON p.pet_id = l.pet_id
                       WHERE ap.application_id = %s FOR UPDATE""", (aid,))
        row = cur.fetchone()
        if not row:
            raise ApiError("Application not found.", 404)
        if row["status"] != "Approved":
            raise ApiError("Only approved applications can be completed.", 409)
        if row["pet_status"] == "Adopted":
            raise ApiError("This pet has already been adopted.", 409)
        fee = row["adoption_fee"] if b.get("fee_paid") in (None, "") else b["fee_paid"]
        cur.execute("""INSERT INTO adoptions (application_id, adoption_date, fee_paid, followup_date)
                       VALUES (%s, CURDATE(), %s, DATE_ADD(CURDATE(), INTERVAL 30 DAY))""", (aid, fee))
        cur.execute("UPDATE pets SET status='Adopted' WHERE pet_id=%s", (row["pet_id"],))
        cur.execute("""UPDATE adoption_applications SET status='Rejected', reviewed_at=NOW(),
                              reviewer_notes='Pet was adopted by another applicant'
                       WHERE status IN ('Submitted','Under Review','Approved') AND application_id <> %s
                         AND match_id IN (SELECT m.match_id FROM matches m
                                          JOIN likes l ON l.like_id = m.like_id WHERE l.pet_id = %s)""",
                    (aid, row["pet_id"]))
        cur.execute("""UPDATE matches SET status='Declined', responded_at=NOW(),
                              shelter_reply='Pet was adopted by another applicant'
                       WHERE status='Pending' AND like_id IN (SELECT like_id FROM likes WHERE pet_id=%s)""",
                    (row["pet_id"],))
    return jsonify(ok=True), 201


@app.post("/api/reviews")
def reviews_create():
    b = body()
    try:
        rating = int(b.get("rating"))
    except (TypeError, ValueError):
        rating = 0
    if not 1 <= rating <= 5:
        raise ApiError("Rating must be 1 to 5.")
    execute("INSERT INTO reviews (adoption_id, rating, comment) VALUES (%s,%s,%s)",
            (b.get("adoption_id"), rating, b.get("comment") or None))
    return jsonify(ok=True), 201


# ---------------------------------------------------------------- shelter desk
@app.get("/api/desk/<int:sid>")
def desk(sid):
    return jsonify(query("""
        SELECT m.match_id, m.status AS match_status, m.interest_message, m.shelter_reply, m.created_at,
               u.full_name AS user_name, u.city AS user_city, u.housing_type, u.has_garden,
               p.pet_id, p.name AS pet_name, p.status AS pet_status,
               ap.application_id, ap.status AS application_status, ap.reason, ap.reviewer_notes
        FROM matches m JOIN likes l ON l.like_id = m.like_id JOIN users u ON u.user_id = l.user_id
        JOIN pets p ON p.pet_id = l.pet_id LEFT JOIN adoption_applications ap ON ap.match_id = m.match_id
        WHERE p.shelter_id = %s ORDER BY (m.status = 'Pending') DESC, m.created_at DESC""", (sid,)))


# ---------------------------------------------------------------- reports
@app.get("/api/reports")
def reports():
    totals = query("""SELECT (SELECT COUNT(*) FROM pets) pets,
                             (SELECT COUNT(*) FROM pets WHERE status='Available') available,
                             (SELECT COUNT(*) FROM users) users, (SELECT COUNT(*) FROM likes) likes,
                             (SELECT COUNT(*) FROM matches WHERE status='Matched') matches,
                             (SELECT COUNT(*) FROM adoption_applications) applications,
                             (SELECT COUNT(*) FROM adoptions) adoptions,
                             (SELECT COALESCE(SUM(fee_paid),0) FROM adoptions) fees_collected""")[0]
    return jsonify(
        totals=totals,
        byCategory=query("""SELECT b.category, COUNT(*) AS pets, SUM(p.status='Adopted') AS adopted
                            FROM pets p JOIN breeds b ON b.breed_id = p.breed_id
                            GROUP BY b.category ORDER BY pets DESC"""),
        topLiked=query("""SELECT p.name, b.breed_name, COUNT(l.like_id) AS likes
                          FROM pets p JOIN breeds b ON b.breed_id = p.breed_id JOIN likes l ON l.pet_id = p.pet_id
                          GROUP BY p.pet_id, p.name, b.breed_name ORDER BY likes DESC, p.name LIMIT 5"""),
        shelters=query("""SELECT s.name, COUNT(p.pet_id) AS pets, SUM(p.status='Adopted') AS adopted
                          FROM shelters s LEFT JOIN pets p ON p.shelter_id = s.shelter_id
                          GROUP BY s.shelter_id, s.name ORDER BY pets DESC"""),
        statusBreakdown=query("SELECT status, COUNT(*) AS total FROM pets GROUP BY status"))


# ---------------------------------------------------------------- SQL lab (reads db/queries.sql)
def load_lab_queries():
    text = open(os.path.join(BASE, "db", "queries.sql"), encoding="utf8").read()
    text = text.split("-- TRANSACTION DEMO")[0]
    out = []
    for block in re.split(r"\n\s*\n", text.strip()):
        lines = block.strip().splitlines()
        if not lines or not lines[0].startswith("-- "):
            continue
        sql = "\n".join(lines[1:]).strip().rstrip(";")
        out.append({"id": len(out), "title": lines[0][3:], "sql": sql,
                    "write": bool(re.match(r"(?i)\s*(UPDATE|DELETE|INSERT)", sql))})
    return out


LAB = load_lab_queries()


@app.get("/api/sqllab")
def lab_list():
    return jsonify(LAB)


@app.post("/api/sqllab/<int:qid>")
def lab_run(qid):
    if not 0 <= qid < len(LAB):
        raise ApiError("Unknown query.", 404)
    q = LAB[qid]
    if not q["write"]:
        return jsonify(rows=query(q["sql"]))
    # Data-changing demos run inside a transaction that is always rolled back.
    conn = connect()
    try:
        conn.autocommit(False)
        with conn.cursor() as cur:
            cur.execute(q["sql"])
            affected = cur.rowcount
        conn.rollback()
    finally:
        conn.close()
    return jsonify(rows=[{"affected_rows": affected,
                          "note": "Executed inside a transaction and rolled back, so the data is unchanged."}])


# ---------------------------------------------------------------- start
def bootstrap():
    """On first start (no tables yet) create the schema and load the sample data."""
    if not tables_exist():
        print("No tables found, creating schema and loading sample data...")
        setup_database()


if "setup" not in os.sys.argv:
    bootstrap()  # also runs under gunicorn, which imports this module

if __name__ == "__main__":
    if "setup" in os.sys.argv:
        setup_database()
    else:
        port = int(os.getenv("PORT", 3000))
        print(f"PawMatch running on http://localhost:{port}")
        app.run(host="0.0.0.0", port=port)
