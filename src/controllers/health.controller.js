const healthService = require('../services/health.service');

async function getHealth(req, res) {
  res.set('Cache-Control', 'no-store').json(await healthService.getHealth());
}

module.exports = { getHealth };
