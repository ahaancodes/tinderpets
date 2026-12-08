const express = require('express');
const path = require('path');
const pool = require('./db/connection');
const { setup, tablesExist } = require('./db/setup');
const queries = require('./db/queries');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

const wrap = fn => (req, res) => fn(req, res).catch(err => {
  console.error(err);
  const dup = err.code === 'ER_DUP_ENTRY';
  const fk = err.code === 'ER_ROW_IS_REFERENCED_2' || err.code === 'ER_NO_REFERENCED_ROW_2';
  const status = dup ? 409 : fk ? 409 : err.status || 500;
  const msg = dup ? 'That record already exists.'
    : fk ? 'This record is linked to other data, so the operation is not allowed.'
    : err.status ? err.message : (err.sqlMessage || err.message);
  res.status(status).json({ error: msg });
});
const bad = (msg, status = 400) => Object.assign(new Error(msg), { status });

// ---------- Lookups ----------
app.get('/api/meta', wrap(async (req, res) => {
  const [breeds] = await pool.query('SELECT * FROM breeds ORDER BY category, breed_name');
  const [shelters] = await pool.query('SELECT * FROM shelters ORDER BY name');
  res.json({ breeds, shelters });
}));

// ---------- Users (full CRUD) ----------
app.get('/api/users', wrap(async (req, res) => {
  const [rows] = await pool.query('SELECT * FROM users ORDER BY full_name');
  res.json(rows);
}));
app.post('/api/users', wrap(async (req, res) => {
  const b = req.body;
  if (!b.full_name || !b.email || !b.city) throw bad('Name, email and city are required.');
  const [r] = await pool.query(
    `INSERT INTO users (full_name, email, phone, city, housing_type, has_garden, preferred_category, preferred_size)
     VALUES (?,?,?,?,?,?,?,?)`,
    [b.full_name, b.email, b.phone || null, b.city, b.housing_type || 'Apartment', !!b.has_garden,
     b.preferred_category || null, b.preferred_size || null]);
  res.status(201).json({ user_id: r.insertId });
}));
app.put('/api/users/:id', wrap(async (req, res) => {
  const b = req.body;
  await pool.query(
    `UPDATE users SET full_name=?, email=?, phone=?, city=?, housing_type=?, has_garden=?, preferred_category=?, preferred_size=? WHERE user_id=?`,
    [b.full_name, b.email, b.phone || null, b.city, b.housing_type, !!b.has_garden,
     b.preferred_category || null, b.preferred_size || null, req.params.id]);
  res.json({ ok: true });
}));
app.delete('/api/users/:id', wrap(async (req, res) => {
  const [adopted] = await pool.query(
    `SELECT 1 FROM adoptions ad JOIN adoption_applications ap ON ap.application_id=ad.application_id
     JOIN matches m ON m.match_id=ap.match_id JOIN likes l ON l.like_id=m.like_id WHERE l.user_id=? LIMIT 1`, [req.params.id]);
  if (adopted.length) throw bad('This user has completed adoptions and cannot be deleted.', 409);
  await pool.query('DELETE FROM users WHERE user_id=?', [req.params.id]);
  res.json({ ok: true });
}));

// ---------- Pets (search + CRUD) ----------
app.get('/api/pets', wrap(async (req, res) => {
  const { category, size, status, city, q, max_fee, shelter_id, user_id, sort } = req.query;
  const where = []; const args = [];
  if (category) { where.push('b.category = ?'); args.push(category); }
  if (size) { where.push('b.size = ?'); args.push(size); }
  if (status) { where.push('p.status = ?'); args.push(status); }
  if (city) { where.push('s.city = ?'); args.push(city); }
  if (shelter_id) { where.push('p.shelter_id = ?'); args.push(shelter_id); }
  if (max_fee) { where.push('p.adoption_fee <= ?'); args.push(max_fee); }
  if (q) { where.push('(p.name LIKE ? OR b.breed_name LIKE ? OR p.description LIKE ?)'); args.push(`%${q}%`, `%${q}%`, `%${q}%`); }
  const order = { fee: 'p.adoption_fee ASC', age: 'p.age_months ASC', new: 'p.listed_on DESC' }[sort] || 'p.listed_on DESC';
  const uid = Number(user_id) || 0;
  const [rows] = await pool.query(
    `SELECT p.*, b.category, b.breed_name, b.size, b.energy_level, b.temperament, s.name AS shelter_name, s.city AS shelter_city,
            (SELECT COUNT(*) FROM likes l WHERE l.pet_id = p.pet_id) AS like_count,
            (SELECT l.like_id FROM likes l WHERE l.pet_id = p.pet_id AND l.user_id = ?) AS my_like_id
     FROM pets p JOIN breeds b ON b.breed_id = p.breed_id JOIN shelters s ON s.shelter_id = p.shelter_id
     ${where.length ? 'WHERE ' + where.join(' AND ') : ''} ORDER BY ${order}`, [uid, ...args]);
  res.json(rows);
}));
app.get('/api/pets/:id', wrap(async (req, res) => {
  const [[pet]] = await pool.query(
    `SELECT p.*, b.category, b.breed_name, b.size, b.energy_level, b.temperament, b.avg_lifespan_years,
            s.name AS shelter_name, s.city AS shelter_city, s.phone AS shelter_phone, s.email AS shelter_email
     FROM pets p JOIN breeds b ON b.breed_id=p.breed_id JOIN shelters s ON s.shelter_id=p.shelter_id WHERE p.pet_id=?`, [req.params.id]);
  if (!pet) throw bad('Pet not found.', 404);
  const [medical] = await pool.query('SELECT * FROM medical_records WHERE pet_id=? ORDER BY record_date DESC', [req.params.id]);
  res.json({ ...pet, medical });
}));
const petFields = b => [b.name, b.breed_id, b.shelter_id, b.gender, b.age_months, b.color || null, b.description || null,
  !!b.vaccinated, !!b.neutered, b.adoption_fee || 0, b.status || 'Available'];
app.post('/api/pets', wrap(async (req, res) => {
  const b = req.body;
  if (!b.name || !b.breed_id || !b.shelter_id || !b.gender || b.age_months === undefined || b.age_months === '') throw bad('Name, breed, shelter, gender and age are required.');
  const [r] = await pool.query(
    `INSERT INTO pets (name, breed_id, shelter_id, gender, age_months, color, description, vaccinated, neutered, adoption_fee, status)
     VALUES (?,?,?,?,?,?,?,?,?,?,?)`, petFields(b));
  res.status(201).json({ pet_id: r.insertId });
}));
app.put('/api/pets/:id', wrap(async (req, res) => {
  await pool.query(
    `UPDATE pets SET name=?, breed_id=?, shelter_id=?, gender=?, age_months=?, color=?, description=?, vaccinated=?, neutered=?, adoption_fee=?, status=? WHERE pet_id=?`,
    [...petFields(req.body), req.params.id]);
  res.json({ ok: true });
}));
app.delete('/api/pets/:id', wrap(async (req, res) => {
  const [a] = await pool.query(
    `SELECT 1 FROM adoptions ad JOIN adoption_applications ap ON ap.application_id=ad.application_id
     JOIN matches m ON m.match_id=ap.match_id JOIN likes l ON l.like_id=m.like_id WHERE l.pet_id=? LIMIT 1`, [req.params.id]);
  if (a.length) throw bad('This pet has an adoption record and cannot be deleted.', 409);
  await pool.query('DELETE FROM pets WHERE pet_id=?', [req.params.id]);
  res.json({ ok: true });
}));
app.post('/api/pets/:id/medical', wrap(async (req, res) => {
  const b = req.body;
  if (!b.record_date || !b.record_type || !b.description) throw bad('Date, type and description are required.');
  await pool.query(
    'INSERT INTO medical_records (pet_id, record_date, record_type, description, vet_name, cost) VALUES (?,?,?,?,?,?)',
    [req.params.id, b.record_date, b.record_type, b.description, b.vet_name || null, b.cost || 0]);
  res.status(201).json({ ok: true });
}));
app.delete('/api/medical/:id', wrap(async (req, res) => {
  await pool.query('DELETE FROM medical_records WHERE record_id=?', [req.params.id]);
  res.json({ ok: true });
}));

// ---------- Likes ----------
app.post('/api/likes', wrap(async (req, res) => {
  const { user_id, pet_id } = req.body;
  const [[pet]] = await pool.query('SELECT status FROM pets WHERE pet_id=?', [pet_id]);
  if (!pet) throw bad('Pet not found.', 404);
  if (pet.status === 'Adopted') throw bad('This pet has already been adopted.', 409);
  const [r] = await pool.query('INSERT INTO likes (user_id, pet_id) VALUES (?,?)', [user_id, pet_id]);
  res.status(201).json({ like_id: r.insertId });
}));
app.delete('/api/likes/:id', wrap(async (req, res) => {
  await pool.query('DELETE FROM likes WHERE like_id=?', [req.params.id]);
  res.json({ ok: true });
}));

// My likes + match + application + adoption status in one go (4-table LEFT JOIN chain)
app.get('/api/users/:id/journey', wrap(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT l.like_id, l.liked_at, p.pet_id, p.name AS pet_name, p.status AS pet_status, p.adoption_fee,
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
     WHERE l.user_id = ? ORDER BY l.liked_at DESC`, [req.params.id]);
  res.json(rows);
}));

// ---------- Matches (expression of interest + shelter reply) ----------
app.post('/api/matches', wrap(async (req, res) => {
  const { like_id, interest_message } = req.body;
  const [r] = await pool.query('INSERT INTO matches (like_id, interest_message) VALUES (?,?)', [like_id, interest_message || null]);
  res.status(201).json({ match_id: r.insertId });
}));
app.put('/api/matches/:id/respond', wrap(async (req, res) => {
  const { status, shelter_reply } = req.body;
  if (!['Matched', 'Declined'].includes(status)) throw bad('Status must be Matched or Declined.');
  await pool.query('UPDATE matches SET status=?, shelter_reply=?, responded_at=NOW() WHERE match_id=?', [status, shelter_reply || null, req.params.id]);
  res.json({ ok: true });
}));

// ---------- Applications ----------
app.post('/api/applications', wrap(async (req, res) => {
  const { match_id, reason } = req.body;
  if (!reason) throw bad('Please tell the shelter why you would be a good adopter.');
  const [[m]] = await pool.query('SELECT status FROM matches WHERE match_id=?', [match_id]);
  if (!m || m.status !== 'Matched') throw bad('You can only apply after the shelter has accepted your interest (status: Matched).', 409);
  const [r] = await pool.query('INSERT INTO adoption_applications (match_id, reason) VALUES (?,?)', [match_id, reason]);
  res.status(201).json({ application_id: r.insertId });
}));
app.put('/api/applications/:id/withdraw', wrap(async (req, res) => {
  await pool.query("UPDATE adoption_applications SET status='Withdrawn' WHERE application_id=? AND status IN ('Submitted','Under Review')", [req.params.id]);
  res.json({ ok: true });
}));
app.put('/api/applications/:id/review', wrap(async (req, res) => {
  const { status, reviewer_notes } = req.body;
  if (!['Under Review', 'Approved', 'Rejected'].includes(status)) throw bad('Invalid status.');
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    await conn.query('UPDATE adoption_applications SET status=?, reviewer_notes=?, reviewed_at=NOW() WHERE application_id=?', [status, reviewer_notes || null, req.params.id]);
    const [[row]] = await conn.query(
      `SELECT l.pet_id FROM adoption_applications ap JOIN matches m ON m.match_id=ap.match_id JOIN likes l ON l.like_id=m.like_id WHERE ap.application_id=?`, [req.params.id]);
    if (status === 'Approved') await conn.query("UPDATE pets SET status='Pending' WHERE pet_id=? AND status='Available'", [row.pet_id]);
    await conn.commit();
    res.json({ ok: true });
  } catch (e) { await conn.rollback(); throw e; } finally { conn.release(); }
}));

// ---------- TRANSACTION: complete an adoption ----------
// Four changes that must succeed or fail together.
app.post('/api/adoptions', wrap(async (req, res) => {
  const { application_id, fee_paid } = req.body;
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [[app_]] = await conn.query(
      `SELECT ap.status, l.pet_id, p.status AS pet_status, p.adoption_fee
       FROM adoption_applications ap JOIN matches m ON m.match_id=ap.match_id JOIN likes l ON l.like_id=m.like_id JOIN pets p ON p.pet_id=l.pet_id
       WHERE ap.application_id=? FOR UPDATE`, [application_id]);
    if (!app_) throw bad('Application not found.', 404);
    if (app_.status !== 'Approved') throw bad('Only approved applications can be completed.', 409);
    if (app_.pet_status === 'Adopted') throw bad('This pet has already been adopted.', 409);
    const fee = fee_paid === undefined || fee_paid === '' ? app_.adoption_fee : fee_paid;
    await conn.query('INSERT INTO adoptions (application_id, adoption_date, fee_paid, followup_date) VALUES (?, CURDATE(), ?, DATE_ADD(CURDATE(), INTERVAL 30 DAY))', [application_id, fee]);
    await conn.query("UPDATE pets SET status='Adopted' WHERE pet_id=?", [app_.pet_id]);
    await conn.query(
      `UPDATE adoption_applications SET status='Rejected', reviewed_at=NOW(), reviewer_notes='Pet was adopted by another applicant'
       WHERE status IN ('Submitted','Under Review','Approved') AND application_id <> ?
         AND match_id IN (SELECT m.match_id FROM matches m JOIN likes l ON l.like_id=m.like_id WHERE l.pet_id=?)`, [application_id, app_.pet_id]);
    await conn.query(
      `UPDATE matches SET status='Declined', responded_at=NOW(), shelter_reply='Pet was adopted by another applicant'
       WHERE status='Pending' AND like_id IN (SELECT like_id FROM likes WHERE pet_id=?)`, [app_.pet_id]);
    await conn.commit();
    res.status(201).json({ ok: true });
  } catch (e) { await conn.rollback(); throw e; } finally { conn.release(); }
}));

app.post('/api/reviews', wrap(async (req, res) => {
  const { adoption_id, rating, comment } = req.body;
  if (!(rating >= 1 && rating <= 5)) throw bad('Rating must be 1 to 5.');
  await pool.query('INSERT INTO reviews (adoption_id, rating, comment) VALUES (?,?,?)', [adoption_id, rating, comment || null]);
  res.status(201).json({ ok: true });
}));

// ---------- Shelter desk ----------
app.get('/api/desk/:shelterId', wrap(async (req, res) => {
  const [rows] = await pool.query(
    `SELECT m.match_id, m.status AS match_status, m.interest_message, m.shelter_reply, m.created_at,
            u.full_name AS user_name, u.city AS user_city, u.housing_type, u.has_garden,
            p.pet_id, p.name AS pet_name, p.status AS pet_status,
            ap.application_id, ap.status AS application_status, ap.reason, ap.reviewer_notes
     FROM matches m JOIN likes l ON l.like_id=m.like_id JOIN users u ON u.user_id=l.user_id
     JOIN pets p ON p.pet_id=l.pet_id LEFT JOIN adoption_applications ap ON ap.match_id=m.match_id
     LEFT JOIN adoptions ad ON ad.application_id=ap.application_id
     WHERE p.shelter_id=? ORDER BY (m.status='Pending') DESC, m.created_at DESC`, [req.params.shelterId]);
  res.json(rows);
}));

// ---------- Reports ----------
app.get('/api/reports', wrap(async (req, res) => {
  const one = async sql => (await pool.query(sql))[0];
  const [[totals]] = await pool.query(
    `SELECT (SELECT COUNT(*) FROM pets) pets, (SELECT COUNT(*) FROM pets WHERE status='Available') available,
            (SELECT COUNT(*) FROM users) users, (SELECT COUNT(*) FROM likes) likes,
            (SELECT COUNT(*) FROM matches WHERE status='Matched') matches,
            (SELECT COUNT(*) FROM adoption_applications) applications, (SELECT COUNT(*) FROM adoptions) adoptions,
            (SELECT COALESCE(SUM(fee_paid),0) FROM adoptions) fees_collected`);
  res.json({
    totals,
    byCategory: await one(`SELECT b.category, COUNT(*) AS pets, SUM(p.status='Adopted') AS adopted FROM pets p JOIN breeds b ON b.breed_id=p.breed_id GROUP BY b.category ORDER BY pets DESC`),
    topLiked: await one(`SELECT p.name, b.breed_name, COUNT(l.like_id) AS likes FROM pets p JOIN breeds b ON b.breed_id=p.breed_id JOIN likes l ON l.pet_id=p.pet_id GROUP BY p.pet_id, p.name, b.breed_name ORDER BY likes DESC, p.name LIMIT 5`),
    shelters: await one(`SELECT s.name, COUNT(p.pet_id) AS pets, SUM(p.status='Adopted') AS adopted FROM shelters s LEFT JOIN pets p ON p.shelter_id=s.shelter_id GROUP BY s.shelter_id, s.name ORDER BY pets DESC`),
    statusBreakdown: await one(`SELECT status, COUNT(*) AS total FROM pets GROUP BY status`),
  });
}));

// ---------- SQL Lab: run the 22 project queries ----------
app.get('/api/sqllab', (req, res) => res.json(queries.map((q, i) => ({ id: i, title: q.title, sql: q.sql, write: !!q.write }))));
app.post('/api/sqllab/:id', wrap(async (req, res) => {
  const q = queries[Number(req.params.id)];
  if (!q) throw bad('Unknown query.', 404);
  if (!q.write) { const [rows] = await pool.query(q.sql); return res.json({ rows }); }
  // Data-changing demos run inside a transaction that is rolled back, so sample data is never lost.
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const [r] = await conn.query(q.sql);
    await conn.rollback();
    res.json({ rows: [{ affected_rows: r.affectedRows, note: 'Executed inside a transaction and rolled back, so the data is unchanged.' }] });
  } catch (e) { await conn.rollback(); throw e; } finally { conn.release(); }
}));

app.get('/healthz', (req, res) => res.send('ok'));

const port = process.env.PORT || 3000;
(async () => {
  try {
    if (!(await tablesExist())) { console.log('No tables found, creating schema and loading sample data...'); await setup(); }
  } catch (e) { console.error('Database connection failed:', e.message); process.exit(1); }
  app.listen(port, () => console.log(`PawMatch running on http://localhost:${port}`));
})();
