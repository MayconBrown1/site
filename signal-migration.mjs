// Analogous client-side compat SDK logic. Integrate only when both preview and rules pass.
export async function sendContact({db, firebase, datos, notify, onNotifyError=()=>{}}) {
  const doc = db.collection('contatos').doc();
  const signal = db.collection('contactPushSignals').doc(doc.id);
  const batch = db.batch();
  batch.set(doc, datos);
  batch.set(signal, {issuedAt: firebase.firestore.FieldValue.serverTimestamp()});
  try {
    await batch.commit();
  } catch (e) {
    // Contingency only when Firestore definitively denied the batch. Never repeat ambiguous writes.
    if (e?.code !== 'permission-denied') throw e;
    await doc.set(datos);
    return doc.id;
  }
  Promise.resolve().then(() => notify({id:doc.id})).catch(() => onNotifyError());
  return doc.id;
}
