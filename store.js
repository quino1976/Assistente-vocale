// Agenda e memo salvati nel browser del telefono (stessa interfaccia della versione server).
export function createStore(storage = localStorage, chiave = "assistente.dati") {
  const leggi = () => {
    const vuoto = { eventi: [], memo: [], next: 1 };
    const t = storage.getItem(chiave);
    return t ? { ...vuoto, ...JSON.parse(t) } : vuoto;
  };
  let db = leggi();
  const save = () => storage.setItem(chiave, JSON.stringify(db));

  return {
    addEvento({ titolo, inizio, note = "" }) {
      const e = { id: db.next++, titolo, inizio, note };
      db.eventi.push(e); save(); return e;
    },
    listEventi({ da, a } = {}) {
      return db.eventi
        .filter(e => (!da || e.inizio.slice(0, 10) >= da) && (!a || e.inizio.slice(0, 10) <= a))
        .sort((x, y) => x.inizio.localeCompare(y.inizio));
    },
    delEvento(id) {
      const n = db.eventi.length;
      db.eventi = db.eventi.filter(e => e.id !== id); save();
      return db.eventi.length < n;
    },
    addMemo(testo) {
      const m = { id: db.next++, testo, creato: new Date().toISOString() };
      db.memo.push(m); save(); return m;
    },
    listMemo(cerca) {
      const q = cerca?.toLowerCase();
      return db.memo.filter(m => !q || m.testo.toLowerCase().includes(q)).slice(-50);
    },
    delMemo(id) {
      const n = db.memo.length;
      db.memo = db.memo.filter(m => m.id !== id); save();
      return db.memo.length < n;
    },
  };
}
