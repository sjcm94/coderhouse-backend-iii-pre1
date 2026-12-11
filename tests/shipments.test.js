const { expect } = require('chai');
const { readFile, readdir } = require('node:fs/promises');
const path = require('node:path');
const { api, createCustomer, missingId, objectId } = require('./helpers/api');
const { uploadsDir } = require('../src/config');
const Order = require('../src/models/order.model');
const { MAX_ATTACHMENTS } = require('../src/constants');

const base = '/api/shipments';
const pdf = Buffer.from('%PDF-1.4\n% ShipNow\n%%EOF\n');
const attach = (url) => api.post(url + '/proofs').attach('file', pdf, 'recibo.pdf');

async function setupOrder() {
  const customer = await createCustomer();
  const { body: driver } = await api.post('/api/users')
    .send({ name: 'Mario', email: 'mario@example.com', role: 'DRIVER' }).expect(201);
  const { body: order } = await api.post('/api/orders')
    .send({ userId: customer._id, items: [{ name: 'Caja', quantity: 1 }] }).expect(201);
  return { order, customer, driver, data: { orderId: order._id, origin: 'Lima', destination: 'Callao' } };
}

async function setupShipment() {
  const context = await setupOrder();
  const { body: shipment } = await api.post(base).send(context.data).expect(201);
  return { ...context, shipment, url: base + '/' + shipment._id };
}

async function fails(request, status, code) {
  const { body } = await request.expect(status).expect('Content-Type', /json/);
  expect(body).to.have.all.keys('error');
  expect(body.error).to.have.all.keys('code', 'message');
  expect(body.error.code).to.equal(code);
  expect(body.error.message).to.be.a('string').and.not.empty;
}

describe('Envíos y tracking', () => {
  it('crea el envío, edita su destino, lo despacha y confirma la entrega con historial', async () => {
    const { driver, order, shipment, url } = await setupShipment();
    expect(shipment._id).to.match(objectId);
    expect(shipment.status).to.equal('PENDING');
    expect(shipment.trackingCode).to.match(/^SN-[A-F0-9]{24}$/);
    expect(shipment.history.map(e => e.status)).to.deep.equal(['PENDING']);
    const edited = await api.patch(url).send({ destination: '  Barranco  ' }).expect(200);
    expect(edited.body.destination).to.equal('Barranco');
    const sent = await api.patch(url).send({ status: 'IN_TRANSIT', driverId: driver._id }).expect(200);
    expect(sent.body.status).to.equal('IN_TRANSIT');
    const arrived = await api.patch(url).send({ status: 'DELIVERED' }).expect(200);
    const saved = await api.get(url).expect(200);
    expect(saved.body).to.deep.equal(arrived.body);
    const history = saved.body.history;
    expect(history.map(e => e.status)).to.deep.equal(['PENDING', 'IN_TRANSIT', 'DELIVERED']);
    for (const event of history) expect(new Date(event.at).toISOString()).to.equal(event.at);
    const tracking = await api.get(base + '/tracking/' + shipment.trackingCode).expect(200);
    expect(tracking.body).to.deep.equal({ trackingCode: shipment.trackingCode, status: 'DELIVERED', history });
    const delivery = await api.get('/api/deliveries/' + shipment._id).expect(200);
    expect(delivery.body).to.include({ status: 'DELIVERED', driverId: driver._id, orderId: order._id });
    const updatedOrder = await api.get('/api/orders/' + order._id).expect(200);
    expect(updatedOrder.body.status).to.equal('DELIVERED');
    expect((await api.get('/api/orders?status=PENDING')).body).to.deep.equal([]);
  });

  it('elimina un pendiente, invalida el tracking y permite crear un reemplazo', async () => {
    const { shipment, data, url } = await setupShipment();
    const response = await api.delete(url).expect(200);
    expect(response.body.message).to.equal('Envío eliminado.');
    await fails(api.get(url), 404, 'SHIPMENT_NOT_FOUND');
    await fails(api.get(base + '/tracking/' + shipment.trackingCode), 404, 'SHIPMENT_NOT_FOUND');
    await fails(api.delete(url), 404, 'SHIPMENT_NOT_FOUND');
    await api.post(base).send(data).expect(201);
  });

  it('acepta una sola alta cuando dos solicitudes compiten por el mismo pedido', async () => {
    const { data } = await setupOrder();
    const pair = await Promise.all([api.post(base).send(data), api.post(base).send(data)]);
    expect(pair.map(r => r.status)).to.have.members([201, 409]);
    expect(pair.find(r => r.status === 409).body.error.code).to.equal('ORDER_HAS_SHIPMENT');
    expect((await api.get(base)).body).to.have.lengthOf(1);
  });

  it('no duplica el evento si se solicitan dos despachos simultáneos', async () => {
    const { url, driver } = await setupShipment();
    const payload = { status: 'IN_TRANSIT', driverId: driver._id };
    const pair = await Promise.all([api.patch(url).send(payload), api.patch(url).send(payload)]);
    expect(pair.map(r => r.status)).to.have.members([200, 409]);
    expect((await api.get(url)).body.history).to.have.lengthOf(2);
  });

  it('valida el pedido, las direcciones y los campos que puede establecer el cliente', async () => {
    const { data, customer } = await setupOrder();
    await fails(api.post(base).send({ ...data, orderId: missingId }), 404, 'ORDER_NOT_FOUND');
    await fails(api.post(base).send({ ...data, origin: ' ' }), 400, 'INVALID_ADDRESS');
    await fails(api.post(base).send({ ...data, destination: 'x'.repeat(181) }), 400, 'INVALID_ADDRESS');
    await fails(api.post(base).send({ ...data, trackingCode: 'falso' }), 400, 'INVALID_SHIPMENT_DATA');
    await fails(api.post(base).send({ ...data, driverId: customer._id }), 400, 'INVALID_DRIVER');
    await fails(api.post(base).send({ ...data, driverId: missingId }), 404, 'USER_NOT_FOUND');
    expect((await api.get(base)).body).to.deep.equal([]);
  });

  it('impide saltos, retrocesos y cambios de ruta tras el despacho', async () => {
    const { driver, url } = await setupShipment();
    await fails(api.patch(url).send({}), 400, 'INVALID_SHIPMENT_DATA');
    await fails(api.patch(url).send({ status: 'OTRO' }), 400, 'INVALID_STATUS');
    await fails(api.patch(url).send({ status: 'DELIVERED' }), 409, 'INVALID_STATUS_TRANSITION');
    await fails(api.patch(url).send({ status: 'IN_TRANSIT' }), 400, 'DRIVER_REQUIRED');
    await api.patch(url).send({ driverId: driver._id, status: 'IN_TRANSIT' }).expect(200);
    await fails(api.patch(url).send({ status: 'PENDING' }), 409, 'INVALID_STATUS_TRANSITION');
    await fails(api.patch(url).send({ destination: 'Otro destino' }), 409, 'SHIPMENT_LOCKED');
    await fails(api.delete(url), 409, 'SHIPMENT_LOCKED');
    await api.patch(url).send({ status: 'DELIVERED' }).expect(200);
    await fails(api.patch(url).send({ status: 'IN_TRANSIT' }), 409, 'INVALID_STATUS_TRANSITION');
  });

  it('usa el formato común para IDs, códigos y parámetros inválidos', async () => {
    await fails(api.get(base + '/invalido'), 400, 'INVALID_ID');
    await fails(api.get(base + '/tracking/ABC'), 400, 'INVALID_TRACKING_CODE');
    await fails(api.get(base + '?limit=0'), 400, 'INVALID_PAGINATION');
    await fails(api.get(base + '?status=Listo'), 400, 'INVALID_STATUS');
    await fails(api.patch(base + '/' + missingId).send({ status: 'IN_TRANSIT' }), 404, 'SHIPMENT_NOT_FOUND');
    await fails(api.get(base + '/%E0%A4%A'), 400, 'INVALID_URL');
  });

  it('lista por estado y pagina los envíos del lote sin cargar historiales', async () => {
    await api.post('/api/mocks/seed?qty=6&collection=all').expect(201);
    const { body: list } = await api.get(base + '?status=DELIVERED').expect(200);
    const { body: page } = await api.get(base + '?status=DELIVERED&page=2&limit=1').expect(200);
    expect(list).to.have.lengthOf(2);
    expect(page).to.deep.equal([list[1]]);
    expect(page[0]).not.to.have.property('history');
    const detail = await api.get(base + '/tracking/' + page[0].trackingCode).expect(200);
    expect(detail.body.history).to.have.lengthOf(3);
    expect(detail.body.status).to.equal('DELIVERED');
  });

  it('guarda el comprobante del envío y lo comparte con la entrega', async () => {
    const { shipment, url } = await setupShipment();
    const { body } = await attach(url).expect(201);
    const [proof] = body.shipment.proofs;
    const content = await readFile(path.join(uploadsDir, 'delivery-proofs', proof.filename));
    expect(content.equals(pdf)).to.equal(true);
    const second = await attach('/api/deliveries/' + shipment._id).expect(201);
    expect(second.body.delivery.proofs[0]).to.deep.equal(proof);
    expect((await api.get(url)).body.proofs).to.have.lengthOf(2);
    await fails(api.delete(url), 409, 'SHIPMENT_LOCKED');
  });

  it('asocia un comprobante al pedido en MongoDB y valida el archivo de ambas rutas', async () => {
    const { order, url } = await setupShipment();
    const orderUrl = '/api/orders/' + order._id;
    const result = await attach(orderUrl).expect(201);
    const stored = await Order.findById(order._id).lean();
    expect(stored.proofs[0].filename).to.equal(result.body.order.proofs[0].filename);
    for (const endpoint of [url, orderUrl]) {
      await fails(api.post(endpoint + '/proofs'), 400, 'FILE_REQUIRED');
      await fails(api.post(endpoint + '/proofs').attach('file', Buffer.from('hola'), 'falso.pdf'), 415, 'INVALID_FILE_TYPE');
    }
    await fails(attach(base + '/' + missingId), 404, 'SHIPMENT_NOT_FOUND');
    await fails(attach('/api/orders/' + missingId), 404, 'ORDER_NOT_FOUND');
  });

  it('limita los comprobantes sin dejar archivos huérfanos', async () => {
    const { url } = await setupShipment();
    for (let n = 0; n < MAX_ATTACHMENTS; n++) await attach(url).expect(201);
    await fails(attach(url), 409, 'ATTACHMENT_LIMIT');
    expect(await readdir(path.join(uploadsDir, 'delivery-proofs'))).to.have.lengthOf(MAX_ATTACHMENTS);
  });

  it('rechaza privilegios de administrador, pedidos excesivos y cuerpos mayores a 100 KiB', async () => {
    const customer = await createCustomer();
    await fails(api.post('/api/users').send({ name: 'Alex', email: 'a@example.com', role: 'ADMIN' }), 400, 'INVALID_USER_ROLE');
    const items = Array(51).fill({ name: 'Caja', quantity: 1 });
    await fails(api.post('/api/orders').send({ userId: customer._id, items }), 400, 'INVALID_ORDER_ITEMS');
    await fails(api.post(base).send({ origin: 'x'.repeat(103000) }), 413, 'BODY_TOO_LARGE');
  });
});
