const { randomBytes } = require('node:crypto');
const repository = require('../repositories/shipment.repository');
const orderRepository = require('../repositories/order.repository');
const userRepository = require('../repositories/user.repository');
const { logger } = require('../config/logger');
const AppError = require('../errors/app.error');
const { SHIPMENT_STATUS, USER_ROLES, DOCUMENT_TYPE } = require('../constants');
const { validateId, validateStatus } = require('./shipment-validation');
const { pagination } = require('./pagination');
const { validateFile, associateFile } = require('./upload.service');

const { PENDING, IN_TRANSIT, DELIVERED } = SHIPMENT_STATUS;
const nextStatus = { [PENDING]: IN_TRANSIT, [IN_TRANSIT]: DELIVERED };

function validateFields(data, allowed) {
  if (!data || typeof data !== 'object' || Array.isArray(data) || !Object.keys(data).length
    || Object.keys(data).some((key) => !allowed.includes(key))) {
    throw new AppError('INVALID_SHIPMENT_DATA');
  }
}

function address(value) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > 180) {
    throw new AppError('INVALID_ADDRESS');
  }
  return value.trim();
}

async function checkDriver(id) {
  validateId(id);
  const driver = await userRepository.getById(id);
  if (!driver) throw new AppError('USER_NOT_FOUND');
  if (driver.role !== USER_ROLES.DRIVER) throw new AppError('INVALID_DRIVER');
  return id;
}

function getAll(query) {
  validateStatus(query.status, SHIPMENT_STATUS);
  return repository.getAll(query.status, pagination(query));
}

async function getById(id) {
  validateId(id);
  const shipment = await repository.getById(id);
  if (!shipment) throw new AppError('SHIPMENT_NOT_FOUND');
  return shipment;
}

async function track(code) {
  if (!/^SN-[A-F0-9]{24}$/i.test(code)) throw new AppError('INVALID_TRACKING_CODE');
  const result = await repository.track(code.toUpperCase());
  if (!result) throw new AppError('SHIPMENT_NOT_FOUND');
  return result;
}

async function create(data) {
  validateFields(data, ['orderId', 'origin', 'destination', 'driverId']);
  validateId(data.orderId);
  const origin = address(data.origin);
  const destination = address(data.destination);
  const order = await orderRepository.getById(data.orderId);
  if (!order) throw new AppError('ORDER_NOT_FOUND');
  const driverId = data.driverId === undefined ? null : await checkDriver(data.driverId);
  const shipment = await repository.create({
    orderId: data.orderId, origin, destination, driverId,
    trackingCode: 'SN-' + randomBytes(12).toString('hex').toUpperCase(),
    status: PENDING, history: [{ status: PENDING, at: new Date() }],
  });
  if (!shipment) throw new AppError('ORDER_HAS_SHIPMENT');
  logger.info('Envío creado', { envioId: String(shipment._id) });
  return shipment;
}

async function update(id, data) {
  validateFields(data, ['origin', 'destination', 'driverId', 'status']);
  validateStatus(data.status, SHIPMENT_STATUS);
  const current = await getById(id);
  if (current.status !== PENDING && Object.keys(data).some((key) => key !== 'status')) {
    throw new AppError('SHIPMENT_LOCKED');
  }
  const changes = {};
  for (const field of ['origin', 'destination']) {
    if (data[field] !== undefined) changes[field] = address(data[field]);
  }
  if (data.driverId !== undefined) changes.driverId = await checkDriver(data.driverId);

  let event;
  if (data.status !== undefined) {
    if (nextStatus[current.status] !== data.status) throw new AppError('INVALID_STATUS_TRANSITION');
    if (!changes.driverId && !current.driverId) throw new AppError('DRIVER_REQUIRED');
    changes.status = data.status;
    event = { status: data.status, at: new Date() };
  }
  const shipment = await repository.update(id, current.status, changes, event);
  if (!shipment) throw new AppError('SHIPMENT_CONFLICT');
  logger.info('Envío actualizado', { envioId: id, estado: shipment.status });
  return shipment;
}

async function remove(id) {
  const current = await getById(id);
  if (current.status !== PENDING || current.proofs?.length) throw new AppError('SHIPMENT_LOCKED');
  if (!await repository.remove(id, PENDING)) throw new AppError('SHIPMENT_CONFLICT');
  logger.info('Envío eliminado', { envioId: id });
  return { message: 'Envío eliminado.' };
}

async function uploadFile(id, file) {
  validateId(id);
  validateFile(file);
  await getById(id);
  return associateFile({
    file, documentType: DOCUMENT_TYPE.DELIVERY_PROOF,
    persist: (metadata) => repository.addFile(id, metadata),
    notFoundCode: 'SHIPMENT_NOT_FOUND',
  });
}

module.exports = { getAll, getById, track, create, update, remove, uploadFile };
