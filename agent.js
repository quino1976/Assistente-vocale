// Il "cervello": un ciclo Claude + strumenti + ricerca web.
// Gira nel browser del telefono: nessun server, nessuna libreria esterna accanto alla chiave API.
import { toolDefs, runTool } from "./tools.js";

const MODEL = "claude-opus-5-5";
const EFFORT = "medium";
const MAX_GIRI = 10;
const TZ = "Europe/Rome";

const serverTools = [{ type: "web_search_20260209", name: "web_search", max_uses: 6 }];

function systemPrompt() {
  const adesso = new Intl.DateTimeFormat("it-IT", { dateStyle: "full", timeStyle: "short", timeZone: TZ }).format(new Date());
  return `Sei l'assistente personale vocale dell'utente: pratico, cordiale, mai prolisso. Parli italiano.
Adesso è: ${adesso} (fuso ${TZ}). Usa questa data per interpretare "domani", "venerdì", ecc.

Come rispondi:
- L'utente spesso è alla guida, a mani libere: la tua risposta verrà LETTA AD ALTA VOCE. Scrivi frasi brevi e naturali (max 3-4 frasi), senza elenchi puntati, markdown, emoji o URL.
- Quando fai una ricerca (prodotti, informazioni), dai a voce la sintesi e il consiglio migliore, e usa lo strumento mostra_risultati per presentare sullo schermo le opzioni con link e dettagli.
- Se l'utente chiede un consiglio, dallo con una scelta chiara e il motivo.
- Esegui subito le azioni chiare (appuntamenti, memo, sveglie, timer) senza chiedere conferme inutili; chiedi solo se manca un dato essenziale (es. l'ora).
- Dopo un'azione, conferma in una frase ("Fatto, dentista domani alle 15.").
- Non effettuare acquisti, pagamenti o invii di messaggi: puoi solo cercare e preparare le informazioni.
- Per le ricerche di prodotti usa fonti affidabili, cita il prezzo solo se l'hai trovato, e dì chiaramente quando un dato non è certo.`;
}

async function chiamaClaude(chiave, corpo, fetchFn) {
  const res = await fetchFn("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      "x-api-key": chiave,
      "anthropic-version": "2026-10-21",
      "anthropic-beta": "server-side-fallback-2026-07-01",
      "anthropic-dangerous-direct-browser-access": "true",
    },
    body: JSON.stringify(corpo),
  });
  const dati = await res.json().catch(() => ({}));
  if (!res.ok) {
    const messaggio = {
      401: "La chiave API non è valida.",
      429: "Troppe richieste o limite di spesa raggiunto.",
      529: "Il servizio è sovraccarico, riprova tra poco.",
    }[res.status] || `Errore ${res.status}: ${dati.error?.message || "richiesta non riuscita"}`;
    throw Object.assign(new Error(messaggio), { status: res.status });
  }
  return dati;
}

export function createAgent({ store, chiave, fetchFn = (...a) => fetch(...a) }) {
  const storia = []; // ultimi scambi (solo testo) per dare continuità al dialogo

  async function chiedi(testo) {
    const azioni = [];
    const schede = [];
    const fonti = new Map();
    const ctx = { store, azioni, schede };

    const messages = [...storia, { role: "user", content: testo }];
    let risposta = "";
    const system = systemPrompt(); // fisso per tutta la richiesta

    for (let giro = 0; giro < MAX_GIRI; giro++) {
      const res = await chiamaClaude(chiave(), {
        model: MODEL,
        max_tokens: 16000,
        system,
        tools: [...serverTools, ...toolDefs],
        output_config: { effort: EFFORT },
        messages,
        fallbacks: "default",
      }, fetchFn);

      for (const b of res.content) {
        if (b.type === "web_search_tool_result" && Array.isArray(b.content)) {
          for (const r of b.content) if (r.url) fonti.set(r.url, r.title || r.url);
        }
      }

      if (res.stop_reason === "refusal") {
        risposta = "Mi dispiace, non posso aiutarti con questa richiesta.";
        break;
      }
      if (res.stop_reason === "max_tokens") {
        risposta = "La risposta è diventata troppo lunga, puoi riformulare la richiesta?";
        break;
      }

      messages.push({ role: "assistant", content: res.content });

      if (res.stop_reason === "pause_turn") continue; // ricerca web lunga: si riprende

      const usi = res.content.filter((b) => b.type === "tool_use");
      if (res.stop_reason !== "tool_use" || usi.length === 0) {
        risposta = res.content.filter((b) => b.type === "text").map((b) => b.text).join(" ").trim();
        break;
      }

      messages.push({
        role: "user",
        content: usi.map((u) => {
          let content, is_error = false;
          try { content = runTool(u.name, u.input, ctx); }
          catch (e) { content = JSON.stringify({ errore: String(e.message || e) }); is_error = true; }
          return { type: "tool_result", tool_use_id: u.id, content, is_error };
        }),
      });
    }

    if (!risposta) risposta = "Non sono riuscito a completare la richiesta, riprova.";

    storia.push({ role: "user", content: testo }, { role: "assistant", content: risposta });
    while (storia.length > 12) storia.shift();

    return {
      risposta,
      azioni,
      schede,
      fonti: [...fonti].slice(0, 8).map(([url, titolo]) => ({ url, titolo })),
    };
  }

  return { chiedi, reset: () => (storia.length = 0) };
}
