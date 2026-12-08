// Writes db/queries.sql from queries.js so the submission has a plain SQL file.
const fs = require('fs'); const path = require('path');
const q = require('./queries');
const out = q.map(x => `-- ${x.title}\n${x.sql};\n`).join('\n') + `
-- TRANSACTION DEMO: complete an adoption (all steps succeed together or not at all)
START TRANSACTION;
INSERT INTO adoptions (application_id, adoption_date, fee_paid) VALUES (2, CURDATE(), 4000);
UPDATE pets SET status = 'Adopted' WHERE pet_id = 4;
UPDATE adoption_applications SET status = 'Rejected', reviewed_at = NOW(),
       reviewer_notes = 'Pet has been adopted by another applicant'
 WHERE status IN ('Submitted','Under Review')
   AND match_id IN (SELECT m.match_id FROM matches m JOIN likes l ON l.like_id = m.like_id WHERE l.pet_id = 4);
COMMIT;
-- Use ROLLBACK instead of COMMIT to undo the whole thing.
`;
fs.writeFileSync(path.join(__dirname, 'queries.sql'), out);
console.log('Wrote db/queries.sql');
