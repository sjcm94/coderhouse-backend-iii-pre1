const mongoose = require('mongoose');
const fileMetadata = require('./file-metadata.schema');
const { ORDER_PRIORITY } = require('../constants');

const itemSchema = new mongoose.Schema({
  name: { type: String, required: true, trim: true },
  quantity: { type: Number, required: true, min: 1, validate: Number.isSafeInteger },
}, { _id: false });

const orderSchema = new mongoose.Schema({
  userId: { type: mongoose.Schema.Types.ObjectId, ref: 'User', required: true },
  proofs: { type: [fileMetadata], default: undefined },
  items: { type: [itemSchema], default: [] },
  priority: { type: String, required: true, enum: Object.values(ORDER_PRIORITY) },
});

module.exports = mongoose.model('Order', orderSchema);
