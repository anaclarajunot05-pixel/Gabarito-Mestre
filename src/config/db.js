const path = require('path');
const Database = require('better-sqlite3');

const dbPath = path.resolve(process.cwd(), process.env.DB_PATH || './database/gabarito_mestre.db');

const db = new Database(dbPath);

// Obrigatório no SQLite para fazer valer as chaves estrangeiras e ON DELETE CASCADE/RESTRICT
db.pragma('foreign_keys = ON');
db.pragma('journal_mode = WAL');

module.exports = db;