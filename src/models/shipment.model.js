const mongoose = require('mongoose');
const fileMetadata = require('./file-metadata.schema');
const { SHIPMENT_STATUS } = require('../constants');

const statusValues = Object.values(SHIPMENT_STATUS);
const event = new mongoose.Schema({
  status: { type: String, required: true, enum: statusValues },
  at: { type: Date, required: true },
}, { _id: false });

// El envío y la entrega son dos vistas del mismo recorrido.
const shipmentSchema = new mongoose.Schema({
  orderId: { type: mongoose.Schema.Types.ObjectId, ref: 'Order', required: true, unique: true },
  trackingCode: { type: String, required: true, unique: true, match: /^SN-[A-F0-9]{24}$/ },
  origin: { type: String, trim: true, required: true, maxlength: 180 },
  destination: { type: String, trim: true, required: true, maxlength: 180 },
  status: { type: String, required: true, enum: statusValues },
  driverId: {
    type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null,
    required() { return this.status !== SHIPMENT_STATUS.PENDING; },
  },
  history: { type: [event], required: true },
  proofs: { type: [fileMetadata], default: undefined },
});

shipmentSchema.index({ status: 1, _id: 1 });

module.exports = mongoose.model('Shipment', shipmentSchema);
