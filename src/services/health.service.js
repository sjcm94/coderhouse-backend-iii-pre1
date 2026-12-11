const database = require('../repositories/database');
const { nodeEnv } = require('../config');
const AppError = require('../errors/app.error');

async function getHealth() {
  if (!await database.ping()) throw new AppError('DATABASE_UNAVAILABLE');
  return {
    status: 'ok',
    environment: nodeEnv,
    uptime: Math.floor(process.uptime()),
    timestamp: new Date().toISOString(),
  };
}

module.exports = { getHealth };
