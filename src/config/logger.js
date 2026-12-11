const path = require('node:path');
const winston = require('winston');
const { nodeEnv, logLevel } = require('./index');

const levels = { fatal: 0, error: 1, warning: 2, info: 3, http: 4, debug: 5 };

function file(name, level) {
  return new winston.transports.File({
    filename: path.join(__dirname, '../../logs', name),
    level, maxsize: 1024 * 1024, maxFiles: 3, tailable: true,
  });
}

const transports = [file('error.log', 'error'), file('combined.log', logLevel)];
if (nodeEnv === 'development') {
  transports.push(new winston.transports.Console({ level: logLevel, stderrLevels: ['error', 'fatal'] }));
}

const logger = winston.createLogger({
  levels, level: logLevel, transports,
  format: winston.format.combine(winston.format.timestamp(), winston.format.json()),
});

logger.on('error', () => {
  if (nodeEnv === 'development') process.stderr.write('Winston no pudo escribir los logs.\n');
});

module.exports = { logger };
