# PawMatch – Tinder for Pets (DBMS Project 11, Group 11)

Pet matching and adoption system. **Node.js + Express + MySQL**, plain HTML/CSS/JS front end.

## Run locally
1. Install Node 18+ and MySQL 8+.
2. Create an empty database and (optionally) a user:
   ```sql
   CREATE DATABASE pet_adoption;
   ```
3. Configure the connection (environment variables; defaults shown):
   `DB_HOST=localhost  DB_PORT=3306  DB_USER=root  DB_PASSWORD=  DB_NAME=pet_adoption`
4. `npm install` then `npm start` and open http://localhost:3000.
   On first start the app creates all tables and loads the sample data automatically.
   To rebuild the database from scratch at any time: `npm run setup`.

## Deploy online (free-tier friendly): Railway
1. Push this folder to a GitHub repository.
2. Railway → **New Project → Deploy from GitHub repo** (pick the repo).
3. In the same project: **+ New → Database → MySQL**.
4. Open your web service → **Variables** → add a reference variable
   `MYSQL_URL` = `${{MySQL.MYSQL_URL}}` (the app reads `MYSQL_URL` or `DATABASE_URL` automatically).
5. Service → **Settings → Networking → Generate Domain**. Open the link.
   First boot creates the tables and sample data by itself.

### Alternative: Render (web service) + Aiven/PlanetScale-style MySQL
Build command `npm install`, start command `npm start`. Add `DATABASE_URL=mysql://user:pass@host:port/dbname`
(and `DB_SSL=true` if the database requires SSL).

## Project layout
| Path | Purpose |
|---|---|
| `db/schema.sql` | CREATE TABLE script (10 tables, PK/FK/UNIQUE/CHECK constraints) |
| `db/seed.sql` | Realistic sample data |
| `db/queries.js` / `db/queries.sql` | The 22 required SQL queries + the transaction demo |
| `server.js` | REST API (all SQL lives here) |
| `public/` | The website (Discover, Browse, My journey, Shelter desk, Manage, Reports, SQL lab) |

## Tables and why each exists
| Table | Purpose |
|---|---|
| `users` | Adopters and their living situation/preferences |
| `shelters` | Shelters and individual owners who list pets |
| `breeds` | Breed, category (Dog/Cat/…), size, energy, temperament, lifespan |
| `pets` | Each animal listed; FK to breed and shelter; status |
| `medical_records` | Vaccinations, surgeries, treatments per pet (1 pet : many records) |
| `likes` | User ↔ pet swipe-right (M:N between users and pets, UNIQUE(user, pet)) |
| `matches` | Expression of interest on a like plus the shelter's reply (1:1 with a like) |
| `adoption_applications` | Application made from an accepted match (1:1 with a match) |
| `adoptions` | Completed adoption of an approved application (1:1) |
| `reviews` | Review of a completed adoption (1:1) |

### Relationships
- shelters 1—N pets, breeds 1—N pets, pets 1—N medical_records
- users M—N pets through `likes`
- likes 1—1 matches 1—1 adoption_applications 1—1 adoptions 1—1 reviews (the adoption pipeline)

```mermaid
erDiagram
  users ||--o{ likes : makes
  pets  ||--o{ likes : receives
  shelters ||--o{ pets : lists
  breeds ||--o{ pets : "classified as"
  pets ||--o{ medical_records : has
  likes ||--o| matches : "becomes"
  matches ||--o| adoption_applications : "leads to"
  adoption_applications ||--o| adoptions : "completes as"
  adoptions ||--o| reviews : "gets"
```

## Normalization (3NF)
- **1NF:** every column is atomic; no repeating groups (multiple medical records, likes etc. are rows in their own tables).
- **2NF:** all tables have a single-column surrogate key, so there are no partial dependencies. For `likes` the natural key (user_id, pet_id) is kept as UNIQUE.
- **3NF:** no transitive dependencies. Examples of what was deliberately *not* stored:
  - `breed_name`, `size`, `category` live only in `breeds` (pet_id → breed_id → breed attributes).
  - `matches`, `adoption_applications` and `adoptions` do **not** repeat user_id or pet_id; they are reachable through
    `like_id` (applications → match → like → user, pet). This removes update anomalies.
  - Shelter details live only in `shelters`.
- Key functional dependencies: `pet_id → name, breed_id, shelter_id, …`; `breed_id → category, breed_name, size, …`;
  `like_id → user_id, pet_id, liked_at`; `match_id → like_id, status, …`; `application_id → match_id, status, …`;
  `adoption_id → application_id, adoption_date, fee_paid`.
- Deliberate design note for the viva: `pets.status` is a controlled state field that the transaction below keeps in sync with
  the adoption pipeline.

## ER diagram in MySQL Workbench (required for submission)
Run `db/schema.sql` on a local MySQL, then Workbench → **Database → Reverse Engineer…** → pick the `pet_adoption` schema → finish.
Arrange the tables and **File → Export → Export as PNG/PDF**.

## Transaction demonstrated
`POST /api/adoptions` ("Complete adoption" on the Shelter desk). In one transaction it: locks the application row, inserts the adoption,
sets the pet to *Adopted*, rejects every other open application for that pet, and declines pending matches. Any failure rolls everything back.
The same steps are written in plain SQL at the end of `db/queries.sql`.

## Notes
- Sign-in is a simple "Signed in as" picker (no passwords) because the project's focus is the database. Add authentication only if your instructor asks.

## Python (Flask) version: `app.py`
`app.py` is a drop-in replacement for `server.js` (same API, same `public/` front end, same `db/*.sql` files).
```bash
pip install -r requirements.txt
# set DB_HOST / DB_USER / DB_PASSWORD / DB_NAME (or MYSQL_URL / DATABASE_URL), then:
python app.py            # http://localhost:3000 (creates tables + sample data on first run)
python app.py setup      # rebuild the database from scratch
```
Production / Railway / Render: the included `Procfile` runs `gunicorn app:app`.
(Use either the Node or the Python backend, not both.)
