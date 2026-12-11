const { version } = require('../../../package.json');
const { schemas } = require('./schemas');
const paths = require('./paths');

module.exports = {
  openapi: '3.0.3',
  info: {
    title: 'ShipNow API',
    version,
    description: 'Crea un cliente y un pedido. Registra el envío, asigna un repartidor y consulta su recorrido con el código de seguimiento. Los mocks y la prueba de logs se restringen en producción.',
  },
  servers: [
    { url: '/', description: 'Servidor donde se abrió Swagger UI' },
    { url: 'http://localhost:3000', description: 'Servidor local con el puerto del README' },
  ],
  tags: [
    { name: 'Shipments', description: 'Envíos, comprobantes y seguimiento' },
    { name: 'Users', description: 'Usuarios de ShipNow' },
    { name: 'Orders', description: 'Pedidos y comprobantes' },
    { name: 'Deliveries', description: 'Entregas y comprobantes de los envíos' },
    { name: 'Mocks', description: 'Generación y carga de datos de prueba' },
    { name: 'Logger', description: 'Validación de niveles de logging' },
    { name: 'Products', description: 'Catálogo de productos' },
    { name: 'Health', description: 'Estado del proceso de ShipNow' },
  ],
  paths,
  components: { schemas },
};
