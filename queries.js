// 22 demonstration queries for the DBMS project (grouped by the requirement they show).
module.exports = [
  // ---- Basic SELECT, WHERE, ORDER BY, DISTINCT ----
  { title: 'Q1. All available pets, newest listing first (SELECT, WHERE, ORDER BY)',
    sql: `SELECT pet_id, name, gender, age_months, adoption_fee, listed_on
FROM pets
WHERE status = 'Available'
ORDER BY listed_on DESC` },
  { title: 'Q2. Cities that have registered users (DISTINCT)',
    sql: `SELECT DISTINCT city FROM users ORDER BY city` },
  { title: 'Q3. Vaccinated and neutered pets under 3,000 (multiple WHERE conditions)',
    sql: `SELECT name, age_months, adoption_fee
FROM pets
WHERE vaccinated = TRUE AND neutered = TRUE AND adoption_fee < 3000
ORDER BY adoption_fee` },
  { title: 'Q4. Pets whose name starts with C or B (LIKE / IN)',
    sql: `SELECT pet_id, name, status FROM pets
WHERE name LIKE 'C%' OR name LIKE 'B%'
ORDER BY name` },

  // ---- Joins ----
  { title: 'Q5. Pet with breed and shelter details (INNER JOIN, 3 tables)',
    sql: `SELECT p.name AS pet, b.category, b.breed_name, s.name AS shelter, s.city
FROM pets p
INNER JOIN breeds b ON b.breed_id = p.breed_id
INNER JOIN shelters s ON s.shelter_id = p.shelter_id
ORDER BY s.city, p.name` },
  { title: 'Q6. Every shelter with its pet count, including shelters with none (LEFT JOIN)',
    sql: `SELECT s.name AS shelter, COUNT(p.pet_id) AS total_pets
FROM shelters s
LEFT JOIN pets p ON p.shelter_id = s.shelter_id
GROUP BY s.shelter_id, s.name
ORDER BY total_pets DESC` },
  { title: 'Q7. Which user liked which pet (INNER JOIN users, likes, pets)',
    sql: `SELECT u.full_name AS user, p.name AS pet, l.liked_at
FROM likes l
JOIN users u ON u.user_id = l.user_id
JOIN pets p  ON p.pet_id = l.pet_id
ORDER BY l.liked_at DESC
LIMIT 15` },
  { title: 'Q8. Successful matches with user, pet and shelter (4-table JOIN)',
    sql: `SELECT u.full_name AS user, p.name AS pet, s.name AS shelter, m.status, m.created_at
FROM matches m
JOIN likes l ON l.like_id = m.like_id
JOIN users u ON u.user_id = l.user_id
JOIN pets p  ON p.pet_id = l.pet_id
JOIN shelters s ON s.shelter_id = p.shelter_id
WHERE m.status = 'Matched'
ORDER BY m.created_at` },
  { title: 'Q9. Pets that nobody has liked yet (LEFT JOIN ... IS NULL)',
    sql: `SELECT p.pet_id, p.name, p.status
FROM pets p
LEFT JOIN likes l ON l.pet_id = p.pet_id
WHERE l.like_id IS NULL
ORDER BY p.name` },

  // ---- Aggregates, GROUP BY, HAVING ----
  { title: 'Q10. Number of pets, average age and fee per category (COUNT, AVG, GROUP BY)',
    sql: `SELECT b.category, COUNT(*) AS pets, ROUND(AVG(p.age_months),1) AS avg_age_months,
       ROUND(AVG(p.adoption_fee),0) AS avg_fee
FROM pets p JOIN breeds b ON b.breed_id = p.breed_id
GROUP BY b.category
ORDER BY pets DESC` },
  { title: 'Q11. Most popular pets: pets with 2 or more likes (GROUP BY, HAVING)',
    sql: `SELECT p.name, COUNT(l.like_id) AS total_likes
FROM pets p JOIN likes l ON l.pet_id = p.pet_id
GROUP BY p.pet_id, p.name
HAVING COUNT(l.like_id) >= 2
ORDER BY total_likes DESC` },
  { title: 'Q12. Cheapest and costliest pet, and total fee value (MIN, MAX, SUM)',
    sql: `SELECT MIN(adoption_fee) AS min_fee, MAX(adoption_fee) AS max_fee,
       SUM(adoption_fee) AS total_fee_value, COUNT(*) AS pets
FROM pets WHERE status <> 'Adopted'` },
  { title: 'Q13. Total medical expense per pet (SUM, GROUP BY, HAVING)',
    sql: `SELECT p.name, COUNT(*) AS records, SUM(mr.cost) AS total_cost
FROM medical_records mr JOIN pets p ON p.pet_id = mr.pet_id
GROUP BY p.pet_id, p.name
HAVING SUM(mr.cost) > 1000
ORDER BY total_cost DESC` },
  { title: 'Q14. Average review rating per shelter (multi-table JOIN, AVG)',
    sql: `SELECT s.name AS shelter, COUNT(r.review_id) AS reviews, ROUND(AVG(r.rating),2) AS avg_rating
FROM reviews r
JOIN adoptions ad ON ad.adoption_id = r.adoption_id
JOIN adoption_applications ap ON ap.application_id = ad.application_id
JOIN matches m ON m.match_id = ap.match_id
JOIN likes l ON l.like_id = m.like_id
JOIN pets p ON p.pet_id = l.pet_id
JOIN shelters s ON s.shelter_id = p.shelter_id
GROUP BY s.shelter_id, s.name` },

  // ---- Subqueries ----
  { title: 'Q15. Pets costing more than the average adoption fee (scalar subquery)',
    sql: `SELECT name, adoption_fee FROM pets
WHERE adoption_fee > (SELECT AVG(adoption_fee) FROM pets)
ORDER BY adoption_fee DESC` },
  { title: 'Q16. Users who have at least one approved application (IN subquery)',
    sql: `SELECT full_name, city FROM users
WHERE user_id IN (
  SELECT l.user_id FROM adoption_applications ap
  JOIN matches m ON m.match_id = ap.match_id
  JOIN likes l ON l.like_id = m.like_id
  WHERE ap.status = 'Approved')` },
  { title: 'Q17. Users who have never submitted an adoption application (NOT EXISTS)',
    sql: `SELECT u.full_name, u.city FROM users u
WHERE NOT EXISTS (
  SELECT 1 FROM likes l
  JOIN matches m ON m.like_id = l.like_id
  JOIN adoption_applications ap ON ap.match_id = m.match_id
  WHERE l.user_id = u.user_id)
ORDER BY u.full_name` },
  { title: 'Q18. Recommendation: available pets matching each user\'s preferred category and size (JOIN on preferences)',
    sql: `SELECT u.full_name AS user, p.name AS pet, b.breed_name, p.adoption_fee
FROM users u
JOIN breeds b ON b.category = u.preferred_category AND b.size = u.preferred_size
JOIN pets p ON p.breed_id = b.breed_id AND p.status = 'Available'
WHERE u.user_id <= 4
ORDER BY u.full_name, p.name` },

  // ---- Reports using several tables ----
  { title: 'Q19. Adoption history with adopter, pet and fee paid (full chain of 6 tables)',
    sql: `SELECT u.full_name AS adopter, p.name AS pet, ad.adoption_date, ad.fee_paid, r.rating
FROM adoptions ad
JOIN adoption_applications ap ON ap.application_id = ad.application_id
JOIN matches m ON m.match_id = ap.match_id
JOIN likes l ON l.like_id = m.like_id
JOIN users u ON u.user_id = l.user_id
JOIN pets p ON p.pet_id = l.pet_id
LEFT JOIN reviews r ON r.adoption_id = ad.adoption_id
ORDER BY ad.adoption_date` },
  { title: 'Q20. Conversion funnel: likes → matches → applications → adoptions (aggregate subqueries)',
    sql: `SELECT (SELECT COUNT(*) FROM likes) AS likes,
       (SELECT COUNT(*) FROM matches WHERE status='Matched') AS matches,
       (SELECT COUNT(*) FROM adoption_applications) AS applications,
       (SELECT COUNT(*) FROM adoptions) AS adoptions` },

  // ---- Data modification (run inside a rolled-back transaction in the SQL Lab page) ----
  { title: 'Q21. UPDATE: mark Pending pet "Rocky" as Available again',
    sql: `UPDATE pets SET status = 'Available' WHERE name = 'Rocky' AND status = 'Pending'`, write: true },
  { title: 'Q22. DELETE: remove declined matches older than 2026-09-01',
    sql: `DELETE FROM matches WHERE status = 'Declined' AND created_at < '2026-09-01'`, write: true },
];
