const { Router } = require('express');
const orderController = require('../controllers/order.controller');

const { deliveryProofUpload } = require('../config/upload.config');
const router = Router();

router.get('/', orderController.getAll);
router.post('/', orderController.create);
router.get('/:id', orderController.getById);

router.post('/:id/proofs', deliveryProofUpload, orderController.uploadFile);

module.exports = router;
