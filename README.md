# ShipNow | Backend III

ShipNow es una API para registrar pedidos y seguir sus envíos. Permite crear clientes y repartidores, actualizar el estado de un envío y guardar comprobantes.

Usé Node.js, Express, MongoDB con Mongoose, dotenv, Winston, Multer y Swagger UI. Para las pruebas usé Mocha, Chai y Supertest.

## Ejecutar con Docker

Desde la carpeta que contiene `package.json`, con Docker y Compose instalados, ejecutar

```bash
docker compose up -d --build
docker compose ps
```

También se puede usar `docker-compose up --build` si el comando instalado es `docker-compose`. En ese caso los servicios quedan en primer plano.

Compose levanta MongoDB 7 y espera a que responda al ping antes de iniciar la API. Se puede probar sin crear un `.env`. Los puertos 3000 y 27017 deben estar libres. Ambos se publican solo en la máquina local.

- [Health check](http://127.0.0.1:3000/api/health) devuelve `200` si MongoDB responde y `503` si pierde la conexión.
- [Swagger UI](http://127.0.0.1:3000/api/docs) permite probar las rutas desde el navegador.
- [OpenAPI en JSON](http://127.0.0.1:3000/api/docs/openapi.json) contiene los esquemas y las respuestas de cada endpoint.

Para detener los servicios se usa `docker compose down`. Los volúmenes conservan la base, los logs y los archivos.

## Ejecutar sin Docker

Usar Node.js 24 y MongoDB 7. Con MongoDB en ejecución, instalar las dependencias y copiar el ejemplo de configuración. En PowerShell se hace así

```powershell
npm ci
Copy-Item .env.example .env
npm start
```

En Linux o macOS se usa `cp .env.example .env`. La API queda en `http://127.0.0.1:3000`. Si ya se levantó la API con Compose, no hace falta iniciar otra copia con `npm start`.

## Variables de entorno

| Variable | Uso |
| --- | --- |
| `PORT` | Puerto de la API. El ejemplo usa `3000`. En Compose cambia el puerto de la máquina. |
| `MONGODB_URI` | Conexión local a `mongodb://127.0.0.1:27017/shipnow`. Dentro de Compose se usa `mongodb://mongo:27017/shipnow`. |
| `NODE_ENV` | `development`, `test` o `production`. El ejemplo y Compose usan `development` para probar Swagger. |
| `LOG_LEVEL` | `fatal`, `error`, `warning`, `info`, `http` o `debug`. Si queda vacío se usa `info` en producción y `debug` en los demás entornos. |
| `SWAGGER_ENABLED` | `true` o `false`. En blanco se habilita en desarrollo y pruebas y se deshabilita en producción. |
| `UPLOADS_DIR` | Carpeta de archivos. Por defecto se usa `./uploads`. En Compose se usa `/app/uploads`. |
| `TEST_MONGODB_URI` | Servidor para pruebas. Por defecto es `mongodb://127.0.0.1:27017`. Se configura en `.env.test` o en la terminal. |

Para iniciar la API sin Compose se requieren `PORT`, `MONGODB_URI` y `NODE_ENV`. El resto tiene valores por defecto.

## Pruebas

Con MongoDB local o el servicio de Compose activo, ejecutar desde la carpeta del proyecto con Node.js instalado

```bash
npm ci
npm test
```

Si ya se instalaron las dependencias, basta con `npm test`. Supertest usa la aplicación directamente. No hace falta iniciar el servidor aparte.

Cada ejecución crea una base independiente con el nombre `shipnow_test_` seguido de un identificador aleatorio y una carpeta temporal para los archivos. Al terminar se eliminan ambas. Para cambiar el servidor de pruebas se puede copiar `.env.test.example` como `.env.test` y editar `TEST_MONGODB_URI`. El usuario de MongoDB necesita permiso para crear y eliminar la base de prueba.

Las pruebas cubren el flujo de envío, usuarios, productos, pedidos, entregas, mocks, archivos, errores, paginación, logs, Swagger y salud de la API.

## Organización del código

Las rutas llaman al controller, que recibe la petición y devuelve el resultado. El service valida los datos y aplica las reglas del negocio. El repository consulta MongoDB mediante los modelos de Mongoose.

Por ejemplo, al actualizar un envío, `shipment.service.js` comprueba si el cambio de estado es válido. Luego `shipment.repository.js` guarda el estado y agrega la fecha al historial.

## Probar un envío desde Swagger

En cada operación abrir **Try it out**, completar los datos y pulsar **Execute**. Usar los identificadores que devuelve la API en lugar de los textos de ejemplo.

1. Crear el cliente con `POST /api/users` y guardar su `_id`. Enviar `{"name":"Ana","email":"ana@example.com"}`.
2. Crear el repartidor en la misma ruta con `{"name":"Luis","email":"luis@example.com","role":"DRIVER"}`. Guardar su `_id`.
3. Crear el pedido con `POST /api/orders` y guardar el `_id` del pedido. Enviar `{"userId":"ID_CLIENTE","items":[{"name":"Caja","quantity":1}]}`.
4. Crear el envío con `POST /api/shipments`. Enviar `{"orderId":"ID_PEDIDO","origin":"Lima","destination":"Callao"}`. Guardar el `_id` del envío y el `trackingCode`.
5. En `PATCH /api/shipments/{id}` ingresar el ID del envío y enviar `{"driverId":"ID_REPARTIDOR","status":"IN_TRANSIT"}`. Repetir con `{"status":"DELIVERED"}`.
6. En `GET /api/shipments/tracking/{code}` ingresar el `trackingCode`. El historial debe mostrar `PENDING`, `IN_TRANSIT` y `DELIVERED` en ese orden.

Cada pedido admite un envío. El pedido pendiente toma el estado de su envío cuando se registra el recorrido. El envío y la entrega comparten el mismo ID y sus comprobantes. Solo se puede cambiar la dirección o el repartidor mientras el envío esté pendiente. Para eliminarlo también debe estar sin comprobantes.

## Rutas principales

| Método | Ruta | Uso |
| --- | --- | --- |
| GET y POST | `/api/users` y `/api/products` | Listar o crear usuarios y productos. El listado de productos muestra los que tienen stock. |
| GET y POST | `/api/orders` y `/api/shipments` | Listar o crear pedidos y envíos. |
| GET | `/api/orders/{id}` | Consultar un pedido. |
| GET, PATCH y DELETE | `/api/shipments/{id}` | Consultar, actualizar o eliminar un envío. |
| GET | `/api/shipments/tracking/{code}` | Consultar el estado y el historial. |
| GET | `/api/deliveries` y `/api/deliveries/{id}` | Listar entregas o consultar una. |
| POST | `/api/users/{id}/documents` | Subir un documento de identidad o una licencia. |
| POST | `/api/orders/{id}/proofs`, `/api/shipments/{id}/proofs` y `/api/deliveries/{id}/proofs` | Adjuntar un comprobante. |
| GET | `/api/mocks` y `/api/mocks/users` | Generar datos de ejemplo sin guardarlos. |
| POST | `/api/mocks/seed?qty=3&collection=all` | Guardar tres clientes, tres repartidores, tres pedidos y tres entregas. |
| GET | `/api/logger/test` | Probar los niveles de Winston. |
| GET | `/api/health` | Comprobar el estado del servicio. |

Los listados admiten `page` de 1 a 1000 y `limit` de 1 a 100. Por defecto se devuelven 20 registros. Por ejemplo, `GET /api/users?page=2&limit=5` devuelve los registros 6 a 10. Pedidos, envíos y entregas también admiten `status`.

Los mocks admiten `qty` de 1 a 100. Si se omite, se usa 10. En `seed` la colección por defecto es `users`. En producción los GET de mocks y la prueba del logger devuelven 404. La carga de mocks devuelve 403.

## Archivos, logs y errores

Multer recibe un archivo por solicitud en `multipart/form-data` con el campo `file`. Para usuarios también se envía `documentType` con `IDENTITY` o `LICENSE`. Se aceptan PDF, JPEG y PNG de hasta 2 MiB y se verifica la firma del archivo. Se permiten hasta 10 adjuntos por registro. Los archivos quedan en `uploads/` y sus metadatos en MongoDB.

Winston registra la actividad en `logs/combined.log` y los errores y fallos graves en `logs/error.log`. Solo muestra mensajes por consola en desarrollo. Las carpetas `logs/` y `uploads/` se crean al usarlas y están excluidas de Git.

El middleware global devuelve los errores en JSON. Por ejemplo, al consultar un envío inexistente se recibe HTTP 404 con este cuerpo

```json
{"error":{"code":"SHIPMENT_NOT_FOUND","message":"El envío no existe."}}
```

## Construir y ejecutar la imagen por separado

El Dockerfile usa dos etapas. Una instala las dependencias de producción y la otra ejecuta la API con el usuario `node`. Como alternativa a Compose, con los puertos libres, se pueden usar estos comandos

```bash
docker build -t shipnow-api .
docker network create shipnow-red
docker run -d --name shipnow-mongo --network shipnow-red mongo:7.0
docker run --rm --name shipnow-api --network shipnow-red -p 127.0.0.1:3000:3000 -e PORT=3000 -e NODE_ENV=production -e MONGODB_URI=mongodb://shipnow-mongo:27017/shipnow shipnow-api
```

Esperar a que MongoDB esté listo antes del último comando. En este ejemplo Swagger queda deshabilitado. Se puede verificar la API en `/api/health`. Para conservar archivos y logs entre ejecuciones se pueden usar los volúmenes definidos en Compose.
