// Creates tables and loads sample data. Usage: npm run setup
const fs = require('fs');
const path = require('path');
const mysql = require('mysql2/promise');
const { config } = require('./connection');

async function runFile(conn, file) {
  const sql = fs.readFileSync(path.join(__dirname, file), 'utf8')
    .replace(/^\s*--.*$/gm, '');
  const statements = sql.split(/;\s*(?:\r?\n|$)/).map(s => s.trim()).filter(Boolean);
  for (const s of statements) await conn.query(s);
}

async function setup() {
  const cfg = config();
  const conn = await mysql.createConnection({ ...cfg, multipleStatements: false });
  await runFile(conn, 'schema.sql');
  await runFile(conn, 'seed.sql');
  await conn.end();
  console.log('Database ready: schema created and sample data loaded.');
}

async function tablesExist() {
  const pool = require('./connection');
  const [rows] = await pool.query("SHOW TABLES LIKE 'pets'");
  return rows.length > 0;
}

module.exports = { setup, tablesExist };
if (require.main === module) setup().catch(e => { console.error(e); process.exit(1); });
