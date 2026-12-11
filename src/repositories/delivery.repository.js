const Delivery = require('../models/delivery.model');

const { addAttachment } = require('./attachment.repository');
const fields = '_id orderId driverId status';

function getAll(status, { skip, limit }) {
  const filter = status === undefined ? {} : { status };
  return Delivery.find(filter)
    .select(fields)
    .sort({ _id: 1 })
    .skip(skip)
    .limit(limit)
    .lean();
}

function getById(id) {
  return Delivery.findById(id).select(fields).lean();
}

function addFile(id, metadata) {
  return addAttachment(Delivery, id, 'proofs', metadata, fields);
}

module.exports = { getAll, getById, addFile };
