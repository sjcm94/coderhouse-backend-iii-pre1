const AppError = require('../errors/app.error');
const { nodeEnv } = require('../config');
const { logger } = require('../config/logger');

function testLogger() {
  if (nodeEnv === 'production') throw new AppError('ROUTE_NOT_FOUND');
  const levels = Object.keys(logger.levels).reverse();
  for (const level of levels) logger.log(level, 'Prueba del logger | ' + level);
  return { message: 'Prueba del logger registrada.', niveles: levels };
}

module.exports = { testLogger };
