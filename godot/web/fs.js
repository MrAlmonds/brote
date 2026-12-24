// Disco en memoria para que el motor de escritorio funcione en la página. Solo la partida se guarda.
const files = new Map();
const KEY = 'brote-godot-turno';
const saved = (p) => p.endsWith('turno.json');
export default {
  writeFileSync(p, data) {
    files.set(p, String(data));
  },
  renameSync(a, b) {
    const data = files.get(a);
    files.delete(a);
    files.set(b, data);
    if (saved(b))
      try {
        localStorage.setItem(KEY, data);
      } catch {}
  },
  readFileSync(p) {
    if (files.has(p)) return files.get(p);
    if (saved(p)) return localStorage.getItem(KEY);
    throw new Error('no existe ' + p);
  },
  existsSync: (p) => files.has(p),
  unlinkSync: (p) => files.delete(p),
};
