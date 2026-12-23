'use strict';
/* =====================================================================
   MATT RUN — scheda di corsa, dieta, forza, corse dal Garmin (via Intervals.icu)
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
function originalPlanOld() {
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


/* ---------- aggiornamento del 23/12/2026: piano, ritmi, forza, scarpe e regole nuove ---------- */
const P23START = '2026-11-30', P23CUT = '2026-12-23', DK = ['lun', 'mar', 'mer', 'gio', 'ven', 'sab', 'dom'];
// [settimana, km, scarico, sedute]; i giorni non indicati sono riposo
const P23 = [
[4, 35, 1, {gio: "Facile 6 km a 6:00 + 3 allunghi tranquilli", sab: "Riposo, o 5 km molto facili", dom: "Facile 8-10 km a 6:00"}],
[5, 36, 0, {mar: "3 x 2 km a 4:25-4:30, rec 2'", mer: "Palestra: Forza A + test leg curl dx/sx", gio: "Facile 7 km + 6 allunghi", ven: "Palestra: Forza B", sab: "Facile 6 km", dom: "Lungo 13 km a 6:00"}],
[6, 38, 0, {mar: "8 x 400 m a 3:40-3:45, rec 90 sec", mer: "Palestra: Forza A", gio: "Facile 8 km", ven: "Palestra: Forza B", sab: "Facile 7 km", dom: "Lungo 14 km a 6:00"}],
[7, 40, 0, {lun: "Palestra: Forza B", mar: "Riposo: osteopata", mer: "Facile 6 km a 6:00, senza allunghi", gio: "3 x (2,6 km a 4:25-4:30 + 400 m a 6:00)", ven: "Palestra: Forza A", sab: "Facile 6 km", dom: "Lungo 15 km a 6:00"}],
[8, 32, 1, {mar: "5 x 400 m a 3:45, rec 90 sec", mer: "Palestra: Forza A, 2 serie", gio: "Facile 7 km", sab: "Facile 6 km", dom: "Lungo 12 km a 6:00"}],
[9, 44, 0, {mar: "4 x (2,6 km a 4:20-4:25 + 400 m a 6:00)", mer: "Palestra: Forza A", gio: "Facile 8 km + 6 allunghi", ven: "Palestra: Forza B", sab: "Facile 6 km", dom: "Lungo 14 km a 6:00"}],
[10, 44, 0, {mar: "5 x 1 km a 4:00-4:05, rec 2'", mer: "Palestra: Forza A", gio: "Facile 9 km", ven: "Palestra: Forza B", sab: "Facile 8 km", dom: "Lungo 17 km a 6:00"}],
[11, 44, 0, {mar: "3 x (2,6 km a 4:10-4:15 + 400 m a 6:00)", mer: "Palestra: Forza A", gio: "Facile 9 km + 6 allunghi", ven: "Palestra: Forza B", sab: "Facile 6 km", dom: "Lungo 16 km a 6:00"}],
[12, 31, 1, {lun: "Palestra: Forza A, 2 serie", mar: "Facile 6 km", gio: "TEST 5 km a tutta, obiettivo 19:30", sab: "Facile 6 km", dom: "Lungo 10 km facile"}],
[13, 44, 0, {mar: "3 x 2 km al passo gara, rec 2'", mer: "Palestra: Forza A", gio: "Facile 9 km + 6 allunghi", ven: "Palestra: Forza B", sab: "Facile 8 km", dom: "Lungo 16 km a 6:00"}],
[14, 41, 0, {mar: "5 x 1 km al passo gara, rec 90 sec", mer: "Palestra: Forza A", gio: "Facile 9 km", ven: "Palestra: Forza B", sab: "Facile 8 km", dom: "Lungo 14 km a 6:00"}],
[15, 34, 0, {mar: "4 x 1 km al passo gara, rec 2'", mer: "Palestra leggera 20', 2 serie", gio: "Facile 8 km + 6 allunghi", sab: "Facile 6 km", dom: "Lungo 11 km facile"}],
[16, 28, 0, {mar: "3 x 1 km al passo gara, rec 2'", gio: "Facile 5 km + 4 allunghi", sab: "20' facili + 4 allunghi leggeri", dom: "GARA 10 km"}]
];
// le fasi decidono anche la colonna dei pesi della forza: sett. 1-4, 5-9, 10-14 (15-16 leggere)
const ph23 = n => n <= 4 ? 'Base e velocità' : n <= 9 ? 'Soglia' : n <= 14 ? 'Specifica' : 'Rifinitura';
function day23(x) {
  if (!x) return {t: R, fa: '', fb: ''};
  if (/^Palestra/i.test(x)) { const n = x.replace(/^Palestra:\s*/i, ''); return /Forza B/.test(n) ? {t: R, fa: '', fb: n} : {t: R, fa: n, fb: ''}; }
  return {t: x, fa: '', fb: ''};
}
function plan23(old) {
  const base = old && old.start === P23START && old.weeks && old.weeks.length >= 4 ? old : originalPlanOld();
  const weeks = base.weeks.slice(0, 3).map(w => JSON.parse(JSON.stringify(w)));
  P23.forEach(([n, km, del, D]) => {
    const days = DK.map((k, i) => { const date = addD(P23START, (n - 1) * 7 + i);
      // settimana 4: i giorni già passati restano com'erano
      return n === 4 && date < P23CUT ? JSON.parse(JSON.stringify(base.weeks[3].days[i])) : day23(D[k]); });
    weeks.push({phase: ph23(n), km, deload: !!del, days});
  });
  return {start: P23START, weeks};
}
const originalPlan = () => plan23(null);
const T23 = {
  ritmi: {head: ['Tipo', 'Passo al km'], rows: [['Facile / rigenerante', '5:45 - 6:10, sotto 155 bpm'], ['Lungo', '5:45 - 6:00'], ['Soglia (attuale)', '4:25 - 4:30'], ['Ripetute 400 m', '3:40 - 3:45'], ['Allunghi', 'progressivi, fino a circa 3:45'], ['Passo gara 10 km', 'si decide dopo il test del 18/02']]},
  forzaA: {head: ['Esercizio', 'Serie', 'Sett. 1-4', '5-9', '10-14'], rows: [['Affondo bulgaro', '3 x 8 per gamba', '2 x 10 kg', '2 x 12 kg', '2 x 14 kg'], ['Stacco rumeno', '3 x 8', '40 kg', '45 kg', '50 kg'], ['Leg curl a una gamba, lento', 'destra 4 x 8, sinistra 3 x 8', '5 kg', '5-7,5 kg', '7,5-10 kg'], ['Polpacci a una gamba', '3 x 12', '10 kg', '12 kg', '16 kg'], ['Plank', '3 serie', '40 sec', '45 sec', '50 sec'], ['Plank laterale', '3 per lato', '30 sec', '35 sec', '40 sec'], ['Ponte glutei a una gamba', 'destra 4 x 10, sinistra 3 x 10', '10 kg', '15 kg', '20 kg']]},
  forzaB: {head: ['Esercizio', 'Serie', 'Sett. 1-4', '5-9', '10-14'], rows: [['Leg curl a una gamba, lento', 'destra 3 x 10, sinistra 2 x 10', '5 kg', '5 kg', '5-7,5 kg'], ['Polpacci a una gamba', '3 x 12', '10 kg', '12 kg', '16 kg'], ['Plank', '3 serie', '40 sec', '45 sec', '50 sec'], ['Plank laterale', '3 per lato', '30 sec', '35 sec', '40 sec'], ['Camminata con elastico', '3 x 12 per lato', 'leggero', 'medio', 'forte'], ['Tibiale al muro', '3 serie', '15 rip', '18 rip', '20 rip']]},
  scarpe: {head: ['Scarpa', 'Quando', 'Km al 23/12'], rows: [['Nimbus 26', 'facili, lunghi, allunghi', 'oltre 800, da sostituire'], ['Novablast 5', 'soglia, giri da 2,6 km, corsa del sabato', 'oltre 350'], ['Magic Speed 4', '400 m, 1 km, passo gara, test, gara', '107']]},
  trag: {head: ['Quando', 'Passo', '10 km in'], rows: [['fine gennaio', '4:17', '42:50'], ['18 febbraio', '4:10', '41:40'], ['metà marzo', '4:01', '40:10']]}
};
const X23 = {
  note: "Situazione al 23/12/2026: soglia 4:27 al km a 182 bpm, VO2 Max 54,9, previsione 10 km 4:27 al km (44:30).\nTraguardi della previsione 10 km: fine gennaio 4:17 al km, 18 febbraio 4:10, metà marzo 4:01.\nTest dei 5 km giovedì 18/02/2027, obiettivo 19:30: il passo gara si decide dopo il test.\nI giorni non indicati sono riposo.\nOgni seduta forte: 2 km facili prima e 2 km dopo.\nUna sola seduta forte a settimana; se manca tempo si salta il sabato o la Forza B.\nTapis roulant solo come riserva, massimo 30 minuti.",
  gamba: "🟢 Verde: nessun fastidio, piano normale.\n🟡 Giallo: fino a 3 su 10 e passa entro il giorno dopo: solo corse facili.\n🔴 Rosso: aumenta, cambia la corsa o resta il giorno dopo: stop e visita.\nPer ora niente corsa sotto 3:40 al km.\nRiscaldamento lento 10-15 minuti, recuperi camminando.\nLeg curl: 3 secondi in discesa, prima la destra; test dx/sx ogni 4 settimane.",
  forza: "Scarico (sett. 4, 8, 12): 2 serie. Settimana 15: palestra leggera 20', 2 serie. Settimana della gara: niente forza. Leg curl: 3 secondi in discesa, prima la destra; test destra/sinistra ogni 4 settimane (il primo nella settimana 5). Peso giusto: 2 ripetizioni di riserva all'ultima serie. Mai gambe pesanti nei 2 giorni prima di una gara o di un test.",
  gara: "Obiettivo: sotto 40:00 (4:00 al km) domenica 21/03/2027. Il passo gara si decide dopo il test dei 5 km del 18/02 (obiettivo 19:30). Colazione 3 ore prima, riscaldamento 15 minuti facili + 4 allunghi."
};
// corse dal 2/12 al 22/12: [data, km, tempo, battiti, nota]
const R23 = [['2026-12-02', 8.46, '54:54', 148, 'Facile'], ['2026-12-03', 7.73, '44:01', 151, '6 x 400 m'], ['2026-12-07', 14.03, '1:21:48', 162, 'Medio 10 km + risc. e defat.'],
  ['2026-12-09', 4.61, '32:35', 141, 'Recupero'], ['2026-12-11', 6.37, '35:59', 164, '7 x 400 m'], ['2026-12-12', 6.44, '35:20', 153, 'Facile'], ['2026-12-15', 11.73, '1:11:56', 136, 'Facile'],
  ['2026-12-15', 1.63, '13:36', 148, '6 allunghi da 100 m'], ['2026-12-16', 7.55, '42:28', 159, '8 x 400 m, media 3:26'], ['2026-12-21', 15.03, '1:16:13', 166, 'Lungo medio, finale a 4:43'], ['2026-12-22', 5.31, '38:01', 139, 'Recupero']];
const BK23 = 'matt-run-backup-20261223';
function apply23() {
  S.plan = plan23(S.plan);
  S.goal = {dist: 10, sec: 2400, label: '10 km sotto i 40 minuti'};
  for (const k of Object.keys(T23)) S.tables[k] = JSON.parse(JSON.stringify(T23[k]));
  Object.assign(S.text, X23);
  S.profile.threshold = '4:27 al km a 182 bpm';
  const dr = S.tables.dieta && S.tables.dieta.rows; if (dr && dr[1]) dr[1][0] = 'Palestra';
  if (!S.judged) S.judged = {};
  let added = 0;
  R23.forEach(([date, km, tm, hr, note]) => {
    if (S.runs.some(x => x.date === date && Math.abs(x.km - km) < 0.15)) return; // già salvata: niente doppioni
    const sec = timeP(tm), id = 'run_' + date.replace(/-/g, '') + '_' + Math.round(km * 100) + '_' + Math.round(sec);
    if (addRun({id, date, km, sec, hr, note, src: 'manuale'})) { added++; S.judged[id] = 1; }
  });
  S.runs.sort((a, b) => a.date.localeCompare(b.date));
  return added;
}

// Lee-Sport Isotonic Energy Plus: per 100 g 374 kcal, 92 g carboidrati (37 g zuccheri), 0 grassi, 0 proteine, sodio 750 mg
const ISO_DRINK = 'Isotonic Energy Plus (Lee-Sport) · 150 kcal, 300 mg sodio';
function defaults() {
  return {
    v: 2,
    cal: {after: 45, before: 45, warm: 30},
    profile: {name: 'Matt', birth: '', height: '', sex: 'M', weight: '', targetWeight: '78', refLabel: 'Mezza maratona', refKm: 21.0975, refSec: 5220, threshold: '4:27 al km a 182 bpm'},
    goal: {dist: 10, sec: 2400, label: '10 km sotto i 40 minuti'},
    plan: originalPlan(),
    tables: {
      ...JSON.parse(JSON.stringify(T23)),
      dieta: {fixed: true, head: ['Giorno','Proteine','Carbo','Grassi'], rows: [['Riposo','135','275','95'],['Palestra','135','300','95'],['Facile','135','415','95'],['Qualità','135','450','95'],['Qualità + Forza A','135','500','95'],['Lungo','135','540','95'],['Gara: colazione 3 h prima','15','85','10'],['Gara: dopo, entro 1 h','25','80','5']]},
      gara: {head: ['Km','Passo'], rows: [['1','3:58-4:00, partenza controllata'],['2-8','3:55-3:56, costante'],['9','3:50-3:52, inizi a stringere'],['10','3:40-3:45 o meglio, volata negli ultimi 300-400 m']]}
    },
    mig: 0,
    rec: {}, recCfg: {hrvLow: 40, hrv2: 45, hrvOk: 48, rhr: 57, sleep: 6, early: '07:00', bed: '21:30'}, recMoves: [],
    text: {
      gamba: X23.gamba,
      dieta: "Per salire piano verso 78 kg, circa 0,2-0,25 kg a settimana. Pesati 1-2 volte a settimana a digiuno: sopra 0,3 kg a settimana togli 40 g di carboidrati, se dopo 3 settimane non sali aggiungine 40 g. Nelle settimane di scarico togli 50 g di carboidrati nei giorni di corsa. Dopo qualità e lungo: 25-30 g di proteine con 60-80 g di carboidrati entro 1 ora.",
      gara: "Chiusura prevista tra 39:00 e 39:30. Usa il passo del giro sul Garmin con avviso tra 3:50 e 4:00. Se al km 5 sei oltre 19:50, non rincorrere: tieni il ritmo e valuta dal km 7. Colazione 3 ore prima, riscaldamento 15 minuti facili + 4 allunghi.",
      forza: "Scarico (sett. 4, 8, 12): 2 serie. Penultima settimana: 2 serie con carichi -30%. Settimana della gara: niente forza. Peso giusto: 2 ripetizioni di riserva all'ultima serie. Mai gambe pesanti nei 2 giorni prima di una gara o di un test.",
      note: "Punto di partenza: mezza in 1:27, soglia 4:30 al km a 180 bpm, test recente sui 10 km a 4:56 al km. Il motore c'è: il lavoro è ricostruire la velocità e alzare la soglia verso 4:05-4:10.\nScarichi alle settimane 4, 8 e 12. Test dei 5 km nella 12: se esce intorno a 19:30, il 40 minuti è alla portata.\nSe un dolore peggiora, salta la seduta. Scheda indicativa: non sostituisce un allenatore o un medico dello sport."
    },
    runs: [], done: {}, skip: {}, weights: [], well: {}, dayload: {}, daycal: {}, thr: null, thrHist: {},
    icu: {key: '', athlete: '0', name: '', lastSync: 0},
    archive: [],
    fdone: {}, strAuto: {}, chat: [], judged: null, chatUnread: 0, tchat: {}, tunread: {}, tseen: {}, wchat: [], wseen: {}, wunread: 0, intake: {}, dietAdj: [],
    pasti: {
      fixed: [
        {m: 'Colazione', n: 'Banana', q: '1 media (120 g)', p: 1.3, c: 23, f: 0.4},
        {m: 'Colazione', n: 'Yogurt greco 0%', q: '100 g', p: 10, c: 4, f: 0.4},
        {m: 'Colazione', n: 'Muesli', q: '50 g', p: 5, c: 32, f: 3.5},
        {m: 'Colazione', n: 'Caffè, multivitaminico, creatina 5 g', q: '', p: 0, c: 0, f: 0},
        {m: 'Spuntino mattina', n: 'Frutta di stagione', q: '200 g', p: 1, c: 24, f: 0.4},
        {m: 'Spuntino pomeriggio', n: 'Frutta di stagione', q: '200 g', p: 1, c: 24, f: 0.4},
        {m: 'Pre-corsa', n: ISO_DRINK, q: '40 g in 500 ml', p: 0, c: 36.8, f: 0, run: true},
        {m: 'Dopo la corsa', n: ISO_DRINK, q: '40 g in 500 ml', p: 0, c: 36.8, f: 0, run: true},
        {m: 'Durante il lungo', n: 'Isotonic Energy Plus (Lee-Sport) · 187 kcal, 375 mg sodio', q: '50 g in borraccia', p: 0, c: 46, f: 0, run: true, long: true}],
      shake: {on: false, n: 'Shaker proteico (whey) in acqua', q: '30 g', p: 24, c: 2, f: 1.5}, shakePost: true,
      lunch: {pro: 'pollo', carb: 'pasta'}, dinner: {pro: 'merluzzo', carb: 'riso'}, veg: 200, oilMax: 20
    }
  };
}

/* ---------------- stato ---------------- */
const LS = 'matt-run-v2';
let S = load();
// copia di sicurezza della chiave Intervals.icu: se lo stato principale si azzera, il collegamento resta
try { const k = JSON.parse(localStorage.getItem('matt-run-icu') || 'null'); if (k && k.key && !S.icu.key) S.icu = {...S.icu, ...k}; } catch (e) {}
// chiede a Chrome di non cancellare mai i dati dell'app quando il telefono è a corto di spazio
if (navigator.storage && navigator.storage.persist) navigator.storage.persisted().then(p => p || navigator.storage.persist()).catch(() => {});
(S.pasti.fixed || []).forEach(x => { if (/prodotto da definire/.test(x.n)) Object.assign(x, {n: ISO_DRINK, q: '40 g in 500 ml', p: 0, c: 36.8, f: 0}); });
if (S.pasti.fixed && !S.pasti.fixed.some(x => x.long)) S.pasti.fixed.push({m: 'Durante il lungo', n: 'Isotonic Energy Plus (Lee-Sport) · 187 kcal, 375 mg sodio', q: '50 g in borraccia', p: 0, c: 46, f: 0, run: true, long: true});
// aggiornamento del 23/12: prima una copia di sicurezza di tutti i dati, poi piano, ritmi, forza, scarpe e corse nuove
if ((S.mig || 0) < 1) {
  let had = null; try { had = localStorage.getItem(LS); if (had && !localStorage.getItem(BK23)) localStorage.setItem(BK23, had); } catch (e) {}
  if (had) S.archive.push({plan: S.plan, goal: S.goal, ritmi: S.tables.ritmi, gara: S.tables.gara, at: today()});
  const n = apply23(); S.mig = 1; save();
  if (had) setTimeout(() => toast(`Piano aggiornato al 23/12${n ? ` · ${n} corse aggiunte` : ''}. Copia dei dati di prima salvata in Impostazioni › Backup`, 6000), 900);
}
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
function save() { try { localStorage.setItem(LS, JSON.stringify(S)); if (S.icu.key) localStorage.setItem('matt-run-icu', JSON.stringify(S.icu)); else localStorage.removeItem('matt-run-icu'); } catch (e) { toast('Memoria piena: esporta un backup'); } }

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
const isSkip = date => !!S.skip[date];
const isDone = date => { if (isSkip(date)) return false; if (S.done[date] || runsOn(date).length) return true;
  const L = locate(date); if (L.before || L.after) return false; const d = dayInfo(L.w, L.i); return d.rest && !d.off && strAllDone(date, d); };
const strKeys = d => ['fa', 'fb'].filter(k => d[k]);
const strDone = (date, k) => !!((S.fdone[date] || {})[k] || S.strAuto[date]);
const strAllDone = (date, d) => strKeys(d).length > 0 && strKeys(d).every(k => strDone(date, k));
// riquadro della forza: si segna a mano, oppure si spunta da solo se dal Garmin arriva un allenamento di forza quel giorno
function strBox(date, d) {
  const ks = strKeys(d); if (!ks.length) return '';
  return `<div class="strbox">${ks.map(k => { const ok = strDone(date, k), auto = S.strAuto[date] && !(S.fdone[date] || {})[k];
    return `<div class="strrow ${ok ? 'ok' : ''}"><span class="si">🏋️</span><div class="st"><b>${esc(d[k])}</b>${ok ? `<div class="small">${auto ? 'Riconosciuta dal Garmin: ' + esc(S.strAuto[date]) : 'Fatta'}</div>` : ''}</div>
      ${auto ? '<span class="chip ok">✓ Garmin</span>' : `<button class="btn sm ${ok ? '' : 'alt'}" data-act="fdone" data-date="${date}" data-k="${k}">${ok ? '✓ Fatta' : 'Fatta'}</button>`}</div>`; }).join('')}</div>`;
}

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
  const doc = {id, date: r.date, km: Math.round(r.km * 100) / 100, sec: Math.round(r.sec), hr: r.hr || 0, note: r.note || '', src: r.src || 'manuale', elev: r.elev || 0, race: !!r.race, load: r.load || 0};
  const i = S.runs.findIndex(x => x.id === id);
  const SY = x => x === 'icu' || x === 'strava';
  if (i >= 0) { if (SY(doc.src)) { S.runs[i] = doc; return 'upd'; } return false; }
  if (SY(doc.src)) // la stessa corsa inserita a mano o da CSV viene sostituita da quella sincronizzata
    S.runs = S.runs.filter(x => !(!SY(x.src) && x.date === doc.date && Math.abs(x.km - doc.km) < 0.3));
  else if (S.runs.some(x => SY(x.src) && x.date === doc.date && Math.abs(x.km - doc.km) < 0.3)) return false;
  S.runs.push(doc); return true;
}
function setStatus(date, st) { // 'done' | 'skip': toccare di nuovo lo stesso stato lo toglie
  const cur = S.done[date] ? 'done' : S.skip[date] ? 'skip' : '';
  delete S.done[date]; delete S.skip[date];
  if (cur !== st) (st === 'done' ? S.done : S.skip)[date] = 1;
  save(); rerender();
}

// il VO2 Max di Garmin può arrivare con nomi diversi (vo2max, VO2MaxValue, icu_vo2max...): prendo il primo valore plausibile
function findVo2(o) { for (const [k, v] of Object.entries(o || {})) if (/vo2/i.test(k) && typeof v === 'number' && v >= 20 && v <= 95) return Math.round(v * 10) / 10; return null; }
/* ---------------- INTERVALS.ICU (Garmin → Intervals.icu → app) ---------------- */
const ICU = 'https://intervals.icu/api/v1';
const syncOn = () => !!S.icu.key;
const icuHeaders = () => ({Authorization: 'Basic ' + btoa('API_KEY:' + S.icu.key)});
const icuAth = () => encodeURIComponent((S.icu.athlete || '0').trim() || '0');
async function icuFetch(path) {
  let r;
  try { r = await fetch(ICU + path, {headers: icuHeaders()}); }
  catch (e) { throw new Error(navigator.onLine ? 'Intervals.icu non risponde (rete o blocco del browser). Riprova tra poco.' : 'Sei offline: sincronizzo quando torna la rete'); }
  if (r.status === 401 || r.status === 403) throw new Error('Chiave API o ID atleta non validi: controllali in Intervals.icu › Settings › Developer Settings');
  if (r.status === 404) throw new Error('ID atleta non trovato: controllalo (inizia con «i») o lascia 0');
  if (r.status === 429) throw new Error('Troppe richieste: riprova tra qualche minuto');
  if (!r.ok) throw new Error('Errore Intervals.icu ' + r.status);
  return r.json();
}
async function icuConnect() {
  const key = ($('#ik')?.value || '').trim(), ath = ($('#ia')?.value || '').trim() || '0';
  if (!key) return toast('Incolla la chiave API di Intervals.icu');
  S.icu.key = key; S.icu.athlete = ath; S.icu.lastSync = 0; save();
  view.syncing = true; rerender();
  try {
    const me = await icuFetch('/athlete/' + icuAth());
    S.icu.name = me.name || [me.firstname, me.lastname].filter(Boolean).join(' ');
    if (me.id) S.icu.athlete = String(me.id);
    save(); view.syncing = false; toast('Intervals.icu collegato!');
    await icuSync(true);
  } catch (e) { S.icu.key = ''; save(); view.syncing = false; rerender(); toast(e.message, 6000); }
}
async function icuSync(manual) {
  if (!syncOn() || view.syncing) return;
  if (!navigator.onLine) { if (manual) toast('Sei offline: sincronizzo quando torna la rete'); return; }
  view.syncing = true; render();
  try {
    // sempre da 10 settimane prima dell'inizio della scheda: prende anche le corse arrivate in ritardo su Intervals.icu
    const o1 = addD(S.plan.start, -70), o2 = addD(today(), -100), oldest = o1 < o2 ? o1 : o2;
    const list = await icuFetch(`/athlete/${icuAth()}/activities?oldest=${oldest}&newest=${addD(today(), 1)}`);
    let added = 0, thr = null; const dl = {}, dc = {}, actVo2 = {}, thrH = {}, strA = {};
    for (const a of list || []) {
      const av = findVo2(a), avd = String(a.start_date_local || '').slice(0, 10); if (av && avd) actVo2[avd] = av;
      if (/Run/i.test(a.type || '') && avd && (a.threshold_pace || a.lthr) && (!thr || avd >= thr.date)) {
        let tp = a.threshold_pace || 0; tp = tp > 0 && tp < 15 ? 1000 / tp : tp > 120 && tp < 600 ? tp : 0;   // m/s oppure s/km
        thr = {date: avd, pace: tp || (thr && thr.pace) || 0, hr: Math.round(a.lthr || 0) || (thr && thr.hr) || 0};
      }
      if (/Run/i.test(a.type || '') && avd && (a.threshold_pace || a.lthr)) {
        let tp = a.threshold_pace || 0; tp = tp > 0 && tp < 15 ? 1000 / tp : tp > 120 && tp < 600 ? tp : 0;
        thrH[avd] = {pace: Math.round(tp) || 0, hr: Math.round(a.lthr || 0) || 0};
      }
      const ad = String(a.start_date_local || '').slice(0, 10);
      if (ad && a.icu_training_load) dl[ad] = (dl[ad] || 0) + a.icu_training_load;
      if (ad && a.calories > 0) dc[ad] = (dc[ad] || 0) + a.calories;
      if (ad && /Weight|Strength|Crossfit|Workout|Hiit|Pilates|Yoga|Training/i.test(a.type || '') && !/Run|Ride|Swim|Walk/i.test(a.type || '')) strA[ad] = a.name || 'allenamento di forza';
      const km = (a.distance || a.icu_distance || 0) / 1000, sec = a.moving_time || a.elapsed_time || 0;
      if (!/Run/i.test(a.type || '') || !(km > 0) || !(sec > 0)) continue;
      const res = addRun({id: 'icu_' + a.id, date: String(a.start_date_local || '').slice(0, 10), km, sec,
        hr: a.average_heartrate ? Math.round(a.average_heartrate) : 0, note: a.name || '', src: 'icu',
        elev: Math.round(a.total_elevation_gain || 0), race: !!a.race, load: Math.round(a.icu_training_load || 0)});
      if (res === true) added++;
    }
    S.dayload = dl; S.daycal = dc; S.strAuto = strA; if (thr && (thr.pace || thr.hr)) S.thr = thr; S.thrHist = thrH;
    // salute da Garmin (HRV, battiti, sonno, respiro, VO2 Max...)
    try {
      const wl = await icuFetch(`/athlete/${icuAth()}/wellness?oldest=${oldest}&newest=${today()}`);
      const W = {}, map = {hrv: 'hrv', sdnn: 'hrvSDNN', rhr: 'restingHR', shr: 'avgSleepingHR', sleep: 'sleepSecs', score: 'sleepScore', qual: 'sleepQuality',
        resp: 'respiration', spo2: 'spO2', vo2: 'vo2max', stress: 'stress', ready: 'readiness', steps: 'steps', weight: 'weight', ctl: 'ctl', atl: 'atl'};
      for (const x of wl || []) {
        if (!x || !x.id) continue; const o = {};
        for (const [k, f] of Object.entries(map)) if (typeof x[f] === 'number' && isFinite(x[f]) && x[f] > 0) o[k] = x[f];
        if (!o.vo2) { const v = findVo2(x); if (v) o.vo2 = v; }
        if (Object.keys(o).length) W[String(x.id).slice(0, 10)] = o;
      }
      for (const [d, v] of Object.entries(actVo2)) { W[d] = W[d] || {}; if (!W[d].vo2) W[d].vo2 = v; }
      S.well = W;
    } catch (e) { /* la salute è facoltativa: le corse sono già salvate */ }
    S.icu.lastSync = Math.floor(Date.now() / 1000); save();
    if (manual || added) toast(added ? `Intervals.icu: ${added} nuove corse` : 'Tutto aggiornato');
  } catch (e) { toast(e.message || 'Sincronizzazione non riuscita', 6000); }
  view.syncing = false; render();
}
function icuDisconnect() {
  Object.assign(S.icu, {key: '', name: '', lastSync: 0}); save(); rerender();
  toast('Intervals.icu scollegato. Le corse già scaricate restano.');
}

/* ---------------- Garmin CSV (alternativa senza sincronizzazione) ---------------- */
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
  if (!S.runs.length) tips.push({k: '', t: 'Ancora nessuna corsa: collega il Garmin (sezione Corse) o registra le corse a mano per vedere i progressi.'});
  return {best, ref, est, goal10, km4, adher, planned, done, easyNow, easyBefore, tips};
}

/* ---------------- icone ---------------- */
const ICO = {
  run: `<svg viewBox="130 60 240 260" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="30" stroke-linecap="round" stroke-linejoin="round"><circle cx="292" cy="96" r="27" fill="currentColor" stroke="none"/><path d="M272 142 L240 224"/><path d="M268 150 L314 180 L344 154"/><path d="M262 154 L222 170 L196 208"/><path d="M240 224 L298 246 L290 302"/><path d="M240 224 L212 272 L158 280"/></g></svg>`,
  lift: `<svg viewBox="0 0 100 100" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="7" stroke-linecap="round" stroke-linejoin="round"><path d="M10 22 H90"/><path d="M16 13 V31 M84 13 V31" stroke-width="9"/><circle cx="50" cy="36" r="7" fill="currentColor" stroke="none"/><path d="M33 22 L38 46 L50 46 L62 46 L67 22"/><path d="M50 46 V68"/><path d="M50 68 L37 93 M50 68 L63 93"/></g></svg>`
};
const ico = (k, cls = '') => `<span class="ico ${cls}">${ICO[k]}</span>`;
function dayIcons(d, cls = '') {
  if (d.off) return `<span class="ico emo ${cls}">😴</span>`;
  return (d.rest ? '' : ico('run', cls)) + (d.fa || d.fb ? ico('lift', cls) : '');
}



/* ---------------- controllo recupero prima della seduta forte ---------------- */
const RCF = () => { const c = {hrvLow: 40, hrv2: 45, hrvOk: 48, rhr: 57, sleep: 6, early: '07:00', bed: '21:30', ...(S.recCfg || {})}; return c; };
const alcNight = d => ((S.rec || {})[d] || {}).alc === 'tanto'; // notte dopo tanto alcol: l'HRV non conta per l'allenamento
const isHard = d => d && d.q && !d.race;
const wdOf = date => (parseD(date).getDay() + 6) % 7; // 0 = lunedì
const num = x => { const v = numP(x); return isFinite(v) ? v : null; };
const hrvOn = date => num(((S.rec || {})[date] || {}).hrv) ?? wv(date, 'hrv');
const rhrOn = date => num(((S.rec || {})[date] || {}).rhr) ?? wv(date, 'rhr');
const sleepOn = date => num(((S.rec || {})[date] || {}).sleep) ?? (wv(date, 'sleep') ? wv(date, 'sleep') / 3600 : null);
// turno che inizia prima dell'ora impostata (letto da «I miei turni»)
function earlyShift(date) { const T = shifts(), x = T && T.map[date]; return x && x.s && hm2m(x.s) < hm2m(RCF().early) ? x.s : null; }
// valori proposti nel modulo: quelli del Garmin di stanotte
function recPrefill(date) {
  const r = (S.rec || {})[date] || {}, h = wv(date, 'hrv'), rh = wv(date, 'rhr'), sl = wv(date, 'sleep');
  return {st: r.st || '', hrv: r.hrv ?? (h ? Math.round(h) : ''), rhr: r.rhr ?? (rh ? Math.round(rh) : ''), sleep: r.sleep ?? (sl ? (Math.round(sl / 360) / 10).toString().replace('.', ',') : ''),
    heavy: !!r.heavy, pain: !!r.pain, alc: r.alc || 'no'};
}
const movedTo = date => S.recMoves.filter(m => m.to === date).pop();
// regole: dolore → fermati; alcol tanto → sposta di 1-2 giorni; poco recupero → giovedì (o salta se è già giovedì).
// Lo stato HRV del Garmin è solo informativo.
function recEval(date, f) {
  const C = RCF(), why = []; let shift = false;
  if (f.pain) return {res: 'stop', why: ['Dolore nella zona destra']};
  if (f.alc === 'tanto') return {res: 'alc', why: ['Tanto alcol ieri sera']};
  const h = num(f.hrv), y = addD(date, -1), hy = alcNight(y) ? null : hrvOn(y), rh = num(f.rhr), sl = num(f.sleep), slT = sl != null ? String(Math.round(sl * 10) / 10).replace('.', ',') + ' h' : '';
  if (h != null && h < C.hrvLow) why.push(`HRV di stanotte ${Math.round(h)} ms: sotto ${C.hrvLow}`);
  else if (h != null && hy != null && h < C.hrv2 && hy < C.hrv2) why.push(`HRV sotto ${C.hrv2} ms per 2 notti di fila (${Math.round(hy)} e ${Math.round(h)} ms)`);
  if (rh != null && rh >= C.rhr) why.push(`Battito a riposo ${Math.round(rh)}: da ${C.rhr} in su`);
  const es = earlyShift(date);
  if (es && sl != null && sl < C.sleep) { why.push(`Turno alle ${es} e meno di ${C.sleep} ore di sonno (${slT})`); shift = true; }
  else if (sl != null && sl < C.sleep && f.heavy) why.push(`Sonno sotto ${C.sleep} ore (${slT}) e gambe pesanti`);
  // seduta già rimandata: via libera solo se una notte torna a 48 ms o più e le gambe sono a posto
  const mv = movedTo(date);
  if (mv) {
    if (!why.length && (h == null || h < C.hrvOk)) why.push(h == null ? `Manca l'HRV di stanotte: per la seduta rimandata serve almeno ${C.hrvOk} ms` : `HRV ${Math.round(h)} ms: non è ancora tornata a ${C.hrvOk}`);
    if (f.heavy && !why.some(x => /gambe/.test(x))) why.push('Gambe pesanti');
    if (mv.kind === 'shift' && sl != null && sl < C.sleep && !why.some(x => /ore di sonno|Sonno sotto/.test(x))) why.push(`Anche oggi meno di ${C.sleep} ore di sonno (${slT})`);
  }
  if (!why.length) return {res: 'ok', why: []};
  return {res: wdOf(date) < 3 ? 'thu' : 'skip', why, shift};
}
// sposta la seduta forte: il giorno di partenza prende il testo nuovo, quello di arrivo la seduta forte (la forza resta dov'è)
function recMove(from, to, fromT, kind) {
  const A = locate(from); if (A.before || A.after) return false;
  const da = S.plan.weeks[A.w].days[A.i], mv = {from, to, kind, tF: da.t, at: Date.now()};
  if (to) { const B = locate(to); if (B.before || B.after) return false; const db = S.plan.weeks[B.w].days[B.i]; mv.tT = db.t; db.t = da.t; }
  da.t = fromT; S.recMoves.push(mv); return true;
}
function recUndo(date) {
  const i = S.recMoves.map(m => m.from).lastIndexOf(date); if (i < 0) return;
  const m = S.recMoves[i], A = locate(m.from); S.plan.weeks[A.w].days[A.i].t = m.tF;
  if (m.to) { const B = locate(m.to); S.plan.weeks[B.w].days[B.i].t = m.tT; }
  S.recMoves.splice(i, 1);
}
const kmOf = t => { const m = String(t || '').match(/^Facile (\d+(?:[.,]\d+)?) km/i); return m ? m[1] : null; };
function recApply(date, f) {
  const E = recEval(date, f), L = locate(date), d = dayInfo(L.w, L.i);
  S.rec[date] = {...f, res: E.res, why: E.why, at: Date.now()};
  if (E.res === 'stop') { S.skip[date] = true; delete S.done[date]; }
  if (E.res === 'thu') { const thu = addD(date, 3 - wdOf(date)), T = locate(thu), dt = dayInfo(T.w, T.i);
    recMove(date, thu, `Facile ${kmOf(dt.t) || 6} km a 6:00 (seduta forte spostata a giovedì)`, E.shift ? 'shift' : 'thu'); S.rec[date].to = thu; }
  if (E.res === 'skip') recMove(date, null, 'Facile 6 km a 6:00 o riposo (seduta forte saltata)', 'skip');
  void d; save();
}
// la sera prima di una seduta forte con turno presto: a letto presto
function earlyNight(date) {
  const tm = addD(date, 1), L = locate(tm); if (L.before || L.after) return '';
  const d = dayInfo(L.w, L.i), es = earlyShift(tm); if (!isHard(d) || !es) return '';
  return `<div class="card rec warn night"><h3>🌙 Domani turno presto e seduta forte: vai a letto entro le ${esc(RCF().bed)}</h3><p class="small">Il turno inizia alle ${esc(es)}. Se stanotte dormi meno di ${RCF().sleep} ore, domani facile e la seduta forte va a giovedì.</p></div>`;
}
// giorni possibili per l'alcol: +1 o +2, mai nel weekend e mai su un'altra seduta forte o sulla gara
function alcTargets(date) {
  return [1, 2].map(n => addD(date, n)).filter(x => { const L = locate(x); if (L.before || L.after || wdOf(x) > 4) return false; const d = dayInfo(L.w, L.i); return !d.q && !d.race; });
}
document.addEventListener('click', e => { const x = e.target.closest('.rcseg button'); if (!x) return; x.parentNode.querySelectorAll('button').forEach(y => y.setAttribute('aria-pressed', String(y === x))); });
const yn = (id, v) => `<div class="seg rcseg" data-f="${id}"><button type="button" data-v="0" ${!v ? 'aria-pressed="true"' : ''}>No</button><button type="button" data-v="1" ${v ? 'aria-pressed="true"' : ''}>Sì</button></div>`;
function recCard(date) {
  const L = locate(date); if (L.before || L.after) return '';
  const r = (S.rec || {})[date], d = dayInfo(L.w, L.i), mv = S.recMoves.filter(m => m.from === date).pop();
  // seduta già spostata o saltata da un controllo: niente nuovo controllo, solo il risultato
  if (!isHard(d) && !(r && r.res)) return '';
  if (r && r.res && view.recEdit !== date) {
    const C = {ok: ['ok', '✅ Via libera', 'Seduta come da piano.'],
      stop: ['stop', '🛑 Fermati', 'Niente corsa oggi. Se il dolore aumenta, cambia la corsa o resta il giorno dopo: visita.'],
      thu: ['warn', '⏸ Seduta forte rimandata a giovedì', `Oggi facile a 6:00/km. La seduta forte è stata spostata a ${r.to ? fmtLong(r.to) : 'giovedì'}.`],
      skip: ['warn', '⏭ Seduta forte saltata', 'Oggi niente seduta forte e non si recupera nel weekend: facile a 6:00/km o riposo.'],
      alc: ['warn', '🍷 Niente seduta forte oggi', mv && mv.to ? `Oggi riposo o facile corto. La seduta forte è spostata a ${fmtLong(mv.to)}.` : 'Oggi riposo o un facile corto (4-5 km a 6:00). Sposta la seduta forte:']}[r.res];
    const tg = r.res === 'alc' && !mv ? alcTargets(date) : [];
    return `<div class="card rec ${C[0]}"><div class="small muted">Controllo recupero · ${fmtD(date)}</div><h3>${C[1]}</h3><p class="small">${C[2]}</p>
      ${r.res === 'alc' && !mv ? (tg.length ? `<div class="row">${tg.map(x => `<button class="btn sm alt" data-act="recalc" data-date="${date}" data-to="${x}">${DAYL[wdOf(x)]} ${fmtD(x)}</button>`).join('')}</div>` : '<p class="small"><b>Nessun giorno libero entro venerdì: la seduta forte di questa settimana si salta.</b></p>') : ''}
      ${r.why && r.why.length ? `<ul class="small recwhy">${r.why.map(x => `<li>${esc(x)}</li>`).join('')}</ul>` : ''}
      <div class="row">${mv ? `<button class="btn ghost sm" data-act="recundo" data-date="${date}">${mv.to ? 'Annulla lo spostamento' : 'Annulla: rimetti la seduta'}</button>` : ''}<button class="btn ghost sm" data-act="recedit" data-date="${date}">Rifai il controllo</button></div>
      ${hrvMini(date)}</div>`;
  }
  const f = recPrefill(date), C = RCF();
  return `<div class="card rec"><h3>🩺 Controllo recupero</h3><p class="small muted">Prima della seduta forte. I numeri del Garmin sono già scritti: correggili se serve.</p>
    ${earlyShift(date) ? `<div class="tip warn">Turno alle ${earlyShift(date)}: con meno di ${RCF().sleep} ore di sonno la seduta forte va a giovedì.</div>` : ''}
    ${movedTo(date) ? `<div class="tip">Seduta rimandata: via libera solo con HRV di stanotte da ${RCF().hrvOk} ms in su e gambe a posto.</div>` : ''}
    <div class="rcgrid">
      <div><label for="rc_hrv">HRV di stanotte (ms)</label><input id="rc_hrv" inputmode="numeric" value="${esc(f.hrv)}" placeholder="es. 50"></div>
      <div><label for="rc_st">Stato HRV Garmin <span class="small">(solo info)</span></label><select id="rc_st">${[['', '—'], ['Bilanciata', 'Bilanciata'], ['Squilibrata', 'Squilibrata'], ['Bassa', 'Bassa']].map(([v, l]) => `<option value="${v}" ${f.st === v ? 'selected' : ''}>${l}</option>`).join('')}</select></div>
      <div><label for="rc_rhr">Battito a riposo (bpm)</label><input id="rc_rhr" inputmode="numeric" value="${esc(f.rhr)}" placeholder="es. 52"></div>
      <div><label for="rc_sleep">Ore di sonno</label><input id="rc_sleep" inputmode="decimal" value="${esc(f.sleep)}" placeholder="es. 7,5"></div>
    </div>
    <label>Gambe pesanti</label>${yn('heavy', f.heavy)}
    <label>Dolore zona destra</label>${yn('pain', f.pain)}
    <label>Alcol ieri sera</label><div class="seg rcseg" data-f="alc">${['no', 'poco', 'tanto'].map(v => `<button type="button" data-v="${v}" ${f.alc === v ? 'aria-pressed="true"' : ''}>${v[0].toUpperCase() + v.slice(1)}</button>`).join('')}</div>
    <div class="row"><button class="btn alt" data-act="recgo" data-date="${date}">Controlla</button>${r ? `<button class="btn ghost" data-act="recx">Annulla</button>` : ''}</div>
    <p class="small muted" style="margin-top:8px">Soglie: HRV di stanotte sotto ${C.hrvLow} ms, o sotto ${C.hrv2} per 2 notti · battito a riposo da ${C.rhr} · sonno sotto ${String(C.sleep).replace('.', ',')} ore con gambe pesanti (o con turno prima delle ${C.early}) · seduta rimandata: via libera da ${C.hrvOk} ms. Si cambiano in Impostazioni.</p>
    ${hrvMini(date)}</div>`;
}
// HRV delle ultime 4 settimane: le notti con tanto alcol sono segnate e non entrano nella media
function hrvMini(date) {
  const D = Array.from({length: 28}, (_, k) => addD(date, k - 27)), hv = D.map(d => wv(d, 'hrv')); if (!hv.some(x => x)) return '';
  const clean = D.map((d, i) => alcNight(d) ? null : hv[i]), m7 = D.map((d, i) => { const v = clean.slice(Math.max(0, i - 6), i + 1).filter(x => x); return v.length >= 3 ? mean(v) : null; });
  const marks = D.map((d, i) => alcNight(d) ? i : -1).filter(i => i >= 0);
  return `<details class="hrvmini"><summary class="small">📈 HRV ultime 4 settimane${marks.length ? ` · ${marks.length} ${marks.length === 1 ? 'notte' : 'notti'} con alcol` : ''}</summary>
    ${svgChart({dates: D, h: 120, label: 'HRV notturna', ref: [{v: RCF().hrvLow, label: RCF().hrvLow + ' ms'}, {v: RCF().hrvOk, label: RCF().hrvOk + ' ms', ok: true}], marks, series: [{v: hv, color: 'var(--acc)', dots: true, line: false}, {v: m7, color: 'var(--ink)', w: 2, join: true}],
      legend: [['var(--acc)', 'HRV della notte'], ['var(--ink)', 'media 7 giorni'], ['#f5b942', '🍷 alcol: fuori dalla media']]})}</details>`;
}

/* ---------------- scarpa consigliata per ogni seduta ---------------- */
const hasAll = t => /allunghi/i.test(t || '') && !/senza allunghi/i.test(t || '');
const restTxt = d => d.t && d.t.trim() !== R ? d.t : 'Riposo';
function shoeFor(date, t) {
  if (!t || isRest(t) && !/\d+ km/.test(t)) return null;
  const rows = (S.tables.scarpe || {}).rows || []; if (!rows.length) return null;
  const sab = (parseD(date).getDay() + 6) % 7 === 5;
  const kind = /GARA|TEST|passo gara|\d+ x (400 m|1 km)/i.test(t) ? 'veloce' : /2,6 km|\d+ x 2 km|soglia|Tempo run/i.test(t) ? 'soglia' : sab ? 'sabato' : 'facile';
  const re = {veloce: /gara|test|400/i, soglia: /soglia/i, sabato: /sabato/i, facile: /facil|lungh/i}[kind];
  const r = rows.find(x => re.test(x[1])) || rows[{veloce: 2, soglia: 1, sabato: 1, facile: 0}[kind]] || rows[0];
  return {name: r[0], old: /sostitu/i.test(r[2] || '')};
}
function shoeLine(date, t) {
  const x = shoeFor(date, t); if (!x) return '';
  return `<div class="shoe">👟 ${esc(x.name)}${x.old ? ' <span class="small muted">· da sostituire</span>' : ''}</div>`;
}

/* ---------------- ritmo al km per ogni seduta ---------------- */
function ritmo(re) { const r = S.tables.ritmi.rows.find(x => re.test(x[0])); return r ? String(r[1]).split(',')[0].trim() : ''; }
function paceGuide(t) {
  if (!t || isRest(t)) return '';
  const out = [], P = [...t.matchAll(/(?:a|in) (\d:\d{2}(?:-\d:\d{2})?)/g)].map(m => m[1]);
  if (/GARA/.test(t)) out.push('gara ' + (P[P.length - 1] || ritmo(/passo gara/i)));
  else if (/\d+ x /.test(t)) { if (P[0]) out.push((/2,6 km/.test(t) ? 'giri ' : 'ripetute ') + P[0]); else if (/passo gara/i.test(t)) out.push('passo gara: ' + ritmo(/passo gara/i)); out.push(/2,6 km/.test(t) ? '400 m lenti a ' + (P[1] || '6:00') : 'recupero camminando'); }
  else if (/Tempo run|continui/i.test(t)) out.push('soglia ' + (P[0] || ritmo(/soglia/i)));
  else if (/TEST/.test(t)) out.push('a tutta');
  else if (/^Lungo/i.test(t)) { out.push('lungo ' + ritmo(/lungo/i)); if (P[0] && !/^Lungo \d+ km a \d/i.test(t)) out.push('finale ' + P[0]); }
  else if (/^Medio/i.test(t)) { out.push('facile ' + ritmo(/facile/i)); if (P[0]) out.push('finale ' + P[0]); }
  else if (/facil/i.test(t)) out.push('facile ' + ritmo(/facile/i));
  if (hasAll(t)) out.push('allunghi ' + ritmo(/allunghi/i));
  if (/Risc/i.test(t) || /\d+ x /.test(t) && !/GARA/.test(t)) out.push('2 km facili prima e dopo');
  const txt = out.filter(x => !/ $/.test(x)).map(x => /\d:\d{2}$/.test(x) ? x.replace(/ - /g, '-') + '/km' : x).join(' · ');
  return txt ? `<div class="pace">⏱ ${esc(txt)}</div>` : '';
}

/* ---------------- numeri, grafici, salute ---------------- */
const mean = a => { a = a.filter(x => x != null && isFinite(x)); return a.length ? a.reduce((p, x) => p + x, 0) / a.length : null; };
const sdev = a => { a = a.filter(x => x != null && isFinite(x)); if (a.length < 2) return null; const m = mean(a); return Math.sqrt(a.reduce((p, x) => p + (x - m) ** 2, 0) / (a.length - 1)); };
const lastDays = n => Array.from({length: n}, (_, i) => addD(today(), i - n + 1));
const wv = (d, k) => (S.well[d] || {})[k] ?? null;
const roll = (v, n) => v.map((_, i) => mean(v.slice(Math.max(0, i - n + 1), i + 1)));
const hm = sec => Math.floor(sec / 3600) + 'h' + pad(Math.round(sec % 3600 / 60));
// VO2max stimato (formula di Daniels) da una prestazione
function vdot(km, sec) { const t = sec / 60, v = km * 1000 / t;
  const vo2 = -4.6 + 0.182258 * v + 0.000104 * v * v, pct = 0.8 + 0.1894393 * Math.exp(-0.012778 * t) + 0.2989558 * Math.exp(-0.1932605 * t);
  return vo2 / pct; }

// grafico SVG generico: linee, punti, barre, fascia di normalità, linea obiettivo
function svgChart(o) {
  const W = 340, H = o.h || 130, L = 36, R = 6, T = 8, B = 18, n = o.dates.length;
  const vals = []; o.series.forEach(se => se.v.forEach(x => x != null && isFinite(x) && vals.push(x)));
  if (!vals.length) return `<p class="small muted">${o.empty || 'Ancora nessun dato.'}</p>`;
  if (o.ref) [].concat(o.ref).forEach(r => vals.push(r.v)); if (o.band) vals.push(...o.band); if (o.goal != null) vals.push(o.goal);
  let mn = Math.min(...vals), mx = Math.max(...vals); if (o.zero) mn = 0; const fixMax = o.max != null;
  if (mx - mn < 1e-6) { mx += 1; if (!o.zero) mn -= 1; }
  const pd = (mx - mn) * 0.1; if (!o.zero) mn -= pd; mx = fixMax ? o.max : mx + pd;
  const X = i => L + (n <= 1 ? (W - L - R) / 2 : i * (W - L - R) / (n - 1));
  const Y = v => { let f = (v - mn) / (mx - mn); if (o.inv) f = 1 - f; return T + (1 - f) * (H - T - B); };
  const f = o.fmt || (v => Math.round(v));
  let s = `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${esc(o.label || 'grafico')}">`;
  const top = o.inv ? mn : mx, bot = o.inv ? mx : mn;
  s += `<line x1="${L}" x2="${W - R}" y1="${T}" y2="${T}" stroke="var(--line)"/><line x1="${L}" x2="${W - R}" y1="${H - B}" y2="${H - B}" stroke="var(--line)"/>`;
  s += `<text x="${L - 4}" y="${T + 4}" font-size="10" text-anchor="end" fill="var(--muted)">${f(top)}</text><text x="${L - 4}" y="${H - B}" font-size="10" text-anchor="end" fill="var(--muted)">${f(bot)}</text>`;
  if (o.band) { const y1 = Y(o.band[1]), y0 = Y(o.band[0]); s += `<rect x="${L}" width="${W - L - R}" y="${Math.min(y0, y1)}" height="${Math.abs(y0 - y1)}" fill="var(--ok)" opacity=".13"/>`; }
  if (o.ref) [].concat(o.ref).forEach(r => { const c = r.ok ? 'var(--ok)' : 'var(--hot)'; s += `<line x1="${L}" x2="${W - R}" y1="${Y(r.v)}" y2="${Y(r.v)}" stroke="${c}" stroke-dasharray="3 4" stroke-width="1.2"/><text x="${W - R}" y="${Y(r.v) - 3}" font-size="10" text-anchor="end" fill="${c}">${esc(r.label)}</text>`; });
  if (o.marks) o.marks.forEach(i => s += `<line x1="${X(i)}" x2="${X(i)}" y1="${T}" y2="${H - B}" stroke="#f5b942" stroke-dasharray="2 3" stroke-width="1.3"/><text x="${X(i)}" y="${T + 10}" font-size="11" text-anchor="middle">🍷</text>`);
  if (o.goal != null) s += `<line x1="${L}" x2="${W - R}" y1="${Y(o.goal)}" y2="${Y(o.goal)}" stroke="var(--ok)" stroke-dasharray="5 4" stroke-width="1.4"/><text x="${W - R}" y="${Y(o.goal) - 3}" font-size="10" text-anchor="end" fill="var(--ok)">obiettivo ${f(o.goal)}</text>`;
  for (const se of o.series) {
    if (se.bars) { const bw = Math.max(2, (W - L - R) / Math.max(n, 1) * 0.62), y0 = Y(o.zero ? 0 : mn);
      se.v.forEach((v, i) => { if (v == null) return; const y = Y(v), c = se.colorFn ? se.colorFn(v) : se.color;
        s += `<rect x="${X(i) - bw / 2}" y="${Math.min(y, y0)}" width="${bw}" height="${Math.max(1, Math.abs(y0 - y))}" rx="1.5" fill="${c}" opacity="${se.op || 1}"/>`; }); continue; }
    let d = '', pen = false;
    se.v.forEach((v, i) => { if (v == null || !isFinite(v)) { if (!se.join) pen = false; return; } d += (pen ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1); pen = true; });
    if (se.area && d) { const pts = d.match(/[ML][^ML]+/g) || []; if (pts.length > 1) { const xs = pts.map(q => q.slice(1).split(' ')[0]);
      s += `<path d="${d}L${xs[xs.length - 1]} ${H - B}L${xs[0]} ${H - B}Z" fill="${se.color}" opacity=".16"/>`; } }
    if (se.line !== false && d) s += `<path d="${d}" fill="none" stroke="${se.color}" stroke-width="${se.w || 2}" stroke-linejoin="round" stroke-linecap="round" ${se.dash ? 'stroke-dasharray="4 3"' : ''}/>`;
    if (se.dots) se.v.forEach((v, i) => { if (v != null && isFinite(v)) s += `<circle cx="${X(i)}" cy="${Y(v)}" r="${se.r || 2.3}" fill="${se.color}" opacity="${se.op || .9}"/>`; });
  }
  if (o.lastLabel) { const se = o.series[0]; let li = -1; se.v.forEach((v, i) => { if (v != null) li = i; });
    if (li >= 0) s += `<text x="${Math.min(X(li), W - R)}" y="${o.goal != null ? Y(se.v[li]) + 18 : Y(se.v[li]) - 8}" font-size="12" font-weight="700" text-anchor="end" fill="${se.color}">${f(se.v[li])}${o.unit || ''}</text>`; }
  const lab = [0, Math.floor((n - 1) / 2), n - 1].filter((x, i, a) => x >= 0 && a.indexOf(x) === i);
  lab.forEach(i => s += `<text x="${X(i)}" y="${H - 4}" font-size="10" text-anchor="${i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'}" fill="var(--muted)">${o.xl ? o.xl(o.dates[i]) : fmtD(o.dates[i])}</text>`);
  return s + `</svg>${o.legend ? `<div class="legend">${o.legend.map(([c, t]) => `<span><i style="background:${c}"></i>${t}</span>`).join('')}</div>` : ''}`;
}

function pctMonth(dates, vals, lowerBetter) {
  let li = -1; for (let i = vals.length - 1; i >= 0; i--) if (vals[i] != null) { li = i; break; }
  if (li < 0) return null; const target = addD(dates[li], -30); let j = -1;
  for (let i = 0; i < li; i++) if (vals[i] != null && dates[i] <= target) j = i;
  if (j < 0) return null; const a = vals[j], b = vals[li];
  return lowerBetter ? (a / b - 1) * 100 : (b / a - 1) * 100;
}
const pctTag = p => p == null ? '' : `<span class="pct ${p >= 0 ? 'up' : 'down'}">${p >= 0 ? '▲ +' : '▼ '}${p.toFixed(1)}% vs mese scorso</span>`;
// due linee con due scale (come il grafico della soglia su Garmin): passo a sinistra, battiti a destra
function svgDual(o) {
  const W = 340, H = o.h || 180, L = 40, R = 46, T = 10, B = 18, n = o.dates.length;
  const rng = v => { v = v.filter(x => x != null); if (!v.length) return null; let a = Math.min(...v), b = Math.max(...v); if (b - a < 1e-6) { a -= 1; b += 1; } const pd = (b - a) * 0.15; return [a - pd, b + pd]; };
  const ra = rng(o.a.v), rb = rng(o.b.v); if (!ra && !rb) return `<p class="small muted">${o.empty || 'Ancora nessun dato.'}</p>`;
  const X = i => L + (n <= 1 ? (W - L - R) / 2 : i * (W - L - R) / (n - 1));
  const Yf = (r, inv) => v => { let f = (v - r[0]) / (r[1] - r[0]); if (inv) f = 1 - f; return T + (1 - f) * (H - T - B); };
  let s = `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${esc(o.label || '')}"><line x1="${L}" x2="${W - R}" y1="${H - B}" y2="${H - B}" stroke="var(--line)"/>`;
  const draw = (se, r, side) => { if (!r) return; const Y = Yf(r, se.inv); let d = '';
    se.v.forEach((v, i) => { if (v == null) return; d += (d ? 'L' : 'M') + X(i).toFixed(1) + ' ' + Y(v).toFixed(1); });
    if (se.area && d) { const xs = (d.match(/[ML][^ML]+/g) || []).map(q => q.slice(1).split(' ')[0]); s += `<path d="${d}L${xs[xs.length - 1]} ${H - B}L${xs[0]} ${H - B}Z" fill="${se.color}" opacity=".14"/>`; }
    s += `<path d="${d}" fill="none" stroke="${se.color}" stroke-width="2.4" stroke-linejoin="round"/>`;
    se.v.forEach((v, i) => { if (v != null) s += `<circle cx="${X(i)}" cy="${Y(v)}" r="1.8" fill="${se.color}"/>`; });
    const top = se.inv ? r[0] : r[1], bot = se.inv ? r[1] : r[0], x = side === 'l' ? L - 4 : W - R + 4, an = side === 'l' ? 'end' : 'start';
    s += `<text x="${x}" y="${T + 6}" font-size="10" text-anchor="${an}" fill="${se.color}">${se.fmt(top)}</text><text x="${x}" y="${H - B}" font-size="10" text-anchor="${an}" fill="${se.color}">${se.fmt(bot)}</text>`; };
  draw(o.a, ra, 'l'); draw(o.b, rb, 'r');
  [0, Math.floor((n - 1) / 2), n - 1].forEach(i => s += `<text x="${X(i)}" y="${H - 4}" font-size="10" text-anchor="${i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'}" fill="var(--muted)">${fmtD(o.dates[i])}</text>`);
  return s + '</svg>';
}
// prossimo test della scheda
function nextTest() {
  for (let w = 0; w < NW(); w++) for (let i = 0; i < 7; i++) { const t = S.plan.weeks[w].days[i].t;
    if (/TEST/.test(t)) { const date = addD(S.plan.start, w * 7 + i); if (date >= today()) return {date, label: 'Test ' + ((t.match(/(\d+) km a tutta/) || [])[1] || '5') + ' km'}; } }
  return null;
}

/* ---------- previsione gara: modello combinato (Daniels) ---------- */
// costo di ossigeno a una velocità (m/min) e % del VO2max sostenibile per t minuti
const vo2Cost = v => -4.6 + 0.182258 * v + 0.000104 * v * v;
const pctSust = t => 0.8 + 0.1894393 * Math.exp(-0.012778 * t) + 0.2989558 * Math.exp(-0.1932605 * t);
// tempo (secondi) su una distanza per un dato VDOT
function timeFor(vd, km) {
  let lo = 2, hi = 900; const m = km * 1000;
  for (let i = 0; i < 60; i++) { const t = (lo + hi) / 2; if (vo2Cost(m / t) > vd * pctSust(t)) lo = t; else hi = t; }
  return (lo + hi) / 2 * 60;
}
// VDOT dal passo di soglia: la soglia del Garmin è il ritmo che si tiene per circa 55-60 minuti
const vdotThr = secKm => vo2Cost(1000 / (secKm / 60)) / pctSust(55);
const isIntervals = r => { const L = locate(r.date), t = !L.before && !L.after ? S.plan.weeks[L.w].days[L.i].t : '';
  return /\d+ x /i.test(t) || /\d+\s*x\s*\d|ripetut|interval|allung|fartlek|progress/i.test(r.note || ''); };
const isRaceRun = r => { const L = locate(r.date), t = !L.before && !L.after ? S.plan.weeks[L.w].days[L.i].t : '';
  return r.race || /gara|race|test|parkrun/i.test(r.note || '') || /TEST|GARA/.test(t); };
// efficienza cardiaca di una corsa: VO2max stimato dal rapporto passo/battiti (metodo della riserva cardiaca, come il Garmin)
function hrMaxEst() { const a = ageOf(S.profile.birth); return a != null ? 208 - 0.7 * a : 190; }
function rhrAt(date) { const d = Object.keys(S.well).filter(x => x <= date && S.well[x].rhr).sort().pop(); return d ? S.well[d].rhr : 50; }
function effVo2(r) {
  if (!r.hr || r.km < 4 || !(r.sec > 0) || isIntervals(r)) return null;
  const rest = rhrAt(r.date), mx = hrMaxEst(), f = (r.hr - rest) / (mx - rest);
  if (!(f > 0.5 && f < 0.97)) return null;
  return 3.5 + (vo2Cost(1000 / (r.sec / r.km / 60)) - 3.5) / f;
}
const median = a => { const b = [...a].sort((x, y) => x - y), n = b.length; return n ? (n % 2 ? b[(n - 1) / 2] : (b[n / 2 - 1] + b[n / 2]) / 2) : null; };
// tutte le informazioni disponibili fino a una data
// base = segnali stabili del Garmin (VO2 Max, soglia) e l'efficienza cardiaca delle corse; il livello assoluto lo fissa la taratura sul Garmin
function raceModel(date = today()) {
  const parts = [];
  const vd = Object.keys(S.well).filter(d => d <= date && diff(date, d) <= 30 && S.well[d].vo2).sort().pop();
  if (vd) parts.push({k: 'vo2', label: `VO2 Max Garmin ${Math.round(S.well[vd].vo2)}`, v: S.well[vd].vo2, w: 1});
  const H = S.thrHist || {}, td = Object.keys(H).filter(d => d <= date && diff(date, d) <= 45 && H[d].pace > 150 && H[d].pace < 480).sort().pop();
  if (td) parts.push({k: 'thr', label: `Soglia Garmin ${fp(H[td].pace)}/km`, v: vdotThr(H[td].pace), w: 1});
  let effs = S.runs.filter(r => r.date <= date && diff(date, r.date) < 28).map(effVo2).filter(x => x);
  if (effs.length < 3) effs = S.runs.filter(r => r.date <= date && diff(date, r.date) < 56).map(effVo2).filter(x => x);
  if (effs.length >= 2) parts.push({k: 'eff', label: `Efficienza cardiaca (${effs.length} corse)`, v: median(effs), w: parts.length ? 0.5 : 1});
  if (!parts.length) {
    if (S.profile.refSec && S.profile.refKm) parts.push({k: 'ref', label: `${S.profile.refLabel} in ${dur(S.profile.refSec)} (profilo)`, v: vdot(S.profile.refKm, S.profile.refSec), w: 1});
    else return null;
  }
  const W = parts.reduce((a, p) => a + p.w, 0), v = parts.reduce((a, p) => a + p.v * p.w, 0) / W;
  // gara o test delle ultime 4 settimane: è un tempo vero, pesa più della stima
  let race = null;
  for (const r of S.runs) { if (r.date > date || diff(date, r.date) > 28 || r.km < 3 || !(r.sec > 0) || !isRaceRun(r)) continue;
    const t10 = timeFor(vdot(r.km, r.sec), 10); if (!race || t10 < race.t10) race = {t10, r}; }
  const share = race ? 0.4 : 1;
  parts.forEach(p => p.share = p.w / W * share);
  if (race) parts.push({k: 'race', label: `Gara/test del ${fmtD(race.r.date)}: ${race.r.km.toFixed(1)} km in ${dur(race.r.sec)}`, v: vdot(race.r.km, race.r.sec), share: 0.6, real: true});
  const km4 = sumKm(S.runs.filter(r => r.date <= date && diff(date, r.date) < 28)) / 4;
  return {vdot: v, parts, race, km4};
}
// rapporti tra le distanze calibrati sulle previsioni del tuo Garmin (5 km 20:51, 10 km 44:59, mezza 1:42:57, maratona 3:48:37):
// esponente di affaticamento per tratto, al posto di quello di Daniels che per te dà mezza e maratona troppo veloci
const GKM = [[5, 2699 / 2.1575], [10, 2699], [21.0975, 2699 * 2.2886], [42.195, 2699 * 2.2886 * 2.2207]];
function scaleFrom10(t10, km) {
  if (Math.abs(km - 10) < 1e-6) return t10;
  let i = 0; while (i < GKM.length - 2 && km > GKM[i + 1][0]) i++;
  const [d1, g1] = GKM[i], [d2, g2] = GKM[i + 1], e = Math.log(g2 / g1) / Math.log(d2 / d1);
  // tempo Garmin alla distanza km (interpolato), riportato al tuo 10 km attuale
  return t10 * (g1 * Math.pow(km / d1, e)) / 2699;
}
// taratura sul Garmin: il 23/12/2026 il Garmin prevedeva 44:30 sui 10 km (4:27 al km). L'app confronta la sua stima di quel giorno
// e corregge tutte le previsioni con lo stesso fattore; da lì in poi seguono da sole soglia, test e gare
const GCAL = {date: '2026-12-23', t10: 2670};
function calK() {
  const key = Object.keys(S.thrHist || {}).length + '|' + S.runs.length + '|' + Object.keys(S.well).length + '|' + S.profile.birth;
  if (calK.key === key) return calK.k;
  const M = raceModel(GCAL.date); calK.key = key;
  calK.k = M ? clamp(GCAL.t10 / timeFor(M.vdot, 10), 0.6, 1.4) : 1; return calK.k;
}
function predT(km, date = today(), M = raceModel(date)) {
  if (!M) return null;
  let t10 = timeFor(M.vdot, 10) * calK();
  if (M.race) t10 = 0.4 * t10 + 0.6 * M.race.t10;
  return scaleFrom10(t10, km);
}
// prestazione di riferimento attuale
function fitness() {
  const M = raceModel(); if (!M) return null;
  return {M, t10: predT(10, today(), M), pred: km => predT(km, today(), M), src: M.race ? 'con la gara/test del ' + fmtD(M.race.r.date) : 'tarata sul Garmin, segue VO2 Max ed efficienza'};
}
function vo2Now() {
  const ds = Object.keys(S.well).filter(d => S.well[d].vo2).sort();
  if (ds.length) { const d = ds[ds.length - 1], v = S.well[d].vo2, old = ds.filter(x => diff(d, x) >= 28).pop();
    return {v: Math.round(v), date: d, garmin: true, delta: old ? Math.round(v - S.well[old].vo2) : null}; }
  const F = fitness(); if (!F) return null;
  return {v: Math.round(F.M.vdot), garmin: false};
}
// curva di miglioramento: la previsione calcolata alla fine di ogni settimana con i dati di allora
function curve(km = 10, days = 0) {
  const dates = [...S.runs.map(r => r.date), ...Object.keys(S.well), ...Object.keys(S.thrHist || {})].sort();
  if (!dates.length) return null;
  const mon = d => addD(d, -((parseD(d).getDay() + 6) % 7));
  let from = mon(dates[0]); if (days) { const f = mon(addD(today(), -days)); if (f > from) from = f; }
  const weeks = []; for (let w = from; w <= today(); w = addD(w, 7)) weeks.push(w);
  const ms = weeks.map(w => { const e = addD(w, 6); return raceModel(e < today() ? e : today()); });
  return {weeks, v: ms.map((M, i) => M ? predT(km, null, M) : null), vd: ms.map(M => M ? M.vdot : null)};
}

// incrocio salute + allenamento
function health() {
  const D = lastDays(60), last7 = D.slice(-7), base = D.slice(0, -7);
  const ser = k => D.map(d => wv(d, k));
  const pick = (ds, k) => ds.map(d => (k === 'hrv' || k === 'rhr') && alcNight(d) ? null : wv(d, k));
  const H = {has: Object.keys(S.well).length > 0, D};
  const hb = pick(base, 'hrv'), hbM = mean(hb), hbS = sdev(hb) || (hbM ? hbM * 0.08 : null);
  H.hrv7 = mean(pick(last7, 'hrv')); H.hrvBase = hbM;
  H.band = hbM ? [hbM - Math.max(0.5 * hbS, hbM * 0.04), hbM + Math.max(0.5 * hbS, hbM * 0.04)] : null;
  H.rhr7 = mean(pick(last7, 'rhr')); H.rhrBase = mean(pick(base, 'rhr'));
  H.score7 = mean(pick(last7, 'score')); H.sleep7 = mean(pick(last7, 'sleep'));
  H.resp7 = mean(pick(last7, 'resp')); H.respBase = mean(pick(base, 'resp'));
  H.shr7 = mean(pick(last7, 'shr')); H.shrBase = mean(pick(base, 'shr'));
  const t = today(), km = (a, b) => sumKm(S.runs.filter(r => diff(t, r.date) >= a && diff(t, r.date) < b));
  H.km7 = km(0, 7); H.km28 = km(0, 28) / 4; H.acwr = H.km28 > 0 ? H.km7 / H.km28 : null;
  const f = [];
  if (H.hrv7 && H.band && H.hrv7 < H.band[0]) f.push(['bad', `HRV sotto la tua norma (${Math.round(H.hrv7)} ms contro ${Math.round(H.hrvBase)} ms)`]);
  if (H.hrv7 && H.band && H.hrv7 > H.band[1]) f.push(['good', `HRV sopra la tua norma (${Math.round(H.hrv7)} ms): sistema nervoso ben recuperato`]);
  if (H.rhr7 && H.rhrBase && H.rhr7 - H.rhrBase >= 3) f.push(['bad', `Battiti a riposo più alti del solito (+${Math.round(H.rhr7 - H.rhrBase)} bpm)`]);
  if (H.rhr7 && H.rhrBase && H.rhrBase - H.rhr7 >= 2) f.push(['good', `Battiti a riposo in calo (${Math.round(H.rhr7 - H.rhrBase)} bpm): segno di forma`]);
  if (H.score7 && H.score7 < 65) f.push(['bad', `Sonno scarso: punteggio medio ${Math.round(H.score7)} negli ultimi 7 giorni`]);
  else if (H.sleep7 && H.sleep7 < 6.5 * 3600) f.push(['bad', `Dormi poco: ${hm(H.sleep7)} a notte in media`]);
  else if (H.score7 && H.score7 >= 80) f.push(['good', `Sonno ottimo: punteggio medio ${Math.round(H.score7)}`]);
  if (H.resp7 && H.respBase && H.resp7 - H.respBase >= 1) f.push(['bad', `Respiri notturni in aumento (+${(H.resp7 - H.respBase).toFixed(1)} al minuto): può essere stanchezza o un malanno in arrivo`]);
  if (H.acwr && H.acwr > 1.3) f.push(['bad', `Carico in salita rapida: ${H.km7.toFixed(0)} km negli ultimi 7 giorni contro una media di ${H.km28.toFixed(0)}`]);
  const neg = f.filter(x => x[0] === 'bad').length;
  H.flags = f;
  H.level = !H.has ? 'none' : neg >= 2 ? 'red' : neg === 1 ? 'amber' : 'green';
  H.title = {none: 'Nessun dato di salute', red: 'Stress elevato', amber: 'Attenzione', green: 'Buon recupero'}[H.level];
  H.emoji = {none: '❔', red: '🔴', amber: '🟠', green: '🟢'}[H.level];
  H.advice = {none: '', red: 'Il corpo segnala affaticamento. Trasforma la prossima seduta di qualità in una corsa facile o in riposo, e dai priorità al sonno.',
    amber: 'Un segnale di stanchezza: fai la seduta prevista ma senza forzare i ritmi, e ascolta le sensazioni.',
    green: 'Il corpo sta assorbendo bene il carico: puoi seguire la scheda come prevista.'}[H.level];
  // tendenza su 8 settimane: prime 2 contro ultime 2
  const D56 = D.slice(-56), a = D56.slice(0, 14), b = D56.slice(-14);
  const tr = k => { const x = mean(pick(a, k)), y = mean(pick(b, k)); return x && y ? y - x : null; };
  H.trHrv = tr('hrv'); H.trRhr = tr('rhr'); H.trScore = tr('score');
  return H;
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
function tags(d, noStr) { return (d.q ? '<span class="chip q">Qualità</span>' : '') + (!noStr && d.fa ? `<span class="chip">${esc(d.fa)}</span>` : '') + (!noStr && d.fb ? `<span class="chip">${esc(d.fb)}</span>` : ''); }
function macroLine(m) { return `<div class="stat"><div><b>${esc(m.p)} g</b><span class="small muted">proteine</span></div><div><b>${esc(m.c)} g</b><span class="small muted">carboidrati</span></div><div><b>${esc(m.f)} g</b><span class="small muted">grassi</span></div></div>${m.note ? `<p class="small muted" style="margin-top:6px">${esc(m.note)}</p>` : ''}`; }
function header() {
  return `<div class="top"><img src="icons/icon-192.png" alt=""><h1>Matt Run</h1><span class="sp"></span>
    ${syncOn() ? `<button class="pill on" data-act="sync" aria-label="Sincronizza le corse">${view.syncing ? 'Sincronizzo…' : 'Garmin ↻'}</button>` : `<button class="pill" data-tab="altro">Garmin non collegato</button>`}
    <button class="avatar chatbtn" data-act="detail" data-k="chat" aria-label="Chat del coach">${CHAT_ICO}${S.chatUnread ? `<i class="badge">${S.chatUnread}</i>` : ''}</button>
    <button class="avatar ${isBday() ? 'bday' : ''}" data-act="detail" data-k="prof" aria-label="Profilo">${PROF_ICO}</button></div>`;
}

function statusChip(date) { return isSkip(date) ? '<span class="chip skip">Saltato</span>' : isDone(date) ? '<span class="chip ok">Fatto ✓</span>' : ''; }
function statusBtns(date, sm) {
  const c = sm ? ' sm' : '';
  return `<button class="btn${c} ${isDone(date) ? '' : 'alt'}" data-act="done" data-date="${date}">${isDone(date) ? '✓ Fatto' : 'Fatto'}</button>
    <button class="btn${c} ${isSkip(date) ? 'skipon' : 'ghost'}" data-act="skip" data-date="${date}">${isSkip(date) ? '✕ Saltato' : 'Saltato'}</button>`;
}
function topTiles() {
  const V = vo2Now(), F = fitness(), T = S.thr;
  let thr = '–', thrSub = '';
  if (T && (T.pace || T.hr)) { thr = T.pace ? fp(T.pace) : T.hr + ''; thrSub = (T.pace && T.hr ? T.hr + ' bpm · ' : T.pace ? '' : 'bpm · ') + 'Garmin'; }
  else if (S.profile.threshold) { const m = S.profile.threshold.match(/(\d+:\d{2})/), h = S.profile.threshold.match(/(\d{2,3})\s*bpm/); thr = m ? m[1] : '–'; thrSub = (h ? h[1] + ' bpm · ' : '') + 'profilo'; }
  else if (F) { thr = fp(F.t10 / 10 * 1.06); thrSub = 'stimata'; }
  const delta = V && V.delta ? `<span class="up">${V.delta > 0 ? '▲' : '▼'}${Math.abs(V.delta)}</span>` : '';
  return `<div class="mini3">
    <button class="mt" data-act="detail" data-k="vo2"><span class="k">🫀 VO2 Max</span><b>${V ? V.v : '–'}${delta}</b><span class="small muted">${V ? (V.garmin ? 'Garmin ' + fmtD(V.date) : 'stimato') : ''}</span></button>
    <button class="mt" data-act="detail" data-k="thr"><span class="k">⚡ Soglia</span><b>${thr}</b><span class="small muted">${thrSub}</span></button>
    <button class="mt" data-act="detail" data-k="race"><span class="k">🏁 Previsione gara</span><b>${F ? dur(F.t10) : '–'}</b><span class="small muted">${F ? '10 km · ' + fp(F.t10 / 10) + '/km' : 'servono corse'}</span></button>
  </div>`;
}
/* ---------------- pagina del giorno: corsa e forza separate ---------------- */
function runSteps(t) {
  const fac = ritmo(/facile/i), PR = '(\\d:\\d{2}(?:-\\d:\\d{2})?)', P = [...t.matchAll(new RegExp('(?:a|in) ' + PR, 'g'))].map(m => m[1]);
  const km = (t.match(/(\d+(?:[.,]\d+)?(?:-\d+)?) km/) || [])[1] || '';
  const st = (kind, title, what, pace) => ({kind, title, what, pace});
  const warm = st('w', 'Riscaldamento', '2 km facili (10-15 minuti lenti) + 4 allunghi brevi', fac), cool = st('w', 'Defaticamento', '2 km facili, poi stretching leggero', fac);
  let m;
  if (/GARA/.test(t)) return [st('w', 'Riscaldamento', "15' facili + 4 allunghi, 20-30 minuti prima del via", fac), st('m', 'Gara', t.replace(/^GARA\s*/, '') + ' · sotto 40:00', P[P.length - 1] || ritmo(/passo gara/i))];
  if (/TEST/.test(t)) return [warm, st('m', 'Test', t.replace(/\. Risc.*$/, '').replace(/^TEST:?\s*/, ''), 'a tutta'), cool];
  if ((m = t.match(new RegExp('(\\d+) x \\((\\d+(?:[.,]\\d+)? km) a ' + PR + ' \\+ (\\d+ m) a ' + PR + '\\)')))) {
    return [warm, st('m', `${m[1]} giri da ${m[2]} + ${m[4]}`, `${m[2]} a ritmo soglia, poi ${m[4]} lenti a ${m[5]}/km senza fermarti`, m[3]), cool];
  }
  if ((m = t.match(new RegExp('(\\d+) x (\\d+(?:[.,]\\d+)? ?k?m) (?:a ' + PR + '|al passo gara)(?:, rec ([^.(]+))?')))) {
    return [warm, st('m', `${m[1]} ripetute da ${m[2]}`, `Ognuna ${m[3] ? 'a ' + m[3] + '/km' : 'al passo gara'}${m[4] ? ', recupero ' + m[4].trim() + ' camminando' : ''}`, m[3] || ritmo(/passo gara/i)), cool];
  }
  if ((m = t.match(/Tempo run (\d+) km a (\d:\d{2})/)) || (m = t.match(/(\d+) km continui a (\d:\d{2})/))) return [warm, st('m', `${m[1]} km di fila`, 'Ritmo costante, respiro controllato', m[2]), cool];
  if ((m = t.match(/^(Lungo|Medio) (\d+) km.*ultimi (\d+) a (\d:\d{2})/i))) {
    const tot = +m[2], last = +m[3];
    return [st('e', `${tot - last} km ${m[1].toLowerCase() === 'lungo' ? 'lunghi e tranquilli' : 'facili'}`, 'Ritmo da chiacchierata', m[1].toLowerCase() === 'lungo' ? ritmo(/lungo/i) : fac), st('m', `Ultimi ${last} km`, 'Finale in progressione', m[4])];
  }
  if (/^Lungo/i.test(t)) return [st('e', `${km} km lunghi e tranquilli`, 'Ritmo da chiacchierata, bevi se serve', P[0] || ritmo(/lungo/i))];
  const out = [];
  if (/facil/i.test(t)) out.push(st('e', km ? `${km} km facili` : t.replace(/ \+ .*$/, ''), 'Ritmo da chiacchierata, sotto 155 bpm' + (/senza allunghi/i.test(t) ? ', senza allunghi' : ''), P[0] || fac));
  if (hasAll(t)) out.push(st('m', (t.match(/(\d+) allunghi/) || [, 6])[1] + ' allunghi' + (/tranquill|legger/i.test(t) ? ' tranquilli' : ' da 100 m'), 'Alla fine: progressivi, fino a circa 3:45, rilassato, recupero camminando', ritmo(/allunghi/i)));
  return out.length ? out : [st('m', t, '', P[0] || '')];
}
function forzaInfo(d, w) {
  const txt = [d.fa, d.fb].filter(Boolean).join(' · '); if (!txt) return null;
  const key = /\bB\b/.test(d.fb || '') && !d.fa ? 'forzaB' : /\bB\b/.test(txt) && !/\bA\b/.test(txt) ? 'forzaB' : 'forzaA';
  const ph = S.plan.weeks[w].phase, col = ph === 'Base e velocità' ? 2 : ph === 'Soglia' ? 3 : 4;
  const light = /2 serie|leggera 20/i.test(txt) || S.plan.weeks[w].deload;
  return {txt, key, col, light, name: key === 'forzaB' ? 'Forza B' : 'Forza A'};
}
function vDay(date) {
  const L = locate(date); if (L.before || L.after) { view.detail = null; return vOggi(); }
  const d = dayInfo(L.w, L.i), W = S.plan.weeks[L.w];
  let h = `<button class="back" data-act="dback">‹ Indietro</button><h2>${date === today() ? 'Oggi' : date === addD(today(), 1) ? 'Domani' : DAYL[L.i]} <span class="small muted">${fmtLong(date)}</span></h2>
    <p class="small muted">Settimana ${L.w + 1} di ${NW()} · ${esc(W.phase)}${W.deload ? ' · scarico' : ''}</p>`;
  if (d.off) return h + (date === today() ? recCard(date) : '') + `<div class="card restday"><div class="dayico">${dayIcons(d)}</div><div class="session">${d.t.trim() === R ? 'Giorno di riposo' : esc(d.t)}</div>${shoeLine(date, d.t)}<p class="small">Niente allenamento: sonno, idratazione e, se ti va, 10 minuti di mobilità leggera.</p></div>`;
  if (date === today()) h += recCard(date);
  if (!d.rest) {
    const steps = runSteps(d.t);
    h += `<div class="card"><div class="sec">${ico('run')}<div><h3>Corsa</h3><div class="small muted">${esc(d.t)}</div></div></div>${shoeLine(date, d.t)}
      <div class="steps2">${steps.map(x => `<div class="step ${x.kind}"><div><b>${esc(x.title)}</b>${x.what ? `<div class="small muted">${esc(x.what)}</div>` : ''}</div>${x.pace ? `<span class="sp">${esc(x.pace)}${/\d:\d{2}$/.test(x.pace) ? '<small>/km</small>' : ''}</span>` : ''}</div>`).join('')}</div>
      ${d.q ? '<p class="small" style="margin-top:8px">Seduta di qualità: arriva riposato e idratato. Se le gambe sono pesanti, tieni il ritmo della settimana prima.</p>' : ''}</div>`;
    if (S.text.gamba) h += `<details class="card gamba"><summary><b>🦵 Gamba destra: semaforo</b></summary><p class="small" style="white-space:pre-line;margin-top:8px">${esc(S.text.gamba)}</p></details>`;
  }
  const F = forzaInfo(d, L.w);
  if (F) {
    const T = S.tables[F.key];
    h += `<div class="card"><div class="sec">${ico('lift')}<div><h3>${F.name}</h3><div class="small muted">${esc(F.txt)}${d.rest || /dopo la corsa/i.test(F.txt) ? '' : ' · dopo la corsa'}</div></div></div>
      ${F.light ? '<div class="tip">Seduta leggera: fai 2 serie invece di 3' + (/-30|leggera 20/i.test(F.txt) ? ', con carichi ridotti del 30%' : '') + '.</div>' : ''}
      <div class="ex">${T.rows.map(r => `<div class="exr"><div><b>${esc(r[0])}</b><div class="small muted">${esc(F.light ? String(r[1]).replace(/^3 /, '2 ') : r[1])}</div></div><span class="sp">${esc(r[F.col] ?? '')}</span></div>`).join('')}</div>
      <p class="small muted" style="margin-top:8px">Carichi della fase «${esc(W.phase)}» (colonna «${esc(T.head[F.col] || '')}»). Peso giusto: 2 ripetizioni di riserva all'ultima serie.</p></div>`;
  }
  const rsd = runsOn(date);
  if (rsd.length) h += `<div class="card"><h3>Corse fatte</h3>${rsd.map(r => `<div class="run tap" data-act="detail" data-k="act:${esc(r.id)}"><div><b>${r.km.toFixed(2)} km · ${pace(r.sec, r.km)}/km</b><div class="small muted">${dur(r.sec)}${r.hr ? ' · ' + r.hr + ' bpm' : ''}${r.src === 'icu' ? ' · Garmin' : ''}</div></div><div class="p acc">›</div></div>`).join('')}</div>`;
  h += `<div class="card"><div class="row" style="margin-top:0">${statusBtns(date)}<button class="btn ghost" data-act="eday" data-w="${L.w}" data-i="${L.i}">Modifica</button></div></div>`;
  return h;
}

/* ---------------- pagine di dettaglio (3 mesi) ---------------- */
function dHead(title, big, unit, sub) {
  return `<button class="back" data-act="dback">‹ Indietro</button><h2>${title}</h2>
    <div class="card hero"><b>${big}</b><span>${unit || ''}</span><div class="small muted">${sub || ''}</div></div>`;
}
function change(a, b, fmt, goodUp, unit = '') { if (a == null || b == null) return ''; const d = b - a; if (Math.abs(d) < 1e-9) return '<span class="muted">invariato in 3 mesi</span>';
  const good = goodUp ? d > 0 : d < 0;
  if (!goodUp) return `<span class="${good ? 'okt' : 'hott'}">${good ? '▲' : '▼'} ${fmt(Math.abs(d))}${unit} ${good ? 'più veloce' : 'più lento'}</span> <span class="muted">in 3 mesi</span>`;
  return `<span class="${good ? 'okt' : 'hott'}">${d > 0 ? '▲' : '▼'} ${fmt(Math.abs(d))}${unit}</span> <span class="muted">in 3 mesi</span>`; }
function vDetail(k) {
  if (k.startsWith('day:')) return vDay(k.slice(4));
  if (k === 'prof') return vProf();
  if (k === 'kcal') return vKcal();
  if (k === 'pasti') return vPasti();
  if (k === 'chat') return vChat();
  if (k.startsWith('act:')) return vAct(k.slice(4));
  if (k === 'wchat') return vWChat();
  if (k.startsWith('tchat:')) return vTChat(k.slice(6));
  const D = lastDays(91);
  if (k === 'vo2') {
    const g = D.map(d => wv(d, 'vo2')), has = g.some(x => x);
    const V = vo2Now();
    let h = dHead('🫀 VO2 Max', V ? V.v : '–', 'ml/kg/min', V ? (V.garmin ? 'Ultimo valore Garmin, ' + fmtLong(V.date) : 'Stimato dalle tue corse migliori (Garmin non l\'ha ancora mandato)') : '');
    h = tchatTop('vo2') + h.replace('<button class="back" data-act="dback">‹ Indietro</button>', '');
    if (has) { const vs = g.filter(x => x);
      h += `<div class="card"><h3>Ultimi 3 mesi ${pctTag(pctMonth(D, g, false))}</h3>${svgChart({dates: D, h: 170, label: 'VO2 Max 3 mesi', lastLabel: true, fmt: v => Math.round(v), series: [{v: g, color: 'var(--acc)', w: 2.6, area: true, join: true, dots: true, r: 1.8}]})}
        <p class="small">${change(vs[0], vs[vs.length - 1], v => v.toFixed(0), true)} · min ${Math.min(...vs)} · max ${Math.max(...vs)}</p></div>`; }
    const C = curve(10, 91);
    if (C && C.vd.some(x => x)) h += `<div class="card"><h3>${has ? 'Indice di forma combinato' : 'Ultimi 3 mesi (stima)'} ${has ? '' : pctTag(pctMonth(C.weeks, C.vd, false))}</h3>${svgChart({dates: C.weeks, h: 150, label: 'VO2 stimato', fmt: v => v.toFixed(0), series: [{v: C.vd, color: '#7aa2ff', w: 2.2, area: true, join: true, dots: true}]})}
      <p class="small muted">Indice di forma (VO2 Max del Garmin, soglia ed efficienza cardiaca delle corse), con il modello di Daniels.</p></div>`;
    h += `<div class="card small"><p><b>Cos'è.</b> Il massimo ossigeno che il corpo riesce a usare: più è alto, più veloce puoi andare a parità di sforzo. Sale con le ripetute e i lunghi, scende con le pause lunghe.</p></div>`;
    return h;
  }
  if (k === 'thr') {
    const T = S.thr, hist = S.thrHist || {}, ds = D.filter(d => hist[d]);
    const pv = D.map(d => hist[d] && hist[d].pace || null), hv = D.map(d => hist[d] && hist[d].hr || null);
    const F = fitness();
    const big = T && T.pace ? fp(T.pace) : (S.profile.threshold.match(/(\d+:\d{2})/) || [])[1] || (F ? fp(F.t10 / 10 * 1.06) : '–');
    let h = dHead('⚡ Soglia anaerobica', big, '/km', T ? (T.hr ? T.hr + ' bpm · ' : '') + 'Garmin, ' + fmtLong(T.date) : 'Dal profilo: ' + esc(S.profile.threshold));
    h = tchatTop('thr') + h.replace('<button class="back" data-act="dback">‹ Indietro</button>', '');
    if (ds.length && (pv.some(x => x) || hv.some(x => x))) { const vp = pv.filter(x => x), vh = hv.filter(x => x), pm = pctMonth(D, pv, true);
      h += `<div class="card"><h3>Passo e battiti di soglia, 3 mesi</h3>
        ${svgDual({dates: D, label: 'Soglia: passo e battiti', a: {v: pv, color: 'var(--acc)', inv: true, area: true, fmt: v => fp(v)}, b: {v: hv, color: '#ff8a4c', fmt: v => Math.round(v)}})}
        <div class="legend"><span><i style="background:var(--acc)"></i>passo /km (in alto = più veloce)</span><span><i style="background:#ff8a4c"></i>battiti</span>${pctTag(pm)}</div>
        <p class="small">${vp.length ? change(vp[0], vp[vp.length - 1], v => Math.round(v) + 's', false, '/km') : ''}${vh.length ? ' · battiti ' + change(vh[0], vh[vh.length - 1], v => Math.round(v), true, ' bpm') : ''}</p>
        <p class="small muted">Se il passo diventa più veloce mentre i battiti restano uguali o salgono di poco, la soglia sta migliorando.</p></div>`; }
    const C = curve(10, 91);
    if (C && C.v.some(x => x)) h += `<div class="card"><h3>${ds.length ? 'Stima dalle corse' : 'Ultimi 3 mesi (stima dalle corse)'}</h3><div class="legend"><span>Passo di soglia stimato dal tuo 10 km attuale (in alto = più veloce)</span>${ds.length ? '' : pctTag(pctMonth(C.weeks, C.v, true))}</div>
      ${svgChart({dates: C.weeks, h: 150, inv: true, label: 'Soglia stimata', fmt: fp, series: [{v: C.v.map(x => x ? x / 10 * 1.06 : null), color: '#7aa2ff', w: 2.2, area: false, join: true, dots: true}]})}</div>`;
    h += `<div class="card small"><p><b>Cos'è.</b> Il ritmo più veloce che riesci a tenere per circa un'ora senza «andare in acido». È il ritmo delle ripetute lunghe da 2 km della scheda: più si avvicina al passo gara, più il 40' è vicino.</p></div>`;
    return h;
  }
  // previsione gara
  const opts = [[5, '5 km'], [10, '10 km'], [21.0975, 'Mezza'], [42.195, 'Maratona']], km = view.rdist || 10, F = fitness();
  let h = dHead('🏁 Previsione gara', F ? dur(F.pred(km)) : '–', distName(km), F ? fp(F.pred(km) / km) + '/km · ' + esc(F.src) : 'Servono dati dal Garmin o corse per la previsione');
  h = tchatTop('race') + h.replace('<button class="back" data-act="dback">‹ Indietro</button>', '');
  h += `<div class="seg">${opts.map(([k, l]) => `<button data-act="rdist" data-k="${k}" ${Math.abs(k - km) < 0.01 ? 'aria-pressed="true"' : ''}>${l}</button>`).join('')}</div>`;
  const C = curve(km, 91), goal = Math.abs(S.goal.dist - km) < 0.05 ? S.goal.sec : riegel(S.goal.sec, S.goal.dist, km);
  if (C && C.v.some(x => x)) { const vs = C.v.filter(x => x);
    h += `<div class="card"><h3>Passo al km, ultimi 3 mesi</h3><p class="small muted">In alto = più veloce. Linea verde: il passo del tuo obiettivo.</p>
      ${svgChart({dates: C.weeks, h: 180, inv: true, label: 'Passo previsto ' + distName(km), fmt: v => fp(v), unit: '/km', lastLabel: true, goal: goal / km, series: [{v: C.v.map(x => x ? x / km : null), color: 'var(--acc)', w: 2.6, join: true, dots: true, area: true}]})}
      <div class="legend"><span><i style="background:var(--acc)"></i>passo al km previsto sui ${distName(km)}</span>${pctTag(pctMonth(C.weeks, C.v, true))}</div>
      <p class="small">${change(vs[0] / km, vs[vs.length - 1] / km, v => Math.round(v) + 's', false, '/km')} · tempo ${dur(vs[vs.length - 1])} · mancano ${vs[vs.length - 1] > goal ? dur(vs[vs.length - 1] - goal) + ' all\'obiettivo' : '0: obiettivo raggiunto! 🎉'}</p></div>`;
  }
  if (Math.abs(km - 10) < 0.01 && S.tables.trag) { const cur = F ? F.pred(10) / 10 : null;
    h += `<div class="card"><h3>Traguardi della previsione 10 km</h3>${S.tables.trag.rows.map(r => { const ok = cur && cur <= timeP(r[1]) + 0.5; return `<div class="run"><div><b>${esc(r[0])}</b><div class="small muted">10 km in ${esc(r[2])}</div></div><div class="p ${ok ? 'acc' : ''}">${esc(r[1])}/km${ok ? ' ✓' : ''}</div></div>`; }).join('')}
      <p class="small muted" style="margin-top:8px">Al 23/12: 4:27 al km. Test dei 5 km il 18/02 (obiettivo 19:30): dopo il test si decide il passo gara.</p></div>`; }
  if (F) { h += `<div class="card"><h3>Tutte le distanze</h3><div class="preds">${opts.map(([k, l]) => `<div><span class="small muted">${l}</span><b>${dur(F.pred(k))}</b><span class="small muted">${fp(F.pred(k) / k)}/km</span></div>`).join('')}</div></div>`;
    h += `<div class="card"><h3>Come è calcolata</h3>${F.M.parts.map(p => `<div class="run"><div><b>${esc(p.label)}</b><div class="small muted">da sola: 10 km in ${dur(timeFor(p.v, 10) * (p.real ? 1 : calK()))}</div></div><div class="p">${Math.round(p.share * 100)}%</div></div>`).join('')}
      <p class="small" style="margin-top:8px">Indice di forma: <b>${F.M.vdot.toFixed(1)}</b> · ${F.M.km4.toFixed(0)} km a settimana nell'ultimo mese · taratura sul Garmin del ${fmtD(GCAL.date)}: ${calK() >= 1 ? '+' : ''}${((calK() - 1) * 100).toFixed(1)}%</p>
      <p class="small muted">Si aggiorna da sola a ogni sincronizzazione. Il livello è tarato sulle previsioni del tuo Garmin del ${fmtD(GCAL.date)} (10 km ${dur(GCAL.t10)}); da lì segue in automatico il VO2 Max del Garmin, la soglia (se arriva) e l'efficienza cardiaca delle tue corse continue (passo rispetto ai battiti, le ripetute non contano). Una gara o un test delle ultime 4 settimane è un tempo vero e pesa il 60%. Le altre distanze si ricavano dal 10 km con i rapporti delle tue previsioni Garmin.</p></div>`; }
  return h;
}

// cerchio della settimana: uno spicchio per ogni attività, grigio finché non è fatta, poi rosa
function weekRing(w, k, pk) {
  const t = today(), A = [];
  for (let i = 0; i < 7; i++) { const d = dayInfo(w, i), date = addD(S.plan.start, w * 7 + i); if (d.off) continue;
    const lab = d.race ? 'Gara' : d.long ? 'Lungo' : d.q ? 'Qualità' : d.rest ? 'Forza' : 'Facile';
    A.push({date, i, lab: lab + (!d.rest && (d.fa || d.fb) ? ' + forza' : ''), st: isDone(date) ? 'done' : isSkip(date) ? 'skip' : date < t ? 'miss' : date === t ? 'today' : 'todo'}); }
  const n = A.length || 1, r = 42, C = 2 * Math.PI * r, gap = n > 1 ? 2.2 : 0, seg = C / n;
  const col = {done: 'var(--acc)', skip: '#3a3a40', miss: '#3a3a40', today: '#6b6b74', todo: '#4a4a52'};
  const arcs = A.map((a, j) => `<circle cx="50" cy="50" r="${r}" fill="none" stroke="${col[a.st]}" stroke-width="11" stroke-dasharray="${Math.max(0.5, seg - gap)} ${C}" stroke-dashoffset="${-(j * seg + gap / 2)}" transform="rotate(-90 50 50)"${a.st === 'done' ? ' class="wseg"' : ''}/>`).join('');
  const nd = A.filter(a => a.st === 'done').length;
  const ring = `<svg class="ring" viewBox="0 0 100 100" width="130" height="130" role="img" aria-label="${nd} attività fatte su ${A.length}">
    <circle cx="50" cy="50" r="${r}" fill="none" stroke="var(--line)" stroke-width="11"/>${arcs}
    <text x="50" y="49" text-anchor="middle" font-family="Barlow Condensed" font-weight="800" font-size="22" fill="#fff">${k.toFixed(1).replace('.', ',')}</text>
    <text x="50" y="63" text-anchor="middle" font-family="Barlow" font-size="9" fill="var(--muted)">di ${pk} km</text></svg>`;
  const mark = {done: '✓', skip: '–', miss: '', today: 'oggi', todo: ''};
  const list = A.map(a => `<div class="wact ${a.st}" data-act="detail" data-k="day:${a.date}"><i></i><span>${DAYL[a.i].slice(0, 3)}</span><b>${a.lab}</b><em>${mark[a.st]}</em></div>`).join('');
  return `<div class="card"><div class="wkhead"><h3>Questa settimana</h3><span class="small muted">${nd}/${A.length} attività</span>${wchatBtn()}</div><div class="kcalrow" style="cursor:default">${ring}<div class="wlist">${list}</div></div></div>`;
}
function vOggi() {
  const t = today(), L = locate(t), rd = raceDate(), left = diff(rd, t);
  let h = header() + bdayCard();
  h += `<div class="board"><div class="big">${Math.max(left, 0)}</div><div class="lbl">giorni alla gara</div><div class="sub">${esc(S.goal.label)} · ${fmtLong(rd)} · passo ${fp(S.goal.sec / S.goal.dist)}</div>${(() => { const X = nextTest(); if (!X) return ''; const n = diff(X.date, t);
    return `<div class="sub2"><b>${n === 0 ? 'oggi!' : n}</b> ${n === 0 ? '' : n === 1 ? 'giorno' : 'giorni'} al ${esc(X.label)} · ${fmtLong(X.date)}</div>`; })()}</div>`;
  h += topTiles();
  if (L.before) h += `<div class="card"><h3>Si parte ${fmtLong(S.plan.start)}</h3><p class="muted">Mancano ${-L.d} giorni. Fino ad allora solo corse facili e riposo.</p></div>`;
  else if (L.after) h += `<div class="card"><h3>La scheda è finita</h3><p class="muted">Complimenti! Chiedimi di preparare la prossima scheda con il nuovo obiettivo.</p></div>`;
  else {
    const d = dayInfo(L.w, L.i), rs = runsOn(t), m = macros(d);
    const wk = `<div class="small muted">Settimana ${L.w + 1} di ${NW()} · ${esc(S.plan.weeks[L.w].phase)}${S.plan.weeks[L.w].deload ? ' · scarico' : ''}</div>`;
    if (d.off) {
      h += `<div class="card restday"><div class="dayico">${dayIcons(d)}</div>${wk}<div class="session">${d.t.trim() === R ? 'Giorno di riposo' : esc(d.t)}</div>${shoeLine(t, d.t)}
        <p class="small">Oggi si recupera: è qui che il corpo si adatta all'allenamento. Dormi bene, bevi, e se ti va 10 minuti di mobilità leggera.</p>
        <div class="row"><button class="btn ghost sm" data-act="mvtomorrow">⇄ Scambia con domani</button></div></div>`;
    } else {
      const n = (d.rest ? 0 : 1) + (d.fa || d.fb ? 1 : 0), slot = isSkip(t) ? '' : slotBox(t);
      h += `<div class="card tap ${d.rest ? 'restday' : ''} pr${slot ? 2 : n}" data-act="detail" data-k="day:${t}"><div class="dayico">${dayIcons(d)}</div>${slot}${wk}
        <div class="session">${esc(d.rest ? 'Niente corsa oggi' : d.t)}</div>${paceGuide(d.rest ? '' : d.t)}${d.rest ? '' : shoeLine(t, d.t)}${tags(d, true)}${statusChip(t)}${strBox(t, d)}
        ${rs.map(r => `<div class="small runlink" data-act="detail" data-k="act:${esc(r.id)}" style="margin-top:4px">${r.src === 'icu' ? '<span class="chip st">Garmin</span>' : ''}<b>${r.km.toFixed(2)} km</b> in ${dur(r.sec)} · ${pace(r.sec, r.km)} al km${r.hr ? ' · ' + r.hr + ' bpm' : ''}</div>`).join('')}
        ${d.rest ? '' : `<div class="row">${statusBtns(t)}</div>`}
        <div class="row" style="margin-top:6px"><button class="btn ghost sm" data-act="mvtomorrow">⇄ Scambia con domani</button></div><div class="more">Tocca per i dettagli ›</div></div>`;
    }
    h += earlyNight(t) + recCard(t);
    const tom = locate(addD(t, 1));
    if (!tom.before && !tom.after) { const dt = dayInfo(tom.w, tom.i);
      const slot2 = slotBox(addD(t, 1));
      h += `<div class="card tap ${dt.off ? 'restday' : ''}${slot2 ? ' pr2 tom' : ''}" data-act="detail" data-k="day:${addD(t, 1)}">${slot2}<div class="small muted">Domani <span style="float:right">›</span></div><div style="font:600 19px var(--disp)">${dayIcons(dt, 'sm')} ${dt.off ? esc(restTxt(dt)) : dt.rest ? 'Niente corsa' : esc(dt.t)}</div>${paceGuide(dt.rest ? '' : dt.t)}${shoeLine(addD(t, 1), dt.t)}${tags(dt)}</div>`; }
    const wr = weekRuns(L.w), k = sumKm(wr), pk = S.plan.weeks[L.w].km;
    h += weekRing(L.w, k, pk);
  }
  return h;
}

// sposta un allenamento: scambia le sedute di due giorni della scheda
function swapDates(a, b) {
  const A = locate(a), B = locate(b);
  if (A.before || A.after || B.before || B.after || a === b) return false;
  const da = S.plan.weeks[A.w].days, db = S.plan.weeks[B.w].days;
  [da[A.i], db[B.i]] = [db[B.i], da[A.i]]; save();
  toast(`Scambiati: ${DAYL[A.i]} ${fmtD(a)} ⇄ ${DAYL[B.i]} ${fmtD(b)}`, 3500); return true;
}
const dayLabel = date => { const L = locate(date); if (L.before || L.after) return ''; const d = dayInfo(L.w, L.i); return d.off ? restTxt(d) : d.rest ? 'Forza' : d.t; };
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
    const slot = date >= t && !isSkip(date) ? slotBox(date) : '';
    h += `<div data-date="${date}" class="lane ${date === t ? 'today' : ''} ${done ? 'done' : ''} ${isSkip(date) ? 'skipped' : ''} ${d.rest ? 'rest' : ''}${slot ? ' hasslot' : ''}">${slot}
      <div class="lh"><span>${DAYL[i]}</span><span class="muted">${fmtD(date)}<span class="draghandle" aria-label="Trascina per spostare">⠿</span></span></div>
      <div class="lt">${dayIcons(d, 'sm')} ${d.off ? esc(restTxt(d)) : d.rest ? 'Niente corsa: solo forza' : esc(d.t)}</div>${paceGuide(d.rest ? '' : d.t)}${shoeLine(date, d.t)}${tags(d, true)}${statusChip(date)}${strBox(date, d)}
      ${rs.length ? `<div class="small runlink" data-act="detail" data-k="act:${esc(rs[rs.length - 1].id)}"><b>${sumKm(rs).toFixed(1)} km</b> a ${pace(rs.reduce((a, r) => a + r.sec, 0), sumKm(rs))} al km${rs.some(r => r.src === 'icu') ? ' · Garmin' : ''}</div>` : ''}
      <div class="rail"><i></i></div>
      <div class="row" style="margin-top:8px">
      ${d.rest ? '' : statusBtns(date, true)}<button class="btn ghost sm" data-act="eday" data-w="${w}" data-i="${i}">Modifica</button></div>
    </div>`;
  }
  return h + `<p class="small muted" style="text-align:center">Per spostare un allenamento tieni premuto il giorno (o la maniglia ⠿) e trascinalo su un altro: le due sedute si invertono.</p>`;
}

function vPiano() {
  const cw = currentWeek(), L = locate(today());
  let h = `<h2>La scheda</h2><p class="muted small">${esc(S.goal.label)}. Dal ${fmtLong(S.plan.start)} alla gara di ${fmtLong(raceDate())}. Tocca «Modifica» su qualsiasi giorno o settimana.</p>`;
  S.plan.weeks.forEach((W, w) => {
    const cur = !L.before && !L.after && w === cw;
    h += `<details class="${cur ? 'cur' : ''}" ${cur ? 'open' : ''}><summary><span><span class="wk-title">Settimana ${w + 1}</span> ${W.deload ? '<span class="chip">Scarico</span>' : ''}<br>${phaseChip(w)}</span><span class="small muted">circa ${W.km} km</span></summary><div class="in">`;
    W.days.forEach((d, i) => {
      h += `<div class="dline"><b>${DAYN[i]}</b><div>${esc(d.t)}${(() => { const x = shoeFor(addD(S.plan.start, w * 7 + i), d.t); return x ? `<div class="small muted">👟 ${esc(x.name)}</div>` : ''; })()}${d.fa ? `<div class="small muted">+ ${esc(d.fa)}</div>` : ''}${d.fb ? `<div class="small muted">${esc(d.fb)}</div>` : ''}</div><button class="edit" data-act="eday" data-w="${w}" data-i="${i}">Modifica</button></div>`;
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

function improveCorse() {
  const rs = S.runs.filter(r => r.km >= 3).sort((a, b) => a.date.localeCompare(b.date));
  if (rs.length < 2) return '<p class="small muted">Servono almeno 2 corse per vedere il miglioramento.</p>';
  const hrR = rs.filter(r => r.hr > 0), eff = hrR.map(r => (r.km * 1000) / (r.sec / 60) / r.hr);
  let h = '';
  if (hrR.length >= 2) {
    const a = mean(eff.slice(0, Math.min(5, Math.ceil(eff.length / 2)))), b = mean(eff.slice(-Math.min(5, Math.ceil(eff.length / 2)))), ch = (b - a) / a * 100;
    h += `<p class="small"><b>Efficienza aerobica</b>: quanti metri percorri con un battito del cuore. Se sale, corri più veloce allo stesso sforzo.</p>
      ${svgChart({dates: hrR.map(r => r.date), label: 'Metri per battito', fmt: v => v.toFixed(2), series: [{v: eff, color: 'var(--acc)', dots: true, line: false}, {v: roll(eff, 5), color: 'var(--ink)', w: 2}],
        legend: [['var(--acc)', 'singola corsa'], ['var(--ink)', 'media mobile']]})}
      <p class="small ${ch >= 0 ? 'okt' : 'hott'}">${ch >= 0 ? '▲' : '▼'} ${Math.abs(ch).toFixed(1)}% rispetto alle prime corse (${b.toFixed(2)} m/battito)</p>`;
  }
  // passo medio per settimana (più in alto = più veloce)
  const mon = d => addD(d, -((parseD(d).getDay() + 6) % 7));
  const wk = []; for (let w = mon(rs[0].date); w <= today(); w = addD(w, 7)) wk.push(w);
  const pv = wk.map(w => { const x = rs.filter(r => r.date >= w && r.date <= addD(w, 6)); return x.length ? x.reduce((p, r) => p + r.sec, 0) / sumKm(x) : null; });
  h += `<p class="small" style="margin-top:10px"><b>Passo medio per settimana</b> (in alto = più veloce)</p>
    ${svgChart({dates: wk, label: 'Passo medio settimanale', inv: true, fmt: fp, series: [{v: pv, color: 'var(--acc)', dots: true, w: 2.2}]})}`;
  return h;
}

function garminCard() {
  let h = '';
  // Intervals.icu
  if (syncOn()) {
    const ls = S.icu.lastSync ? new Date(S.icu.lastSync * 1000) : null;
    h += `<div class="card"><h3>Garmin <span class="chip st">collegato via Intervals.icu</span></h3>
      <p class="small muted">${S.icu.name ? esc(S.icu.name) + ' · ' : ''}${ls ? 'ultima sincronizzazione ' + fmtD(ymd(ls)) + ' alle ' + pad(ls.getHours()) + ':' + pad(ls.getMinutes()) : 'mai sincronizzato'}. Le corse si aggiornano da sole quando apri l'app.</p>
      <div class="row"><button class="btn strava" data-act="sync" ${view.syncing ? 'disabled' : ''}>${view.syncing ? 'Sincronizzo…' : 'Sincronizza ora'}</button><button class="btn ghost" data-act="sdisc">Scollega</button></div></div>`;
  } else {
    h += `<div class="card"><h3>Collega il Garmin</h3>
      <p class="small">Il Garmin manda le corse a Intervals.icu (gratis), l'app le prende da lì. Basta farlo una volta:</p>
      <ol class="steps">
        <li>Crea un account gratuito su <a href="https://intervals.icu" target="_blank" rel="noopener">intervals.icu</a> e collega <b>Garmin Connect</b> (Settings › Connections › Garmin). Spunta anche lo scaricamento delle attività passate.</li>
        <li>In Intervals.icu apri <b>Settings</b>, scorri fino a <b>Developer Settings</b> e tocca per generare la <b>API Key</b>. Copiala. Lì vedi anche il tuo <b>Athlete ID</b> (inizia con «i»).</li>
        <li>Incolla qui sotto e tocca «Collega».</li>
      </ol>
      <label for="ik">API Key</label><input id="ik" type="password" autocomplete="off" value="">
      <label for="ia">Athlete ID (facoltativo)</label><input id="ia" autocomplete="off" placeholder="i123456" value="${esc(S.icu.athlete && S.icu.athlete !== '0' ? S.icu.athlete : '')}">
      <div class="row"><button class="btn strava" data-act="sconn" ${view.syncing ? 'disabled' : ''}>${view.syncing ? 'Collego…' : 'Collega'}</button></div>
      <p class="small muted" style="margin-top:8px">La chiave resta solo su questo telefono.</p></div>`;
  }
  return h;
}

function vCorse() {
  const rs = [...S.runs].sort((a, b) => b.date.localeCompare(a.date) || b.id.localeCompare(a.id));
  const t = today(), last7 = sumKm(rs.filter(r => diff(t, r.date) >= 0 && diff(t, r.date) < 7));
  const pf = view.prefill || {date: t};
  let h = `<h2>Corse</h2>`;
  h += `<div class="card"><div class="stat"><div><b>${rs.length}</b><span class="small muted">corse</span></div><div><b>${sumKm(rs).toFixed(0)}</b><span class="small muted">km totali</span></div><div><b>${last7.toFixed(0)}</b><span class="small muted">km ultimi 7 giorni</span></div></div></div>
  <div class="card"><h3>Il tuo miglioramento</h3>${improveCorse()}</div>
  <div class="card"><h3>Km per settimana della scheda</h3>${chart()}</div>
  <details id="form" ${view.prefill ? 'open' : ''}><summary><span class="wk-title">Registra a mano</span></summary><div class="in">
    <div class="two"><div><label for="fd">Data</label><input id="fd" type="date" value="${esc(pf.date)}"></div>
    <div><label for="fk">Distanza (km)</label><input id="fk" inputmode="decimal" placeholder="10,5"></div></div>
    <div class="two"><div><label for="ft">Tempo (mm:ss o h:mm:ss)</label><input id="ft" placeholder="45:30"></div>
    <div><label for="fh">FC media</label><input id="fh" inputmode="numeric" placeholder="158"></div></div>
    <label for="fn">Note (scrivi «gara» o «test» se lo è)</label><input id="fn" placeholder="Come ti sentivi">
    <div class="row"><button class="btn" data-act="save">Salva la corsa</button></div></div></details>
  <details><summary><span class="wk-title">Importa CSV da Garmin Connect</span></summary><div class="in">
    <p class="small muted">Alternativa alla sincronizzazione. Su connect.garmin.com, da computer: Attività › Esporta CSV. Le corse già presenti non si duplicano.</p>
    <label for="fc">File CSV</label><input id="fc" type="file" accept=".csv,text/csv"></div></details>
  <div class="card"><h3>Le tue corse</h3>`;
  if (!rs.length) h += `<p class="muted">Ancora nessuna corsa.</p>`;
  const runRow = r => `<div class="run"><div><b>${fmtLong(r.date)}</b>${r.note ? ` · ${esc(r.note)}` : ''}<div class="small muted">${r.km.toFixed(2)} km · ${dur(r.sec)}${r.hr ? ` · ${r.hr} bpm` : ''}${r.elev ? ` · +${r.elev} m` : ''} · ${r.src === 'icu' ? 'Garmin (Intervals.icu)' : r.src === 'strava' ? 'Strava' : r.src === 'garmin' ? 'CSV Garmin' : 'a mano'}${r.race ? ' · gara' : ''}</div></div>
      <div class="p">${pace(r.sec, r.km)}<div class="small muted" style="font:400 12px var(--body)">al km</div></div>
      <div></div><div style="text-align:right"><button class="btn link" data-act="delrun" data-id="${esc(r.id)}" aria-label="Elimina la corsa del ${fmtD(r.date)}">Elimina</button></div></div>`;
  h += rs.slice(0, 15).map(runRow).join('');
  if (rs.length > 15) h += `<details style="margin-top:8px"><summary><span class="wk-title">Tutte le corse (${rs.length})</span></summary><div class="in">${rs.slice(15).map(runRow).join('')}</div></details>`;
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
  const F = fitness();
  if (F) {
    const pr = [[5, '5 km'], [10, '10 km'], [21.0975, 'Mezza'], [42.195, 'Maratona']].map(([k, l]) => [l, F.pred(k), k]);
    const V = vo2Now();
    h += `<div class="card"><h3>Le tue previsioni di gara</h3><div class="preds">${pr.map(([l, t, k]) => `<div><span class="small muted">${l}</span><b>${dur(t)}</b><span class="small muted">${fp(t / k)}/km</span></div>`).join('')}</div>
      <p class="small muted" style="margin-top:8px">Calcolate dalla ${esc(F.src)}${V ? ` · VO2 Max ${V.v}${V.garmin ? ' (Garmin)' : ' (stimato)'}` : ''}. La maratona è indicativa: dipende molto dai lunghi fatti.</p>`;
    const C = curve();
    if (C && C.v.filter(x => x).length >= 1) h += `<p class="small" style="margin-top:10px"><b>Curva di miglioramento</b>: tempo stimato sui 10 km settimana dopo settimana (in alto = più veloce)</p>
      ${svgChart({dates: C.weeks, label: 'Curva di miglioramento 10 km', inv: true, fmt: dur, goal: A.goal10, join: true, series: [{v: C.v, color: 'var(--acc)', dots: true, w: 2.4, join: true}]})}`;
    h += `</div>`;
  }
  h += genForm(A);
  return h;
}

function tile(label, val, sub, cls = '') { return `<div class="tile ${cls}"><span class="small muted">${label}</span><b>${val}</b><span class="small muted">${sub || ''}</span></div>`; }
function dlt(a, b, unit, goodDown, dec = 0) { if (a == null || b == null) return ''; const d = a - b; if (Math.abs(d) < (dec ? 0.05 : 0.5)) return 'come al solito';
  const good = goodDown ? d < 0 : d > 0; return `<span class="${good ? 'okt' : 'hott'}">${d > 0 ? '+' : ''}${d.toFixed(dec)}${unit}</span> vs norma`; }
function vSalute() {
  const H = health();
  let h = `<h2>Salute</h2>`;
  if (!H.has) {
    return h + `<div class="card"><h3>Ancora nessun dato di salute</h3><p class="small">I dati arrivano da Garmin attraverso Intervals.icu: HRV notturna, battiti a riposo, sonno e punteggio del sonno, respirazione, SpO2, VO2 Max.</p>
      <ol class="steps"><li>${syncOn() ? 'Intervals.icu è collegato.' : 'Collega prima Intervals.icu nella sezione Corse.'}</li>
      <li>In Intervals.icu › Connessioni › Garmin controlla che sia attivo anche l'invio dei dati di salute (wellness).</li>
      <li>Torna qui e tocca «Sincronizza ora» in Corse. I dati della notte arrivano dopo che l'orologio si sincronizza al mattino.</li></ol></div>`;
  }
  const D = H.D.slice(-42), last = [...H.D].reverse().find(d => S.well[d]) || today(), w = S.well[last] || {};
  h += `<div class="card status ${H.level}"><h3>${H.emoji} ${H.title}</h3>
    <p class="small">${H.advice}</p>${H.flags.map(([k, t]) => `<div class="tip ${k === 'bad' ? 'warn' : 'good'}">${esc(t)}</div>`).join('')}
    ${H.acwr ? `<p class="small muted" style="margin-top:8px">Carico: ${H.km7.toFixed(0)} km negli ultimi 7 giorni, media ${H.km28.toFixed(0)} km a settimana nelle ultime 4.</p>` : ''}</div>`;
  h += `<div class="card"><h3>Ultima notte <span class="small muted">${fmtLong(last)}</span></h3><div class="tiles">
    ${tile('HRV notturna', w.hrv ? Math.round(w.hrv) + ' ms' : '–', dlt(w.hrv, H.hrvBase, ' ms', false))}
    ${tile('FC a riposo', w.rhr ? Math.round(w.rhr) + ' bpm' : '–', dlt(w.rhr, H.rhrBase, '', true))}
    ${tile('Punteggio sonno', w.score ? Math.round(w.score) : '–', w.qual ? 'qualità ' + w.qual + '/4' : '')}
    ${tile('Ore di sonno', w.sleep ? hm(w.sleep) : '–', '')}
    ${tile('FC nel sonno', w.shr ? Math.round(w.shr) + ' bpm' : '–', dlt(w.shr, H.shrBase, '', true))}
    ${tile('Respiri', w.resp ? w.resp.toFixed(1) + '/min' : '–', dlt(w.resp, H.respBase, '', true, 1))}
    ${w.spo2 ? tile('SpO2', Math.round(w.spo2) + '%', '') : ''}${w.vo2 ? tile('VO2 Max', Math.round(w.vo2), 'Garmin') : ''}${w.stress ? tile('Stress', Math.round(w.stress), '') : ''}
  </div></div>`;
  const v = k => D.map(d => wv(d, k));
  const hrv = v('hrv');
  h += `<div class="card"><h3>HRV notturna</h3><p class="small muted">Media della notte, con la media dei 7 giorni (bianca) e la tua fascia normale (verde). Sopra o dentro la fascia = recupero buono; sotto per più giorni = stress.</p>
    ${svgChart({dates: D, label: 'HRV', band: H.band, marks: D.map((d, i) => alcNight(d) ? i : -1).filter(i => i >= 0), series: [{v: hrv, color: 'var(--acc)', dots: true, line: false}, {v: roll(D.map((d, i) => alcNight(d) ? null : hrv[i]), 7), color: 'var(--ink)', w: 2, join: true}], fmt: v => Math.round(v), empty: 'Garmin non ha ancora mandato l\'HRV.'})}
    ${H.trHrv != null ? `<p class="small">Tendenza 8 settimane: <span class="${H.trHrv >= 0 ? 'okt' : 'hott'}">${H.trHrv >= 0 ? '▲' : '▼'} ${Math.abs(H.trHrv).toFixed(0)} ms</span></p>` : ''}</div>`;
  const rhr = v('rhr'), shr = v('shr');
  h += `<div class="card"><h3>Battiti</h3>${svgChart({dates: D, label: 'Battiti a riposo e nel sonno', series: [{v: rhr, color: 'var(--acc)', dots: true, w: 2, join: true}, {v: shr, color: '#7aa2ff', w: 1.6, dash: true, join: true}],
    legend: [['var(--acc)', 'a riposo'], ['#7aa2ff', 'media nel sonno']]})}
    ${H.trRhr != null ? `<p class="small">Tendenza 8 settimane a riposo: <span class="${H.trRhr <= 0 ? 'okt' : 'hott'}">${H.trRhr > 0 ? '+' : ''}${H.trRhr.toFixed(1)} bpm</span> ${H.trRhr <= 0 ? '(il cuore lavora meno a riposo: bene)' : ''}</p>` : ''}</div>`;
  const sc = v('score'), sl = v('sleep').map(x => x ? x / 3600 : null);
  h += `<div class="card"><h3>Sonno</h3><p class="small muted">Punteggio di tutte le notti: verde da 80 in su, rosa 60-79, arancione sotto 60.</p>
    ${svgChart({dates: D, label: 'Punteggio del sonno', zero: true, max: 100, series: [{v: sc, bars: true, colorFn: x => x >= 80 ? 'var(--ok)' : x >= 60 ? 'var(--acc)' : 'var(--hot)'}], empty: 'Garmin non ha ancora mandato il punteggio del sonno.'})}
    <p class="small" style="margin-top:8px"><b>Ore di sonno</b></p>${svgChart({dates: D, h: 100, label: 'Ore di sonno', zero: true, fmt: v => v.toFixed(1) + 'h', series: [{v: sl, bars: true, color: '#7aa2ff', op: .85}]})}
    ${H.score7 ? `<p class="small">Media 7 notti: punteggio ${Math.round(H.score7)}${H.sleep7 ? ', ' + hm(H.sleep7) + ' a notte' : ''}.</p>` : ''}</div>`;
  const rp = v('resp');
  if (rp.some(x => x)) h += `<div class="card"><h3>Respiri nel sonno</h3>${svgChart({dates: D, h: 100, label: 'Respiri al minuto', fmt: v => v.toFixed(1), series: [{v: rp, color: '#5fd3c6', dots: true, w: 1.8, join: true}]})}</div>`;
  // incrocio con la scheda
  const cw = currentWeek(), L = locate(today()); let rows = '';
  const wkDates = w => Array.from({length: 7}, (_, i) => addD(S.plan.start, w * 7 + i));
  const kmW = [], hrvW = [], lbl = [];
  for (let w = Math.max(0, cw - 7); w <= cw && !L.before; w++) {
    const ds = wkDates(w), km = sumKm(weekRuns(w)), hv = mean(ds.map(d => wv(d, 'hrv'))), rh = mean(ds.map(d => wv(d, 'rhr'))), sq = mean(ds.map(d => wv(d, 'score')));
    const pv = w > 0 ? mean(wkDates(w - 1).map(d => wv(d, 'hrv'))) : null, pk = w > 0 ? sumKm(weekRuns(w - 1)) : null;
    let verdict = '–';
    if (hv && pv) { const dh = (hv - pv) / pv;
      verdict = dh <= -0.06 ? (pk != null && km > pk ? '⚠️ carico assorbito male' : '⚠️ stanchezza') : dh >= 0.03 ? (pk != null && km >= pk ? '✅ adattamento positivo' : '✅ recupero') : '➖ stabile'; }
    rows += `<tr><td>${w + 1}${S.plan.weeks[w].deload ? ' <span class="small muted">scarico</span>' : ''}</td><td class="n">${km.toFixed(0)}/${S.plan.weeks[w].km}</td><td class="n">${hv ? Math.round(hv) : '–'}</td><td class="n">${rh ? Math.round(rh) : '–'}</td><td class="n">${sq ? Math.round(sq) : '–'}</td><td>${verdict}</td></tr>`;
    lbl.push(addD(S.plan.start, w * 7)); kmW.push(km); hrvW.push(hv);
  }
  if (rows) {
    h += `<div class="card"><h3>Salute e scheda a confronto</h3><p class="small muted">Per ogni settimana: km fatti/previsti, HRV media, FC a riposo, punteggio sonno. Se l'HRV scende mentre i km salgono, il carico è troppo; se resta stabile o sale, ti stai adattando.</p>
      <div class="tw"><table><thead><tr><th>Sett.</th><th class="n">Km</th><th class="n">HRV</th><th class="n">FC</th><th class="n">Sonno</th><th>Lettura</th></tr></thead><tbody>${rows}</tbody></table></div>
      <p class="small" style="margin-top:10px"><b>Km (barre) e HRV (linea)</b></p>
      ${dual(lbl, kmW, hrvW)}</div>`;
  }
  return h;
}
// barre km + linea HRV su due scale
function dual(dates, km, hv) {
  const n = dates.length, W = 340, H = 130, L = 30, R = 30, T = 8, B = 18;
  const mk = Math.max(10, ...km), hvs = hv.filter(x => x), hmn = hvs.length ? Math.min(...hvs) * 0.9 : 0, hmx = hvs.length ? Math.max(...hvs) * 1.1 : 1;
  const X = i => L + (n <= 1 ? (W - L - R) / 2 : i * (W - L - R) / (n - 1)), bw = Math.max(4, (W - L - R) / Math.max(n, 1) * 0.5);
  let s = `<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Km e HRV per settimana">`;
  km.forEach((k, i) => { const h = k / mk * (H - T - B); s += `<rect x="${X(i) - bw / 2}" y="${H - B - h}" width="${bw}" height="${Math.max(1, h)}" rx="2" fill="var(--acc)" opacity=".55"/>`; });
  let d = ''; hv.forEach((v, i) => { if (!v) return; const y = T + (1 - (v - hmn) / (hmx - hmn)) * (H - T - B); d += (d ? 'L' : 'M') + X(i) + ' ' + y; s += `<circle cx="${X(i)}" cy="${y}" r="3" fill="var(--ink)"/>`; });
  if (d) s += `<path d="${d}" fill="none" stroke="var(--ink)" stroke-width="2"/>`;
  s += `<text x="${L - 4}" y="${T + 4}" font-size="10" text-anchor="end" fill="var(--acc)">${Math.round(mk)} km</text>`;
  if (hvs.length) s += `<text x="${W - R + 4}" y="${T + 4}" font-size="10" fill="var(--ink)">${Math.round(hmx)} ms</text>`;
  dates.forEach((x, i) => s += `<text x="${X(i)}" y="${H - 4}" font-size="10" text-anchor="middle" fill="var(--muted)">S${diff(x, S.plan.start) / 7 + 1}</text>`);
  return s + '</svg>';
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
        <p class="small muted" style="margin-top:6px">La scheda attuale viene archiviata e la puoi ripristinare. Corse e forza restano.</p>`;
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

/* ---------------- allenamenti nel calendario (con i turni di lavoro) ----------------
   Legge i turni salvati sul telefono dall'app «I miei turni» (stesso sito: localStorage
   'turni-last' e 'turni-cfg'), solo in lettura. Turno di mattina → allenamento dopo il lavoro;
   turno tardi → allenamento che finisce prima del turno; libero o senza turno → tutto il giorno. */
const LATE = '09:00'; // turni che iniziano da quest'ora in poi: allenamento prima del turno
const hm2m = s => { const [h, m] = String(s).split(':').map(Number); return h * 60 + m; };
const m2hm = m => pad(Math.floor(m / 60)) + ':' + pad(m % 60);
const ME = 'Di Marino Matthieu'; // Matt Run usa solo i turni di questa persona
const normN = x => String(x || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().split(/[^a-z]+/).filter(Boolean).sort().join(' ');
function shifts() { // date → {s, e} per i giorni di lavoro, {free:true} per gli altri giorni letti
  let people = null, last = null, cfg = null;
  try { people = JSON.parse(localStorage.getItem('turni-persone') || 'null'); last = JSON.parse(localStorage.getItem('turni-last') || 'null'); cfg = JSON.parse(localStorage.getItem('turni-cfg') || 'null'); } catch (e) {}
  let days = null;
  const who = people && Object.keys(people).find(n => normN(n) === normN(ME));
  if (who) days = people[who];
  else if (last && normN(last.who) === normN(ME) && Array.isArray(last.days)) { days = {}; for (const d of last.days) days[d.date] = d.code; }
  if (!days || !Object.keys(days).length) return null;
  const norm = x => String(x || '').trim().toLowerCase().replace(/\s+/g, '_');
  const codes = (cfg && cfg.codes) || [], look = k => codes.find(c => norm(c.k) === norm(k));
  const map = {};
  for (const [date, code] of Object.entries(days)) {
    const parts = String(code || '').split('+').map(norm).filter(Boolean);
    const w = [String(code)].concat(parts).map(look).find(c => c && c.t === 'work' && c.s && c.e);
    map[date] = w ? {s: w.s, e: w.e, code} : {free: true};
  }
  const ds = Object.keys(days).sort();
  return {who: ME, from: ds[0], to: ds[ds.length - 1], map};
}
function sessMin(t, forza) { // durata stimata della seduta, in minuti
  t = t || ''; let km = 0;
  const rep = t.match(/(\d+)\s*x\s*(\d+(?:[.,]\d+)?)\s*(km|m)\b/i), giri = t.match(/(\d+)\s*x\s*\((\d+(?:[.,]\d+)?)\s*km.*?\+\s*(\d+)\s*m/i);
  let recMin = 0;
  if (giri) km = +giri[1] * (numP(giri[2]) + +giri[3] / 1000) + 4;
  else if (rep) { km = +rep[1] * numP(rep[2]) / (rep[3].toLowerCase() === 'm' ? 1000 : 1) + 4;
    const r = t.match(/rec\s*(\d+)\s*(["']|''|sec)/i); if (r) recMin = (+rep[1] - 1) * (r[2] === "'" ? +r[1] : +r[1] / 60); t = t.replace(/rec\s*\d+\s*(?:["']+|sec)/gi, ''); }
  else { const k = t.match(/(\d+(?:[.,]\d+)?)\s*km/i); if (k) km = numP(k[1]); if (/risc/i.test(t)) km += 4; }
  let min = km * 5.4 + recMin + [...t.matchAll(/(\d+)'/g)].reduce((a, m) => a + +m[1], 0);
  if (/allungh/i.test(t)) min += 5;
  if (forza) min += 25;
  return Math.max(30, Math.ceil(min / 5) * 5);
}
function calEvent(date, T, c) { // allenamento di un giorno, con l'orario consigliato (null se non c'è niente da fare)
  const L = locate(date); if (L.before || L.after) return null;
  const d = dayInfo(L.w, L.i), forza = [d.fa, d.fb].filter(Boolean).join(', ');
  if (d.off) return null;
  const title = d.rest ? forza : (d.race ? '🏁 ' : '🏃 ') + d.t + (forza ? ' + ' + forza.replace(/, dopo la corsa/i, '') : '');
  const warm = d.rest ? 0 : (c.warm ?? 30); // riscaldamento prima della corsa
  const ev = {date, title, warm, min: sessMin(d.rest ? '' : d.t, !!forza) - (d.rest ? 5 : 0) + warm, allDay: true, why: 'libero'};
  const sh = T && T.map[date];
  if (!sh) ev.why = 'nessun turno letto';
  else if (sh.s && !d.race) {
    const s = hm2m(sh.s), e = hm2m(sh.e);
    if (e > s) {
      if (sh.s >= LATE) { const fin = s - c.before, st = fin - ev.min; if (st >= 300) Object.assign(ev, {allDay: false, start: st, end: fin, why: 'prima del turno ' + sh.code}); }
      else { const st = e + c.after, fin = st + ev.min; if (fin <= 23 * 60) Object.assign(ev, {allDay: false, start: st, end: fin, why: 'dopo il turno ' + sh.code}); }
    }
  }
  return ev;
}
function calPlan() { // allenamenti da oggi alla fine della scheda
  const T = shifts(), out = [], c = S.cal || {after: 45, before: 45, warm: 30};
  const end = addD(S.plan.start, NW() * 7 - 1);
  for (let date = S.plan.start > today() ? S.plan.start : today(); date <= end; date = addD(date, 1)) {
    if (isSkip(date)) continue;
    const ev = calEvent(date, T, c); if (ev) out.push(ev);
  }
  return {T, out};
}
// riquadro "a che ora" per le card di oggi e domani (solo se i turni di quel giorno sono stati letti)
function slotBox(date) {
  const T = shifts(); if (!T || !T.map[date]) return '';
  const ev = calEvent(date, T, S.cal || {after: 45, before: 45, warm: 30}); if (!ev) return '';
  return ev.allDay ? `<div class="slot free"><b>Quando vuoi</b><small>giorno libero</small></div>`
    : `<div class="slot"><b>${m2hm(ev.start)}</b><span>fino alle ${m2hm(ev.end)}</span><small>${esc(ev.why)}</small></div>`;
}
function calIcs(out) {
  const f = s => s.replace(/[-:]/g, ''), now = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  const L = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Matt Run//IT', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Allenamenti', 'COLOR:dodgerblue',
    'BEGIN:VTIMEZONE', 'TZID:Europe/Zurich', 'BEGIN:DAYLIGHT', 'TZOFFSETFROM:+0100', 'TZOFFSETTO:+0200', 'TZNAME:CEST', 'DTSTART:19700329T020000', 'RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU', 'END:DAYLIGHT',
    'BEGIN:STANDARD', 'TZOFFSETFROM:+0200', 'TZOFFSETTO:+0100', 'TZNAME:CET', 'DTSTART:19701025T030000', 'RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU', 'END:STANDARD', 'END:VTIMEZONE'];
  const tx = s => s.replace(/[\\,;]/g, ' ').replace(/\n/g, ' ');
  for (const e of out) {
    L.push('BEGIN:VEVENT', 'UID:mattrun-' + e.date + '@matt-run', 'DTSTAMP:' + now, 'SUMMARY:' + tx(e.title), 'DESCRIPTION:' + tx('Circa ' + e.min + ' minuti' + (e.warm ? ' con ' + e.warm + ' di riscaldamento' : '') + '. ' + (e.allDay ? 'Giorno libero: fallo quando vuoi.' : 'Messo ' + e.why + '.')), 'COLOR:dodgerblue');
    if (e.allDay) L.push('DTSTART;VALUE=DATE:' + f(e.date), 'DTEND;VALUE=DATE:' + f(addD(e.date, 1)), 'TRANSP:TRANSPARENT');
    else L.push('DTSTART;TZID=Europe/Zurich:' + f(e.date) + 'T' + f(m2hm(e.start)) + '00', 'DTEND;TZID=Europe/Zurich:' + f(e.date) + 'T' + f(m2hm(e.end)) + '00');
    L.push('END:VEVENT');
  }
  L.push('END:VCALENDAR');
  return L.join('\r\n');
}
function calSection() { // in Impostazioni: turni letti, regole e file per il calendario
  const {T, out} = calPlan(), c = S.cal || {after: 45, before: 45, warm: 30};
  const timed = out.filter(e => !e.allDay).length;
  return `<details><summary><span class="wk-title">Allenamenti nel calendario</span></summary><div class="in small">
    <p class="muted">Gli allenamenti vanno nel calendario del telefono, sistemati attorno ai turni di ${esc(ME)} letti con «I miei turni». L'orario di ogni giorno lo vedi anche in Oggi e in Settimana.</p>
    ${T ? `<p><b>Turni letti:</b> dal ${fmtD(T.from)} al ${fmtD(T.to)}. Quando arriva il piano del mese nuovo, leggilo in «I miei turni».</p>`
      : `<p><b>Nessun turno letto.</b> Apri <a href="../turni/">I miei turni</a> in questo browser e leggi la riga di ${esc(ME)} nel PDF del piano.</p>`}
    <p><b>Turno di mattina</b> (inizio prima delle ${LATE}): l'allenamento inizia dopo il lavoro. <b>Turno tardi</b>: finisce prima del turno, con il tempo per la doccia. <b>Giorno libero</b> o senza turno letto: tutto il giorno, lo fai quando vuoi.</p>
    <label for="cala">Minuti tra la fine del turno e l'inizio dell'allenamento</label><input id="cala" type="number" inputmode="numeric" min="0" max="240" value="${esc(c.after)}">
    <label for="calb">Minuti tra la fine dell'allenamento e l'inizio del turno</label><input id="calb" type="number" inputmode="numeric" min="0" max="240" value="${esc(c.before)}">
    <label for="calw">Minuti di riscaldamento (aggiunti alla durata della corsa)</label><input id="calw" type="number" inputmode="numeric" min="0" max="90" value="${esc(c.warm ?? 30)}">
    <div class="row"><button class="btn ghost sm" data-act="calsave">Salva le regole</button><button class="btn sm" data-act="calics" ${out.length ? '' : 'disabled'}>Scarica allenamenti</button></div>
    <p class="muted">${out.length} allenamenti da oggi alla fine della scheda: ${timed} con orario accanto al turno, ${out.length - timed} di tutto il giorno. Apri il file e scegli il calendario «Allenamenti» blu (Calendario Samsung › ☰ › Gestisci calendari › +). Se cambiano scheda o turni, scaricalo di nuovo.</p></div></details>`;
}

function vAltro() {
  const p = S.profile;
  let h = `<h2>Impostazioni</h2>` + garminCard() + calSection();
  h += `<details><summary><span class="wk-title">Installa sul telefono</span></summary><div class="in small">
    <p>In Chrome su Android: apri l'app, tocca i tre puntini › «Installa app» (o «Aggiungi a schermata Home»). Comparirà l'icona rosa di Matt.</p>
    <p>Una volta installata funziona anche offline: scheda e corse salvate restano sempre disponibili. Le corse del Garmin si sincronizzano quando torna la rete.</p></div></details>`;
  h += `<details ${/^(ritmi|scarpe|forzaA|forzaB|trag)$|^text:(note|gamba|forza)$/.test(view.edit || '') ? 'open' : ''}><summary><span class="wk-title">Ritmi, scarpe, forza e regole</span></summary><div class="in small">
    <h3>Ritmi</h3>${etable('ritmi')}<h3>Scarpe</h3>${etable('scarpe')}<h3>Gamba destra</h3>${etext('gamba')}<h3>Note del piano</h3>${etext('note')}
    <h3>Controllo recupero: soglie</h3>${(() => { const C = RCF(), I = (id, l, v, m = 'numeric') => `<div><label for="${id}">${l}</label><input id="${id}" inputmode="${m}" value="${esc(String(v).replace('.', ','))}"></div>`;
      return `<div class="rcgrid">${I('cf_l', 'HRV di stanotte sotto (ms)', C.hrvLow)}${I('cf_2', 'HRV sotto (ms) per 2 notti', C.hrv2)}${I('cf_ok', 'Via libera da (ms)', C.hrvOk)}${I('cf_r', 'Battito a riposo da (bpm)', C.rhr)}${I('cf_s', 'Sonno sotto (ore)', C.sleep, 'decimal')}${I('cf_e', 'Turno presto: prima delle', C.early, 'text')}${I('cf_b', 'A letto entro le', C.bed, 'text')}</div><div class="row"><button class="btn sm" data-act="recsave">Salva le soglie</button></div>`; })()}<h3>Forza A</h3>${etable('forzaA')}<h3>Forza B</h3>${etable('forzaB')}${etext('forza')}</div></details>`;
  h += `<details><summary><span class="wk-title">Backup</span></summary><div class="in small">
    <p>I dati sono salvati solo su questo telefono. Esporta un backup ogni tanto (e prima di cambiare telefono).</p>
    <div class="row"><button class="btn sm" data-act="export">Esporta backup</button><label class="btn ghost sm" style="margin:0;display:inline-flex;align-items:center;color:var(--ink)">Importa backup<input id="imp" type="file" accept=".json,application/json" hidden></label></div>
    ${localStorage.getItem(BK23) ? '<p style="margin-top:10px">Prima dell\'aggiornamento del piano del 23/12 l\'app ha salvato una copia di tutti i dati di allora.</p><div class="row"><button class="btn ghost sm" data-act="bk23">Torna ai dati di prima del 23/12</button></div>' : ''}
    <div class="row"><button class="btn danger sm" data-act="reset">Ripristina la scheda originale</button></div></div></details>`;
  return h;
}
const PROF_ICO = '<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true"><circle cx="12" cy="8.2" r="4.2" fill="currentColor"/><path d="M3.6 21c.7-4.4 4-6.9 8.4-6.9s7.7 2.5 8.4 6.9" fill="currentColor"/></svg>';
const lastWeight = () => { const ws = [...S.weights].sort((a, b) => a.date.localeCompare(b.date)); return ws[ws.length - 1] || null; };
function ageOf(b) { if (!b) return null; const t = today(); let a = +t.slice(0, 4) - +b.slice(0, 4); if (t.slice(5) < b.slice(5)) a--; return a; }
function isBday() { const b = S.profile.birth; if (!b) return false; const t = today(), md = b.slice(5);
  if (md === '02-29' && !(+t.slice(0, 4) % 4 === 0 && (+t.slice(0, 4) % 100 !== 0 || +t.slice(0, 4) % 400 === 0))) return t.slice(5) === '02-28';
  return t.slice(5) === md; }
function bdayCard() {
  if (!isBday()) return '';
  const conf = Array.from({length: 24}, (_, k) => `<i style="left:${(k * 41) % 100}%;animation-delay:${(k % 8) * 0.35}s;background:${['#ff4f9a', '#ffd54a', '#4fd18f', '#7aa7ff', '#fff'][k % 5]}"></i>`).join('');
  return `<div class="card bdaycard"><div class="confetti">${conf}</div><div class="bdy">🎂</div>
    <h3>Buon compleanno ${esc(S.profile.name || '')}! 🎉</h3><p>Oggi compi <b>${ageOf(S.profile.birth)} anni</b>. Tanti auguri da Matt Run: goditi la giornata, anche la corsa può aspettare… o farti da regalo!</p></div>`;
}
function weightToday() {
  const t = today(), w = S.weights.find(x => x.date === t), L = lastWeight();
  const prev = [...S.weights].filter(x => x.date < t).sort((a, b) => a.date.localeCompare(b.date)).pop();
  const delta = w && prev ? w.kg - prev.kg : null;
  const bmi = bmiOf();
  return `<div class="wtoday"><div class="row" style="justify-content:space-between;align-items:baseline;margin:0"><label for="wtd">⚖️ Peso di oggi</label><span class="small muted">${bmi ? `BMI <b style="color:var(--ink)">${bmi.toFixed(1).replace('.', ',')}</b> · ${bmiCat(bmi)}` : 'BMI: altezza nel profilo'}</span></div><div class="wtr"><input id="wtd" inputmode="decimal" value="${w ? String(w.kg).replace('.', ',') : ''}" placeholder="${L ? String(L.kg).replace('.', ',') : '76,5'}"><span>kg</span>
    <button class="btn sm" data-act="wtoday">${w ? 'Aggiorna' : 'Salva'}</button></div>
    <div class="small muted">${w ? `Salvato oggi${delta != null ? ` · ${delta > 0 ? '+' : ''}${delta.toFixed(1).replace('.', ',')} kg dal ${fmtD(prev.date)}` : ''}` : L ? `Ultimo: ${String(L.kg).replace('.', ',')} kg il ${fmtD(L.date)}` : 'Pesati la mattina a digiuno.'}</div>
    <div class="small" data-act="wtoggle" style="color:var(--acc);cursor:pointer;margin-top:6px">${view.wshow ? 'Nascondi il grafico del peso ▴' : 'Grafico del peso degli ultimi 3 mesi ▾'}</div></div>`;
}
// peso valido in una data: l'ultimo inserito a mano fino a quel giorno, altrimenti quello del Garmin
function weightAt(date) {
  const ws = [...S.weights].filter(w => w.date <= date).sort((a, b) => a.date.localeCompare(b.date));
  if (ws.length) return ws[ws.length - 1].kg;
  const g = Object.keys(S.well).filter(d => d <= date && S.well[d].weight).sort().pop(); if (g) return S.well[g].weight;
  const L = lastWeight(); return L ? L.kg : null;
}
// calorie basali (Mifflin-St Jeor) + movimento (attività dal Garmin + passi fuori dalle corse)
function kcal(date) {
  const p = S.profile, kg = weightAt(date), cm = numP(p.height), age = ageOf(p.birth);
  let bmr = null;
  if (kg && cm > 100 && age != null) { bmr = 10 * kg + 6.25 * cm - 5 * age + (p.sex === 'F' ? -161 : 5);
    if (date === today()) { const n = new Date(); bmr *= (n.getHours() * 60 + n.getMinutes()) / 1440; } }
  const actv = S.daycal[date] || 0, steps = (S.well[date] && S.well[date].steps) || 0, runKm = sumKm(runsOn(date));
  const stepK = Math.max(0, steps - runKm * 1300) * 0.0005 * (kg || 75);
  const act = actv + stepK;
  return {bmr: bmr == null ? null : Math.round(bmr), act: Math.round(act), tot: Math.round((bmr || 0) + act), steps, actv: Math.round(actv)};
}
function kcalRing(K, size = 120) {
  const r = 42, C = 2 * Math.PI * r, tot = (K.bmr || 0) + K.act, fb = tot ? (K.bmr || 0) / tot : 0, fa = tot ? K.act / tot : 0, gap = tot && K.act && K.bmr ? 1.5 : 0;
  const arc = (f, off, col) => f > 0 ? `<circle cx="50" cy="50" r="${r}" fill="none" stroke="${col}" stroke-width="11" stroke-linecap="butt" stroke-dasharray="${Math.max(0, f * C - gap)} ${C}" stroke-dashoffset="${-off * C}" transform="rotate(-90 50 50)"/>` : '';
  return `<svg class="ring" viewBox="0 0 100 100" width="${size}" height="${size}" role="img" aria-label="Calorie: ${K.tot}">
    <circle cx="50" cy="50" r="${r}" fill="none" stroke="var(--line)" stroke-width="11"/>${arc(fb, 0, '#4f8cff')}${arc(fa, fb, '#ff4d5e')}
    <text x="50" y="50" text-anchor="middle" font-family="Barlow Condensed" font-weight="800" font-size="22" fill="#fff">${tot ? tot.toLocaleString('it-IT') : '–'}</text>
    <text x="50" y="64" text-anchor="middle" font-family="Barlow" font-size="9" fill="var(--muted)">kcal</text></svg>`;
}
function kcalBlock() {
  const K = kcal(today());
  return `<div class="kcalrow" data-act="detail" data-k="kcal">${kcalRing(K)}
    <div class="kleg"><div><i style="background:#4f8cff"></i><span>Basali</span><b>${K.bmr != null ? K.bmr.toLocaleString('it-IT') : '–'}</b></div>
    <div><i style="background:#ff4d5e"></i><span>Movimento</span><b>${K.act.toLocaleString('it-IT')}</b></div>
    ${K.bmr == null ? '<div class="small muted">Per le basali inserisci altezza, data di nascita e peso nel profilo.</div>' : '<div class="small muted">Finora oggi · tocca per i grafici ›</div>'}</div></div>`;
}
function bmiOf() { const L = lastWeight(), cm = numP(S.profile.height); if (!L || !(cm > 100)) return null; return L.kg / Math.pow(cm / 100, 2); }
const bmiCat = b => b < 18.5 ? 'sottopeso' : b < 25 ? 'normopeso' : b < 30 ? 'sovrappeso' : 'obesità';
function svgStack(D, A, B, h = 160, I = null) {
  const W = 340, L = 36, R = 6, T = 8, Bt = 18, n = D.length, tots = D.map((_, i) => (A[i] || 0) + (B[i] || 0)), mx = Math.max(...tots, ...(I || []).filter(x => x), 1) * 1.08;
  const bw = (W - L - R) / n, Y = v => T + (1 - v / mx) * (h - T - Bt);
  let s = `<svg viewBox="0 0 ${W} ${h}" width="100%" role="img" aria-label="Calorie giornaliere"><line x1="${L}" x2="${W - R}" y1="${h - Bt}" y2="${h - Bt}" stroke="var(--line)"/>
    <text x="${L - 4}" y="${T + 6}" font-size="10" text-anchor="end" fill="var(--muted)">${Math.round(mx)}</text><text x="${L - 4}" y="${h - Bt}" font-size="10" text-anchor="end" fill="var(--muted)">0</text>`;
  D.forEach((d, i) => { const x = L + i * bw + bw * 0.12, w = Math.max(1, bw * 0.76), a = A[i] || 0, b = B[i] || 0;
    if (a) s += `<rect x="${x.toFixed(1)}" y="${Y(a).toFixed(1)}" width="${w.toFixed(1)}" height="${(h - Bt - Y(a)).toFixed(1)}" fill="#4f8cff"/>`;
    if (b) s += `<rect x="${x.toFixed(1)}" y="${Y(a + b).toFixed(1)}" width="${w.toFixed(1)}" height="${(Y(a) - Y(a + b)).toFixed(1)}" fill="#ff4d5e"/>`; });
  if (I) { let d = ''; I.forEach((v, i) => { if (v == null) return; const x = L + i * bw + bw / 2; d += (d ? 'L' : 'M') + x.toFixed(1) + ' ' + Y(v).toFixed(1); });
    if (d) s += `<path d="${d}" fill="none" stroke="#4fd18f" stroke-width="2.2" stroke-linejoin="round"/>`; }
  [0, Math.floor((n - 1) / 2), n - 1].forEach(i => s += `<text x="${L + i * bw + bw / 2}" y="${h - 4}" font-size="10" text-anchor="${i === 0 ? 'start' : i === n - 1 ? 'end' : 'middle'}" fill="var(--muted)">${fmtD(D[i])}</text>`);
  return s + '</svg>';
}
// calorie mangiate (dalla dieta del giorno): quelle dei giorni passati restano salvate com'erano
function plannedKcal(date) {
  const L = locate(date); if (L.before || L.after) return null;
  const r = S.tables.dieta.rows[DIETK.indexOf(dayKind(dayInfo(L.w, L.i)))] || [];
  return Math.round((numP(r[1]) || 0) * 4 + (numP(r[2]) || 0) * 4 + (numP(r[3]) || 0) * 9) || null;
}
const intakeAt = d => S.intake[d] ?? plannedKcal(d);
function weightSeries(days) {
  const man = Object.fromEntries(S.weights.map(w => [w.date, w.kg])), out = [];
  for (const d of lastDays(days)) { const v = man[d] ?? (S.well[d] && S.well[d].weight); if (v) out.push({d, v}); }
  return out;
}
// consumo reale dal peso: mangiato medio − variazione di peso × 7700 kcal/kg
function energyStats() {
  const W = weightSeries(28), t = today();
  const res = {n: W.length, span: W.length ? diff(W[W.length - 1].d, W[0].d) : 0};
  const D = lastDays(28).filter(d => d < t), ks = D.map(d => kcal(d)).filter(k => k.bmr != null);
  res.estOut = ks.length ? ks.reduce((a, k) => a + k.tot, 0) / ks.length : null;
  const ins = D.map(intakeAt).filter(x => x); res.inAvg = ins.length ? ins.reduce((a, b) => a + b, 0) / ins.length : null;
  if (W.length >= 4 && res.span >= 14 && res.inAvg) {
    const x0 = W[0].d, xs = W.map(w => diff(w.d, x0)), ys = W.map(w => w.v), mx = mean(xs), my = mean(ys);
    const slope = xs.reduce((a, x, i) => a + (x - mx) * (ys[i] - my), 0) / xs.reduce((a, x) => a + (x - mx) ** 2, 0);
    res.slopeWk = slope * 7; res.real = res.inAvg - slope * 7700; res.ready = true;
    const L = lastWeight(), tw = numP(S.profile.targetWeight);
    res.targetWk = tw && L ? (tw > L.kg + 0.3 ? 0.225 : tw < L.kg - 0.3 ? -0.4 : 0) : 0;
    res.need = res.real + res.targetWk / 7 * 7700; res.delta = res.need - res.inAvg;
    const last = S.dietAdj[S.dietAdj.length - 1]; res.wait = last ? Math.max(0, 14 - diff(t, last.date)) : 0;
    res.dc = Math.abs(res.delta) < 80 ? 0 : clamp(Math.round(res.delta / 4 / 10) * 10, -80, 80);
  }
  return res;
}
function vKcal(tab) {
  const D = lastDays(91), K = kcal(today());
  let h = tab ? '' : `<button class="back" data-act="dback">‹ Indietro</button><h2>Peso e calorie</h2>`;
  const P = {};
  h += `<div class="card"><h3>Calorie di oggi</h3><div class="kcalrow"${tab ? ' data-act="ktoggle"' : ''}>${kcalRing(K, 140)}<div class="kleg">
    <div><i style="background:#4f8cff"></i><span>Basali</span><b>${K.bmr != null ? K.bmr.toLocaleString('it-IT') : '–'}</b></div>
    <div><i style="background:#ff4d5e"></i><span>Movimento</span><b>${K.act.toLocaleString('it-IT')}</b></div>
    <div class="small muted">${K.actv ? 'Attività ' + K.actv + ' kcal' : 'Nessuna attività'}${K.steps ? ' · ' + K.steps.toLocaleString('it-IT') + ' passi' : ''}</div>${K.bmr == null ? `<button class="btn sm" data-act="detail" data-k="prof" style="margin-top:6px">Completa il profilo</button><div class="small muted">Per le basali servono peso, altezza e data di nascita.</div>` : ''}${tab ? `<div class="small" style="color:var(--acc)">${view.kshow ? 'Nascondi il grafico ▴' : 'Grafico degli ultimi 3 mesi ▾'}</div>` : ''}</div></div>${tab ? weightToday() : ''}</div>`;
  P.today = h; h = '';
  // peso
  const man = Object.fromEntries(S.weights.map(w => [w.date, w.kg])), wv2 = D.map(d => man[d] ?? (S.well[d] && S.well[d].weight) ?? null), wl = wv2.filter(x => x);
  h += `<div class="card"><h3>Peso, ultimi 3 mesi</h3>${wl.length ? svgChart({dates: D, h: 160, label: 'Peso 3 mesi', fmt: v => v.toFixed(1), unit: ' kg', lastLabel: true, series: [{v: wv2, color: 'var(--acc)', w: 2.4, join: true, dots: true}]})
    + (wl.length >= 2 ? `<p class="small">${change(wl[0], wl[wl.length - 1], v => v.toFixed(1).replace('.', ','), true, ' kg')} · min ${Math.min(...wl).toFixed(1).replace('.', ',')} · max ${Math.max(...wl).toFixed(1).replace('.', ',')}</p>` : '')
    : '<p class="small muted">Ancora nessun peso: inseriscilo ogni giorno qui sopra, in «Calorie di oggi».</p>'}</div>`;
  P.weight = h; h = '';
  // calorie
  const ks = D.map(d => kcal(d)), A = ks.map(k => k.bmr || 0), B = ks.map(k => k.act), last30 = ks.slice(-31, -1), avg = f => Math.round(last30.reduce((a, k) => a + f(k), 0) / (last30.length || 1));
  const I = D.map(d => d < today() ? intakeAt(d) : null), bal = D.slice(-15, -1).map((d, j) => { const k = ks[ks.length - 15 + j], i = intakeAt(d); return k.bmr != null && i ? i - k.tot : null; }).filter(x => x != null);
  h += `<div class="card"><h3>Calorie, ultimi 3 mesi</h3>${svgStack(D, A, B, 170, I)}
    <div class="legend"><span><i style="background:#4f8cff"></i>basali</span><span><i style="background:#ff4d5e"></i>movimento</span><span><i style="background:#4fd18f"></i>mangiate (dieta)</span></div>
    ${bal.length ? `<p class="small">Bilancio medio ultimi 14 giorni: <b class="${mean(bal) >= 0 ? 'okt' : 'hott'}">${mean(bal) >= 0 ? '+' : ''}${Math.round(mean(bal))} kcal al giorno</b> (mangiate − consumate, secondo le stime)</p>` : ''}
    <p class="small">Media ultimi 30 giorni: <b>${avg(k => k.tot).toLocaleString('it-IT')} kcal</b> al giorno (basali ${avg(k => k.bmr || 0).toLocaleString('it-IT')} · movimento ${avg(k => k.act).toLocaleString('it-IT')})</p>
    <p class="small muted">Il movimento sono le calorie delle attività del Garmin più una stima dai passi. Le basali sono stimate da peso, altezza, età e sesso del profilo. Le mangiate sono quelle della dieta del giorno: l'app dà per scontato che la segui.</p></div>`;
  P.kcal = h; P.adapt = adaptCard();
  return tab ? P : P.today + P.weight + P.kcal + P.adapt;
}
function vDieta() {
  const K = vKcal(true);
  return `<h2>Dieta</h2>` + K.today + (view.kshow ? K.kcal : '') + (view.wshow ? K.weight : '') + vPasti(true);
}
function vProf() {
  const p = S.profile, L = lastWeight(), age = ageOf(p.birth);
  let h = `<button class="back" data-act="dback">‹ Indietro</button>` + bdayCard();
  h += `<div class="card profhead"><div class="bigav">${esc((p.name || '?').slice(0, 1).toUpperCase())}</div><div><h2 style="margin:0">${esc(p.name || 'Il tuo nome')}</h2>
    <div class="muted">${age != null ? age + ' anni' : 'Età non inserita'}${L ? ' · ' + String(L.kg).replace('.', ',') + ' kg' : ''}</div></div></div>`;
  h += `<div class="card"><div class="tiles" style="grid-template-columns:repeat(3,1fr)"><div class="tile"><div class="small muted">Età</div><b>${age ?? '–'}</b></div><div class="tile"><div class="small muted">Peso</div><b>${L ? String(L.kg).replace('.', ',') : '–'}<small> kg</small></b></div>
    <div class="tile"><div class="small muted">Altezza</div><b>${numP(p.height) > 0 ? Math.round(numP(p.height)) : '–'}<small> cm</small></b></div>
    <div class="tile"><div class="small muted">BMI</div><b>${bmiOf() ? bmiOf().toFixed(1).replace('.', ',') : '–'}</b>${bmiOf() ? `<div class="small muted">${bmiCat(bmiOf())}</div>` : ''}</div>
    <div class="tile" style="grid-column:span 2"><div class="small muted">Nato il</div><b style="font-size:19px">${p.birth ? fmtD(p.birth) + '/' + p.birth.slice(0, 4) : '–'}</b></div></div>
    ${bmiOf() ? '<p class="small muted" style="margin-top:8px">Il BMI non distingue muscoli e grasso: per chi si allena è solo un indicatore di massima.</p>' : ''}</div>`;
  h += `<div class="card"><h3>Modifica</h3>
    <label for="pfn">Nome</label><input id="pfn" value="${esc(p.name)}">
    <label for="pfb">Data di nascita</label><input id="pfb" type="date" value="${esc(p.birth || '')}">
    <div class="two"><div><label for="pfh">Altezza (cm)</label><input id="pfh" inputmode="numeric" value="${esc(p.height || '')}" placeholder="180"></div>
    <div><label for="pfs">Sesso</label><select id="pfs"><option value="M" ${p.sex !== 'F' ? 'selected' : ''}>Uomo</option><option value="F" ${p.sex === 'F' ? 'selected' : ''}>Donna</option></select></div></div>
    <p class="small muted">Altezza e sesso servono per il BMI e per stimare le calorie basali.</p>
    <label for="pfw">Peso (kg)</label><input id="pfw" inputmode="decimal" value="${L ? String(L.kg).replace('.', ',') : ''}" placeholder="76,5">
    <p class="small muted">Il peso viene salvato come peso di oggi. Lo puoi aggiornare ogni giorno anche dalla card della dieta in Oggi.</p>
    <div class="row"><button class="btn" data-act="profsave">Salva</button></div></div>`;
  const ws = [...S.weights].sort((a, b) => a.date.localeCompare(b.date)).filter(w => diff(today(), w.date) <= 91);
  if (ws.length >= 2) { const D = lastDays(91), m = Object.fromEntries(ws.map(w => [w.date, w.kg]));
    h += `<div class="card"><h3>Peso, ultimi 3 mesi</h3>${svgChart({dates: D, h: 150, label: 'Peso', fmt: v => v.toFixed(1), unit: ' kg', lastLabel: true, series: [{v: D.map(d => m[d] ?? null), color: 'var(--acc)', w: 2.4, join: true, dots: true}]})}</div>`; }
  return h;
}
function weightInfo() {
  if (!S.weights.length) return '<p class="small muted" style="margin-top:8px">Pesati 1-2 volte a settimana a digiuno.</p>';
  const ws = [...S.weights].sort((a, b) => a.date.localeCompare(b.date)), last = ws[ws.length - 1];
  const prev = ws.filter(x => diff(last.date, x.date) >= 14).pop();
  let trend = '';
  if (prev) { const perW = (last.kg - prev.kg) / (diff(last.date, prev.date) / 7);
    trend = `<div class="tip">Andamento: ${perW >= 0 ? '+' : ''}${perW.toFixed(2)} kg a settimana. </div>`; }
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

/* ---------------- pasti di esempio (grammi a crudo) ---------------- */
// valori per 100 g a crudo: proteine, carboidrati, grassi
const FOOD = {
  pro: {pollo: ['Petto di pollo', 23, 0, 1.5], tacchino: ['Fesa di tacchino', 24, 0, 1.2], manzo: ['Manzo magro', 21, 0, 5], merluzzo: ['Merluzzo / pesce bianco', 17, 0, 0.7],
    salmone: ['Salmone', 20, 0, 13], tonno: ['Tonno fresco', 23, 0, 1], uova: ['Uova', 12.5, 0.7, 10], lenticchie: ['Lenticchie secche', 23, 51, 1.5], ceci: ['Ceci secchi', 20, 47, 6], tofu: ['Tofu', 13, 2, 8], seitan: ['Seitan', 24, 4, 2], quorn: ['Quorn (macinato o pezzetti)', 14.5, 4.5, 2]},
  carb: {pasta: ['Pasta di semola', 12.5, 72, 1.5], pastaint: ['Pasta integrale', 13, 64, 2.5], riso: ['Riso', 7, 79, 0.6], farro: ['Farro', 15, 67, 2.5], couscous: ['Cous cous', 12.5, 72, 1], patate: ['Patate', 2, 17, 0.1], pane: ['Pane integrale', 9, 42, 2], patdolci: ['Patate dolci', 1.6, 20, 0.1], quinoa: ['Quinoa', 14, 64, 6]},
  veg: ['Verdure miste', 2, 4, 0.3], oil: ['Olio extravergine', 0, 0, 100], nuts: ['Frutta secca (mandorle, noci)', 21, 5, 50]};
const DAYKIND = [['rest', 'Riposo'], ['forza', 'Forza'], ['facile', 'Facile'], ['qual', 'Qualità'], ['qualForza', 'Qualità + forza'], ['lungo', 'Lungo']];
const RUNKIND = ['facile', 'qual', 'qualForza', 'lungo'];
function dayKind(d) { if (d.race || d.long) return d.race ? 'qual' : 'lungo'; if (d.q && d.fa) return 'qualForza'; if (d.q) return 'qual'; if (!d.rest) return 'facile'; if (d.fb || d.fa) return 'forza'; return 'rest'; }
const r5 = x => Math.max(0, Math.round(x / 5) * 5);
// grammi di proteina e carboidrato che centrano i macro del pasto
function buildMeal(T, choice, nutsPrev = 0) {
  const P = S.pasti, pr = FOOD.pro[choice.pro] || FOOD.pro.pollo, cb = FOOD.carb[choice.carb] || FOOD.carb.pasta, vg = FOOD.veg, vq = +P.veg || 0;
  const P1 = T.p - vg[1] * vq / 100 - nutsPrev * 0.21, C1 = T.c - vg[2] * vq / 100 - nutsPrev * 0.05;
  const pp = pr[1] / 100, pc = pr[2] / 100, cp = cb[1] / 100, cc = cb[2] / 100, det = pp * cc - cp * pc;
  let gp, gc;
  if (det > 1e-6) { gp = (P1 * cc - cp * C1) / det; gc = (pp * C1 - pc * P1) / det; } else { gp = -1; gc = -1; }
  if (gp < 0 || gc < 0) { gp = Math.max(0, P1 / pp); gc = Math.max(0, (C1 - pc * gp) / cc); }
  gp = r5(gp); gc = r5(gc);
  const fat0 = vg[3] * vq / 100 + gp * pr[3] / 100 + gc * cb[3] / 100, F1 = Math.max(0, T.f - fat0);
  const oil = r5(Math.min(F1, +P.oilMax || 20)), nuts = F1 - oil > 3 ? r5((F1 - oil) / 0.5) : 0;
  if (nuts !== nutsPrev && arguments.length < 3) return buildMeal(T, choice, nuts);
  const items = [{n: pr[0], q: choice.pro === 'uova' ? `${gp} g (circa ${Math.max(1, Math.round(gp / 60))} uova)` : gp + ' g', p: gp * pr[1] / 100, c: gp * pr[2] / 100, f: gp * pr[3] / 100},
    {n: cb[0], q: gc + ' g', p: gc * cb[1] / 100, c: gc * cb[2] / 100, f: gc * cb[3] / 100},
    {n: vg[0], q: vq + ' g', p: vg[1] * vq / 100, c: vg[2] * vq / 100, f: vg[3] * vq / 100},
    {n: FOOD.oil[0], q: `${oil} g (${(oil / 10).toFixed(oil % 10 ? 1 : 0).replace('.', ',')} cucchiai)`, p: 0, c: 0, f: oil}];
  if (nuts) items.push({n: FOOD.nuts[0], q: nuts + ' g', p: nuts * 0.21, c: nuts * 0.05, f: nuts * 0.5});
  return items;
}
function planDay(kind) {
  const r = S.tables.dieta.rows[DIETK.indexOf(kind)] || [], T = {p: numP(r[1]) || 0, c: numP(r[2]) || 0, f: numP(r[3]) || 0}, run = RUNKIND.includes(kind), P = S.pasti;
  const post = run && P.shakePost !== false;
  // nei giorni di corsa lo shaker dopo la corsa fa da spuntino del pomeriggio
  const fixed = P.fixed.filter(x => (!x.run || run) && (!x.long || kind === 'lungo') && !(post && x.m === 'Spuntino pomeriggio')), sh = P.shake.on ? P.shake : null;
  if (post) fixed.push({...P.shake, m: 'Dopo la corsa', post: true});
  const sum = (a, k) => a.reduce((x, y) => x + (+y[k] || 0), 0);
  const rest = {p: T.p - sum(fixed, 'p'), c: T.c - sum(fixed, 'c'), f: T.f - sum(fixed, 'f')};
  const half = {p: rest.p / 2, c: rest.c / 2, f: rest.f / 2};
  const dinT = sh ? {p: Math.max(0, half.p - sh.p), c: Math.max(0, half.c - sh.c), f: Math.max(0, half.f - sh.f)} : half;
  const meals = []; const order = ['Colazione', 'Spuntino mattina', 'Pre-corsa', 'Durante il lungo'];
  const group = m => fixed.filter(x => x.m === m);
  for (const m of order) if (group(m).length) meals.push({m, items: group(m)});
  meals.push({m: 'Pranzo', items: buildMeal(half, P.lunch), k: 'lunch'});
  for (const m of ['Spuntino pomeriggio', 'Dopo la corsa']) if (group(m).length) meals.push({m, items: group(m)});
  meals.push({m: 'Cena', items: buildMeal(dinT, P.dinner), k: 'dinner'});
  if (sh) meals.push({m: 'Pre-nanna', items: [sh]});
  fixed.filter(x => ![...order, 'Spuntino pomeriggio', 'Dopo la corsa'].includes(x.m)).forEach(x => { let g = meals.find(y => y.m === x.m); if (!g) { g = {m: x.m, items: []}; meals.splice(meals.length - 1, 0, g); } g.items.push(x); });
  const all = meals.flatMap(x => x.items);
  return {T, meals, tot: {p: sum(all, 'p'), c: sum(all, 'c'), f: sum(all, 'f')}, run};
}
function adaptCard() {
  const E = energyStats(), tw = numP(S.profile.targetWeight);
  let h = `<div class="card"><h3>📈 Adattamento della dieta</h3>`;
  if (!E.ready) {
    const needW = Math.max(0, 4 - E.n), needD = Math.max(0, 14 - E.span);
    h += `<p class="small">L'app confronta le calorie che mangi con come cambia il tuo peso, e da lì calcola il tuo consumo reale. Più dati ci sono, più è precisa.</p>
      <div class="bar"><i style="width:${clamp(Math.min(E.n / 4, E.span / 14) * 100, 3, 100)}%"></i></div>
      <p class="small muted">Servono ancora ${needW ? needW + ' pesat' + (needW === 1 ? 'a' : 'e') : ''}${needW && needD ? ' e ' : ''}${needD ? needD + ' giorn' + (needD === 1 ? 'o' : 'i') + ' di dati' : ''}. Pesati la mattina a digiuno, 2-3 volte a settimana.</p></div>`;
    return h;
  }
  const k = x => Math.round(x).toLocaleString('it-IT'), pct = E.estOut ? (E.real / E.estOut - 1) * 100 : null;
  h += `<div class="tiles" style="grid-template-columns:repeat(3,1fr)"><div class="tile"><div class="small muted">Consumo reale</div><b>${k(E.real)}</b><div class="small muted">kcal/giorno</div></div>
    <div class="tile"><div class="small muted">Mangiate</div><b>${k(E.inAvg)}</b><div class="small muted">media dieta</div></div>
    <div class="tile"><div class="small muted">Peso</div><b>${E.slopeWk >= 0 ? '+' : ''}${E.slopeWk.toFixed(2).replace('.', ',')}</b><div class="small muted">kg/settimana</div></div></div>`;
  if (pct != null) h += `<p class="small" style="margin-top:8px">Le stime di consumo dell'app sono ${Math.abs(pct) < 3 ? 'precise' : `${pct > 0 ? 'più basse' : 'più alte'} del reale del ${Math.abs(pct).toFixed(0)}%`}.</p>`;
  const goal = E.targetWk > 0 ? `salire di circa 0,2-0,25 kg a settimana verso ${tw} kg` : E.targetWk < 0 ? `scendere verso ${tw} kg` : 'mantenere il peso';
  h += `<p class="small">Obiettivo: ${goal}.</p>`;
  if (E.wait) h += `<p class="small muted">Ultima modifica il ${fmtD(S.dietAdj[S.dietAdj.length - 1].date)}: prossimo controllo tra ${E.wait} giorni, per avere dati nuovi.</p>`;
  else if (!E.dc) h += `<div class="tip good">La dieta va bene così: il peso si muove come deve.</div>`;
  else h += `<div class="tip ${E.dc > 0 ? 'good' : 'warn'}">Consiglio: <b>${E.dc > 0 ? '+' : ''}${E.dc} g di carboidrati</b> al giorno (circa ${E.dc > 0 ? '+' : ''}${E.dc * 4} kcal) in tutti i tipi di giorno.</div>
    <div class="row"><button class="btn" data-act="adapt" data-k="${E.dc}">Applica alla dieta</button></div>`;
  if (S.dietAdj.length) h += `<p class="small muted" style="margin-top:8px">Modifiche fatte: ${S.dietAdj.map(a => `${fmtD(a.date)} ${a.dc > 0 ? '+' : ''}${a.dc} g`).join(' · ')}</p>`;
  return h + `</div>`;
}
function vPasti(tab) {
  const t = today(), L = locate(t), todayK = !L.before && !L.after ? dayKind(dayInfo(L.w, L.i)) : 'facile';
  const kind = view.pkind || todayK, D = planDay(kind), P = S.pasti, f1 = x => Math.round(x);
  let h = (tab ? `<h2 style="margin-top:22px">${kind === todayK ? 'La dieta di oggi' : 'Dieta per un giorno di ' + DAYKIND.find(x => x[0] === kind)[1].toLowerCase()}</h2>` : `<button class="back" data-act="dback">‹ Indietro</button><h2>Pasti di esempio</h2>`) + `
    <div class="seg wrap">${DAYKIND.map(([k, l]) => `<button data-act="pkind" data-k="${k}" ${k === kind ? 'aria-pressed="true"' : ''}>${l}${k === todayK ? ' · oggi' : ''}</button>`).join('')}</div>
    <div class="card"><div class="small muted">Obiettivo della giornata</div>${macroLine({p: D.T.p, c: D.T.c, f: D.T.f})}
    <div class="small muted" style="margin-top:6px">Con questi pasti: <b style="color:var(--ink)">${f1(D.tot.p)} g proteine · ${f1(D.tot.c)} g carboidrati · ${f1(D.tot.f)} g grassi</b> · circa ${f1(D.tot.p * 4 + D.tot.c * 4 + D.tot.f * 9).toLocaleString('it-IT')} kcal. Pesi a crudo.</div>${tab ? `<div class="small" data-act="mtoggle" style="color:var(--acc);cursor:pointer;margin-top:8px">${view.mshow || view.edit === 'pasti' ? 'Nascondi adattamento e alimenti fissi ▴' : 'Adattamento della dieta e alimenti fissi ▾'}</div>` : ''}</div>`;
  const h0 = h; h = '';
  const opt = (grp, sel) => Object.entries(FOOD[grp]).map(([k, v]) => `<option value="${k}" ${k === sel ? 'selected' : ''}>${v[0]}</option>`).join('');
  for (const M of D.meals) {
    const mp = M.items.reduce((a, x) => a + (+x.p || 0), 0), mc = M.items.reduce((a, x) => a + (+x.c || 0), 0), mf = M.items.reduce((a, x) => a + (+x.f || 0), 0);
    h += `<div class="card meal"><div class="mh"><h3>${esc(M.m)}</h3><span class="small muted">${f1(mp)} P · ${f1(mc)} C · ${f1(mf)} G</span></div>`;
    if (M.k) h += `<div class="two" style="margin-bottom:8px"><div><label>Proteina</label><select data-meal="${M.k}" data-g="pro">${opt('pro', P[M.k].pro)}</select></div><div><label>Carboidrato</label><select data-meal="${M.k}" data-g="carb">${opt('carb', P[M.k].carb)}</select></div></div>`;
    h += M.items.map(x => `<div class="food"><span>${esc(x.n)}</span><b>${esc(x.q || '')}</b></div>`).join('');
    if (M.m === 'Cena' && P.shake.on) h += `<p class="small muted" style="margin-top:6px">Cena più leggera: le proteine dello shaker pre-nanna sono tolte da qui.</p>`;
    if (M.m === 'Pre-corsa' || M.m === 'Dopo la corsa') h += `<p class="small muted" style="margin-top:6px">Solo nei giorni di corsa.${M.m === 'Dopo la corsa' && M.items.some(x => x.post) ? ' Lo shaker prende il posto dello spuntino del pomeriggio.' : ''}</p>`;
    h += `</div>`;
  }
  h += `<div class="row"><button class="btn ${P.shake.on ? 'ghost' : ''}" data-act="pshake">${P.shake.on ? 'Togli lo shaker pre-nanna' : '+ Shaker proteico pre-nanna'}</button>
    <button class="btn ${P.shakePost !== false ? 'ghost' : ''}" data-act="pshakepost">${P.shakePost !== false ? 'Togli lo shaker dopo la corsa' : '+ Shaker dopo la corsa'}</button></div>`;
  const meals = h; h = '';
  // modifica degli alimenti fissi
  if (view.edit !== 'pasti') h += `<div class="card"><h3>Alimenti fissi</h3><p class="small muted">Colazione, spuntini, bevande e shaker: nome, quantità e macro sono modificabili. Pranzo e cena si calcolano da soli.</p><div class="row"><button class="btn ghost sm" data-act="pedit">Modifica</button></div></div>`;
  else {
    const row = (x, i) => `<div class="pe"><div class="two"><div><label>Pasto</label><input data-pi="${i}" data-pf="m" value="${esc(x.m)}"></div><div><label>Alimento</label><input data-pi="${i}" data-pf="n" value="${esc(x.n)}"></div></div>
      <div class="pe4"><div><label>Quantità</label><input data-pi="${i}" data-pf="q" value="${esc(x.q)}"></div><div><label>Prot.</label><input inputmode="decimal" data-pi="${i}" data-pf="p" value="${x.p}"></div><div><label>Carbo</label><input inputmode="decimal" data-pi="${i}" data-pf="c" value="${x.c}"></div><div><label>Grassi</label><input inputmode="decimal" data-pi="${i}" data-pf="f" value="${x.f}"></div></div>
      ${i === 's' ? '' : `<div class="row" style="margin-top:4px"><label class="check" style="margin:0"><input type="checkbox" data-pi="${i}" data-pf="run" ${x.run ? 'checked' : ''}>${x.long ? 'Solo nei lunghi' : 'Solo nei giorni di corsa'}</label><button class="btn danger sm" data-act="pdel" data-i="${i}">Elimina</button></div>`}</div>`;
    h += `<div class="card"><h3>Alimenti fissi</h3><p class="small muted">Macro in grammi per la quantità indicata.</p>${P.fixed.map(row).join('')}
      <h3 style="margin-top:14px">Shaker proteico</h3><p class="small muted">Lo stesso per dopo la corsa e pre-nanna.</p>${row(P.shake, 's')}
      <div class="two"><div><label>Verdure a pasto (g)</label><input id="pveg" inputmode="numeric" value="${P.veg}"></div><div><label>Olio massimo a pasto (g)</label><input id="poil" inputmode="numeric" value="${P.oilMax}"></div></div>
      <div class="row"><button class="btn ghost sm" data-act="padd">+ Alimento</button><button class="btn sm" data-act="psavep">Salva</button><button class="btn ghost sm" data-act="tcancel">Annulla</button></div></div>`;
  }
  h += `<p class="small muted">Valori indicativi per 100 g a crudo. L'olio è limitato a ${P.oilMax} g a pasto: se servono più grassi, il resto diventa frutta secca.</p>`;
  if (!tab) return h0 + meals + h;
  return h0 + (view.mshow || view.edit === 'pasti' ? adaptCard() + h : '') + meals;
}
function readPasti() {
  const P = S.pasti;
  $$('#main [data-pi]').forEach(inp => { const i = inp.dataset.pi, k = inp.dataset.pf, o = i === 's' ? P.shake : P.fixed[+i]; if (!o) return;
    if (k === 'run') o.run = inp.checked; else if ('pcf'.includes(k) && k.length === 1) o[k] = numP(inp.value) || 0; else o[k] = inp.value.trim(); });
  const v = numP($('#pveg')?.value), o = numP($('#poil')?.value); if (v >= 0) P.veg = Math.round(v); if (o >= 0) P.oilMax = Math.round(o);
}


/* ---------------- il coach ironico: giudizio a fine corsa e chat ---------------- */
const CHAT_ICO = '<svg viewBox="0 0 24 24" width="21" height="21" aria-hidden="true"><path d="M4 4.5h16a1.5 1.5 0 0 1 1.5 1.5v9.5a1.5 1.5 0 0 1-1.5 1.5H10l-4.6 3.6c-.4.3-.9 0-.9-.4V17H4a1.5 1.5 0 0 1-1.5-1.5V6A1.5 1.5 0 0 1 4 4.5z" fill="currentColor"/><circle cx="8" cy="10.8" r="1.3" fill="#0b0b0d"/><circle cx="12" cy="10.8" r="1.3" fill="#0b0b0d"/><circle cx="16" cy="10.8" r="1.3" fill="#0b0b0d"/></svg>';
const hashS = s => { let h = 7; for (const c of String(s)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h; };
const pick = (a, seed) => a[seed % a.length];
function ritmoRange(re) { const r = S.tables.ritmi.rows.find(x => re.test(x[0])); if (!r) return null;
  const m = String(r[1]).match(/(\d:\d{2})(?:\s*-\s*(\d:\d{2}))?/); if (!m) return null; const a = timeP(m[1]), b = m[2] ? timeP(m[2]) : a + 10; return [Math.min(a, b), Math.max(a, b)]; }
function judgeRun(r) {
  const L = locate(r.date), d = !L.before && !L.after ? dayInfo(L.w, L.i) : null, t = d ? d.t : '', sd = hashS(r.id), nm = esc(S.profile.name || 'Matt');
  const p = r.sec / r.km, P = fp(p), km = r.km.toFixed(1).replace('.', ','), pk = (t.match(/(\d+(?:[.,]\d+)?) km/) || [])[1];
  const plannedKm = pk ? numP(pk) : null, hrHi = r.hr && r.hr > 0.85 * hrMaxEst();
  let vote = 8, lines = [];
  const say = (v, arr) => { vote = v; lines.push(pick(arr, sd)); };
  const add = (arr, k = 3) => lines.push(pick(arr, sd >> k));
  if (!d) say(7, [`${km} km fuori scheda a ${P}/km. Nessuno te li aveva chiesti, ma va bene, fai pure di testa tua. Come sempre.`, `Corsetta libera, ${km} km a ${P}/km. La scheda non ne sa niente. Facciamo finta di niente anche noi.`]);
  else if (d.rest) say(5, [`Oggi era RIPOSO, ${nm}. Riposo. E tu esci a fare ${km} km a ${P}/km? Le gambe hanno chiamato il sindacato.`, `${km} km nel giorno di riposo. Bravo eh, bravissimo. Poi quando sei cotto non venire a piangere da me.`, `${km} km nel giorno di riposo. Il recupero ti saluta con la manina dalla finestra.`]);
  else if (d.race || /GARA/.test(t) || r.race) say(10, [`GARA! ${km} km a ${P}/km. Comunque sia andata, oggi sei un eroe: gambe di legno, ma eroe.`, `Giorno di gara, ${P}/km di media. Adesso puoi mangiare quello che vuoi, il coach si gira dall'altra parte.`]);
  else if (/TEST/.test(t)) say(9, [`Test fatto: ${km} km a ${P}/km. I numeri non dicono bugie. Tu invece quando dici "andavo piano" un pochino sì.`, `Test archiviato a ${P}/km. Il Garmin prende appunti, io mangio i pop-corn.`]);
  else if (d.q) {
    const ld = r.load || 0;
    if (ld && ld < 25) say(3, [`Seduta di qualità con un carico di ${ld}. Qualità di cosa? Del divano?`, `Carico ${ld}. Le ripetute le hai fatte o te le sei solo sognate?`]);
    else if (ld && ld < 40) say(5, [`Ripetute leggerine leggerine, carico ${ld}. Non ti sei fatto male, vero? Meno male, ero preoccupatissimo. Proprio.`, `Carico ${ld}. Diciamo che hai fatto il riscaldamento con tanta, tanta ambizione.`]);
    else say(8, [`Qualità fatta: ${km} km a ${P}/km di media, ripetute comprese. I polmoni chiedono le ferie, il sotto 40 ringrazia.`, `Seduta tosta archiviata. Media ${P}/km, che con le ripetute non vuol dire niente, ma fa scena.`, `Ripetute: fatte. Dignità: forse. Progressi: sicuro.`]);
    if (hrHi) add([`Media di ${r.hr} battiti: il tuo cuore ha fatto più straordinari di te in ufficio.`, `${r.hr} battiti di media. Il cuore ti ha mandato un vocale di sette minuti, l'hai ascoltato?`]);
  } else {
    const kind = /^Lungo/i.test(t) ? 'lungo' : /^Medio/i.test(t) ? 'medio' : 'facile';
    const rg = kind === 'lungo' ? ritmoRange(/lungo/i) : kind === 'medio' ? ritmoRange(/medio/i) : ritmoRange(/facile/i);
    if (rg && /allunghi/i.test(t)) rg[0] -= 12; // gli allunghi alzano la media
    const fast = rg ? rg[0] - p : 0, slow = rg ? p - rg[1] : 0;
    if (rg && fast > 12) say(kind === 'medio' ? 7 : fast > 35 ? 4 : 6, kind === 'facile' ? [`"Facile", dicevi. ${P}/km. Facile per chi, per Kipchoge?`, `Corsa facile a ${P}/km. L'unica cosa facile qui è capire che sei andato troppo forte. Complimenti, eh.`, `${P}/km nel giorno facile. Ha corso il tuo ego, domani le gambe ti presentano il conto. Con gli interessi.`, `Ma stavi scappando da qualcuno? ${P}/km era la corsa FACILE.`]
      : kind === 'lungo' ? [`Lungo a ${P}/km: lungo sì, lento no. Si chiama lungo LENTO per un motivo, ${nm}.`, `Hai trasformato il lungo in un medio. Ambizioso. Incosciente. Ma ambizioso.`]
      : [`Medio a ${P}/km, più veloce del previsto. Tutto a posto a casa?`]);
    else if (rg && slow > 25) say(slow > 70 ? 3 : 6, slow > 70 ? [`${P}/km. Questa non è una corsa, è una processione. Mancava solo il santo.`, `A ${P}/km ti hanno superato pure le lumache. Ma l'importante è partecipare, no? No.`] : [`${P}/km. Più che una corsa, una passeggiata col cane. Senza cane.`, `Ritmo ${P}/km. Rilassato, zen, praticamente fermo. Ma l'importante è uscire, giusto? Giusto. Giustissimo.`, `${P}/km. Ti stavi godendo il panorama, eh? Bello? Contento tu…`]);
    else say(9, kind === 'facile' ? [`Facile davvero, a ${P}/km. Disciplina da monaco tibetano. Quasi mi commuovo. Quasi.`, `${km} km a ${P}/km, preciso come da scheda. Ma chi sei? Cosa hai fatto a ${nm}?`, `Corsa facile fatta facile. Raro come un parcheggio libero in centro il sabato sera.`]
      : kind === 'lungo' ? [`Lungo da manuale: ${km} km a ${P}/km. Stasera le gambe ti odiano, ma la gara ti vorrà bene.`, `${km} km al ritmo giusto. Pazienza da pescatore, gambe da maratoneta.`]
      : [`Medio a ${P}/km, preciso come un orologio svizzero. Più preciso del tuo Garmin.`]);
    if (plannedKm) {
      const f = r.km / plannedKm;
      if (f < 0.35) { vote = Math.min(vote, slow > 25 ? 1 : 2); add([`E poi ${km} km su ${plannedKm}. Ma è uno scherzo? Questa fa proprio schifo, ${nm}. Domani si rifà, e zitto.`, `${km} km su ${plannedKm} previsti. Sei uscito solo per buttare la spazzatura, vero?`]); }
      else if (f < 0.6) { vote -= 3; add([`E comunque ${km} km su ${plannedKm}. Il resto dove l'hai lasciato, al bar?`, `Mancano ${(plannedKm - r.km).toFixed(1).replace('.', ',')} km all'appello. Li segno come "dispersi", tanto non li ritrovi più.`]); }
      else if (f < 0.85) { vote -= 1; add([`Però ${km} km su ${plannedKm} previsti. Il resto l'hai lasciato in macchina?`, `Mancano ${(plannedKm - r.km).toFixed(1).replace('.', ',')} km. Ma figurati, non fa niente. Non fa niente. (Fa.)`]); }
      else if (f > 1.2) add([`E ${km} km invece di ${plannedKm}: bonus non richiesto, ma me lo prendo.`, `${km} km su ${plannedKm}. Ti eri perso o ti piaceva il giro?`]);
      else if (vote >= 9 && f >= 0.95 && f <= 1.1 && !hrHi) { vote = 10; add([`Dieci. Non ci posso fare niente, oggi è dieci. Non ti ci abituare.`, `Per una volta niente da dire. Mi rode, ma è dieci.`]); }
    }
    if (hrHi && kind !== 'medio') { vote -= 1; add([`E ${r.hr} battiti di media in una corsa tranquilla: il tuo cuore non era d'accordo sul "tranquilla".`, `${r.hr} battiti. "Tranquilla", dicevi. Il tuo cuore ha un'altra versione dei fatti.`], 5); }
  }
  vote = clamp(Math.round(vote), 1, 10);
  return {id: r.id, date: r.date, ts: Date.now(), rv: 6, vote: String(vote), sum: `${km} km · ${P}/km${r.hr ? ' · ' + r.hr + ' bpm' : ''}`, title: t || 'Corsa libera', text: lines.join(' ')};
}
function coachCheck() {
  if (!Array.isArray(S.chat)) S.chat = [];
  // i giudizi vecchi vengono riscritti con il coach attuale
  if (S.chat.some(m => m.rv !== 6)) { S.chat = S.chat.map(m => { if (m.rv === 6) return m; const x = S.runs.find(y => y.id === m.id); return x ? {...judgeRun(x), ts: m.ts} : m; }); save(); }
  if (!S.judged) { S.judged = {}; const lim = addD(today(), -1); S.runs.forEach(r => { if (r.date < lim) S.judged[r.id] = 1; }); save(); }
  const lim = addD(today(), -3), fresh = S.runs.filter(r => !S.judged[r.id] && r.date >= lim && r.km > 0).sort((a, b) => a.date.localeCompare(b.date));
  S.runs.forEach(r => { if (!S.judged[r.id] && r.date < lim) S.judged[r.id] = 1; });
  if (!fresh.length) return;
  const msgs = fresh.map(judgeRun); fresh.forEach(r => S.judged[r.id] = 1);
  S.chat.push(...msgs); S.chatUnread = (S.chatUnread || 0) + msgs.length; save();
  setBadge('.chatbtn:not(.tchatbtn)', S.chatUnread);
  coachPop(msgs[msgs.length - 1], msgs.length - 1);
}
function coachBubble(m, i) {
  return `<div class="cvote"><b>${m.vote}</b><span>/10</span></div><div class="csum">${esc(m.title)}<br><span>${fmtD(m.date)} · ${esc(m.sum)}</span></div><p>${esc(m.text)}</p>`;
}
function setBadge(sel, n) { const ic = $(sel); if (ic) ic.innerHTML = CHAT_ICO + (n ? `<i class="badge">${n}</i>` : ''); }
function popBox(inner, iconSel, label, onClose) {
  $$('.cpop').forEach(x => x.remove());
  const el = document.createElement('div'); el.className = 'cpop';
  el.innerHTML = `<div class="cbox" role="dialog" aria-label="${label}">${inner}<button class="btn" data-cclose>Ok, ricevuto</button></div>`;
  document.body.appendChild(el);
  el.addEventListener('click', e => { if (e.target === el || e.target.closest('[data-cclose]')) {
    if (onClose) onClose();
    const ic = $(iconSel), bx = el.querySelector('.cbox');
    if (ic && !matchMedia('(prefers-reduced-motion: reduce)').matches) { const a = bx.getBoundingClientRect(), b = ic.getBoundingClientRect();
      bx.style.transform = `translate(${b.left + b.width / 2 - (a.left + a.width / 2)}px,${b.top + b.height / 2 - (a.top + a.height / 2)}px) scale(.05)`; bx.style.opacity = '0'; el.classList.add('out');
      setTimeout(() => { el.remove(); ic.classList.add('ping'); setTimeout(() => ic.classList.remove('ping'), 700); }, 450); }
    else el.remove(); } });
}
function coachPop(m, more) {
  popBox(`<div class="chead"><span class="cav">🧢</span><div><b>Il Coach</b><div class="small muted">giudizio di fine corsa</div></div></div>${coachBubble(m, S.chat.length - 1)}
    ${more ? `<div class="small muted">+${more} altr${more === 1 ? 'o giudizio' : 'i giudizi'} nella chat</div>` : ''}`, '.chatbtn:not(.tchatbtn)', 'Giudizio del coach',
    () => { S.chatUnread = Math.max(0, (S.chatUnread || 0) - 1); save(); setBadge('.chatbtn:not(.tchatbtn)', S.chatUnread); });
}
function vChat() {
  if (S.chatUnread) { S.chatUnread = 0; save(); }
  const C = S.chat || [];
  let h = `<button class="back" data-act="dback">‹ Indietro</button><div class="chead big"><span class="cav">🧢</span><div><h2 style="margin:0">Il Coach</h2><div class="small muted">giudica ogni corsa, senza pietà</div></div></div>`;
  if (!C.length) return h + `<div class="card"><p class="muted">Ancora niente da giudicare. Vai a correre: appena la corsa arriva dal Garmin, il coach ti dice cosa ne pensa.</p></div>`;
  let lastD = '';
  h += `<div class="chat">` + C.map((m, i) => { const sep = m.date !== lastD ? `<div class="cday">${fmtLong(m.date)}</div>` : ''; lastD = m.date; return sep + `<div class="cmsg">${coachBubble(m, i)}</div>`; }).join('') + `</div>`;
  return h;
}


/* ---------------- il coach commenta l'andamento (VO2, soglia, previsione) ---------------- */
// valore di una serie (date + valori) circa n giorni prima dell'ultimo dato
function seriesBack(dates, vals, n) {
  let li = -1; for (let i = vals.length - 1; i >= 0; i--) if (vals[i] != null && vals[i] > 0) { li = i; break; }
  if (li < 0) return null;
  const lim = addD(dates[li], -n); let bi = -1;
  for (let i = 0; i <= li; i++) if (vals[i] != null && vals[i] > 0 && dates[i] <= lim) bi = i;
  if (bi < 0) for (let i = 0; i < li; i++) if (vals[i] != null && vals[i] > 0) { bi = i; break; }
  return bi < 0 ? {now: vals[li], then: null} : {now: vals[li], then: vals[bi], days: diff(dates[li], dates[bi])};
}
const TKIND = {vo2: ['VO2 Max', '🫀'], thr: ['Soglia', '⚡'], race: ['Previsione gara', '🏁']};
// il commento sull'andamento: cambia a ogni nuova seduta (la chiave contiene l'ultima corsa)
function trendMsg(kind) {
  const last = [...S.runs].sort((a, b) => (a.date + a.id).localeCompare(b.date + b.id)).pop(), sd = hashS((last ? last.id : 'x') + kind);
  const P = a => pick(a, sd), Q = a => pick(a, sd >> 4), D = lastDays(91), lines = [];
  const left = diff(raceDate(), today()), wk = Math.max(1, Math.round(left / 7));
  let val = '';
  if (kind === 'vo2') {
    const g = D.map(d => wv(d, 'vo2')); let T = g.some(x => x) ? seriesBack(D, g, 30) : null;
    if (!T) { const C = curve(10, 91); if (C) T = seriesBack(C.weeks, C.vd, 30); }
    if (!T) return null;
    const dv = T.then ? T.now - T.then : 0, n = Math.round(T.now); val = n;
    if (T.then == null) lines.push(`VO2 a ${n}. Per dire se sali o scendi mi servono più dati. Corri, poi ne parliamo.`);
    else if (dv >= 1) lines.push(P([`VO2 da ${Math.round(T.then)} a ${n} in un mese. Il motore gira. Non montarti la testa però.`, `+${Math.round(dv)} di VO2 in un mese. I polmoni hanno fatto l'abbonamento premium.`, `VO2 che sale a ${n}. Continua così e il Garmin ti chiede l'autografo.`]));
    else if (dv <= -1) lines.push(P([`VO2 da ${Math.round(T.then)} a ${n}. Stiamo andando in retromarcia? Che delusione.`, `${Math.round(dv)} di VO2 in un mese. Il motore perde colpi. Troppo divano o troppa pizza?`, `VO2 in calo a ${n}. Ti sei messo in pausa senza avvisare?`]));
    else lines.push(P([`VO2 fermo a ${n}. Stabile, come la nonna sulla sedia a dondolo. Va bene, ma mica tanto.`, `VO2 a ${n}, sempre lì. Né carne né pesce.`, `VO2 piatto a ${n}. Calma piatta. Serve un po' di vento, eh.`]));
    lines.push(Q(n >= 58 ? [`Con ${n} il sotto 40 è roba tua, se non fai lo scemo.`] : n >= 54 ? [`Con ${n} il sotto 40 si vede all'orizzonte. Mancano ${left} giorni: niente scherzi.`, `A ${n} ci sei quasi. Adesso le ripetute vanno fatte, non pensate.`] : [`Con ${n} il sotto 40 è ancora lontano. ${left} giorni: si suda.`, `A ${n} per il sotto 40 serve ancora tanto lavoro. Muoviti.`]));
  } else if (kind === 'thr') {
    const hist = S.thrHist || {}, pv = D.map(d => hist[d] && hist[d].pace || null);
    let T = pv.some(x => x) ? seriesBack(D, pv, 30) : null;
    if (!T) { const C = curve(10, 91); if (C) T = seriesBack(C.weeks, C.v.map(x => x ? x / 10 * 1.06 : null), 30); }
    if (!T) return null;
    const ds = T.then ? Math.round(T.then - T.now) : 0, now = fp(T.now), target = 4 * 60 + 15; val = now;
    if (T.then == null) lines.push(`Soglia a ${now}/km. Per l'andamento servono più sedute. Pazienza.`);
    else if (ds >= 3) lines.push(P([`Soglia da ${fp(T.then)} a ${now}/km: ${ds} secondi guadagnati in un mese. Finalmente.`, `${ds} secondi in meno sulla soglia. Le ripetute lunghe stanno pagando. Non mollare adesso.`, `Soglia scesa a ${now}/km. Questa è crescita. Non abituarti ai complimenti.`]));
    else if (ds <= -3) lines.push(P([`Soglia da ${fp(T.then)} a ${now}/km: ${-ds} secondi PERSI. Che è successo?`, `Soglia che peggiora di ${-ds} secondi. Qualcuno ha saltato le ripetute?`, `${-ds} secondi persi sulla soglia. La soglia non si allena sul divano.`]));
    else lines.push(P([`Soglia ferma a ${now}/km. Stabile. Come una relazione di dieci anni: tranquilla, ma senza scintille.`, `Soglia a ${now}/km, sempre quella. Né su né giù. Dai una mossa.`, `Soglia piantata a ${now}/km. Qui non si muove niente.`]));
    const gap = Math.round(T.now - target);
    lines.push(Q(gap <= 0 ? [`Sei già sotto i 4:15 di soglia che servono: adesso non rovinare tutto.`] : [`Per il sotto 40 la soglia va portata verso i 4:15/km: mancano ${gap} secondi, in ${wk} settimane. ${gap / wk > 2 ? 'Tanta roba.' : 'Fattibile, se non fai il furbo.'}`, `Obiettivo soglia 4:15/km: ancora ${gap} secondi. Piano piano, ma sempre piano no.`]));
  } else {
    const F = fitness(); if (!F) return null;
    const t10 = F.pred(10), goal = Math.abs(S.goal.dist - 10) < 0.05 ? S.goal.sec : riegel(S.goal.sec, S.goal.dist, 10);
    const C = curve(10, 91), T = C ? seriesBack(C.weeks, C.v, 28) : null, dt = T && T.then ? Math.round(T.then - T.now) : 0, gap = Math.round(t10 - goal); val = dur(t10);
    if (!T || T.then == null) lines.push(`Oggi il 10 km lo fai in ${dur(t10)}. Per dire dove andiamo servono più settimane di dati.`);
    else if (dt >= 10) lines.push(P([`In un mese la previsione è scesa di ${dt} secondi: da ${dur(T.then)} a ${dur(t10)}. Così si fa.`, `${dt} secondi guadagnati sul 10 km in un mese. Stai diventando una freccia. Lenta, ma una freccia.`, `Previsione da ${dur(T.then)} a ${dur(t10)}. Il cronometro comincia ad avere paura.`]));
    else if (dt <= -10) lines.push(P([`Previsione peggiorata di ${-dt} secondi in un mese. Stiamo correndo all'indietro?`, `Da ${dur(T.then)} a ${dur(t10)}: si va nella direzione sbagliata. Rimettiti in riga.`]));
    else lines.push(P([`Previsione ferma a ${dur(t10)}. Stabile come il traffico in tangenziale: non si muove.`, `10 km in ${dur(t10)}, come un mese fa. Si può fare di meglio.`, `${dur(t10)} sul 10 km, sempre lì. Come l'ascensore rotto del condominio.`]));
    if (gap <= 0) lines.push(`E sei già sotto l'obiettivo di ${dur(goal)}! Adesso guai a te se rovini tutto il giorno della gara.`);
    else { const pw = Math.round(gap / wk), gs = (Math.floor(gap / 60) ? Math.floor(gap / 60) + (Math.floor(gap / 60) === 1 ? ' minuto e ' : ' minuti e ') : '') + (gap % 60) + ' secondi';
      lines.push(Q([`All'obiettivo di ${dur(goal)} mancano ${gs}: ${pw} secondi a settimana per ${wk} settimane. ${pw > 25 ? 'Tanta roba. Ma tanta, eh.' : pw > 12 ? 'Si può fare, se non fai lo scemo.' : 'Alla portata. Non sprecarla.'}`, `Al ${dur(goal)} mancano ${gs}. In ${wk} settimane. ${pw > 25 ? 'Auguri, ti serviranno.' : 'Ce la puoi fare, se ti impegni.'}`])); }
  }
  return {key: kind + ':' + (last ? last.id : '-'), date: today(), ts: Date.now(), val: String(val), text: lines.join(' ')};
}
const tchat = k => { S.tchat = S.tchat || {}; return (S.tchat[k] = S.tchat[k] || []); };
function tchatTop(k) {
  const n = (S.tunread || {})[k] || 0;
  return `<div class="dtop"><button class="back" data-act="dback">‹ Indietro</button><button class="avatar chatbtn tchatbtn" data-act="detail" data-k="tchat:${k}" aria-label="Commenti del coach">${CHAT_ICO}${n ? `<i class="badge">${n}</i>` : ''}</button></div>`;
}
function trendCheck(k) {
  const m = trendMsg(k); if (!m) return; const L = tchat(k);
  S.tseen = S.tseen || {}; if (S.tseen[m.key] || L.some(x => x.key === m.key || x.key.startsWith(m.key + ':'))) return;
  S.tseen[m.key] = 1;
  L.push(m); if (L.length > 60) L.splice(0, L.length - 60);
  S.tunread = S.tunread || {}; S.tunread[k] = (S.tunread[k] || 0) + 1; save();
  setBadge('.tchatbtn', S.tunread[k]);
  popBox(`<div class="chead"><span class="cav">🧢</span><div><b>Il Coach</b><div class="small muted">${TKIND[k][1]} ${TKIND[k][0]} · com'è andata ultimamente</div></div></div><p>${esc(m.text)}</p>`, '.tchatbtn', 'Commento del coach',
    () => { S.tunread[k] = Math.max(0, (S.tunread[k] || 0) - 1); save(); setBadge('.tchatbtn', S.tunread[k]); });
}
function vTChat(k) {
  if (S.tunread && S.tunread[k]) { S.tunread[k] = 0; save(); }
  const C = tchat(k);
  let h = `<button class="back" data-act="dback">‹ Indietro</button><div class="chead big"><span class="cav">🧢</span><div><h2 style="margin:0">${TKIND[k][1]} ${TKIND[k][0]}</h2><div class="small muted">i commenti del coach, uno per ogni seduta</div></div></div>`;
  if (!C.length) return h + `<div class="card"><p class="muted">Ancora nessun commento.</p></div>`;
  let lastD = '';
  return h + `<div class="chat">` + C.map(m => { const sep = m.date !== lastD ? `<div class="cday">${fmtLong(m.date)}</div>` : ''; lastD = m.date; return sep + `<div class="cmsg"><p style="margin:0">${esc(m.text)}</p></div>`; }).join('') + `</div>`;
}


/* ---------------- il coach giudica la settimana (cerchio in Oggi) ---------------- */
function weekJudge(w) {
  const t = today(), A = [], sd = hashS('w' + w + S.plan.start);
  for (let i = 0; i < 7; i++) { const d = dayInfo(w, i), date = addD(S.plan.start, w * 7 + i); if (!d.off) A.push({d, date, done: isDone(date), skip: isSkip(date)}); }
  if (!A.length) return null;
  const nd = A.filter(a => a.done).length, tot = A.length, km = sumKm(weekRuns(w)), pk = S.plan.weeks[w].km;
  const qMiss = A.filter(a => a.d.q && !a.done).length, longMiss = A.filter(a => a.d.long && !a.done).length;
  const rv = (S.chat || []).filter(m => m.date >= addD(S.plan.start, w * 7) && m.date <= addD(S.plan.start, w * 7 + 6)).map(m => +m.vote).filter(x => x > 0);
  const avgV = rv.length ? rv.reduce((a, b) => a + b, 0) / rv.length : null, kr = pk ? km / pk : 1;
  let v = nd / tot * 10; if (avgV != null) v = 0.6 * v + 0.4 * avgV;
  if (kr < 0.6) v -= 2; else if (kr < 0.85) v -= 1;
  if (qMiss) v -= 1; if (longMiss) v -= 1;
  if (nd === tot && kr >= 0.95 && (avgV == null || avgV >= 8.5)) v = 10;
  v = clamp(Math.round(v), 1, 10);
  const P = a => pick(a, sd), Q = a => pick(a, sd >> 4), K = km.toFixed(1).replace('.', ','), lines = [];
  if (v >= 9) lines.push(P([`Settimana ${w + 1}: ${nd} attività su ${tot}, ${K} km su ${pk}. ${nd === tot ? "Tutto fatto" : "Quasi tutto"}. Non so cosa dire, e mi dà fastidio.`, `${nd} su ${tot}, ${K} km. Settimana ${nd === tot ? "da manuale" : "quasi da manuale"}. Goditela, perché la prossima è più dura.`, `Settimana chiusa senza sbavature: ${K} km su ${pk}. Mi tocca farti i complimenti. Contento?`]));
  else if (v >= 7) lines.push(P([`Settimana ${w + 1}: ${nd} su ${tot}, ${K} km su ${pk}. Bene, ma non benissimo. Il "quasi" non vince le gare.`, `${nd} attività su ${tot}. Diciamo sufficiente. Abbondante, va'.`, `${K} km su ${pk}. Si poteva fare di più, ma non facciamo drammi. Per ora.`]));
  else if (v >= 5) lines.push(P([`Settimana ${w + 1}: ${nd} su ${tot}, ${K} km su ${pk}. Mezza settimana. L'altra metà dov'è finita?`, `${nd} attività su ${tot}. Con questo ritmo il sotto 40 lo vediamo in TV.`, `${K} km su ${pk}. Settimana "così così". Tipo il caffè delle macchinette.`]));
  else lines.push(P([`Settimana ${w + 1}: ${nd} su ${tot}, ${K} km su ${pk}. Ma che settimana è stata? Una vacanza?`, `${nd} attività su ${tot}. Il piano esiste, sai? È lì, nella pagina Settimana. Dagli un'occhiata ogni tanto.`, `${K} km su ${pk}. Questa settimana non è successo niente. Proprio niente.`]));
  if (qMiss) lines.push(Q([`E ${qMiss === 1 ? 'la seduta di qualità è saltata' : qMiss + ' sedute di qualità sono saltate'}: proprio quelle che servono. Che tempismo.`, `Qualità saltata. Le ripetute non si fanno da sole, purtroppo.`]));
  if (longMiss) lines.push(Q([`E il lungo? Non pervenuto.`, `Il lungo saltato. La resistenza non si compra al supermercato.`]));
  if (avgV != null) lines.push(Q([`Media dei voti delle corse: ${avgV.toFixed(1).replace('.', ',')}.`, `Voti delle corse in media: ${avgV.toFixed(1).replace('.', ',')}. ${avgV >= 8 ? 'Niente male.' : 'Rivedibile.'}`]));
  const ws = addD(S.plan.start, w * 7);
  return {key: 'w' + w, w, date: addD(ws, 6), ts: Date.now(), vote: String(v), title: `Settimana ${w + 1} · ${esc(S.plan.weeks[w].phase)}`, sum: `${nd}/${tot} attività · ${K} di ${pk} km`, text: lines.join(' ')};
}
function weekCheck() {
  const t = today(), L = locate(t); if (L.before) return;
  const cur = L.after ? NW() : L.w;
  // a fine settimana: la domenica, se le attività del giorno sono chiuse; altrimenti dal lunedì dopo
  let w = null;
  const sun = addD(S.plan.start, cur * 7 + 6);
  if (!L.after && t === sun) { const d = dayInfo(cur, 6); if (d.off || isDone(t) || isSkip(t)) w = cur; }
  if (w == null && cur > 0) w = cur - 1;
  if (w == null || w >= NW()) return;
  S.wseen = S.wseen || {}; S.wchat = S.wchat || [];
  if (S.wseen['w' + w] || S.wchat.some(m => m.key === 'w' + w)) return;
  if (!S.wseen.init) { S.wseen.init = 1; if (cur - 1 > w) return; } // niente arretrati al primo avvio
  const m = weekJudge(w); if (!m) return;
  S.wseen['w' + w] = 1; S.wchat.push(m); S.wunread = (S.wunread || 0) + 1; save();
  setWBadge();
  popBox(`<div class="chead"><span class="cav">🧢</span><div><b>Il Coach</b><div class="small muted">pagella della settimana</div></div></div>${coachBubble(m, -1)}`, '.wchatbtn', 'Pagella della settimana',
    () => { S.wunread = Math.max(0, (S.wunread || 0) - 1); save(); setWBadge(); });
}
function setWBadge() { const ic = $('.wchatbtn'); if (ic) ic.innerHTML = CHAT_ICO + (S.wunread ? `<i class="badge">${S.wunread}</i>` : ''); }
function wchatBtn() { return `<button class="avatar chatbtn wchatbtn" data-act="detail" data-k="wchat" aria-label="Pagelle delle settimane">${CHAT_ICO}${S.wunread ? `<i class="badge">${S.wunread}</i>` : ''}</button>`; }
function vWChat() {
  if (S.wunread) { S.wunread = 0; save(); }
  const C = S.wchat || [];
  let h = `<button class="back" data-act="dback">‹ Indietro</button><div class="chead big"><span class="cav">🧢</span><div><h2 style="margin:0">Pagelle della settimana</h2><div class="small muted">a fine settimana il coach dà il voto</div></div></div>`;
  if (!C.length) return h + `<div class="card"><p class="muted">La prima pagella arriva a fine settimana. Fino ad allora: corri.</p></div>`;
  return h + `<div class="chat">` + C.map(m => `<div class="cmsg">${coachBubble(m, -1)}</div>`).join('') + `</div>`;
}


/* ---------------- dettaglio di una corsa: grafico battiti e passo (stile Garmin) ---------------- */
const STRK = 'matt-run-streams', actMem = {};
function actCacheGet(id) { if (actMem[id]) return actMem[id]; try { const c = JSON.parse(localStorage.getItem(STRK) || '{}'); return c[id] ? (actMem[id] = c[id]) : null; } catch (e) { return null; } }
function actCachePut(id, v) { actMem[id] = v; try { const c = JSON.parse(localStorage.getItem(STRK) || '{}'); c[id] = v; const ks = Object.keys(c).sort((a, b) => (c[a].at || 0) - (c[b].at || 0)); while (ks.length > 15) delete c[ks.shift()]; localStorage.setItem(STRK, JSON.stringify(c)); } catch (e) {} }
// scarica da Intervals.icu tempo, distanza, velocità e battiti, ridotti a un punto ogni ~5 secondi
async function actLoad(r) {
  const id = String(r.id).replace(/^icu_/, '');
  const js = await icuFetch(`/activity/${encodeURIComponent(id)}/streams.json?types=time,distance,velocity_smooth,heartrate`);
  const g = t => ((js || []).find(x => x && x.type === t) || {}).data || [];
  const T = g('time'), Dm = g('distance'), V = g('velocity_smooth'), H = g('heartrate');
  if (!T.length) throw new Error('Nessun dato dettagliato per questa corsa');
  const step = Math.max(1, Math.round(T.length / 700)), o = {t: [], d: [], p: [], h: [], at: Date.now()};
  for (let i = 0; i < T.length; i += step) {
    const j = Math.min(T.length, i + step); let v = 0, n = 0, hh = 0, nh = 0;
    for (let k = i; k < j; k++) { if (V[k] != null) { v += V[k]; n++; } if (H[k] > 0) { hh += H[k]; nh++; } }
    v = n ? v / n : 0;
    o.t.push(T[i]); o.d.push(Math.round(Dm[i] || 0)); o.p.push(v > 0.5 ? Math.round(1000 / v) : null); o.h.push(nh ? Math.round(hh / nh) : null);
  }
  return o;
}
function vAct(id) {
  const r = S.runs.find(x => x.id === id);
  if (!r) { view.detail = null; return vOggi(); }
  let h = `<button class="back" data-act="dback">‹ Indietro</button><h2>${esc(r.note || 'Corsa')}</h2><p class="small muted">${fmtLong(r.date)}${r.src === 'icu' ? ' · Garmin' : ''}</p>
    <div class="tiles acttiles"><div class="tile"><div class="small muted">Distanza</div><b>${r.km.toFixed(2).replace('.', ',')}</b><div class="small muted">km</div></div>
    <div class="tile"><div class="small muted">Tempo</div><b>${dur(r.sec)}</b><div class="small muted">h:m:s</div></div>
    <div class="tile"><div class="small muted">Passo medio</div><b>${pace(r.sec, r.km)}</b><div class="small muted">/km</div></div>
    <div class="tile"><div class="small muted">FC media</div><b>${r.hr || '–'}</b><div class="small muted">bpm</div></div></div>`;
  if (r.src !== 'icu') return h + `<div class="card"><p class="muted small">Il grafico c'è solo per le corse arrivate dal Garmin.</p></div>`;
  const A = actCacheGet(id);
  if (!A) {
    if (!syncOn()) return h + `<div class="card"><p class="muted small">Collega Intervals.icu in Impostazioni per vedere il grafico.</p></div>`;
    if (!actLoad.busy) { actLoad.busy = id; actLoad(r).then(o => { actCachePut(id, o); }).catch(e => { actLoad.err = {id, m: e.message}; }).finally(() => { actLoad.busy = null; if (view.detail === 'act:' + id) rerender(); }); }
    const err = actLoad.err && actLoad.err.id === id ? actLoad.err.m : '';
    return h + `<div class="card"><p class="small ${err ? '' : 'muted'}">${err ? esc(err) + ' <button class="btn ghost sm" data-act="actretry">Riprova</button>' : 'Scarico il grafico dal Garmin…'}</p></div>`;
  }
  const ax = view.actx || 't';
  h += `<div class="card actcard"><div class="mh"><h3>Frequenza cardiaca &amp; passo</h3></div>
    <div class="seg"><button data-act="actx" data-k="t" ${ax === 't' ? 'aria-pressed="true"' : ''}>Tempo</button><button data-act="actx" data-k="d" ${ax === 'd' ? 'aria-pressed="true"' : ''}>Distanza</button></div>
    <div id="actchart" data-id="${esc(id)}">${actSvg(A, ax)}<div class="atip" hidden></div></div>
    <div class="legend"><span><i style="background:#b3262b"></i>battiti (bpm)</span><span><i style="background:#5aa8ff"></i>passo /km (in alto = più veloce)</span></div>
    <p class="small muted">Tocca o trascina il dito sul grafico per vedere battiti e passo in ogni momento.</p></div>`;
  // giri salvati prima di questa versione: li scarico adesso
  // parziali per km
  const sp = []; let k = 1, i0 = 0;
  for (let i = 0; i < A.t.length; i++) if (A.d[i] >= k * 1000 || i === A.t.length - 1) {
    const dd = (A.d[i] - A.d[i0]) / 1000, tt = A.t[i] - A.t[i0]; if (dd > 0.2) { const hs = A.h.slice(i0, i + 1).filter(x => x); sp.push({k: dd < 0.95 ? (A.d[i] / 1000).toFixed(2).replace('.', ',') : k, p: tt / dd, h: hs.length ? Math.round(mean(hs)) : null}); }
    i0 = i; k = Math.floor(A.d[i] / 1000) + 1; }
  if (sp.length) { const best = Math.min(...sp.map(x => x.p));
    h += `<div class="card"><h3>Parziali al km</h3><div class="splits">${sp.map(x => `<div class="spr"><span>${x.k}</span><div class="spb"><i style="width:${Math.max(8, best / x.p * 100)}%"></i></div><b>${fp(x.p)}</b><em>${x.h || '–'} bpm</em></div>`).join('')}</div></div>`; }
  return h;
}
// grafico unico come il Garmin: battiti in area rossa (asse a sinistra), passo in linea azzurra (asse a destra, in alto = più veloce)
const ACTG = {W: 360, H: 200, L: 30, R: 34, T: 10, B: 22};
function actScale(A, ax) {
  const X = ax === 'd' ? A.d.map(x => x / 1000) : A.t, x0 = X[0], x1 = X[X.length - 1] || 1, G = ACTG;
  const hs = A.h.filter(x => x), hMin = hs.length ? Math.floor(Math.min(...hs) / 10) * 10 - 10 : 100, hMax = hs.length ? Math.ceil(Math.max(...hs) / 10) * 10 + 5 : 200;
  const ps = A.p.filter(x => x).sort((a, b) => a - b), pFast = ps.length ? Math.max(120, ps[Math.floor(ps.length * 0.02)] - 15) : 180, pSlow = ps.length ? Math.min(720, ps[Math.floor(ps.length * 0.97)] + 30) : 480;
  return {X, x: v => G.L + (v - x0) / (x1 - x0 || 1) * (G.W - G.L - G.R), yh: v => G.T + (1 - (v - hMin) / (hMax - hMin)) * (G.H - G.T - G.B), yp: v => G.T + (clamp(v, pFast, pSlow) - pFast) / (pSlow - pFast) * (G.H - G.T - G.B), hMin, hMax, pFast, pSlow, x0, x1};
}
function actSvg(A, ax) {
  const G = ACTG, s = actScale(A, ax), base = G.H - G.B;
  let hp = '', pp = '', first = true;
  A.t.forEach((_, i) => { if (A.h[i]) hp += (hp ? 'L' : `M${s.x(s.X[i]).toFixed(1)},${base}L`) + s.x(s.X[i]).toFixed(1) + ',' + s.yh(A.h[i]).toFixed(1); });
  const lastH = A.h.map((v, i) => v ? i : -1).filter(i => i >= 0).pop();
  if (hp) hp += `L${s.x(s.X[lastH]).toFixed(1)},${base}Z`;
  A.t.forEach((_, i) => { const v = A.p[i] == null ? s.pSlow : A.p[i]; pp += (first ? 'M' : 'L') + s.x(s.X[i]).toFixed(1) + ',' + s.yp(v).toFixed(1); first = false; });
  const yl = [], n = 5; for (let k = 0; k <= n; k++) { const f = k / n, y = G.T + f * (base - G.T);
    yl.push(`<line x1="${G.L}" x2="${G.W - G.R}" y1="${y}" y2="${y}" stroke="var(--line)" stroke-width=".5"/><text x="${G.L - 4}" y="${y + 3}" text-anchor="end" font-size="8" fill="var(--muted)">${Math.round(s.hMax - f * (s.hMax - s.hMin))}</text><text x="${G.W - G.R + 4}" y="${y + 3}" font-size="8" fill="#5aa8ff">${fp(s.pFast + f * (s.pSlow - s.pFast))}</text>`); }
  const xl = []; for (let k = 0; k <= 4; k++) { const v = s.x0 + k / 4 * (s.x1 - s.x0); xl.push(`<text x="${s.x(v)}" y="${G.H - 6}" text-anchor="middle" font-size="8" fill="var(--muted)">${ax === 'd' ? v.toFixed(1).replace('.', ',') + ' km' : dur(v)}</text>`); }
  return `<svg viewBox="0 0 ${G.W} ${G.H}" width="100%" class="actsvg" role="img" aria-label="Battiti e passo della corsa">${yl.join('')}${xl.join('')}
    <path d="${hp}" fill="url(#hrg)" stroke="#d23a3f" stroke-width=".6"/><defs><linearGradient id="hrg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#b3262b" stop-opacity=".85"/><stop offset="1" stop-color="#6e1518" stop-opacity=".85"/></linearGradient></defs>
    <path d="${pp}" fill="none" stroke="#5aa8ff" stroke-width="1.2" stroke-linejoin="round"/>
    <g class="acur" style="display:none"><line y1="${G.T}" y2="${base}" stroke="#fff" stroke-width="1"/><circle r="3" fill="#fff" class="ch"/><circle r="3" fill="#fff" class="cp"/></g>
    <rect x="${G.L}" y="0" width="${G.W - G.L - G.R}" height="${G.H}" fill="transparent" class="ahit"/></svg>`;
}
function actChartInit(box) {
  const A = actCacheGet(box.dataset.id); if (!A) return;
  const ax = view.actx || 't', s = actScale(A, ax), svg = box.querySelector('svg'), cur = svg.querySelector('.acur'), tip = box.querySelector('.atip');
  const show = ev => {
    const rc = svg.getBoundingClientRect(), px = (ev.touches ? ev.touches[0].clientX : ev.clientX) - rc.left, vx = px / rc.width * ACTG.W;
    let bi = 0, bd = 1e9; s.X.forEach((v, i) => { const dd = Math.abs(s.x(v) - vx); if (dd < bd) { bd = dd; bi = i; } });
    const X = s.x(s.X[bi]), hv = A.h[bi], pv = A.p[bi];
    cur.style.display = ''; cur.querySelector('line').setAttribute('x1', X); cur.querySelector('line').setAttribute('x2', X);
    const ch = cur.querySelector('.ch'), cp = cur.querySelector('.cp');
    ch.setAttribute('cx', X); ch.setAttribute('cy', hv ? s.yh(hv) : -10); cp.setAttribute('cx', X); cp.setAttribute('cy', pv ? s.yp(pv) : -10);
    tip.hidden = false;
    tip.innerHTML = `<div class="small muted">${dur(A.t[bi])} · ${(A.d[bi] / 1000).toFixed(2).replace('.', ',')} km</div><div class="atr"><span><i style="background:#e0443f"></i><b>${hv || '–'}</b> bpm<small>Frequenza cardiaca</small></span><span><i style="background:#5aa8ff"></i><b>${pv && pv < 900 ? fp(pv) : '–'}</b> /km<small>Passo</small></span></div>`;
    const left = clamp(X / ACTG.W * rc.width - tip.offsetWidth / 2, 0, rc.width - tip.offsetWidth); tip.style.left = left + 'px';
    if (ev.cancelable && ev.touches) ev.preventDefault();
  };
  const hit = svg.querySelector('.ahit');
  hit.addEventListener('pointerdown', show); hit.addEventListener('pointermove', e => { if (e.buttons || e.pointerType === 'touch') show(e); });
  hit.addEventListener('touchmove', show, {passive: false}); hit.addEventListener('touchstart', show, {passive: false});
}

// Settimana: tieni premuto un giorno (o la maniglia ⠿) e trascinalo su o giù: lasciandolo su un altro giorno le sedute si invertono
function dragInit() {
  const lanes = $$('#main .lane[data-date]'); if (!lanes.length) return;
  let D = null, lp = null;
  const start = (lane, y) => {
    const rc = lane.getBoundingClientRect();
    D = {lane, y0: y, sy0: scrollY, top: rc.top, tgt: null, y};
    lane.classList.add('dragging'); document.body.classList.add('dragmode');
    if (navigator.vibrate) navigator.vibrate(15);
  };
  const move = y => {
    if (!D) return;
    D.y = y; D.lane.style.transform = `translateY(${y - D.y0 + scrollY - D.sy0}px)`;
    let tgt = null; lanes.forEach(l => { if (l === D.lane) return; const r = l.getBoundingClientRect(); const on = y > r.top && y < r.bottom; l.classList.toggle('droptgt', on); if (on) tgt = l; });
    D.tgt = tgt;
    if (y < 70 || y > innerHeight - 110) { scrollBy(0, y < 70 ? -12 : 12); D.lane.style.transform = `translateY(${y - D.y0 + scrollY - D.sy0}px)`; }
  };
  const end = () => {
    if (lp) { clearTimeout(lp.t); lp = null; }
    if (!D) return; const {lane, tgt} = D; D = null;
    document.body.classList.remove('dragmode'); lanes.forEach(l => l.classList.remove('droptgt'));
    lane.classList.remove('dragging'); lane.style.transform = '';
    if (tgt) { swapDates(lane.dataset.date, tgt.dataset.date); rerender(); }
  };
  lanes.forEach(lane => {
    const h = lane.querySelector('.draghandle');
    if (h) h.addEventListener('touchstart', e => { e.preventDefault(); start(lane, e.touches[0].clientY); }, {passive: false});
    if (h) h.addEventListener('mousedown', e => { e.preventDefault(); start(lane, e.clientY); });
    lane.addEventListener('touchstart', e => { if (D || e.target.closest('button,a,input,select')) return; const y = e.touches[0].clientY; lp = {y, t: setTimeout(() => { lp = null; start(lane, y); }, 380)}; }, {passive: true});
    lane.addEventListener('touchmove', e => { const y = e.touches[0].clientY; if (lp && Math.abs(y - lp.y) > 8) { clearTimeout(lp.t); lp = null; } if (D) { e.preventDefault(); move(y); } }, {passive: false});
    lane.addEventListener('touchend', end); lane.addEventListener('touchcancel', end);
  });
  if (dragInit.mm) { removeEventListener('mousemove', dragInit.mm); removeEventListener('mouseup', dragInit.mu); }
  dragInit.mm = e => { if (D) move(e.clientY); }; dragInit.mu = () => { if (D) end(); };
  addEventListener('mousemove', dragInit.mm); addEventListener('mouseup', dragInit.mu);
  // il contextmenu del tocco lungo su Android non deve aprirsi
  lanes.forEach(l => l.addEventListener('contextmenu', e => e.preventDefault()));
}

/* ---------------- render ---------------- */
const TABS = [['oggi', 'Oggi'], ['sett', 'Settimana'], ['dieta', '🥗 Dieta'], ['altro', 'Impostazioni']];
function render() {
  const a = document.activeElement;
  if (a && $('#main').contains(a) && /INPUT|SELECT|TEXTAREA/.test(a.tagName) && a.type !== 'file' && !render.force) { render.pending = true; return; }
  render.pending = false; render.force = false;
  $('#nav').innerHTML = TABS.map(([k, l]) => `<button data-tab="${k}" ${view.tab === k ? 'aria-current="page"' : ''}>${l}</button>`).join('');
  $('#main').innerHTML = view.detail ? vDetail(view.detail) : (({oggi: vOggi, sett: vSett, piano: vPiano, corse: vCorse, salute: vSalute, prog: vProg, altro: vAltro, dieta: vDieta})[view.tab] || vOggi)();
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) $$('#main [data-count]').forEach(cnt => { const to = +cnt.dataset.count, ms = +cnt.dataset.ms, t0 = performance.now() + 450;
    const step = now => { const f = clamp((now - t0) / (ms - 450), 0, 1); cnt.textContent = Math.round(to * f); if (f < 1 && cnt.isConnected) requestAnimationFrame(step); }; cnt.textContent = 0; requestAnimationFrame(step); });
  coachCheck();
  if (TKIND[view.detail]) trendCheck(view.detail);
  if (view.tab === 'oggi' && !view.detail && !$('.cpop')) weekCheck();
  { const t = today(), pk = plannedKcal(t); if (pk && S.intake[t] !== pk) { S.intake[t] = pk; save(); } }
  const ac = $('#actchart'); if (ac) actChartInit(ac);
  if (view.tab === 'sett' && !view.detail) dragInit();
  const pc = $('#pc'); if (pc) { const f = () => { const s = timeP(pc.value); $('#pcout').textContent = s > 0 ? `5 km ${dur(s * 5)} · 10 km ${dur(s * 10)} · mezza ${dur(s * 21.0975)}` : ''; }; pc.oninput = f; f(); }
  const fc = $('#fc'); if (fc) fc.onchange = async () => { const f = fc.files[0]; if (!f) return; const r = importCsv(await f.text());
    if (r.err) toast(r.err); else { toast(`Importate ${r.added} corse. Già presenti: ${r.dup}. Saltate: ${r.skip}.`); render.force = true; render(); } };
  const imp = $('#imp'); if (imp) imp.onchange = async () => { const f = imp.files[0]; if (!f) return;
    try { const j = JSON.parse(await f.text()); if (j.v !== 2 || !j.plan) throw 0; if (!confirm('Sostituire tutti i dati con il backup?')) return;
      localStorage.setItem(LS, JSON.stringify(j)); S = load(); toast('Backup importato'); render.force = true; render(); } catch (e) { toast('File di backup non valido'); } };
}
document.addEventListener('change', e => { const sl = e.target.closest('#main select[data-meal]'); if (!sl) return;
  S.pasti[sl.dataset.meal][sl.dataset.g] = sl.value; save(); rerender(); });
document.addEventListener('focusout', () => setTimeout(() => { if (render.pending) render(); }, 60));
function rerender() { render.force = true; render(); }

document.addEventListener('click', e => {
  const tb = e.target.closest('[data-tab]');
  if (tb) { const changed = view.tab !== tb.dataset.tab || view.detail; view.detail = null; view.tab = tb.dataset.tab; view.edit = null; view.pkind = null; if (view.tab !== 'corse') view.prefill = null; if (changed) pushNav(); rerender(); scrollTo(0, 0); return; }
  const b = e.target.closest('#main [data-act]'); if (!b) return;
  const act = b.dataset.act;
  switch (act) {
    case 'detail': if (b.dataset.k === 'pasti' && view.detail !== 'pasti') view.pkind = null; if (view.detail !== b.dataset.k) { view.detail = b.dataset.k; pushNav(); } rerender(); scrollTo(0, 0); break;
    case 'adapt': { const dc = +b.dataset.k; if (!dc || !confirm(`${dc > 0 ? 'Aggiungere' : 'Togliere'} ${Math.abs(dc)} g di carboidrati al giorno in tutti i tipi di giorno?`)) return;
      // prima fissa le calorie dei giorni passati, così lo storico non cambia
      for (let d = S.plan.start; d <= today(); d = addD(d, 1)) if (S.intake[d] == null) { const pk = plannedKcal(d); if (pk) S.intake[d] = pk; }
      S.tables.dieta.rows.forEach((r, i) => { if (i < 6) r[2] = String(Math.max(0, Math.round(numP(r[2]) + dc))); });
      S.dietAdj.push({date: today(), dc}); save(); toast('Dieta aggiornata'); rerender(); break; }
    case 'mtoggle': view.mshow = !(view.mshow || view.edit === 'pasti'); if (!view.mshow) view.edit = null; rerender(); break;
    case 'wtoggle': view.wshow = !view.wshow; rerender(); break;
    case 'ktoggle': view.kshow = !view.kshow; rerender(); break;
    case 'pkind': view.pkind = b.dataset.k; rerender(); break;
    case 'pshake': S.pasti.shake.on = !S.pasti.shake.on; save(); rerender(); break;
    case 'pshakepost': S.pasti.shakePost = S.pasti.shakePost === false; save(); rerender(); break;
    case 'pedit': view.edit = 'pasti'; rerender(); break;
    case 'padd': readPasti(); S.pasti.fixed.push({m: 'Spuntino pomeriggio', n: 'Nuovo alimento', q: '', p: 0, c: 0, f: 0}); rerender(); break;
    case 'pdel': readPasti(); S.pasti.fixed.splice(+b.dataset.i, 1); rerender(); break;
    case 'psavep': readPasti(); view.edit = null; save(); toast('Pasti salvati'); rerender(); break;
    case 'dback': if (history.state && history.state.app && history.state.n > 0) history.back(); else { view.detail = null; rerender(); scrollTo(0, 0); } break;
    case 'rdist': view.rdist = +b.dataset.k; rerender(); break;
    case 'wk': view.wk = clamp((view.wk ?? currentWeek()) + Number(b.dataset.n), 0, NW() - 1); rerender(); break;
    case 'recgo': { const date = b.dataset.date, card = b.closest('.card'), sv = k => { const x = card.querySelector(`.rcseg[data-f="${k}"] [aria-pressed="true"]`); return x ? x.dataset.v : ''; };
      const f = {st: $('#rc_st').value, hrv: $('#rc_hrv').value.trim(), rhr: $('#rc_rhr').value.trim(), sleep: $('#rc_sleep').value.trim(), heavy: sv('heavy') === '1', pain: sv('pain') === '1', alc: sv('alc') || 'no'};
      if (S.rec[date] && S.rec[date].res) { recUndo(date); if (S.rec[date].res === 'stop') delete S.skip[date]; }
      recApply(date, f); view.recEdit = null; render.force = true; rerender(); break; }
    case 'recedit': view.recEdit = b.dataset.date; rerender(); break;
    case 'recx': view.recEdit = null; rerender(); break;
    case 'recundo': { const date = b.dataset.date; recUndo(date); if (S.rec[date] && S.rec[date].res !== 'alc') { delete S.rec[date].res; view.recEdit = date; } save(); rerender(); break; }
    case 'recalc': { const date = b.dataset.date, to = b.dataset.to; recMove(date, to, 'Riposo o facile corto 4-5 km a 6:00 (alcol ieri sera)', 'alc'); save(); toast(`Seduta forte spostata a ${DAYL[wdOf(to)]} ${fmtD(to)}`); rerender(); break; }
    case 'recsave': { const g = (id, a, z) => { const v = numP($(id).value); return isFinite(v) ? clamp(v, a, z) : null; }, tm = id => { const m = $(id).value.trim().replace('.', ':').match(/^(\d{1,2}):(\d{2})$/); return m && +m[1] < 24 && +m[2] < 60 ? pad(+m[1]) + ':' + m[2] : null; };
      const C = {hrvLow: g('#cf_l', 10, 200), hrv2: g('#cf_2', 10, 200), hrvOk: g('#cf_ok', 10, 200), rhr: g('#cf_r', 30, 100), sleep: g('#cf_s', 3, 10), early: tm('#cf_e'), bed: tm('#cf_b')};
      if (Object.values(C).some(x => x == null || x === '')) { toast('Controlla i numeri e gli orari delle soglie'); break; }
      S.recCfg = C; save(); toast('Soglie salvate'); render.force = true; rerender(); break; }
    case 'done': setStatus(b.dataset.date, 'done'); break;
    case 'skip': setStatus(b.dataset.date, 'skip'); break;
    case 'log': view.prefill = {date: b.dataset.date}; view.tab = 'corse'; rerender(); setTimeout(() => $('#form')?.scrollIntoView({behavior: 'smooth'}), 50); break;
    case 'mvtomorrow': { const t = today(), n = addD(t, 1);
      if (confirm(`Scambiare oggi (${dayLabel(t)}) con domani (${dayLabel(n)})?`)) { swapDates(t, n); rerender(); } break; }
    case 'fdone': { const f = S.fdone[b.dataset.date] = S.fdone[b.dataset.date] || {}; f[b.dataset.k] = !f[b.dataset.k]; save(); rerender(); break; }
    case 'actx': view.actx = b.dataset.k; rerender(); break;
    case 'actretry': actLoad.err = null; rerender(); break;
    case 'eday': dlgDay(+b.dataset.w, +b.dataset.i); break;
    case 'eweek': dlgWeek(+b.dataset.w); break;
    case 'sync': icuSync(true); break;
    case 'sconn': icuConnect(); break;
    case 'sdisc': if (confirm('Scollegare Intervals.icu?')) icuDisconnect(); break;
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
    case 'wtoday': { const kg = numP($('#wtd').value); if (!(kg > 30 && kg < 250)) return toast('Inserisci il peso in kg, per esempio 76,5');
      S.weights = S.weights.filter(w => w.date !== today()); S.weights.push({date: today(), kg: Math.round(kg * 10) / 10}); save(); toast('Peso salvato'); rerender(); break; }
    case 'profsave': { const p = S.profile; p.name = $('#pfn').value.trim(); p.birth = $('#pfb').value; const hh = numP($('#pfh').value); p.height = hh > 100 && hh < 250 ? String(Math.round(hh)) : ''; p.sex = $('#pfs').value;
      const kg = numP($('#pfw').value); const L = lastWeight();
      if (kg > 30 && kg < 250 && (!L || Math.abs(L.kg - kg) > 0.04)) { S.weights = S.weights.filter(w => w.date !== today()); S.weights.push({date: today(), kg: Math.round(kg * 10) / 10}); }
      save(); toast('Profilo salvato'); rerender(); break; }
    case 'psave': { const p = S.profile; p.name = $('#pn').value.trim(); p.targetWeight = $('#ptw').value.trim(); p.refLabel = $('#prl').value.trim();
      const k = numP($('#prk').value), s = timeP($('#prs').value); if (k > 0) p.refKm = k; if (s > 0) p.refSec = s; p.threshold = $('#pth').value.trim();
      save(); toast('Profilo salvato'); rerender(); break; }
    case 'calsave': { const a = numP($('#cala').value), z = numP($('#calb').value), wm = numP($('#calw').value);
      S.cal = {after: a >= 0 && a <= 240 ? Math.round(a) : 45, before: z >= 0 && z <= 240 ? Math.round(z) : 45, warm: wm >= 0 && wm <= 90 ? Math.round(wm) : 30}; save(); toast('Salvato'); rerender(); break; }
    case 'calics': { const {out} = calPlan(); if (!out.length) return toast('Nessun allenamento da inserire');
      const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([calIcs(out)], {type: 'text/calendar'}));
      a.download = 'allenamenti-' + today() + '.ics'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 60000);
      toast(out.length + ' allenamenti nel file: aprilo e scegli il calendario Allenamenti'); break; }
    case 'bk23': { const raw = localStorage.getItem(BK23); if (!raw || !confirm('Tornare ai dati di prima del 23/12? Piano, tabelle e corse torneranno com\'erano allora.')) return;
      try { const j = JSON.parse(raw); j.mig = 1; localStorage.setItem(LS, JSON.stringify(j)); S = load(); toast('Dati di prima del 23/12 ripristinati'); render.force = true; rerender(); } catch (e) { toast('Copia non leggibile'); } break; }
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

/* ---------------- tasto indietro del telefono ---------------- */
// ogni pagina aperta entra nella cronologia: il tasto indietro di Android torna alla pagina prima invece di chiudere l'app
let navN = 0;
function pushNav() { navN++; history.pushState({app: 1, n: navN, tab: view.tab, d: view.detail || null}, ''); }
history.replaceState({app: 1, n: 0, tab: 'oggi', d: null}, '');
window.addEventListener('popstate', e => {
  const st = e.state && e.state.app ? e.state : {n: 0, tab: 'oggi', d: null};
  navN = st.n; view.tab = st.tab; view.detail = st.d; view.edit = null;
  const dl = $('#dlg'); if (dl && dl.open) dl.close();
  rerender(); scrollTo(0, 0);
});

/* ---------------- avvio ---------------- */
render();
if (syncOn() && Date.now() / 1000 - S.icu.lastSync > 1800) icuSync(false);
window.addEventListener('online', () => { if (syncOn()) icuSync(false); });
if ('serviceWorker' in navigator) {
  // quando arriva una versione nuova dell'app, ricarica da sola (una volta)
  const had = !!navigator.serviceWorker.controller; let reloaded = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !reloaded) { reloaded = true; location.reload(); } });
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js', {updateViaCache: 'none'}).then(r => r.update()).catch(() => {}));
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') navigator.serviceWorker.getRegistration().then(r => r && r.update()).catch(() => {}); });
}
