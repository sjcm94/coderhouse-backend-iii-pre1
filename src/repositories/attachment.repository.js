const { MAX_ATTACHMENTS } = require('../constants');

// El límite se verifica en la propia escritura, incluso si llegan dos archivos juntos.
async function addAttachment(model, id, field, metadata, fields) {
  const entity = await model.findOneAndUpdate(
    { _id: id, [field + '.' + (MAX_ATTACHMENTS - 1)]: { $exists: false } },
    { $push: { [field]: metadata } },
    { returnDocument: 'after', runValidators: true },
  ).select(fields + ' ' + field).lean();
  if (entity) return entity;
  if (await model.exists({ _id: id })) return { limitReached: true };
  return null;
}

module.exports = { addAttachment };
