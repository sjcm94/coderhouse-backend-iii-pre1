const swaggerUi = require('swagger-ui-express');
const specification = require('../config/swagger');
const { swaggerEnabled } = require('../config');
const { notFound } = require('../middlewares/error.middleware');

function enabled(req, res, next) {
  if (!swaggerEnabled) return notFound(req, res, next);
  next();
}

function openapi(req, res) {
  res.json(specification);
}

const ui = swaggerUi.setup(specification, { swaggerOptions: { validatorUrl: null } });

module.exports = { enabled, openapi, ui, assets: swaggerUi.serve };
