import { createAgent } from "./agent.js";
import { createStore } from "./store.js";

const $ = (id) => document.getElementById(id);
const out = $("out"), mic = $("mic"), stato = $("stato");
const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
const CHIAVE = "assistente.chiave";
const chiave = () => localStorage.getItem(CHIAVE) || "";
const agent = createAgent({ store: createStore(), chiave });

function mostraImpostazioni() { $("imposta").hidden = false; $("chiave").focus(); }
$("imposta").onsubmit = (ev) => {
  ev.preventDefault();
  const v = $("chiave").value.trim();
  if (v) localStorage.setItem(CHIAVE, v);
  $("chiave").value = ""; $("imposta").hidden = true;
};
$("cancella").onclick = () => { localStorage.removeItem(CHIAVE); $("chiave").value = ""; stato.textContent = "Chiave cancellata."; };

function bolla(testo, cls = "") {
  const d = document.createElement("div"); d.className = "bolla " + cls; d.textContent = testo;
  out.appendChild(d); out.scrollTop = out.scrollHeight; return d;
}
function parla(testo) {
  if (!("speechSynthesis" in window)) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(testo); u.lang = "it-IT"; u.rate = 1.05;
  speechSynthesis.speak(u);
}
function linkSicuro(u) { try { const x = new URL(u); return /^https?:$/.test(x.protocol) ? x.href : null; } catch { return null; } }

function scheda(s) {
  const d = document.createElement("div"); d.className = "bolla scheda";
  const h = document.createElement("h3"); h.textContent = s.titolo; d.appendChild(h);
  for (const e of s.elementi) {
    const r = document.createElement("div"); r.className = "el";
    const b = document.createElement("b"); b.textContent = e.nome + (e.prezzo ? " · " + e.prezzo : "");
    const sm = document.createElement("small"); sm.textContent = e.dettaglio;
    r.append(b, sm);
    const href = linkSicuro(e.url);
    if (href) { r.append(document.createElement("br")); const a = document.createElement("a"); a.href = href; a.target = "_blank"; a.rel = "noopener"; a.textContent = "Apri la pagina"; r.append(a); }
    d.appendChild(r);
  }
  out.appendChild(d);
}

// Collegamenti alle funzioni native di Android (app Orologio) tramite "intent".
function intentUrl(a) {
  const e = (s) => encodeURIComponent(s || "");
  if (a.tipo === "sveglia")
    return `intent:#Intent;action=android.intent.action.SET_ALARM;i.android.intent.extra.alarm.HOUR=${a.ora};i.android.intent.extra.alarm.MINUTES=${a.minuti};S.android.intent.extra.alarm.MESSAGE=${e(a.etichetta)};B.android.intent.extra.alarm.SKIP_UI=true;end`;
  if (a.tipo === "timer")
    return `intent:#Intent;action=android.intent.action.SET_TIMER;i.android.intent.extra.alarm.LENGTH=${a.secondi};S.android.intent.extra.alarm.MESSAGE=${e(a.etichetta)};B.android.intent.extra.alarm.SKIP_UI=true;end`;
}
function azione(a) {
  const url = intentUrl(a); if (!url) return;
  const b = document.createElement("button"); b.className = "azione";
  b.textContent = a.tipo === "sveglia"
    ? `⏰ Conferma sveglia ${String(a.ora).padStart(2,"0")}:${String(a.minuti).padStart(2,"0")}`
    : `⏱ Avvia timer ${Math.round(a.secondi/60*10)/10} min`;
  b.onclick = () => { location.href = url; b.disabled = true; };
  out.appendChild(b);
}

async function invia(testo) {
  bolla(testo, "tu");
  mic.classList.add("busy"); stato.textContent = "Ci penso…";
  try {
    const d = await agent.chiedi(testo.slice(0, 2000));
    bolla(d.risposta); parla(d.risposta);
    d.schede.forEach(scheda); d.azioni.forEach(azione);
    if (d.fonti.length && !d.schede.length) {
      const b = bolla("Fonti:"); for (const f of d.fonti) { const h = linkSicuro(f.url); if (!h) continue; b.append(document.createElement("br")); const a = document.createElement("a"); a.href = h; a.target = "_blank"; a.rel = "noopener"; a.textContent = f.titolo; b.append(a); }
    }
    out.scrollTop = out.scrollHeight;
  } catch (e) {
    bolla("⚠ " + e.message); parla("Si è verificato un problema.");
    if (e.status === 401) mostraImpostazioni();
  }
  finally { mic.classList.remove("busy"); stato.textContent = ""; }
}

let rec = null;
mic.onclick = () => {
  if (!SR) { alert("Questo browser non supporta il riconoscimento vocale. Usa Chrome su Android."); return; }
  if (mic.classList.contains("busy")) return;
  if (!chiave()) { mostraImpostazioni(); return; }
  if (rec) { rec.stop(); return; }
  speechSynthesis.cancel();
  rec = new SR(); rec.lang = "it-IT"; rec.interimResults = true; rec.continuous = false;
  let finale = "";
  rec.onstart = () => { mic.classList.add("on"); mic.textContent = "Ti ascolto…"; };
  rec.onresult = (ev) => { let t = ""; for (const r of ev.results) t += r[0].transcript; finale = t; stato.textContent = t; };
  rec.onerror = (ev) => { stato.textContent = ev.error === "not-allowed" ? "Consenti l'uso del microfono." : ""; };
  rec.onend = () => { rec = null; mic.classList.remove("on"); mic.textContent = "Tocca e parla"; if (finale.trim()) invia(finale.trim()); };
  rec.start();
};
$("nuova").onclick = () => { out.innerHTML = ""; agent.reset(); };
$("apri").onclick = mostraImpostazioni;
if (!chiave()) mostraImpostazioni();
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
