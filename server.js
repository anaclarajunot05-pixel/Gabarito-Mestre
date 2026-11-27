require('dotenv').config();

const fs = require('fs');
const path = require('path');

const PORT = Number(process.env.PORT) || 3000;
const HOST = process.env.HOST || '192.168.0.83';



const DB_PATH = path.resolve(process.cwd(), process.env.DB_PATH || './database/gabarito_mestre.db');
const SCHEMA_PATH = path.resolve(process.cwd(), process.env.DB_SCHEMA_PATH || './database/schema.sql');
const SEED_PATH = path.resolve(process.cwd(), process.env.DB_SEED_PATH || './database/seed.sql');

// Garante que o diretório do arquivo SQLite exista antes de abrir/criar o banco
fs.mkdirSync(path.dirname(DB_PATH), { recursive: true });

// Importa app e conexão SQLite após preparar o diretório do banco
const app = require('./src/app');
const db = require('./src/config/db');

function inicializarBanco() {
  if (!fs.existsSync(SCHEMA_PATH)) {
    throw new Error(`Arquivo schema.sql não encontrado em: ${SCHEMA_PATH}`);
  }

  const schemaSql = fs.readFileSync(SCHEMA_PATH, 'utf8');
  db.exec(schemaSql);

  // Executa o seed apenas se RUN_SEED=true for passado no ambiente
  if (process.env.RUN_SEED === 'true' && fs.existsSync(SEED_PATH)) {
    const seedSql = fs.readFileSync(SEED_PATH, 'utf8');
    db.exec(seedSql);
    console.log('[DB] Seed inicial executado com sucesso.');
  }
}

try {
  inicializarBanco();

  const server = app.listen(PORT, () => {
    console.log(`[Gabarito-Mestre] Servidor rodando em http://localhost:${PORT}`);
    console.log(`[Gabarito-Mestre] Banco SQLite em: ${DB_PATH}`);
  });

  function encerrarServidor(sinal) {
    console.log(`\n[Gabarito-Mestre] Recebido ${sinal}. Encerrando servidor...`);
    server.close(() => {
      try {
        if (typeof db.close === 'function') {
          db.close();
        }
      } catch (err) {
        console.error('[DB] Erro ao fechar conexão SQLite:', err.message);
      }
      process.exit(0);
    });
  }

  process.on('SIGINT', () => encerrarServidor('SIGINT'));
  process.on('SIGTERM', () => encerrarServidor('SIGTERM'));
} catch (error) {
  console.error('[Falha na inicialização]:', error.message);
  process.exit(1);
}