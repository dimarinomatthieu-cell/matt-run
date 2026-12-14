'use strict';
/* =====================================================================
   MATT RUN — scheda di corsa, dieta, forza, corse da Strava (Garmin)
   Tutto è salvato sul telefono (localStorage) e funziona offline.
   ===================================================================== */

/* ---------------- utilità ---------------- */
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad = n => String(n).padStart(2, '0');
const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const parseD = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const addD = (s, n) => { const d = parseD(s); d.setDate(d.getDate() + n); return ymd(d); };
const diff = (a, b) => Math.round((parseD(a) - parseD(b)) / 864e5);
const today = () => ymd(new Date());
const DAYN = ['Lun','Mar','Mer','Gio','Ven','Sab','Dom'];
const DAYL = ['Lunedì','Martedì','Mercoledì','Giovedì','Venerdì','Sabato','Domenica'];
const fmtD = s => { const d = parseD(s); return pad(d.getDate()) + '/' + pad(d.getMonth() + 1); };
const fmtLong = s => { const d = parseD(s); return DAYL[(d.getDay() + 6) % 7] + ' ' + d.getDate() + '/' + pad(d.getMonth() + 1) + '/' + d.getFullYear(); };
const fp = sec => { sec = Math.round(sec); return Math.floor(sec / 60) + ':' + pad(sec % 60); };               // passo m:ss
const dur = sec => { sec = Math.round(sec); const h = Math.floor(sec / 3600), m = Math.floor(sec % 3600 / 60), s = sec % 60; return (h ? h + ':' + pad(m) : m) + ':' + pad(s); };
const pace = (sec, km) => (!sec || !km) ? '–' : fp(sec / km);
const nextMonday = () => { const d = new Date(); const k = (8 - d.getDay()) % 7 || 7; d.setDate(d.getDate() + k); return ymd(d); };
const numP = s => { s = String(s ?? '').trim().replace(/\s/g, ''); if (!s || s === '--') return NaN;
  if (s.includes(',') && s.includes('.')) s = s.replace(/,/g, ''); else if (s.includes(',')) s = s.replace(',', '.');
  return parseFloat(s); };
function timeP(s) { s = String(s ?? '').trim(); if (!s || s === '--') return NaN; const p = s.split(':').map(parseFloat);
  if (p.some(isNaN)) return NaN; return p.length === 3 ? p[0] * 3600 + p[1] * 60 + p[2] : p.length === 2 ? p[0] * 60 + p[1] : p[0]; }
const riegel = (sec, km, toKm) => sec * Math.pow(toKm / km, 1.06);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const R = 'Riposo';
const isQ = t => /\d+ x |Tempo run|TEST|GARA|continui a/i.test(t || '');
const isRest = t => !t || /^riposo/i.test(t.trim());
const isRace = t => /GARA/.test(t || '');
const DISTS = [[5, '5 km'], [10, '10 km'], [21.0975, 'Mezza maratona'], [42.195, 'Maratona']];
const distName = km => (DISTS.find(d => Math.abs(d[0] - km) < 0.05) || [0, km + ' km'])[1];
const PHCOL = {'Base e velocità':'--base','Soglia':'--soglia','Specifica':'--spec','Rifinitura':'--rif'};

/* ---------------- la scheda originale (10 km sotto i 40') ---------------- */
// [fase, km stimati, mar, mer, gio, sab, dom]
const P0 = [
['Base e velocità',44,"Facile 8 km + 6 allunghi da 100 m","6 x 400 m a 3:50, rec 90\". Risc. e defat. 2 km","Facile 6 km","Medio 10 km, ultimi 3 a 4:45","Lungo 14 km facile, ultimi 2 a 5:00"],
['Base e velocità',45,"Facile 8 km + 6 allunghi da 100 m","7 x 400 m a 3:50, rec 90\"","Facile 7 km","Medio 10 km, ultimi 3 a 4:45","Lungo 14 km facile, ultimi 2 a 5:00"],
['Base e velocità',46,"Facile 8 km + 6 allunghi da 100 m","8 x 400 m a 3:50, rec 90\"","Facile 8 km","Medio 10 km, ultimi 4 a 4:45","Lungo 15 km facile, ultimi 2 a 5:00"],
['Base e velocità',36,"Facile 6 km","5 x 400 m a 3:50, rec 90\" (scarico)","Facile 6 km","Facile 8 km","Lungo 12 km facile"],
['Soglia',51,"4 x 2 km a 4:20, rec 2'. Risc. e defat. 2 km","Facile 8 km","8 x 400 m a 3:45, rec 75\"","Facile 8 km + allunghi","Lungo 16 km, ultimi 4 a 4:40"],
['Soglia',51,"4 x 2 km a 4:15, rec 2'","Facile 8 km","8 x 400 m a 3:45, rec 75\"","Facile 8 km + allunghi","Lungo 16 km, ultimi 4 a 4:40"],
['Soglia',54,"5 x 2 km a 4:15, rec 2'","Facile 8 km","10 x 400 m a 3:45, rec 75\"","Facile 8 km + allunghi","Lungo 16 km, ultimi 5 a 4:40"],
['Soglia',40,"3 x 2 km a 4:15, rec 2' (scarico)","Facile 6 km","6 x 400 m a 3:45, rec 75\"","Facile 8 km","Lungo 12 km facile"],
['Soglia',53,"Tempo run 6 km a 4:15. Risc. e defat. 2 km","Facile 8 km","8 x 400 m a 3:45, rec 75\"","Facile 8 km + allunghi","Lungo 16 km, ultimi 4 a 4:40"],
['Specifica',52,"5 x 2 km a 4:00, rec 90\". Risc. e defat. 2 km","Facile 8 km","10 x 400 m a 3:40, rec 90\"","Facile 8 km + allunghi","Lungo 14 km, ultimi 5 a 4:30"],
['Specifica',54,"3 x 3 km a 3:58, rec 2'","Facile 8 km","6 x 800 m a 3:45, rec 90\"","Facile 8 km + allunghi","Lungo 16 km, ultimi 5 a 4:30"],
['Specifica',41,"Facile 8 km (scarico)","Facile 6 km","TEST: 5 km a tutta, obiettivo 19:30 o meglio. Risc. e defat. 2 km","Facile 6 km","Lungo 12 km facile"],
['Specifica',51,"2 x 4 km a 4:00, rec 2'","Facile 8 km","8 x 400 m a 3:40, rec 90\"","Facile 8 km + allunghi","Lungo 16 km, ultimi 5 a 4:30"],
['Specifica',51,"5 x 2 km a 3:55, rec 90\"","Facile 8 km","6 x 800 m a 3:45, rec 90\"","Facile 6 km + allunghi","Lungo 14 km, ultimi 4 a 4:30"],
['Rifinitura',42,"3 x 2 km a 3:55, rec 90\". Risc. e defat. 2 km","Facile 8 km","6 x 400 m a 3:45, rec 90\"","Facile 6 km + allunghi","Lungo 12 km facile"],
['Rifinitura',37,"4 x 1 km a 3:55, rec 90\"","Facile 6 km","15' facili + 4 allunghi","20' facili + 4 allunghi leggeri","GARA 10 km! 1° km a 4:00, poi 3:55"]
];
function originalPlan() {
  const DEL = [3, 7, 11];
  const weeks = P0.map((p, w) => {
    const d = Array.from({length: 7}, () => ({t: R, fa: '', fb: ''}));
    d[1].t = p[2]; d[2].t = p[3]; d[3].t = p[4]; d[5].t = p[5]; d[6].t = p[6];
    d[1].fa = w === 15 ? '' : w === 14 ? "Forza leggera 20' (2 serie)" : DEL.includes(w) ? 'Forza A leggera (2 serie)' : 'Forza A, dopo la corsa';
    d[4].fb = (w < 14 && !DEL.includes(w)) ? "Forza B leggera 25'" : '';
    return {phase: p[0], km: p[1], deload: DEL.includes(w), days: d};
  });
  return {start: '2026-11-30', weeks};
}

function defaults() {
  return {
    v: 2,
    profile: {name: 'Matt', weight: '', targetWeight: '78', refLabel: 'Mezza maratona', refKm: 21.0975, refSec: 5220, threshold: '4:30 al km a 180 bpm'},
    goal: {dist: 10, sec: 2400, label: '10 km sotto i 40 minuti'},
    plan: originalPlan(),
    tables: {
      ritmi: {head: ['Tipo', 'Passo al km'], rows: [['Facile / rigenerante','5:30 - 5:50'],['Lungo','5:15 - 5:30, finale più veloce'],['Medio / progressivo','4:40 - 4:50'],['Soglia (obiettivo finale)','4:10 - 4:20'],['Passo gara 10 km','3:55'],['Ripetute veloci 400-1000 m','3:40 - 3:50'],['Allunghi / ripetute corte','3:30']]},
      forzaA: {head: ['Esercizio','Serie','Sett. 1-4','5-9','10-14'], rows: [['Affondo bulgaro','3 x 8 per gamba','2 x 10 kg','2 x 12 kg','2 x 14 kg'],['Stacco rumeno','3 x 8','40 kg (o 2 x 16)','45 kg (o 2 x 18)','50 kg (o 2 x 20)'],['Step-up','3 x 8 per gamba','2 x 8 kg','2 x 10 kg','2 x 12 kg'],['Polpacci a una gamba','3 x 12 per gamba','10 kg','12 kg','16 kg'],['Plank','3 serie','40 sec','45 sec','50 sec'],['Plank laterale','3 serie per lato','30 sec','35 sec','40 sec'],['Ponte glutei a una gamba','3 x 10 per gamba','10 kg','15 kg','20 kg']]},
      forzaB: {head: ['Esercizio','Serie','Sett. 1-4','5-9','10-14'], rows: [['Affondo bulgaro','2 x 8 per gamba','2 x 8 kg','2 x 10 kg','2 x 10 kg'],['Polpacci a una gamba','3 x 12 per gamba','10 kg','12 kg','16 kg'],['Plank','3 serie','40 sec','45 sec','50 sec'],['Plank laterale','3 serie per lato','30 sec','35 sec','40 sec'],['Camminata con elastico','3 x 12 passi per lato','elastico leggero','elastico medio','elastico forte'],['Tibiale al muro','3 serie','15 rip','18 rip','20 rip']]},
      dieta: {fixed: true, head: ['Giorno','Proteine','Carbo','Grassi'], rows: [['Riposo','135','275','95'],['Solo Forza B','135','300','95'],['Facile','135','415','95'],['Qualità','135','450','95'],['Qualità + Forza A','135','500','95'],['Lungo','135','540','95'],['Gara: colazione 3 h prima','15','85','10'],['Gara: dopo, entro 1 h','25','80','5']]},
      gara: {head: ['Km','Passo'], rows: [['1','3:58-4:00, partenza controllata'],['2-8','3:55-3:56, costante'],['9','3:50-3:52, inizi a stringere'],['10','3:40-3:45 o meglio, volata negli ultimi 300-400 m']]}
    },
    text: {
      dieta: "Per salire piano verso 78 kg, circa 0,2-0,25 kg a settimana. Pesati 1-2 volte a settimana a digiuno: sopra 0,3 kg a settimana togli 40 g di carboidrati, se dopo 3 settimane non sali aggiungine 40 g. Nelle settimane di scarico togli 50 g di carboidrati nei giorni di corsa. Dopo qualità e lungo: 25-30 g di proteine con 60-80 g di carboidrati entro 1 ora.",
      gara: "Chiusura prevista tra 39:00 e 39:30. Usa il passo del giro sul Garmin con avviso tra 3:50 e 4:00. Se al km 5 sei oltre 19:50, non rincorrere: tieni il ritmo e valuta dal km 7. Colazione 3 ore prima, riscaldamento 15 minuti facili + 4 allunghi.",
      forza: "Scarico (sett. 4, 8, 12): 2 serie. Penultima settimana: 2 serie con carichi -30%. Settimana della gara: niente forza. Peso giusto: 2 ripetizioni di riserva all'ultima serie. Mai gambe pesanti nei 2 giorni prima di una gara o di un test.",
      note: "Punto di partenza: mezza in 1:27, soglia 4:30 al km a 180 bpm, test recente sui 10 km a 4:56 al km. Il motore c'è: il lavoro è ricostruire la velocità e alzare la soglia verso 4:05-4:10.\nScarichi alle settimane 4, 8 e 12. Test dei 5 km nella 12: se esce intorno a 19:30, il 40 minuti è alla portata.\nSe un dolore peggiora, salta la seduta. Scheda indicativa: non sostituisce un allenatore o un medico dello sport."
    },
    runs: [], done: {}, weights: [],
    strava: {clientId: '', clientSecret: '', access: '', refresh: '', expires: 0, athlete: '', lastSync: 0},
    archive: []
  };
}

/* ---------------- stato ---------------- */
const LS = 'matt-run-v2';
let S = load();
const view = {tab: 'oggi', wk: null, prefill: null, edit: null, gen: null, syncing: false};

function load() {
  const d = defaults();
  try {
    const j = JSON.parse(localStorage.getItem(LS) || 'null');
    if (j && j.v === 2) {
      for (const k of Object.keys(d)) if (j[k] !== undefined) d[k] = (typeof d[k] === 'object' && !Array.isArray(d[k]) && d[k]) ? {...d[k], ...j[k]} : j[k];
      return d;
    }
    // migrazione dalla vecchia app "Corsa" se usata nello stesso browser
    const old = JSON.parse(localStorage.getItem('mat-app-v1') || 'null');
    if (old) { if (old.start) d.plan.start = old.start; if (Array.isArray(old.runs)) d.runs = old.runs; if (old.done) d.done = old.done; }
  } catch (e) {}
  return d;
}
function save() { try { localStorage.setItem(LS, JSON.stringify(S)); } catch (e) { toast('Memoria piena: esporta un backup'); } }

function toast(msg, ms = 2800) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => t.hidden = true, ms); }

/* ---------------- logica della scheda ---------------- */
const NW = () => S.plan.weeks.length;
const raceDate = () => { // giorno con "GARA" nell'ultima settimana, altrimenti ultimo giorno
  const w = NW() - 1, i = S.plan.weeks[w].days.findIndex(d => isRace(d.t));
  return addD(S.plan.start, w * 7 + (i < 0 ? 6 : i));
};
function locate(date) {
  const d = diff(date, S.plan.start);
  if (d < 0) return {before: true, d};
  const w = Math.floor(d / 7); if (w >= NW()) return {after: true, d};
  return {w, i: d % 7};
}
function currentWeek() { const L = locate(today()); return L.before ? 0 : L.after ? NW() - 1 : L.w; }
function dayInfo(w, i) {
  const d = S.plan.weeks[w].days[i];
  const q = isQ(d.t), race = isRace(d.t), rest = isRest(d.t);
  return {...d, q, race, rest, off: rest && !d.fa && !d.fb, long: /lungo/i.test(d.t) && !race};
}
const runsOn = date => S.runs.filter(r => r.date === date);
function weekRuns(w) { const a = addD(S.plan.start, w * 7), b = addD(a, 6); return S.runs.filter(r => r.date >= a && r.date <= b); }
const sumKm = rs => rs.reduce((a, r) => a + r.km, 0);
const isDone = date => !!(S.done[date] || runsOn(date).length);

const DIETK = ['rest', 'forza', 'facile', 'qual', 'qualForza', 'lungo', 'garaPre', 'garaPost'];
function macros(d) {
  const row = k => { const r = S.tables.dieta.rows[DIETK.indexOf(k)] || []; return {p: r[1], c: r[2], f: r[3]}; };
  if (d.race) { const m = row('garaPre'); m.note = 'Colazione di gara, 3 ore prima. Dopo la gara: ' + (S.tables.dieta.rows[7] || []).slice(1).join(' / ') + ' g (P/C/G)'; return m; }
  if (d.long) return row('lungo');
  if (d.q && d.fa) return row('qualForza');
  if (d.q) return row('qual');
  if (!d.rest) return row('facile');
  if (d.fb || d.fa) return row('forza');
  return row('rest');
}

/* ---------------- azioni sui dati ---------------- */
function addRun(r) {
  const id = r.id || ('run_' + r.date.replace(/-/g, '') + '_' + Math.round(r.km * 100) + '_' + Math.round(r.sec));
  const doc = {id, date: r.date, km: Math.round(r.km * 100) / 100, sec: Math.round(r.sec), hr: r.hr || 0, note: r.note || '', src: r.src || 'manuale', elev: r.elev || 0, race: !!r.race};
  const i = S.runs.findIndex(x => x.id === id);
  if (i >= 0) { if (doc.src === 'strava') { S.runs[i] = doc; return 'upd'; } return false; }
  if (doc.src === 'strava') // la stessa corsa inserita a mano o da CSV viene sostituita da quella di Strava
    S.runs = S.runs.filter(x => !(x.src !== 'strava' && x.date === doc.date && Math.abs(x.km - doc.km) < 0.3));
  else if (S.runs.some(x => x.src === 'strava' && x.date === doc.date && Math.abs(x.km - doc.km) < 0.3)) return false;
  S.runs.push(doc); return true;
}
function toggleDone(date) { if (S.done[date]) delete S.done[date]; else S.done[date] = 1; save(); render(); }

/* ---------------- STRAVA ---------------- */
const ST = {auth: 'https://www.strava.com/oauth/authorize', token: 'https://www.strava.com/oauth/token', api: 'https://www.strava.com/api/v3'};
const redirectUri = () => location.origin + location.pathname;
const stravaOn = () => !!S.strava.refresh;

function stravaConnect() {
  const id = ($('#sid')?.value || S.strava.clientId).trim(), sec = ($('#ssec')?.value || S.strava.clientSecret).trim();
  if (!id || !sec) return toast('Inserisci Client ID e Client Secret');
  S.strava.clientId = id; S.strava.clientSecret = sec; save();
  const u = new URL(ST.auth);
  u.search = new URLSearchParams({client_id: id, redirect_uri: redirectUri(), response_type: 'code', approval_prompt: 'auto', scope: 'read,activity:read_all'});
  location.href = u.toString();
}
async function tokenCall(params) {
  const r = await fetch(ST.token, {method: 'POST', headers: {'Content-Type': 'application/x-www-form-urlencoded'},
    body: new URLSearchParams({client_id: S.strava.clientId, client_secret: S.strava.clientSecret, ...params})});
  if (!r.ok) throw new Error('Strava ha rifiutato l\'accesso (' + r.status + '). Controlla Client ID e Secret.');
  const j = await r.json();
  S.strava.access = j.access_token; S.strava.refresh = j.refresh_token; S.strava.expires = j.expires_at;
  if (j.athlete) S.strava.athlete = [j.athlete.firstname, j.athlete.lastname].filter(Boolean).join(' ');
  save();
}
async function handleOAuthReturn() {
  const q = new URLSearchParams(location.search);
  if (!q.has('code') && !q.has('error')) return;
  history.replaceState(null, '', redirectUri());
  if (q.get('error')) return toast('Collegamento a Strava annullato');
  if (!/activity:read/.test(q.get('scope') || '')) toast('Serve il permesso di leggere le attività: riprova e lascia la spunta');
  try { await tokenCall({code: q.get('code'), grant_type: 'authorization_code'}); toast('Strava collegato!'); view.tab = 'corse'; await stravaSync(true); }
  catch (e) { toast(e.message, 5000); }
}
async function accessToken() {
  if (S.strava.access && S.strava.expires - 120 > Date.now() / 1000) return S.strava.access;
  await tokenCall({grant_type: 'refresh_token', refresh_token: S.strava.refresh});
  return S.strava.access;
}
async function stravaSync(manual) {
  if (!stravaOn() || view.syncing) return;
  if (!navigator.onLine) { if (manual) toast('Sei offline: sincronizzo quando torna la rete'); return; }
  view.syncing = true; render();
  try {
    const tok = await accessToken();
    // prima volta: 10 settimane prima dell'inizio della scheda; poi dall'ultima sincronizzazione (con 3 giorni di margine)
    const from = S.strava.lastSync ? S.strava.lastSync - 3 * 86400 : parseD(addD(S.plan.start, -70)).getTime() / 1000;
    let page = 1, added = 0, upd = 0;
    while (page < 20) {
      const r = await fetch(`${ST.api}/athlete/activities?after=${Math.floor(from)}&per_page=100&page=${page}`, {headers: {Authorization: 'Bearer ' + tok}});
      if (r.status === 401) { S.strava.access = ''; throw new Error('Accesso a Strava scaduto: ricollega'); }
      if (r.status === 429) throw new Error('Troppe richieste a Strava: riprova tra 15 minuti');
      if (!r.ok) throw new Error('Errore Strava ' + r.status);
      const list = await r.json();
      for (const a of list) {
        const sport = a.sport_type || a.type;
        if (!/Run/.test(sport) || !(a.distance > 0)) continue;
        const res = addRun({id: 'strava_' + a.id, date: (a.start_date_local || '').slice(0, 10), km: a.distance / 1000, sec: a.moving_time,
          hr: a.average_heartrate ? Math.round(a.average_heartrate) : 0, note: a.name, src: 'strava', elev: Math.round(a.total_elevation_gain || 0), race: a.workout_type === 1});
        if (res === true) added++; else if (res === 'upd') upd++;
      }
      if (list.length < 100) break;
      page++;
    }
    S.strava.lastSync = Math.floor(Date.now() / 1000); save();
    if (manual || added) toast(added ? `Strava: ${added} nuove corse` : 'Strava: tutto aggiornato');
  } catch (e) { toast(e.message || 'Sincronizzazione non riuscita', 5000); }
  view.syncing = false; render();
}
function stravaDisconnect() {
  Object.assign(S.strava, {access: '', refresh: '', expires: 0, athlete: '', lastSync: 0}); save(); render();
  toast('Strava scollegato. Le corse già scaricate restano.');
}

/* ---------------- Garmin CSV (alternativa senza Strava) ---------------- */
function csvRows(text) {
  const rows = []; let row = [], cur = '', q = false;
  text = text.replace(/^﻿/, '');
  const first = text.split(/\r?\n/)[0] || '';
  const sep = (first.match(/;/g) || []).length > (first.match(/,/g) || []).length ? ';' : ',';
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) { if (c === '"') { if (text[i + 1] === '"') { cur += '"'; i++; } else q = false; } else cur += c; }
    else if (c === '"') q = true; else if (c === sep) { row.push(cur); cur = ''; }
    else if (c === '\n') { row.push(cur); rows.push(row); row = []; cur = ''; } else if (c !== '\r') cur += c;
  }
  if (cur !== '' || row.length) { row.push(cur); rows.push(row); }
  return rows.filter(r => r.some(x => x.trim() !== ''));
}
function dateP(s) { s = String(s || '').trim(); let m = s.match(/^(\d{4})-(\d{2})-(\d{2})/); if (m) return m[1] + '-' + m[2] + '-' + m[3];
  m = s.match(/^(\d{1,2})[\/.](\d{1,2})[\/.](\d{4})/); if (m) return m[3] + '-' + pad(m[2]) + '-' + pad(m[1]); return null; }
function importCsv(text) {
  const rows = csvRows(text); if (rows.length < 2) return {err: 'Il file è vuoto o non è un CSV di Garmin Connect.'};
  const H = rows[0].map(h => h.trim().toLowerCase()), col = (...n) => H.findIndex(h => n.includes(h));
  const cType = col('activity type','tipo di attività','tipo attività'), cDate = col('date','data'), cDist = col('distance','distanza'),
    cTime = col('time','tempo','durata','tempo trascorso'), cHr = col('avg hr','fc media','frequenza cardiaca media'), cTitle = col('title','titolo');
  if (cDate < 0 || cDist < 0 || cTime < 0) return {err: 'Non trovo le colonne data, distanza e tempo.'};
  let added = 0, dup = 0, skip = 0;
  rows.slice(1).forEach(r => {
    if (cType >= 0 && !/run|corsa|trail|tapis|treadmill/.test((r[cType] || '').toLowerCase())) { skip++; return; }
    const date = dateP(r[cDate]), km = numP(r[cDist]), sec = timeP(r[cTime]);
    if (!date || !(km > 0) || !(sec > 0)) { skip++; return; }
    const hr = cHr >= 0 ? numP(r[cHr]) : 0;
    addRun({date, km, sec, hr: isNaN(hr) ? 0 : Math.round(hr), note: cTitle >= 0 ? r[cTitle] : '', src: 'garmin'}) ? added++ : dup++;
  });
  save(); return {added, dup, skip};
}

/* ---------------- PROGRESSI: cosa rileva l'app ---------------- */
function analysis() {
  const t = today();
  const recent = S.runs.filter(r => diff(t, r.date) >= 0 && diff(t, r.date) <= 70 && r.km >= 3);
  // stima 10 km: miglior prestazione recente riportata ai 10 km (Riegel). Le gare/test pesano di più.
  let best = null;
  for (const r of recent) {
    const t10 = riegel(r.sec, r.km, 10);
    const tagged = r.race || /gara|race|test|parkrun/i.test(r.note);
    if (!best || t10 < best.t10) best = {t10, run: r, tagged};
  }
  const ref = S.profile.refSec && S.profile.refKm ? riegel(S.profile.refSec, S.profile.refKm, 10) : null;
  const goal10 = riegel(S.goal.sec, S.goal.dist, 10);
  // volume
  const km4 = sumKm(S.runs.filter(r => diff(t, r.date) >= 0 && diff(t, r.date) < 28)) / 4;
  // aderenza: sedute fatte / sedute previste nelle ultime 3 settimane della scheda
  let planned = 0, done = 0, plannedKm = 0, doneKm = 0;
  for (let k = 1; k <= 21; k++) {
    const date = addD(t, -k), L = locate(date); if (L.before || L.after) continue;
    const d = dayInfo(L.w, L.i); if (d.rest) continue;
    planned++; if (isDone(date)) done++;
  }
  const cw = currentWeek(), L = locate(t);
  for (let w = Math.max(0, cw - 3); w < cw; w++) { if (L.before) break; plannedKm += S.plan.weeks[w].km; doneKm += sumKm(weekRuns(w)); }
  const adher = planned ? done / planned : null;
  // ritmo medio delle corse facili (FC, se c'è) nelle ultime 3 settimane contro le 3 precedenti
  const easy = (a, b) => S.runs.filter(r => diff(t, r.date) >= a && diff(t, r.date) < b && r.km >= 5 && r.sec / r.km > goal10 / 10 * 1.25);
  const avgP = rs => rs.length ? rs.reduce((a, r) => a + r.sec, 0) / sumKm(rs) : null;
  const easyNow = avgP(easy(0, 21)), easyBefore = avgP(easy(21, 42));

  const tips = [];
  const est = best ? best.t10 : null;
  if (L.after) tips.push({k: 'good', t: 'La scheda è finita. Crea la prossima qui sotto con il nuovo obiettivo: l\'app parte dal livello che ha rilevato.'});
  if (est && est <= goal10 * 0.99) tips.push({k: 'good', t: `Dalle corse recenti sei già sotto l'obiettivo (stima 10 km ${dur(est)}). Puoi alzare l'asticella: prova a rigenerare la scheda con un obiettivo più ambizioso.`, act: 'harder'});
  else if (est && !L.before && L.w > NW() * 0.6 && est > goal10 * 1.06) tips.push({k: 'warn', t: `La stima attuale (${dur(est)} sui 10 km) è ancora lontana dall'obiettivo (${dur(goal10)}). Valuta un obiettivo intermedio o più settimane.`, act: 'easier'});
  if (S.runs.length && adher !== null && planned >= 5 && adher < 0.7) tips.push({k: 'warn', t: `Nelle ultime 3 settimane hai fatto ${done} sedute su ${planned}. Se la scheda è troppo carica, rigenerala con meno km settimanali.`, act: 'lessvol'});
  if (adher !== null && planned >= 5 && adher >= 0.9) tips.push({k: 'good', t: `Ottima costanza: ${done} sedute su ${planned} nelle ultime 3 settimane.`});
  if (plannedKm && doneKm > plannedKm * 1.15) tips.push({k: 'warn', t: `Stai correndo più km del previsto (${doneKm.toFixed(0)} contro ${plannedKm} nelle ultime settimane): attenzione al sovraccarico.`});
  if (easyNow && easyBefore && easyBefore - easyNow > 5) tips.push({k: 'good', t: `Le corse facili sono più veloci di ${Math.round(easyBefore - easyNow)} secondi al km rispetto a 3 settimane fa: segno che la forma sale.`});
  if (!S.runs.length) tips.push({k: '', t: 'Ancora nessuna corsa: collega Strava (sezione Corse) o registra le corse a mano per vedere i progressi.'});
  return {best, ref, est, goal10, km4, adher, planned, done, easyNow, easyBefore, tips};
}

/* ---------------- GENERATORE DI SCHEDE ---------------- */
// Ricrea una scheda con la stessa struttura della scheda originale
// (base e velocità → soglia → specifica → rifinitura, scarico ogni 4 settimane, test, forza A/B),
// calcolando ritmi e volumi da livello attuale e obiettivo.
function generate({dist, goalSec, race, start, curT10, curKm}) {
  const days = diff(race, start);
  if (days < 0) return {err: 'La data della gara è prima dell\'inizio.'};
  const N = Math.floor(days / 7) + 1, raceIdx = days % 7;
  if (N < 6) return {err: 'Servono almeno 6 settimane tra inizio e gara.'};
  if (N > 24) return {err: 'Massimo 24 settimane: sposta più avanti la data di inizio.'};
  const dk = dist < 6 ? 5 : dist < 15 ? 10 : dist < 30 ? 21 : 42;
  const RP = goalSec / dist;                                   // passo gara obiettivo
  const g10 = riegel(goalSec, dist, 10) / 10;                  // passo 10 km equivalente all'obiettivo
  const c10 = Math.max(curT10 / 10, g10);                      // passo 10 km attuale (mai più lento… dell'obiettivo se sei già oltre)
  const T = N >= 8 ? 2 : 1, M = N - T;
  const nb = Math.max(1, Math.round(M * 0.29)), ns = Math.max(1, Math.round(M * 0.36)), nsp = M - nb - ns;
  const peak = {5: 45, 10: 55, 21: 62, 42: 72}[dk], longCap = {5: 14, 10: 16, 21: 21, 42: 32}[dk];
  const fP = s => fp(s);
  const weeks = []; let vol = clamp(curKm || peak * 0.75, 20, peak), lastFull = vol;
  for (let w = 0; w < N; w++) {
    const phase = w < nb ? 'Base e velocità' : w < nb + ns ? 'Soglia' : w < M ? 'Specifica' : 'Rifinitura';
    const k = phase === 'Base e velocità' ? w : phase === 'Soglia' ? w - nb : phase === 'Specifica' ? w - nb - ns : w - M;
    const deload = w < M && w % 4 === 3 && w !== M - 1;
    const f = M > 1 ? Math.min(1, w / (M - 1)) : 1;
    const p = c10 + (g10 - c10) * f;                          // passo 10 km di riferimento questa settimana
    if (w > 0) { if (w >= M) vol = peak * (w === N - 1 ? 0.65 : 0.78); else if (deload) vol = lastFull * 0.78; else vol = Math.min(peak, lastFull * 1.07); }
    if (!deload && w < M) lastFull = vol;
    const L = Math.min(longCap, Math.round(vol * {5: 0.3, 10: 0.3, 21: 0.34, 42: 0.42}[dk]));
    const d = Array.from({length: 7}, () => ({t: R, fa: '', fb: ''}));
    let fixed = 0; const easyDays = [];
    const setQ = (i, t, km) => { d[i].t = t; fixed += km; };
    const setE = (i, suffix = '') => { easyDays.push([i, suffix]); };

    if (w >= M && w === N - 1) {                               // settimana della gara
      const tpl = {[-1]: "20' facili + 4 allunghi leggeri", [-2]: R, [-3]: "15' facili + 4 allunghi", [-4]: 'Facile 6 km', [-5]: `4 x 1 km a ${fP(Math.min(RP, p))}, rec 90"`, [-6]: R};
      for (let i = 0; i < 7; i++) { const o = i - raceIdx; d[i].t = o === 0 ? `GARA ${distName(dist)}! Primo km a ${fP(RP + 4)}, poi ${fP(RP)}` : o > 0 ? 'Recupero: riposo o 20\' facilissimi' : (tpl[o] || R); }
      weeks.push({phase, km: Math.round(vol), deload: false, days: d}); continue;
    }
    if (phase === 'Base e velocità') {
      if (deload) { setE(1); setQ(2, `5 x 400 m a ${fP(p * 0.975)}, rec 90" (scarico)`, 6); setE(3); setE(5); setQ(6, `Lungo ${Math.round(L * 0.8)} km facile`, Math.round(L * 0.8)); }
      else {
        const n = Math.min(8, 6 + k), m = clamp(Math.round(vol * 0.2), 8, 14);
        setE(1, ' + 6 allunghi da 100 m'); setQ(2, `${n} x 400 m a ${fP(p * 0.975)}, rec 90". Risc. e defat. 2 km`, 4 + n * 0.6); setE(3);
        setQ(5, `Medio ${m} km, ultimi ${k >= 2 ? 4 : 3} a ${fP(p * 1.2)}`, m); setQ(6, `Lungo ${L} km facile, ultimi 2 a ${fP(p * 1.27)}`, L);
      }
    } else if (phase === 'Soglia') {
      const tp = p * 1.085;
      if (deload) { setQ(1, `3 x 2 km a ${fP(tp)}, rec 2' (scarico)`, 10); setE(2); setQ(3, `6 x 400 m a ${fP(p * 0.955)}, rec 75"`, 7); setE(5); setQ(6, `Lungo ${Math.round(L * 0.8)} km facile`, Math.round(L * 0.8)); }
      else {
        const last = w === nb + ns - 1 && ns >= 3;
        const reps = k < 2 ? 4 : 5;
        if (last) setQ(1, `Tempo run ${dk >= 21 ? 8 : 6} km a ${fP(tp)}. Risc. e defat. 2 km`, (dk >= 21 ? 8 : 6) + 4);
        else setQ(1, `${reps} x 2 km a ${fP(tp)}, rec 2'. Risc. e defat. 2 km`, 4 + reps * 2 + 0.5 * reps);
        setE(2); const n4 = k === 2 ? 10 : 8; setQ(3, `${n4} x 400 m a ${fP(p * 0.955)}, rec 75"`, 4 + n4 * 0.6); setE(5, ' + allunghi');
        const fin = dk === 42 ? `ultimi 8 a ${fP(RP)}` : `ultimi ${k >= 2 ? 5 : 4} a ${fP(p * 1.19)}`;
        setQ(6, `Lungo ${L} km, ${fin}`, L);
      }
    } else if (phase === 'Specifica') {
      if (deload) {                                            // scarico con TEST
        const test = dk === 5 ? `TEST: 3 km a tutta, obiettivo ${dur(riegel(goalSec, dist, 3))} o meglio` : `TEST: 5 km a tutta, obiettivo ${dur(riegel(goalSec, dist, 5))} o meglio`;
        setE(1, ' (scarico)'); setE(2); setQ(3, test + '. Risc. e defat. 2 km', 9); setE(5); setQ(6, `Lungo ${Math.round(L * 0.75)} km facile`, Math.round(L * 0.75));
      } else {
        const SP = {
          5: [`5 x 1 km a ${fP(RP)}, rec 2'`, `4 x 1200 m a ${fP(RP)}, rec 2'`, `3 x 1600 m a ${fP(RP)}, rec 2'30"`, `6 x 1 km a ${fP(RP - 2)}, rec 90"`],
          10: [`5 x 2 km a ${fP(RP + 5)}, rec 90"`, `3 x 3 km a ${fP(RP + 3)}, rec 2'`, `2 x 4 km a ${fP(RP + 5)}, rec 2'`, `5 x 2 km a ${fP(RP)}, rec 90"`],
          21: [`3 x 4 km a ${fP(RP)}, rec 2'`, `2 x 6 km a ${fP(RP)}, rec 3'`, `12 km continui a ${fP(RP + 3)}`, `3 x 5 km a ${fP(RP - 2)}, rec 2'`],
          42: [`3 x 5 km a ${fP(RP)}, rec 2'`, `2 x 8 km a ${fP(RP)}, rec 3'`, `16 km continui a ${fP(RP)}`, `3 x 6 km a ${fP(RP - 3)}, rec 2'`]
        }[dk];
        const SPkm = {5: 9, 10: 15, 21: 18, 42: 22}[dk];
        const fast = dk >= 21 ? [`6 x 1 km a ${fP(p * 0.98)}, rec 90"`, `5 x 1600 m a ${fP(p * 1.0)}, rec 2'`] : [`10 x 400 m a ${fP(p * 0.94)}, rec 90"`, `6 x 800 m a ${fP(p * 0.955)}, rec 90"`];
        setQ(1, (w === M - 1 ? SP[SP.length - 1] : SP[k % (SP.length - 1)]) + '. Risc. e defat. 2 km', SPkm); setE(2); setQ(3, fast[k % 2], 9); setE(5, ' + allunghi');
        const fin = dk === 42 ? `ultimi 12 a ${fP(RP)}` : dk === 21 ? `ultimi 6 a ${fP(RP)}` : `ultimi ${k % 2 ? 5 : 4} a ${fP(p * 1.15)}`;
        setQ(6, `Lungo ${L} km, ${fin}`, L);
      }
    } else {                                                   // rifinitura, penultima settimana
      setQ(1, `3 x 2 km a ${fP(Math.min(RP, p))}, rec 90". Risc. e defat. 2 km`, 10); setE(2); setQ(3, `6 x 400 m a ${fP(p * 0.955)}, rec 90"`, 7); setE(5, ' + allunghi');
      const lr = dk === 42 ? 20 : dk === 21 ? 14 : 12; setQ(6, `Lungo ${lr} km facile`, lr);
    }
    const e = clamp(Math.round((vol - fixed) / Math.max(1, easyDays.length)), 5, 12);
    for (const [i, suf] of easyDays) { d[i].t = `Facile ${e} km${suf}`; fixed += e; }
    // forza: A il martedì, B il venerdì (come la scheda originale)
    d[1].fa = w === N - 2 ? "Forza leggera 20' (2 serie)" : deload ? 'Forza A leggera (2 serie)' : 'Forza A, dopo la corsa';
    d[4].fb = (!deload && w < M) ? "Forza B leggera 25'" : '';
    weeks.push({phase, km: Math.round(fixed), deload, days: d});
  }
  const g = g10;
  const ritmi = [['Facile / rigenerante', fP(g * 1.4) + ' - ' + fP(g * 1.48)], ['Lungo', fP(g * 1.34) + ' - ' + fP(g * 1.4) + ', finale più veloce'],
    ['Medio / progressivo', fP(g * 1.19) + ' - ' + fP(g * 1.23)], ['Soglia (obiettivo finale)', fP(g * 1.06) + ' - ' + fP(g * 1.1)],
    ['Passo gara ' + distName(dist), fP(RP)], ['Ripetute veloci 400-1000 m', fP(g * 0.935) + ' - ' + fP(g * 0.98)], ['Allunghi / ripetute corte', fP(g * 0.9)]];
  const gara = [['Inizio', fP(RP + 4) + ' il primo ' + (dk >= 21 ? '3 km' : 'km') + ', partenza controllata'], ['Parte centrale', fP(RP) + ' costante'],
    ['Finale', (dk >= 21 ? 'dagli ultimi 3 km ' : 'ultimo km ') + 'più veloce di ' + fP(RP) + ' se stai bene']];
  return {plan: {start, weeks}, ritmi, gara, N, nb, ns, nsp, T, RP, c10, g10, peak};
}

/* ---------------- schermate ---------------- */
function phaseChip(w) { const ph = S.plan.weeks[w].phase, c = PHCOL[ph] || '--acc';
  return `<span class="chip" style="background:color-mix(in srgb,var(${c}) 18%,transparent);color:var(${c})">${esc(ph)}</span>`; }
function tags(d) { return (d.q ? '<span class="chip q">Qualità</span>' : '') + (d.fa ? `<span class="chip">${esc(d.fa)}</span>` : '') + (d.fb ? `<span class="chip">${esc(d.fb)}</span>` : ''); }
function macroLine(m) { return `<div class="stat"><div><b>${esc(m.p)} g</b><span class="small muted">proteine</span></div><div><b>${esc(m.c)} g</b><span class="small muted">carboidrati</span></div><div><b>${esc(m.f)} g</b><span class="small muted">grassi</span></div></div>${m.note ? `<p class="small muted" style="margin-top:6px">${esc(m.note)}</p>` : ''}`; }
function header() {
  return `<div class="top"><img src="icons/icon-192.png" alt=""><h1>Matt Run</h1><span class="sp"></span>
    ${stravaOn() ? `<button class="pill on" data-act="sync" aria-label="Sincronizza Strava">${view.syncing ? 'Sincronizzo…' : 'Strava ↻'}</button>` : `<button class="pill" data-tab="corse">Strava non collegato</button>`}</div>`;
}

function vOggi() {
  const t = today(), L = locate(t), rd = raceDate(), left = diff(rd, t);
  let h = header();
  h += `<div class="board"><div class="big">${Math.max(left, 0)}</div><div class="lbl">giorni alla gara</div><div class="sub">${esc(S.goal.label)} · ${fmtLong(rd)} · passo ${fp(S.goal.sec / S.goal.dist)}</div></div>`;
  if (L.before) h += `<div class="card"><h3>Si parte ${fmtLong(S.plan.start)}</h3><p class="muted">Mancano ${-L.d} giorni. Fino ad allora solo corse facili e riposo.</p></div>`;
  else if (L.after) h += `<div class="card"><h3>La scheda è finita</h3><p class="muted">Vai su Progressi per vedere com'è andata e creare la prossima scheda.</p><div class="row"><button class="btn" data-tab="prog">Crea la prossima scheda</button></div></div>`;
  else {
    const d = dayInfo(L.w, L.i), rs = runsOn(t), m = macros(d);
    h += `<div class="card"><div class="small muted">Settimana ${L.w + 1} di ${NW()} · ${esc(S.plan.weeks[L.w].phase)}${S.plan.weeks[L.w].deload ? ' · scarico' : ''}</div>
      <div class="session">${esc(d.t)}</div>${tags(d)}${isDone(t) ? '<span class="chip ok">Fatta</span>' : ''}
      ${rs.map(r => `<div class="small" style="margin-top:4px">${r.src === 'strava' ? '<span class="chip st">Strava</span>' : ''}<b>${r.km.toFixed(2)} km</b> in ${dur(r.sec)} · ${pace(r.sec, r.km)} al km${r.hr ? ' · ' + r.hr + ' bpm' : ''}</div>`).join('')}
      <div class="row">
        <button class="btn" data-act="log" data-date="${t}">Registra a mano</button>
        <button class="btn alt" data-act="done" data-date="${t}">${S.done[t] ? 'Togli la spunta' : 'Segna come fatta'}</button>
        <button class="btn ghost" data-act="eday" data-w="${L.w}" data-i="${L.i}">Modifica</button>
      </div></div>`;
    h += `<div class="card"><h3>Dieta di oggi</h3>${macroLine(m)}</div>`;
    const wr = weekRuns(L.w), k = sumKm(wr), pk = S.plan.weeks[L.w].km;
    h += `<div class="card"><h3>Questa settimana</h3><div class="bar"><i style="width:${Math.min(100, k / pk * 100)}%"></i></div>
      <div class="small muted">${k.toFixed(1)} km fatti su circa ${pk} previsti</div></div>`;
    const tom = locate(addD(t, 1));
    if (!tom.before && !tom.after) { const dt = dayInfo(tom.w, tom.i); h += `<div class="card"><div class="small muted">Domani</div><div style="font:600 19px var(--disp)">${esc(dt.t)}</div>${tags(dt)}</div>`; }
  }
  return h;
}

function vSett() {
  const w = view.wk ?? currentWeek(), t = today(), W = S.plan.weeks[w];
  const k = sumKm(weekRuns(w));
  let h = `<div class="wknav"><button data-act="wk" data-n="-1" aria-label="Settimana precedente" ${w === 0 ? 'disabled' : ''}>‹</button>
    <div style="text-align:center"><h2 style="margin:0">Settimana ${w + 1}</h2><div class="small muted">${fmtD(addD(S.plan.start, w * 7))} - ${fmtD(addD(S.plan.start, w * 7 + 6))}</div></div>
    <button data-act="wk" data-n="1" aria-label="Settimana successiva" ${w === NW() - 1 ? 'disabled' : ''}>›</button></div>`;
  h += `<div>${phaseChip(w)}${W.deload ? '<span class="chip">Scarico</span>' : ''}</div>`;
  h += `<div class="card" style="margin-top:6px"><div class="bar"><i style="width:${Math.min(100, k / W.km * 100)}%"></i></div><div class="small muted">${k.toFixed(1)} km fatti su circa ${W.km} previsti</div></div>`;
  for (let i = 0; i < 7; i++) {
    const date = addD(S.plan.start, w * 7 + i), d = dayInfo(w, i), rs = runsOn(date), done = isDone(date);
    h += `<div class="lane ${date === t ? 'today' : ''} ${done ? 'done' : ''} ${d.off ? 'rest' : ''}">
      <div class="lh"><span>${DAYL[i]}</span><span class="muted">${fmtD(date)}</span></div>
      <div class="lt">${esc(d.t)}</div>${tags(d)}
      ${rs.length ? `<div class="small"><b>${sumKm(rs).toFixed(1)} km</b> a ${pace(rs.reduce((a, r) => a + r.sec, 0), sumKm(rs))} al km${rs.some(r => r.src === 'strava') ? ' · Strava' : ''}</div>` : ''}
      <div class="rail"><i></i></div>
      <div class="row" style="margin-top:8px">
      ${d.off ? '' : `<button class="btn alt sm" data-act="log" data-date="${date}">Registra</button>
      <button class="btn ghost sm" data-act="done" data-date="${date}">${S.done[date] ? 'Togli spunta' : 'Fatta'}</button>`}
      <button class="btn ghost sm" data-act="eday" data-w="${w}" data-i="${i}">Modifica</button></div>
    </div>`;
  }
  return h;
}

function vPiano() {
  const cw = currentWeek(), L = locate(today());
  let h = `<h2>La scheda</h2><p class="muted small">${esc(S.goal.label)}. Dal ${fmtLong(S.plan.start)} alla gara di ${fmtLong(raceDate())}. Tocca «Modifica» su qualsiasi giorno o settimana.</p>`;
  S.plan.weeks.forEach((W, w) => {
    const cur = !L.before && !L.after && w === cw;
    h += `<details class="${cur ? 'cur' : ''}" ${cur ? 'open' : ''}><summary><span><span class="wk-title">Settimana ${w + 1}</span> ${W.deload ? '<span class="chip">Scarico</span>' : ''}<br>${phaseChip(w)}</span><span class="small muted">circa ${W.km} km</span></summary><div class="in">`;
    W.days.forEach((d, i) => {
      h += `<div class="dline"><b>${DAYN[i]}</b><div>${esc(d.t)}${d.fa ? `<div class="small muted">+ ${esc(d.fa)}</div>` : ''}${d.fb ? `<div class="small muted">${esc(d.fb)}</div>` : ''}</div><button class="edit" data-act="eday" data-w="${w}" data-i="${i}">Modifica</button></div>`;
    });
    h += `<div class="row"><button class="btn ghost sm" data-act="eweek" data-w="${w}">Modifica settimana</button></div></div></details>`;
  });
  h += `<div class="card"><h3>Date e obiettivo</h3>
    <label for="st">Inizio della scheda (lunedì)</label><input id="st" type="date" value="${S.plan.start}">
    <label for="gl">Nome dell'obiettivo</label><input id="gl" value="${esc(S.goal.label)}">
    <div class="row"><button class="btn alt" data-act="saveplanmeta">Salva</button>
    <button class="btn ghost" data-act="addweek">Aggiungi una settimana</button></div>
    <p class="small muted" style="margin-top:8px">Per una scheda completamente nuova, con nuovo obiettivo, usa «Nuova scheda» in Progressi.</p></div>`;
  if (S.archive.length) {
    h += `<div class="card"><h3>Schede precedenti</h3>${S.archive.map((a, j) => `<div class="run"><div><b>${esc(a.goal.label)}</b><div class="small muted">dal ${fmtD(a.plan.start)} · ${a.plan.weeks.length} settimane</div></div><div><button class="btn ghost sm" data-act="restore" data-j="${j}">Ripristina</button></div></div>`).join('')}</div>`;
  }
  return h;
}

function chart() {
  const n = NW(), W = 336, H = 130, pb = 22, gap = W / n, bw = Math.max(3, gap / 2 - 2);
  let mx = Math.max(30, ...S.plan.weeks.map((x, w) => Math.max(x.km, sumKm(weekRuns(w)))));
  let s = `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Chilometri previsti e fatti per settimana">`;
  for (let w = 0; w < n; w++) {
    const x = 4 + w * gap, ph = S.plan.weeks[w].km / mx * (H - pb - 8), ah = sumKm(weekRuns(w)) / mx * (H - pb - 8);
    s += `<rect x="${x}" y="${H - pb - ph}" width="${bw}" height="${ph}" rx="2" fill="none" stroke="var(--muted)" stroke-width="1.2"/>`;
    s += `<rect x="${x + bw + 1}" y="${H - pb - ah}" width="${bw}" height="${ah}" rx="2" fill="var(--acc)"/>`;
    if (w % 3 === 0 || w === n - 1) s += `<text x="${x + bw}" y="${H - 6}" font-size="11" text-anchor="middle" fill="var(--muted)">${w + 1}</text>`;
  }
  return s + `</svg><div class="small muted">Contorno: km previsti. Pieno: km fatti. In basso il numero della settimana.</div>`;
}

function vCorse() {
  const rs = [...S.runs].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  const t = today(), last7 = sumKm(rs.filter(r => diff(t, r.date) >= 0 && diff(t, r.date) < 7));
  const pf = view.prefill || {date: t};
  let h = `<h2>Corse</h2>`;
  // Strava
  if (stravaOn()) {
    const ls = S.strava.lastSync ? new Date(S.strava.lastSync * 1000) : null;
    h += `<div class="card"><h3>Strava <span class="chip st">collegato</span></h3>
      <p class="small muted">${S.strava.athlete ? esc(S.strava.athlete) + ' · ' : ''}${ls ? 'ultima sincronizzazione ' + fmtD(ymd(ls)) + ' alle ' + pad(ls.getHours()) + ':' + pad(ls.getMinutes()) : 'mai sincronizzato'}. Le corse del Garmin arrivano qui passando da Strava.</p>
      <div class="row"><button class="btn strava" data-act="sync" ${view.syncing ? 'disabled' : ''}>${view.syncing ? 'Sincronizzo…' : 'Sincronizza ora'}</button><button class="btn ghost" data-act="sdisc">Scollega</button></div></div>`;
  } else {
    h += `<div class="card"><h3>Collega Strava</h3>
      <p class="small">Il Garmin manda le corse a Strava, l'app le prende da lì. Basta farlo una volta:</p>
      <ol class="steps">
        <li>Nell'app Garmin Connect: Altro › Impostazioni › App collegate › Strava (attiva).</li>
        <li>Da browser apri <a href="https://www.strava.com/settings/api" target="_blank" rel="noopener">strava.com/settings/api</a> e crea un'applicazione. Nome: Matt Run. Sito web: <code>${esc(redirectUri())}</code>. <b>Authorization Callback Domain:</b> <code>${esc(location.hostname)}</code></li>
        <li>Copia qui sotto Client ID e Client Secret e tocca «Collega Strava».</li>
      </ol>
      <label for="sid">Client ID</label><input id="sid" inputmode="numeric" value="${esc(S.strava.clientId)}" autocomplete="off">
      <label for="ssec">Client Secret</label><input id="ssec" type="password" value="${esc(S.strava.clientSecret)}" autocomplete="off">
      <div class="row"><button class="btn strava" data-act="sconn">Collega Strava</button></div>
      <p class="small muted" style="margin-top:8px">Le chiavi restano solo su questo telefono.</p></div>`;
  }
  h += `<div class="card"><div class="stat"><div><b>${rs.length}</b><span class="small muted">corse</span></div><div><b>${sumKm(rs).toFixed(0)}</b><span class="small muted">km totali</span></div><div><b>${last7.toFixed(0)}</b><span class="small muted">km ultimi 7 giorni</span></div></div></div>
  <div class="card"><h3>Km per settimana della scheda</h3>${chart()}</div>
  <details id="form" ${view.prefill ? 'open' : ''}><summary><span class="wk-title">Registra a mano</span></summary><div class="in">
    <div class="two"><div><label for="fd">Data</label><input id="fd" type="date" value="${esc(pf.date)}"></div>
    <div><label for="fk">Distanza (km)</label><input id="fk" inputmode="decimal" placeholder="10,5"></div></div>
    <div class="two"><div><label for="ft">Tempo (mm:ss o h:mm:ss)</label><input id="ft" placeholder="45:30"></div>
    <div><label for="fh">FC media</label><input id="fh" inputmode="numeric" placeholder="158"></div></div>
    <label for="fn">Note (scrivi «gara» o «test» se lo è)</label><input id="fn" placeholder="Come ti sentivi">
    <div class="row"><button class="btn" data-act="save">Salva la corsa</button></div></div></details>
  <details><summary><span class="wk-title">Importa CSV da Garmin Connect</span></summary><div class="in">
    <p class="small muted">Alternativa senza Strava. Su connect.garmin.com, da computer: Attività › Esporta CSV. Le corse già presenti non si duplicano.</p>
    <label for="fc">File CSV</label><input id="fc" type="file" accept=".csv,text/csv"></div></details>
  <div class="card"><h3>Le tue corse</h3>`;
  if (!rs.length) h += `<p class="muted">Ancora nessuna corsa.</p>`;
  rs.slice(0, 80).forEach(r => {
    h += `<div class="run"><div><b>${fmtLong(r.date)}</b>${r.note ? ` · ${esc(r.note)}` : ''}<div class="small muted">${r.km.toFixed(2)} km · ${dur(r.sec)}${r.hr ? ` · ${r.hr} bpm` : ''}${r.elev ? ` · +${r.elev} m` : ''} · ${r.src === 'strava' ? 'Strava' : r.src === 'garmin' ? 'CSV Garmin' : 'a mano'}${r.race ? ' · gara' : ''}</div></div>
      <div class="p">${pace(r.sec, r.km)}<div class="small muted" style="font:400 12px var(--body)">al km</div></div>
      <div></div><div style="text-align:right"><button class="btn link" data-act="delrun" data-id="${esc(r.id)}" aria-label="Elimina la corsa del ${fmtD(r.date)}">Elimina</button></div></div>`;
  });
  if (rs.length > 80) h += `<p class="small muted">Mostro le ultime 80 su ${rs.length}.</p>`;
  return h + `</div>`;
}

function vProg() {
  const A = analysis();
  let h = `<h2>Progressi</h2>`;
  h += `<div class="card"><h3>Cosa rileva l'app</h3><div class="stat">
    <div><b>${A.est ? dur(A.est) : '–'}</b><span class="small muted">stima 10 km dalle corse</span></div>
    <div><b>${dur(A.goal10)}</b><span class="small muted">obiettivo (equiv. 10 km)</span></div>
    <div><b>${A.km4.toFixed(0)}</b><span class="small muted">km/sett. ultime 4</span></div>
    <div><b>${A.adher === null ? '–' : Math.round(A.adher * 100) + '%'}</b><span class="small muted">sedute fatte</span></div></div>
    ${A.best ? `<p class="small muted" style="margin-top:8px">Stima dalla corsa del ${fmtD(A.best.run.date)}: ${A.best.run.km.toFixed(2)} km in ${dur(A.best.run.sec)}${A.best.tagged ? ' (gara/test)' : ' (allenamento: la stima è prudente)'}.</p>` : ''}
    ${A.ref ? `<p class="small muted">Riferimento nel profilo: ${esc(S.profile.refLabel)} in ${dur(S.profile.refSec)}, pari a ${dur(A.ref)} sui 10 km.</p>` : ''}
    ${A.easyNow ? `<p class="small muted">Passo medio delle corse facili: ${fp(A.easyNow)} al km${A.easyBefore ? ` (3 settimane fa ${fp(A.easyBefore)})` : ''}.</p>` : ''}
    ${A.tips.map(t => `<div class="tip ${t.k}">${esc(t.t)}${t.act ? `<div class="row" style="margin-top:6px"><button class="btn sm" data-act="genpre" data-k="${t.act}">Prepara la nuova scheda</button></div>` : ''}</div>`).join('')}
  </div>`;
  h += genForm(A);
  return h;
}

function genForm(A) {
  const g = view.gen || {};
  const curT10 = g.curT10 ?? Math.round(Math.min(A.est || Infinity, A.ref || Infinity) === Infinity ? A.goal10 * 1.08 : Math.min(A.est || Infinity, A.ref || Infinity));
  const curKm = g.curKm ?? Math.round(A.km4 || S.plan.weeks[currentWeek()].km);
  const dist = g.dist ?? S.goal.dist, goalSec = g.goalSec ?? S.goal.sec;
  const start = g.start ?? (locate(today()).after || locate(today()).before ? nextMonday() : nextMonday());
  const race = g.race ?? addD(start, 16 * 7 - 1);
  let h = `<div class="card" id="gen"><h3>Nuova scheda</h3>
    <p class="small muted">Dai un nuovo obiettivo: l'app ricrea la scheda con la stessa struttura (base, soglia, specifica, rifinitura, scarichi, test, forza) e calcola ritmi e km partendo dal livello che ha rilevato. Tutto resta modificabile.</p>
    <label for="gd">Distanza della gara</label><select id="gd">${DISTS.map(([k, l]) => `<option value="${k}" ${Math.abs(k - dist) < 0.05 ? 'selected' : ''}>${l}</option>`).join('')}</select>
    <div class="two"><div><label for="gt">Tempo obiettivo</label><input id="gt" value="${dur(goalSec)}" placeholder="39:00"></div>
    <div><label for="gr">Data della gara</label><input id="gr" type="date" value="${race}"></div></div>
    <div class="two"><div><label for="gs">Inizio (lunedì)</label><input id="gs" type="date" value="${start}"></div>
    <div><label for="gk">Km/sett. attuali</label><input id="gk" inputmode="numeric" value="${curKm}"></div></div>
    <label for="gc">Livello attuale: tempo sui 10 km che faresti oggi</label><input id="gc" value="${dur(curT10)}">
    <p class="small muted">Precompilato da quello che l'app ha rilevato. Correggilo se lo conosci meglio.</p>
    <div class="row"><button class="btn" data-act="gen">Crea anteprima</button></div>`;
  if (view.gen && view.gen.res) {
    const r = view.gen.res;
    if (r.err) h += `<div class="tip warn">${esc(r.err)}</div>`;
    else {
      const gap = (r.c10 - r.g10) / r.c10;
      h += `<div class="tip ${gap > 0.08 ? 'warn' : 'good'}">${r.N} settimane: ${r.nb} di base, ${r.ns} di soglia, ${r.nsp} specifiche, ${r.T} di rifinitura. Passo gara ${fp(r.RP)} al km. Picco di circa ${Math.max(...r.plan.weeks.map(w => w.km))} km a settimana.
        ${gap > 0.08 ? `<br>Attenzione: l'obiettivo è più veloce del ${Math.round(gap * 100)}% rispetto al livello attuale. È molto ambizioso: valuta un tempo più alto o più settimane.` : ''}</div>`;
      h += `<details><summary><span class="wk-title">Anteprima settimane</span></summary><div class="in">${r.plan.weeks.map((W, w) => `<p style="margin-top:8px"><b>Settimana ${w + 1}</b> · ${esc(W.phase)}${W.deload ? ' · scarico' : ''} · circa ${W.km} km</p>${W.days.map((d, i) => isRest(d.t) && !d.fa && !d.fb ? '' : `<div class="small">${DAYN[i]}: ${esc(d.t)}${d.fa ? ' + ' + esc(d.fa) : ''}${d.fb ? ' · ' + esc(d.fb) : ''}</div>`).join('')}`).join('')}</div></details>`;
      h += `<details><summary><span class="wk-title">Nuovi ritmi</span></summary><div class="in">${table(['Tipo', 'Passo al km'], r.ritmi)}</div></details>`;
      h += `<div class="row"><button class="btn" data-act="genapply">Usa questa scheda</button><button class="btn ghost" data-act="gencancel">Annulla</button></div>
        <p class="small muted" style="margin-top:6px">La scheda attuale viene archiviata e la puoi ripristinare. Corse, dieta e forza restano.</p>`;
    }
  }
  return h + `</div>`;
}

function table(head, rows, n = []) {
  return `<div class="tw"><table><thead><tr>${head.map((x, i) => `<th class="${n.includes(i) ? 'n' : ''}">${esc(x)}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map((x, i) => `<td class="${n.includes(i) ? 'n' : ''}">${esc(x)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
// tabella modificabile: celle, righe aggiunte/tolte (salvo le tabelle "fixed")
function etable(key, n = []) {
  const T = S.tables[key];
  if (view.edit !== key) return table(T.head, T.rows, n) + `<div class="row"><button class="btn ghost sm" data-act="tedit" data-k="${key}">Modifica</button></div>`;
  return `<div class="tw"><table><thead><tr>${T.head.map(x => `<th>${esc(x)}</th>`).join('')}${T.fixed ? '' : '<th></th>'}</tr></thead><tbody>${T.rows.map((r, ri) => `<tr>${r.map((x, ci) => `<td><input data-tr="${ri}" data-tc="${ci}" value="${esc(x)}" ${T.fixed && ci === 0 ? 'readonly' : ''} aria-label="${esc(T.head[ci])}"></td>`).join('')}${T.fixed ? '' : `<td><button class="btn link" data-act="tdel" data-r="${ri}" aria-label="Elimina riga">✕</button></td>`}</tr>`).join('')}</tbody></table></div>
    <div class="row">${T.fixed ? '' : `<button class="btn ghost sm" data-act="tadd">+ Riga</button>`}<button class="btn sm" data-act="tsave">Salva</button><button class="btn ghost sm" data-act="tcancel">Annulla</button></div>`;
}
function etext(key) {
  if (view.edit !== 'text:' + key) return `<p class="small" style="margin-top:8px;white-space:pre-line">${esc(S.text[key])}</p><div class="row"><button class="btn ghost sm" data-act="xedit" data-k="${key}">Modifica testo</button></div>`;
  return `<textarea id="xt" aria-label="Testo">${esc(S.text[key])}</textarea><div class="row"><button class="btn sm" data-act="xsave" data-k="${key}">Salva</button><button class="btn ghost sm" data-act="tcancel">Annulla</button></div>`;
}

function vAltro() {
  const p = S.profile;
  let h = `<h2>Dieta, forza e info</h2>`;
  h += `<details open><summary><span class="wk-title">Dieta</span><span class="small muted">macro in grammi</span></summary><div class="in">${etable('dieta', [1, 2, 3])}${etext('dieta')}
    <p class="small muted" style="margin-top:8px">La schermata Oggi mostra in automatico i macro giusti in base alla seduta del giorno.</p></div></details>`;
  h += `<details><summary><span class="wk-title">Peso</span><span class="small muted">${S.weights.length ? S.weights[S.weights.length - 1].kg + ' kg' : ''}</span></summary><div class="in">
    <div class="two"><div><label for="wd">Data</label><input id="wd" type="date" value="${today()}"></div><div><label for="wk">Peso (kg)</label><input id="wk" inputmode="decimal" placeholder="76,5"></div></div>
    <div class="row"><button class="btn sm" data-act="wadd">Salva peso</button></div>
    ${weightInfo()}</div></details>`;
  h += `<details><summary><span class="wk-title">Forza A</span><span class="small muted">martedì</span></summary><div class="in">${etable('forzaA')}${etext('forza')}</div></details>`;
  h += `<details><summary><span class="wk-title">Forza B</span><span class="small muted">venerdì, leggera</span></summary><div class="in">${etable('forzaB')}</div></details>`;
  h += `<details><summary><span class="wk-title">Ritmi</span></summary><div class="in">${etable('ritmi')}
    <label for="pc">Calcolatore: passo (mm:ss)</label><input id="pc" value="${fp(S.goal.sec / S.goal.dist)}"><p id="pcout" style="font:700 22px var(--disp);margin-top:6px"></p></div></details>`;
  h += `<details><summary><span class="wk-title">Strategia di gara</span></summary><div class="in">${etable('gara')}${etext('gara')}</div></details>`;
  h += `<details><summary><span class="wk-title">Profilo e note</span></summary><div class="in">
    <div class="two"><div><label for="pn">Nome</label><input id="pn" value="${esc(p.name)}"></div><div><label for="ptw">Peso obiettivo (kg)</label><input id="ptw" value="${esc(p.targetWeight)}"></div></div>
    <label for="prl">Ultima gara di riferimento</label><input id="prl" value="${esc(p.refLabel)}">
    <div class="two"><div><label for="prk">Distanza (km)</label><input id="prk" inputmode="decimal" value="${p.refKm}"></div><div><label for="prs">Tempo</label><input id="prs" value="${dur(p.refSec)}"></div></div>
    <label for="pth">Soglia</label><input id="pth" value="${esc(p.threshold)}">
    <div class="row"><button class="btn sm" data-act="psave">Salva profilo</button></div>
    ${etext('note')}</div></details>`;
  h += `<details><summary><span class="wk-title">Installa sul telefono</span></summary><div class="in small">
    <p>In Chrome su Android: apri l'app, tocca i tre puntini › «Installa app» (o «Aggiungi a schermata Home»). Comparirà l'icona rosa di Matt.</p>
    <p>Una volta installata funziona anche offline: scheda, dieta e corse salvate restano sempre disponibili. Strava si sincronizza quando torna la rete.</p></div></details>`;
  h += `<details><summary><span class="wk-title">Backup</span></summary><div class="in small">
    <p>I dati sono salvati solo su questo telefono. Esporta un backup ogni tanto (e prima di cambiare telefono).</p>
    <div class="row"><button class="btn sm" data-act="export">Esporta backup</button><label class="btn ghost sm" style="margin:0;display:inline-flex;align-items:center;color:var(--ink)">Importa backup<input id="imp" type="file" accept=".json,application/json" hidden></label></div>
    <div class="row"><button class="btn danger sm" data-act="reset">Ripristina la scheda originale</button></div></div></details>`;
  return h;
}
function weightInfo() {
  if (!S.weights.length) return '<p class="small muted" style="margin-top:8px">Pesati 1-2 volte a settimana a digiuno.</p>';
  const ws = [...S.weights].sort((a, b) => a.date.localeCompare(b.date)), last = ws[ws.length - 1];
  const prev = ws.filter(x => diff(last.date, x.date) >= 14).pop();
  let trend = '';
  if (prev) { const perW = (last.kg - prev.kg) / (diff(last.date, prev.date) / 7);
    trend = `<div class="tip ${perW > 0.3 ? 'warn' : perW < 0.05 ? 'warn' : 'good'}">Andamento: ${perW >= 0 ? '+' : ''}${perW.toFixed(2)} kg a settimana. ${perW > 0.3 ? 'Troppo veloce: togli 40 g di carboidrati.' : perW < 0.05 ? 'Fermo: se dura da 3 settimane aggiungi 40 g di carboidrati.' : 'Ritmo giusto.'}</div>`; }
  return trend + ws.slice(-6).reverse().map(w => `<div class="run"><div>${fmtLong(w.date)}</div><div class="p">${w.kg} kg</div></div>`).join('');
}

/* ---------------- dialoghi di modifica ---------------- */
function openDlg(html) { $('#dlgf').innerHTML = html; $('#dlg').showModal(); }
function dlgDay(w, i) {
  const d = S.plan.weeks[w].days[i], date = addD(S.plan.start, w * 7 + i);
  openDlg(`<h3>${DAYL[i]} ${fmtD(date)} · settimana ${w + 1}</h3>
    <label for="dt">Seduta di corsa (scrivi «Riposo» per un giorno libero)</label><textarea id="dt">${esc(d.t)}</textarea>
    <label for="dfa">Forza / extra 1</label><input id="dfa" value="${esc(d.fa)}" placeholder="es. Forza A, dopo la corsa">
    <label for="dfb">Forza / extra 2</label><input id="dfb" value="${esc(d.fb)}" placeholder="es. Forza B leggera 25'">
    <div class="row"><button class="btn" value="ok" data-dact="saveday" data-w="${w}" data-i="${i}">Salva</button><button class="btn ghost" value="cancel">Annulla</button></div>
    <div class="row"><button class="btn ghost sm" value="ok" data-dact="swapnext" data-w="${w}" data-i="${i}">Scambia con il giorno dopo</button></div>`);
}
function dlgWeek(w) {
  const W = S.plan.weeks[w];
  openDlg(`<h3>Settimana ${w + 1}</h3>
    <label for="wp">Fase</label><select id="wp">${Object.keys(PHCOL).map(p => `<option ${p === W.phase ? 'selected' : ''}>${p}</option>`).join('')}</select>
    <label for="wkm">Km previsti</label><input id="wkm" inputmode="numeric" value="${W.km}">
    <label class="check" style="margin-top:12px"><input type="checkbox" id="wdl" ${W.deload ? 'checked' : ''}>Settimana di scarico</label>
    <div class="row"><button class="btn" value="ok" data-dact="saveweek" data-w="${w}">Salva</button><button class="btn ghost" value="cancel">Annulla</button></div>
    ${NW() > 1 ? `<div class="row"><button class="btn danger sm" value="ok" data-dact="delweek" data-w="${w}">Elimina questa settimana</button></div>` : ''}`);
}
$('#dlgf').addEventListener('click', e => {
  const b = e.target.closest('[data-dact]'); if (!b) return;
  const w = +b.dataset.w, i = +b.dataset.i, a = b.dataset.dact;
  if (a === 'saveday') { const d = S.plan.weeks[w].days[i]; d.t = $('#dt').value.trim() || R; d.fa = $('#dfa').value.trim(); d.fb = $('#dfb').value.trim(); toast('Giorno aggiornato'); }
  if (a === 'swapnext') { const A = S.plan.weeks[w].days; if (i < 6) [A[i], A[i + 1]] = [A[i + 1], A[i]]; else if (w < NW() - 1) [A[6], S.plan.weeks[w + 1].days[0]] = [S.plan.weeks[w + 1].days[0], A[6]]; toast('Giorni scambiati'); }
  if (a === 'saveweek') { const W = S.plan.weeks[w]; W.phase = $('#wp').value; W.km = Math.round(numP($('#wkm').value)) || W.km; W.deload = $('#wdl').checked; toast('Settimana aggiornata'); }
  if (a === 'delweek') { if (!confirm('Eliminare la settimana ' + (w + 1) + '?')) { e.preventDefault(); return; } S.plan.weeks.splice(w, 1); view.wk = null; toast('Settimana eliminata'); }
  save(); setTimeout(render, 0);
});

/* ---------------- render ---------------- */
const TABS = [['oggi', 'Oggi'], ['sett', 'Settimana'], ['piano', 'Scheda'], ['corse', 'Corse'], ['prog', 'Progressi'], ['altro', 'Dieta+']];
function render() {
  const a = document.activeElement;
  if (a && $('#main').contains(a) && /INPUT|SELECT|TEXTAREA/.test(a.tagName) && a.type !== 'file' && !render.force) { render.pending = true; return; }
  render.pending = false; render.force = false;
  $('#nav').innerHTML = TABS.map(([k, l]) => `<button data-tab="${k}" ${view.tab === k ? 'aria-current="page"' : ''}>${l}</button>`).join('');
  $('#main').innerHTML = ({oggi: vOggi, sett: vSett, piano: vPiano, corse: vCorse, prog: vProg, altro: vAltro})[view.tab]();
  const pc = $('#pc'); if (pc) { const f = () => { const s = timeP(pc.value); $('#pcout').textContent = s > 0 ? `5 km ${dur(s * 5)} · 10 km ${dur(s * 10)} · mezza ${dur(s * 21.0975)}` : ''; }; pc.oninput = f; f(); }
  const fc = $('#fc'); if (fc) fc.onchange = async () => { const f = fc.files[0]; if (!f) return; const r = importCsv(await f.text());
    if (r.err) toast(r.err); else { toast(`Importate ${r.added} corse. Già presenti: ${r.dup}. Saltate: ${r.skip}.`); render.force = true; render(); } };
  const imp = $('#imp'); if (imp) imp.onchange = async () => { const f = imp.files[0]; if (!f) return;
    try { const j = JSON.parse(await f.text()); if (j.v !== 2 || !j.plan) throw 0; if (!confirm('Sostituire tutti i dati con il backup?')) return;
      localStorage.setItem(LS, JSON.stringify(j)); S = load(); toast('Backup importato'); render.force = true; render(); } catch (e) { toast('File di backup non valido'); } };
}
document.addEventListener('focusout', () => setTimeout(() => { if (render.pending) render(); }, 60));
function rerender() { render.force = true; render(); }

document.addEventListener('click', e => {
  const tb = e.target.closest('[data-tab]');
  if (tb) { view.tab = tb.dataset.tab; view.edit = null; if (view.tab !== 'corse') view.prefill = null; rerender(); scrollTo(0, 0); return; }
  const b = e.target.closest('#main [data-act]'); if (!b) return;
  const act = b.dataset.act;
  switch (act) {
    case 'wk': view.wk = clamp((view.wk ?? currentWeek()) + Number(b.dataset.n), 0, NW() - 1); rerender(); break;
    case 'done': toggleDone(b.dataset.date); break;
    case 'log': view.prefill = {date: b.dataset.date}; view.tab = 'corse'; rerender(); setTimeout(() => $('#form')?.scrollIntoView({behavior: 'smooth'}), 50); break;
    case 'eday': dlgDay(+b.dataset.w, +b.dataset.i); break;
    case 'eweek': dlgWeek(+b.dataset.w); break;
    case 'sync': stravaSync(true); break;
    case 'sconn': stravaConnect(); break;
    case 'sdisc': if (confirm('Scollegare Strava?')) stravaDisconnect(); break;
    case 'delrun': if (b.dataset.armed) { S.runs = S.runs.filter(r => r.id !== b.dataset.id); save(); rerender(); }
      else { b.dataset.armed = 1; b.textContent = 'Conferma'; setTimeout(() => { b.dataset.armed = ''; b.textContent = 'Elimina'; }, 3000); } break;
    case 'save': {
      const date = $('#fd').value, km = numP($('#fk').value), sec = timeP($('#ft').value), hr = numP($('#fh').value), note = $('#fn').value.trim();
      if (!date) return toast('Inserisci la data');
      if (!(km > 0)) return toast('Inserisci la distanza, per esempio 10,5');
      if (!(sec > 0)) return toast('Inserisci il tempo, per esempio 45:30');
      const ok = addRun({date, km, sec, hr: isNaN(hr) ? 0 : Math.round(hr), note, race: /gara|test/i.test(note)});
      save(); view.prefill = null; toast(ok ? 'Corsa salvata' : 'Questa corsa è già nel registro'); rerender(); break; }
    case 'saveplanmeta': { const v = $('#st').value; if (!v) return toast('Scegli una data');
      if ((parseD(v).getDay() + 6) % 7 !== 0) toast('Attenzione: non è un lunedì. La scheda parte comunque da quel giorno.');
      S.plan.start = v; S.goal.label = $('#gl').value.trim() || S.goal.label; save(); view.wk = null; toast('Salvato'); rerender(); break; }
    case 'addweek': S.plan.weeks.push(JSON.parse(JSON.stringify(S.plan.weeks[NW() - 1]))); save(); toast('Aggiunta la settimana ' + NW()); rerender(); break;
    case 'restore': { const j = +b.dataset.j, a = S.archive[j]; if (!confirm('Ripristinare «' + a.goal.label + '»? La scheda attuale verrà archiviata.')) return;
      S.archive.splice(j, 1, {plan: S.plan, goal: S.goal, ritmi: S.tables.ritmi, gara: S.tables.gara, at: today()});
      S.plan = a.plan; S.goal = a.goal; if (a.ritmi) S.tables.ritmi = a.ritmi; if (a.gara) S.tables.gara = a.gara; save(); rerender(); break; }
    // tabelle e testi modificabili
    case 'tedit': view.edit = b.dataset.k; rerender(); break;
    case 'xedit': view.edit = 'text:' + b.dataset.k; rerender(); break;
    case 'tcancel': view.edit = null; rerender(); break;
    case 'tadd': case 'tdel': case 'tsave': {
      const T = S.tables[view.edit]; const rows = T.rows.map(r => [...r]);
      $$('#main [data-tr]').forEach(inp => { rows[+inp.dataset.tr][+inp.dataset.tc] = inp.value; });
      if (act === 'tadd') rows.push(T.head.map(() => ''));
      if (act === 'tdel') rows.splice(+b.dataset.r, 1);
      T.rows = rows;
      if (act === 'tsave') { T.rows = rows.filter(r => r.some(x => String(x).trim())); view.edit = null; save(); toast('Salvato'); }
      rerender(); break; }
    case 'xsave': S.text[b.dataset.k] = $('#xt').value; view.edit = null; save(); toast('Salvato'); rerender(); break;
    case 'wadd': { const kg = numP($('#wk').value), date = $('#wd').value; if (!(kg > 30)) return toast('Inserisci il peso in kg');
      S.weights = S.weights.filter(w => w.date !== date); S.weights.push({date, kg: Math.round(kg * 10) / 10}); save(); toast('Peso salvato'); rerender(); break; }
    case 'psave': { const p = S.profile; p.name = $('#pn').value.trim(); p.targetWeight = $('#ptw').value.trim(); p.refLabel = $('#prl').value.trim();
      const k = numP($('#prk').value), s = timeP($('#prs').value); if (k > 0) p.refKm = k; if (s > 0) p.refSec = s; p.threshold = $('#pth').value.trim();
      save(); toast('Profilo salvato'); rerender(); break; }
    case 'export': { const blob = new Blob([JSON.stringify(S, null, 1)], {type: 'application/json'}); const a = document.createElement('a');
      a.href = URL.createObjectURL(blob); a.download = 'matt-run-backup-' + today() + '.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); break; }
    case 'reset': if (confirm('Ripristinare la scheda originale (10 km sotto i 40)? La scheda attuale verrà archiviata. Le corse restano.')) {
      S.archive.push({plan: S.plan, goal: S.goal, ritmi: S.tables.ritmi, gara: S.tables.gara, at: today()});
      const d = defaults(); S.plan = d.plan; S.goal = d.goal; S.tables.ritmi = d.tables.ritmi; S.tables.gara = d.tables.gara; save(); toast('Scheda originale ripristinata'); rerender(); } break;
    // generatore
    case 'genpre': { const A = analysis(), k = b.dataset.k; const base = Math.min(A.est || Infinity, A.ref || Infinity);
      const cur = base === Infinity ? A.goal10 : base;
      const g = {curT10: Math.round(cur)};
      if (k === 'harder') g.goalSec = Math.round(riegel(cur * 0.97, 10, S.goal.dist));
      if (k === 'easier') g.goalSec = Math.round(riegel(cur * 0.98, 10, S.goal.dist));
      if (k === 'lessvol') g.curKm = Math.round(A.km4 * 0.9) || 30;
      view.gen = g; rerender(); setTimeout(() => $('#gen')?.scrollIntoView({behavior: 'smooth'}), 50); break; }
    case 'gen': {
      const dist = +$('#gd').value, goalSec = timeP($('#gt').value), race = $('#gr').value, start = $('#gs').value, curKm = numP($('#gk').value), curT10 = timeP($('#gc').value);
      if (!(goalSec > 0)) return toast('Inserisci il tempo obiettivo, per esempio 39:00');
      if (!race || !start) return toast('Scegli le date');
      if (!(curT10 > 0)) return toast('Inserisci il tuo livello attuale sui 10 km, per esempio 41:30');
      view.gen = {dist, goalSec, race, start, curKm, curT10, res: generate({dist, goalSec, race, start, curT10, curKm: curKm > 0 ? curKm : 0})};
      rerender(); setTimeout(() => $('#gen')?.scrollIntoView({behavior: 'smooth'}), 50); break; }
    case 'genapply': { const g = view.gen, r = g.res;
      S.archive.push({plan: S.plan, goal: S.goal, ritmi: S.tables.ritmi, gara: S.tables.gara, at: today()});
      S.plan = r.plan; S.goal = {dist: g.dist, sec: g.goalSec, label: `${distName(g.dist)} in ${dur(g.goalSec)}`};
      S.tables.ritmi = {head: ['Tipo', 'Passo al km'], rows: r.ritmi}; S.tables.gara = {head: ['Tratto', 'Passo'], rows: r.gara};
      view.gen = null; view.wk = null; save(); toast('Nuova scheda attiva!'); view.tab = 'piano'; rerender(); scrollTo(0, 0); break; }
    case 'gencancel': view.gen = null; rerender(); break;
  }
});

/* ---------------- avvio ---------------- */
render();
handleOAuthReturn().then(() => { if (stravaOn() && Date.now() / 1000 - S.strava.lastSync > 1800) stravaSync(false); });
window.addEventListener('online', () => { if (stravaOn()) stravaSync(false); });
if ('serviceWorker' in navigator) window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
