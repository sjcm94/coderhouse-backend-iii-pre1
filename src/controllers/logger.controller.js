const service = require('../services/logger.service');

function testLogger(req, res) {
  res.json(service.testLogger());
}

module.exports = { testLogger };
