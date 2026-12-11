const { Types } = require('mongoose');
const Order = require('../models/order.model');
const Shipment = require('../models/shipment.model');
const { ORDER_STATUS } = require('../constants');
const { addAttachment } = require('./attachment.repository');

const fields = '_id userId priority items';

// Un pedido sin envío está pendiente. Para el resto leemos el estado del envío
// usando el índice único por orderId. No hay dos estados que sincronizar.
const withStatus = [
  { $lookup: {
    from: Shipment.collection.name, localField: '_id', foreignField: 'orderId',
    pipeline: [{ $project: { _id: 0, status: 1 } }], as: 'shipment',
  } },
  { $set: { status: { $ifNull: [{ $first: '$shipment.status' }, ORDER_STATUS.PENDING] } } },
  { $project: { userId: 1, priority: 1, items: 1, status: 1 } },
];

function getAll(status, { skip, limit }) {
  const page = [{ $skip: skip }, { $limit: limit }];
  const query = status
    ? [...withStatus, { $match: { status } }, ...page]
    : [...page, ...withStatus];
  return Order.aggregate([{ $sort: { _id: 1 } }, ...query]);
}

async function getById(id) {
  const [order] = await Order.aggregate([
    { $match: { _id: new Types.ObjectId(id) } }, ...withStatus,
  ]);
  return order;
}

async function create(data) {
  const { _id, userId, priority, items } = await Order.create(data);
  return { _id, userId, status: ORDER_STATUS.PENDING, priority, items };
}

function addFile(id, metadata) {
  return addAttachment(Order, id, 'proofs', metadata, fields);
}

module.exports = { getAll, getById, create, addFile };
