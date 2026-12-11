const Shipment = require('../models/shipment.model');
const { addAttachment } = require('./attachment.repository');

const fields = '_id orderId trackingCode origin destination driverId status';

function getAll(status, { skip, limit }) {
  const filter = status ? { status } : {};
  return Shipment.find(filter).select(fields).sort({ _id: 1 }).skip(skip).limit(limit).lean();
}

function getById(id) {
  return Shipment.findById(id).select(fields + ' history proofs').lean();
}

function track(trackingCode) {
  return Shipment.findOne({ trackingCode }).select('-_id trackingCode status history').lean();
}

async function create(data) {
  try {
    const shipment = await Shipment.create(data);
    return shipment.toObject({ versionKey: false });
  } catch (error) {
    if (error.code === 11000 && error.keyPattern?.orderId) return null;
    throw error;
  }
}

function update(id, expectedStatus, changes, event) {
  const updateDoc = { $set: changes };
  if (event) updateDoc.$push = { history: event };
  // Si otro proceso cambió el estado durante la validación, evita pisar su cambio.
  return Shipment.findOneAndUpdate(
    { _id: id, status: expectedStatus }, updateDoc,
    { returnDocument: 'after', runValidators: true },
  ).select(fields + ' history proofs').lean();
}

function remove(id, expectedStatus) {
  return Shipment.findOneAndDelete({
    _id: id, status: expectedStatus, 'proofs.0': { $exists: false },
  }).lean();
}

function addFile(id, metadata) {
  return addAttachment(Shipment, id, 'proofs', metadata, fields);
}

module.exports = { getAll, getById, track, create, update, remove, addFile };
