const service = require('../services/shipment.service');

async function getAll(req, res) {
  res.json(await service.getAll(req.query));
}

async function getById(req, res) {
  res.json(await service.getById(req.params.id));
}

async function track(req, res) {
  res.json(await service.track(req.params.code));
}

async function create(req, res) {
  res.status(201).json(await service.create(req.body));
}

async function update(req, res) {
  res.json(await service.update(req.params.id, req.body));
}

async function remove(req, res) {
  res.json(await service.remove(req.params.id));
}

async function uploadFile(req, res) {
  res.status(201).json({ shipment: await service.uploadFile(req.params.id, req.file) });
}

module.exports = { getAll, getById, track, create, update, remove, uploadFile };
