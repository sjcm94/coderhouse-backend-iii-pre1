const mongoose = require('mongoose');
const User = require('../models/user.model');
const Shipment = require('../models/shipment.model');
const { logger } = require('../config/logger');

async function connect(uri, options) {
  await mongoose.connect(uri, options);
  // Esperamos los índices únicos antes de aceptar altas.
  await Promise.all([User.init(), Shipment.init()]);
  logger.info('Conexión a MongoDB establecida');
}

function disconnect() {
  return mongoose.disconnect();
}

async function ping() {
  if (mongoose.connection.readyState !== 1) return false;
  try {
    const result = await mongoose.connection.db.command({ ping: 1 }, { timeoutMS: 1500 });
    return result.ok === 1;
  } catch {
    return false;
  }
}

module.exports = { connect, disconnect, ping };
