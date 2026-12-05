// Strumenti dell'assistente. Il motore (agent.js) li espone a Claude.
// "azioni" e "schede" sono cose che la pagina sul telefono deve eseguire/mostrare.

const str = (d) => ({ type: "string", description: d });

export const toolDefs = [
  {
    name: "aggiungi_appuntamento",
    description: "Salva un appuntamento nell'agenda dell'utente.",
    input_schema: {
      type: "object", additionalProperties: false,
      properties: {
        titolo: str("Cosa e con chi"),
        inizio: str("Data e ora locali, formato YYYY-MM-DDTHH:MM"),
        note: str("Note facoltative (luogo, dettagli). Stringa vuota se nessuna"),
      },
      required: ["titolo", "inizio", "note"],
    },
  },
  {
    name: "elenca_appuntamenti",
    description: "Elenca gli appuntamenti in agenda, opzionalmente in un intervallo di date.",
    input_schema: {
      type: "object", additionalProperties: false,
      properties: {
        da: str("Data iniziale YYYY-MM-DD, o stringa vuota"),
        a: str("Data finale YYYY-MM-DD, o stringa vuota"),
      },
      required: ["da", "a"],
    },
  },
  {
    name: "elimina_appuntamento",
    description: "Elimina un appuntamento dall'agenda tramite il suo id.",
    input_schema: { type: "object", additionalProperties: false, properties: { id: { type: "integer" } }, required: ["id"] },
  },
  {
    name: "salva_memo",
    description: "Salva una nota/memo dell'utente (testo già trascritto dalla voce).",
    input_schema: { type: "object", additionalProperties: false, properties: { testo: str("Contenuto del memo") }, required: ["testo"] },
  },
  {
    name: "cerca_memo",
    description: "Cerca tra i memo salvati. Stringa vuota per vedere gli ultimi.",
    input_schema: { type: "object", additionalProperties: false, properties: { parola: str("Parola da cercare, o stringa vuota") }, required: ["parola"] },
  },
  {
    name: "elimina_memo",
    description: "Elimina un memo tramite id.",
    input_schema: { type: "object", additionalProperties: false, properties: { id: { type: "integer" } }, required: ["id"] },
  },
  {
    name: "imposta_sveglia",
    description: "Imposta una sveglia sul telefono Android dell'utente (app Orologio).",
    input_schema: {
      type: "object", additionalProperties: false,
      properties: { ora: { type: "integer", minimum: 0, maximum: 23 }, minuti: { type: "integer", minimum: 0, maximum: 59 }, etichetta: str("Nome sveglia, o stringa vuota") },
      required: ["ora", "minuti", "etichetta"],
    },
  },
  {
    name: "imposta_timer",
    description: "Avvia un timer sul telefono Android dell'utente.",
    input_schema: {
      type: "object", additionalProperties: false,
      properties: { secondi: { type: "integer", minimum: 1, maximum: 86400 }, etichetta: str("Nome timer, o stringa vuota") },
      required: ["secondi", "etichetta"],
    },
  },
  {
    name: "mostra_risultati",
    description:
      "Mostra sullo schermo del telefono una scheda con i risultati (prodotti, opzioni, link). " +
      "Usala dopo una ricerca, in aggiunta alla risposta parlata breve.",
    input_schema: {
      type: "object", additionalProperties: false,
      properties: {
        titolo: str("Titolo della scheda"),
        elementi: {
          type: "array",
          items: {
            type: "object", additionalProperties: false,
            properties: { nome: str("Nome"), dettaglio: str("Caratteristiche e perché è adatto"), prezzo: str("Prezzo o stringa vuota"), url: str("Link alla pagina") },
            required: ["nome", "dettaglio", "prezzo", "url"],
          },
        },
      },
      required: ["titolo", "elementi"],
    },
  },
];

const ok = (o) => JSON.stringify(o);

export function runTool(name, input, ctx) {
  const { store, azioni, schede } = ctx;
  switch (name) {
    case "aggiungi_appuntamento":
      if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d/.test(input.inizio)) return ok({ errore: "formato data non valido, usa YYYY-MM-DDTHH:MM" });
      return ok({ salvato: store.addEvento(input) });
    case "elenca_appuntamenti":
      return ok({ appuntamenti: store.listEventi({ da: input.da || undefined, a: input.a || undefined }) });
    case "elimina_appuntamento":
      return ok({ eliminato: store.delEvento(input.id) });
    case "salva_memo":
      return ok({ salvato: store.addMemo(input.testo) });
    case "cerca_memo":
      return ok({ memo: store.listMemo(input.parola || undefined) });
    case "elimina_memo":
      return ok({ eliminato: store.delMemo(input.id) });
    case "imposta_sveglia":
      azioni.push({ tipo: "sveglia", ora: input.ora, minuti: input.minuti, etichetta: input.etichetta });
      return ok({ stato: "inviata al telefono: l'utente deve toccare il pulsante di conferma" });
    case "imposta_timer":
      azioni.push({ tipo: "timer", secondi: input.secondi, etichetta: input.etichetta });
      return ok({ stato: "inviato al telefono: l'utente deve toccare il pulsante di conferma" });
    case "mostra_risultati":
      schede.push({ titolo: input.titolo, elementi: input.elementi });
      return ok({ stato: "mostrata" });
    default:
      return ok({ errore: `strumento sconosciuto: ${name}` });
  }
}
