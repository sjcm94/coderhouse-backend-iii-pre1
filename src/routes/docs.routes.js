const { Router } = require('express');
const docs = require('../controllers/docs.controller');

const router = Router();
router.use(docs.enabled);
router.get('/openapi.json', docs.openapi);
router.use(docs.assets);
router.get('/', docs.ui);

module.exports = router;
