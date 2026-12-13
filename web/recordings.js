// One transaction per sampling cycle. An interrupted tab retains every committed sample.
let database;
function openDB() {
  if (!database) database = new Promise((resolve,reject) => {
    const req = indexedDB.open("glitchshift-recordings", 1);
    req.onupgradeneeded = () => {
      req.result.createObjectStore("sessions", { keyPath:"id" }).createIndex("car","car");
      req.result.createObjectStore("samples", { keyPath:["id","index"] });
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => { database = undefined; reject(req.error); };
  });
  return database;
}
async function query(name, request) {
  const db = await openDB();
  return new Promise((resolve,reject) => {
    const req = request(db.transaction(name).objectStore(name));
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}
export const listSessions = car => query("sessions", s => s.index("car").getAll(car));
export async function deleteRecordings(car) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(["sessions", "samples"], "readwrite");
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error || Error("Could not delete this vehicle’s recordings."));
    const sessions = tx.objectStore("sessions"), samples = tx.objectStore("samples");
    const ids = sessions.index("car").getAllKeys(car);
    ids.onsuccess = () => {
      for (const id of ids.result) {
        samples.delete(IDBKeyRange.bound([id, 0], [id, Number.MAX_SAFE_INTEGER]));
        sessions.delete(id);
      }
    };
  });
}
export async function loadSamples(id) {
  const rows = await query("samples", s => s.getAll(IDBKeyRange.bound([id,0],[id,Number.MAX_SAFE_INTEGER])));
  return rows.map(row => row.sample);
}
export async function saveSession(meta, sample) {
  const db = await openDB();
  return new Promise((resolve,reject) => {
    const tx = db.transaction(["sessions","samples"],"readwrite");
    tx.oncomplete = resolve;
    tx.onabort = () => reject(tx.error || Error("Recording storage unavailable"));
    tx.objectStore("sessions").put(meta);
    if (sample) tx.objectStore("samples").put({ id:meta.id,index:meta.count-1,sample });
  });
}
