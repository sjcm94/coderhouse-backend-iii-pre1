const { Router } = require('express');
const controller = require('../controllers/shipment.controller');
const { deliveryProofUpload } = require('../config/upload.config');

const router = Router();

router.get('/', controller.getAll);
router.post('/', controller.create);
router.get('/tracking/:code', controller.track);
router.get('/:id', controller.getById);
router.patch('/:id', controller.update);
router.delete('/:id', controller.remove);
router.post('/:id/proofs', deliveryProofUpload, controller.uploadFile);

module.exports = router;
