/* Vorankommen – Version 1
   Alles läuft im Browser. Daten liegen nur im Speicher dieses Geräts (localStorage).
   Aufbau: 1) Speicher  2) Hilfsfunktionen  3) Vorlagen  4) Bildschirme  5) Klicks */
'use strict';

/* ---------- 1) Speicher ---------- */
const KEY = 'vorankommen-v1';
let S = load();
let tab = 'heute';
let ob = { step: 0 };          // Zwischenstand der Start-Analyse
let installPrompt = null;      // Android: "App installieren"-Angebot

function load() {
  try { return JSON.parse(localStorage.getItem(KEY)); } catch { return null; }
}
function save() { localStorage.setItem(KEY, JSON.stringify(S)); }
function freshState() {
  return {
    version: 1, erstellt: today(), fertig: false, lastOpen: today(), comebacks: 0,
    geld: { netto: 0, ausgaben: 0, erspart: 0, schulden: 0, schuldenStart: 0,
            ziel: null, verlauf: [], dauerauftrag: false },
    beruf: null, gewohnheiten: [], woop: null, erinnerung: '08:00', erledigt: {}
  };
}

/* ---------- 2) Hilfsfunktionen ---------- */
const $ = (s) => document.querySelector(s);
const esc = (t) => String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const euro = (n) => new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(Math.round(n || 0));
const pct = (n) => new Intl.NumberFormat('de-DE', { maximumFractionDigits: 0 }).format(n) + ' %';
const num = (v) => { const n = parseFloat(String(v).replace(/\./g, '').replace(',', '.')); return isFinite(n) && n > 0 ? n : 0; };
function dkey(d = new Date()) { const p = (x) => String(x).padStart(2, '0'); return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`; }
function today() { return dkey(); }
function daysBetween(a, b) { return Math.round((new Date(b + 'T12:00') - new Date(a + 'T12:00')) / 86400000); }
function lastDays(n) { const out = []; for (let i = n - 1; i >= 0; i--) { const d = new Date(); d.setDate(d.getDate() - i); out.push(dkey(d)); } return out; }
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toast.t); toast.t = setTimeout(() => (t.hidden = true), 2600); }
const uid = () => Math.random().toString(36).slice(2, 9);

// Vorsichtige Finanz-Annahmen (siehe RESEARCH.md, Abschnitt 6)
const REALRENDITE = 0.03;   // 3 % pro Jahr nach Inflation – Annahme, keine Garantie
const ENTNAHME = 0.035;     // vorsichtige Entnahmerate für "ausgesorgt"
function sparbetrag() { const g = S.geld; return Math.max(0, g.netto - g.ausgaben); }
function sparquote() { const g = S.geld; return g.netto > 0 ? (sparbetrag() / g.netto) * 100 : 0; }
function hochrechnen(start, proMonat, monate, rendite) {
  let v = start; const r = Math.pow(1 + rendite, 1 / 12) - 1;
  for (let i = 0; i < monate; i++) v = v * (1 + r) + proMonat;
  return v;
}
function ausgesorgtZiel() { return (S.geld.ausgaben * 12) / ENTNAHME; }
function jahreBisAusgesorgt() {
  const ziel = ausgesorgtZiel(), p = sparbetrag(); let v = S.geld.erspart, m = 0;
  if (!ziel) return null; if (v >= ziel) return 0; if (p <= 0) return null;
  const r = Math.pow(1 + REALRENDITE, 1 / 12) - 1;
  while (v < ziel && m < 12 * 80) { v = v * (1 + r) + p; m++; }
  return m >= 12 * 80 ? null : m / 12;
}

/* ---------- 3) Vorlagen ---------- */
const BERUF = {
  gehalt: { titel: 'Mehr Gehalt', schritte: [
    'Marktgehalt recherchieren (z. B. Entgeltatlas der Arbeitsagentur)',
    '3 eigene Erfolge aus dem letzten Jahr aufschreiben',
    'Wunschbetrag festlegen und kurz begründen',
    'Termin für ein Gehaltsgespräch anfragen',
    'Gespräch führen – Wunschbetrag zuerst nennen',
    'Ergebnis notieren und nächsten Schritt planen'] },
  job: { titel: 'Besserer Job', schritte: [
    'Lebenslauf auf den neuesten Stand bringen',
    '5 passende Stellen speichern',
    'Erste Bewerbung abschicken',
    'Zwei weitere Bewerbungen abschicken',
    'Online-Profil (z. B. LinkedIn/XING) auffrischen',
    'Vorstellungsgespräch mit jemandem üben'] },
  weiterbildung: { titel: 'Weiterbildung / Prüfung schaffen', schritte: [
    'Prüfungstermin und Stoffumfang klären',
    '3 feste Lernzeiten pro Woche in den Kalender',
    'Erstes Thema durcharbeiten',
    'Eine alte Prüfung testweise lösen',
    'Schwächen notieren und gezielt üben',
    'Probeprüfung unter Zeitdruck machen'] },
  verantwortung: { titel: 'Mehr Verantwortung im Job', schritte: [
    'Mit Vorgesetzten über deine Ziele sprechen',
    'Eine Aufgabe übernehmen, die sonst liegen bleibt',
    'Ergebnis sichtbar machen (kurz berichten)',
    'Fehlende Fähigkeit benennen und 1 Kurs/Video dazu',
    'Nach 4 Wochen Feedback einholen',
    'Nächstes Ziel mit Vorgesetzten vereinbaren'] }
};
const GEWOHNHEITEN = [
  { name: 'Ausgaben kurz checken', art: 'aufbauen', wenn: 'ich abends ins Bett gehe', dann: 'schaue ich 1 Minute meine Kontoumsätze an', rueckfall: 'Vergessen? Egal. Morgen einfach wieder 1 Minute.' },
  { name: '10 Minuten lernen', art: 'aufbauen', wenn: 'ich nach der Arbeit nach Hause komme', dann: 'stelle ich einen 10-Minuten-Timer und lerne', rueckfall: 'Keine Lust? Dann nur 2 Minuten. Klein zählt.' },
  { name: 'Kurz rausgehen', art: 'aufbauen', wenn: 'ich zu Mittag gegessen habe', dann: 'gehe ich 10 Minuten spazieren', rueckfall: 'Regen oder Stress? Dann 5 Minuten am Fenster strecken.' },
  { name: 'Verzicht = Sparen', art: 'aufbauen', wenn: 'ich etwas nicht kaufe, das ich wollte', dann: 'überweise ich den Betrag aufs Sparkonto', rueckfall: 'Doch gekauft? Kein Drama – nächstes Mal zählt.' },
  { name: 'Keine Impulskäufe', art: 'abgewoehnen', wenn: 'ich spontan etwas online kaufen will', dann: 'lege ich es in den Warenkorb und warte 48 Stunden', rueckfall: 'Passiert. Kann ich es zurückschicken? Was war der Auslöser? Ab jetzt wieder 48-Stunden-Regel.' },
  { name: 'Handy nicht im Bett', art: 'abgewoehnen', wenn: 'ich ins Bett gehe', dann: 'lade ich das Handy außerhalb des Schlafzimmers', rueckfall: 'Doch gescrollt? Heute Abend Ladekabel woanders hinlegen.' },
  { name: 'Weniger Lieferdienst', art: 'abgewoehnen', wenn: 'ich abends Hunger und keine Lust habe', dann: 'koche ich etwas aus dem Vorrat (z. B. Nudeln)', rueckfall: 'Doch bestellt? Morgen 1 schnelles Vorratsessen einkaufen.' }
];
const HINDERNISSE = ['Keine Lust / bin zu faul', 'Ich vergesse es', 'Das Handy lenkt mich ab', 'Zu müde nach der Arbeit', 'Ich gebe spontan Geld aus'];

/* ---------- 4) Bildschirme ---------- */
let zuletztGezeigt = '';
function render() {
  const v = $('#view'), start = !S || !S.fertig;
  $('#tabs').hidden = start;
  if (!start) document.querySelectorAll('.tabs button').forEach((b) => b.classList.toggle('active', b.dataset.tab === tab));
  v.innerHTML = start ? viewStart() : { heute: viewHeute, gewohnheiten: viewGewohnheiten, geld: viewGeld, mehr: viewMehr }[tab]();
  const ort = start ? 'start' + ob.step : tab;            // nur bei Bildschirmwechsel nach oben scrollen
  if (ort !== zuletztGezeigt) window.scrollTo(0, 0);
  zuletztGezeigt = ort;
}
const seite = (panel, blatt) => `<section class="panel">${panel}</section><section class="blatt">${blatt}</section>`;
const datum = () => new Date().toLocaleDateString('de-DE', { weekday: 'long', day: 'numeric', month: 'long' });
const HAKEN = '<svg viewBox="0 0 24 24" fill="none" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12.5l4.5 4.5L19 7"/></svg>';

/* --- Start-Analyse (einmalig) --- */
function kopfStart(i, titel, text) {
  return `<div class="schritte-start">${Array.from({ length: 6 }, (_, k) => `<i class="${k <= i ? 'on' : ''}"></i>`).join('')}</div>
    <h1>${titel}</h1>${text ? `<p>${text}</p>` : ''}`;
}
function viewStart() {
  if (!S) S = freshState();
  const g = S.geld, st = ob.step;
  if (st === 0) return seite(kopfStart(0, 'Lass uns schauen, wo du stehst.', 'Drei Minuten, ein paar Fragen. Danach reichen 30 Sekunden am Tag.'),
    `<div class="gruppe">
      <div class="task"><div class="grow"><div class="label">Deine Daten bleiben auf diesem Handy</div><div class="sub">Kein Konto, keine Cloud, kein Tracking.</div></div></div>
      <div class="task"><div class="grow"><div class="label">Schätzen ist erlaubt</div><div class="sub">Alles lässt sich später ändern.</div></div></div>
      <div class="task"><div class="grow"><div class="label">Ehrlich gesagt</div><div class="sub">Die App macht dich nicht reich. Sie nutzt Methoden, die in Studien die Chancen erhöhen.</div></div></div>
    </div>
    <div class="aktion"><button class="btn btn-primary" data-act="ob-next">Start-Analyse beginnen</button></div>`);
  if (st === 1) return seite(kopfStart(1, 'Wo stehst du mit Geld?', 'Grob schätzen reicht. Leer lassen heißt 0.'),
    `<div class="card">${field('netto', 'Netto-Einkommen pro Monat (€)', g.netto)}
    ${field('ausgaben', 'Ausgaben pro Monat, alles zusammen (€)', g.ausgaben)}
    ${field('erspart', 'Erspartes heute (€)', g.erspart)}
    ${field('schulden', 'Schulden ohne Immobilienkredit (€)', g.schulden)}</div>
    <div class="aktion"><button class="btn btn-primary" data-act="ob-geld">Weiter</button></div>`);
  if (st === 2) {
    const ng = g.ausgaben * 3, z = S.geld.ziel || {};
    return seite(kopfStart(2, 'Was ist dein Geld-Ziel?', 'Ein Ziel. Die App rechnet es auf Monat, Woche und Tag herunter.'),
    `<div class="chips">
      ${g.ausgaben ? chip('ziel', 'notgroschen', `Notgroschen: ${euro(ng)}`, z.typ) : ''}
      ${g.schulden ? chip('ziel', 'schulden', `Schulden tilgen: ${euro(g.schulden)}`, z.typ) : ''}
      ${chip('ziel', 'sparziel', 'Eigenes Sparziel', z.typ)}
    </div>
    ${z.typ === 'sparziel' ? `<div class="card">${field('zielBetrag', 'Wie viel willst du ansparen? (€)', z.betrag || '')}${field('zielName', 'Wofür? (optional)', z.name || '', 'text')}</div>` : ''}
    ${z.typ ? `<h2>Bis wann?</h2><div class="chips">${[6, 12, 24, 36].map((m) => chip('monate', m, m + ' Monate', z.monate)).join('')}</div>${zielZerlegung()}` : ''}
    <div class="aktion"><button class="btn btn-primary" data-act="ob-ziel" ${z.typ && z.monate ? '' : 'disabled'}>Weiter</button></div>`);
  }
  if (st === 3) return seite(kopfStart(3, 'Was willst du im Beruf erreichen?', 'Du bekommst jede Woche genau einen kleinen Schritt.'),
    `<div class="wahl">${Object.entries(BERUF).map(([k, b]) => `<button class="btn btn-ghost" data-act="ob-beruf" data-k="${k}">${esc(b.titel)}</button>`).join('')}</div>
    <div class="aktion"><button class="btn-link" data-act="ob-beruf" data-k="">Später, gerade kein Beruf-Ziel</button></div>`);
  if (st === 4) {
    const sel = ob.gw || [];
    const liste = (art) => GEWOHNHEITEN.map((h, i) => h.art === art ? chip('gw', i, h.name, sel.includes(i) ? i : -1) : '').join('');
    return seite(kopfStart(4, 'Welche Gewohnheit zuerst?', 'Eine reicht, höchstens zwei. Jede hat schon einen Wenn-dann-Plan.'),
    `<h2>Aufbauen</h2><div class="chips">${liste('aufbauen')}</div>
    <h2>Abgewöhnen</h2><div class="chips">${liste('abgewoehnen')}</div>
    ${sel.length ? `<h2>Dein Plan</h2><div class="gruppe">${sel.map((i) => `<div class="task"><div class="grow"><div class="label">${esc(GEWOHNHEITEN[i].name)}</div><div class="sub">Wenn ${esc(GEWOHNHEITEN[i].wenn)}, dann ${esc(GEWOHNHEITEN[i].dann)}.</div></div></div>`).join('')}</div>` : ''}
    <div class="aktion"><button class="btn btn-primary" data-act="ob-gw">Weiter</button></div>`);
  }
  const w = ob.woop || {};
  return seite(kopfStart(5, 'Was könnte dich bremsen?', 'Wer sein Hindernis kennt und einen Plan dafür hat, kommt weiter als jemand, der nur vom Erfolg träumt.'),
    `<div class="card"><div class="sub muted small">Dein Wunsch</div><h3>${esc(zielText())}</h3>
    ${field('ergebnis', 'Was wäre das Schönste daran?', w.ergebnis || '', 'text', 'z. B. Ruhe, wenn die Waschmaschine kaputtgeht')}</div>
    <h2>Was hält dich am ehesten ab?</h2>
    <div class="chips">${HINDERNISSE.map((h) => chip('hindernis', h, h, w.hindernis)).join('')}</div>
    ${w.hindernis ? `<div class="card warm">${field('plan', 'Dein Wenn-dann-Plan', w.plan || planFuer(w.hindernis), 'text')}</div>` : ''}
    <div class="aktion"><button class="btn btn-primary" data-act="ob-fertig" ${w.hindernis ? '' : 'disabled'}>Fertig, los geht's</button></div>`);
}
function planFuer(h) {
  return {
    'Keine Lust / bin zu faul': 'Wenn ich keine Lust habe, dann mache ich nur den kleinsten Schritt – 1 Tipp in der App.',
    'Ich vergesse es': 'Wenn ich morgens das Handy entsperre, dann öffne ich zuerst kurz Vorankommen.',
    'Das Handy lenkt mich ab': 'Wenn ich Social Media öffnen will, dann hake ich vorher kurz meine Aufgabe ab.',
    'Zu müde nach der Arbeit': 'Wenn ich müde bin, dann mache ich die 2-Minuten-Version.',
    'Ich gebe spontan Geld aus': 'Wenn ich spontan etwas kaufen will, dann warte ich 48 Stunden.'
  }[h] || '';
}
function field(name, label, val, type = 'number', ph = '') {
  const im = type === 'number' ? 'inputmode="decimal"' : '';
  return `<label class="field">${label ? `<span>${label}</span>` : ''}<input name="${name}" type="${type === 'number' ? 'text' : type}" ${im} value="${val ? esc(val) : ''}" placeholder="${esc(ph || (type === 'number' ? '0' : ''))}"></label>`;
}
function chip(group, value, label, current) {
  return `<button class="chip ${String(current) === String(value) ? 'on' : ''}" data-act="chip" data-g="${group}" data-v="${esc(value)}">${esc(label)}</button>`;
}
const val = (n) => { const el = document.querySelector(`[name="${n}"]`); return el ? el.value.trim() : ''; };

/* --- Geld-Ziel und Zerlegung in Monat/Woche/Tag --- */
function zielText() {
  const z = S.geld.ziel; if (!z) return 'Vorankommen';
  if (z.typ === 'notgroschen') return `Notgroschen von ${euro(z.betrag)} aufbauen`;
  if (z.typ === 'schulden') return `Schulden von ${euro(z.betrag)} loswerden`;
  return `${euro(z.betrag)} ansparen${z.name ? ' für ' + z.name : ''}`;
}
function zielStand() {
  const z = S.geld.ziel, g = S.geld; if (!z) return { erreicht: 0, rest: 0, anteil: 0 };
  const erreicht = z.typ === 'schulden' ? Math.max(0, g.schuldenStart - g.schulden) : Math.min(g.erspart, z.betrag);
  const rest = Math.max(0, z.betrag - erreicht);
  return { erreicht, rest, anteil: z.betrag ? Math.min(1, erreicht / z.betrag) : 0 };
}
function zielZerlegung() {
  const z = S.geld.ziel; if (!z || !z.monate || !z.betrag) return '';
  const vergangen = Math.max(0, Math.floor(daysBetween(z.start || today(), today()) / 30.44));
  const monateRest = Math.max(1, z.monate - vergangen), rest = zielStand().rest;
  if (rest <= 0) return `<div class="card warm"><h3>Ziel erreicht.</h3><p>Zeit für das nächste.</p></div>`;
  const m = rest / monateRest, machbar = sparbetrag();
  return `<div class="card warm"><h3>So viel brauchst du dafür</h3>
    <div class="grid3"><div><strong>${euro(m)}</strong>pro Monat</div><div><strong>${euro(m * 12 / 52)}</strong>pro Woche</div><div><strong>${euro(m * 12 / 365)}</strong>pro Tag</div></div>
    ${machbar && m > machbar ? `<p class="small">Das ist mehr als dein Spielraum von ${euro(machbar)} im Monat. Wähl mehr Zeit oder senk eine Ausgabe.</p>` : ''}</div>`;
}

/* --- Heute --- */
function aufgabenHeute() {
  const t = today(), list = [];
  if (S.geld.ziel && !S.geld.verlauf.some((e) => e.datum.slice(0, 7) === t.slice(0, 7)))
    list.push({ id: 'geld', label: 'Monats-Check: Kontostand eintragen', sub: 'Eine Zahl, 10 Sekunden', done: false, geld: true });
  const b = S.beruf;
  if (b) {
    // Ein Beruf-Schritt pro Woche: nach dem Abhaken bleibt er 7 Tage als erledigt stehen
    const dieseWoche = b.fertigAm && daysBetween(b.fertigAm, t) < 7;
    if (dieseWoche) list.push({ id: 'beruf', label: b.schritte[b.aktuell - 1], sub: 'Wochenschritt geschafft. Nochmal tippen macht es rückgängig.', done: true });
    else if (b.aktuell < b.schritte.length) list.push({ id: 'beruf', label: b.schritte[b.aktuell], sub: `Beruf, Schritt ${b.aktuell + 1} von ${b.schritte.length} – diese Woche`, done: false });
  }
  S.gewohnheiten.forEach((h) => list.push({ id: 'h:' + h.id, label: h.art === 'abgewoehnen' && h.log[t] !== 's' ? `Heute geschafft: ${h.name}` : h.name, sub: `Wenn ${h.wenn} …`, done: h.log[t] === 'd', slip: h.log[t] === 's', h }));
  return list;
}
function tagesring(alle) {
  // Erledigte zuerst, damit sich der Ring von oben im Uhrzeigersinn füllt
  const rang = (a) => (a.done ? 0 : a.slip ? 1 : 2), list = [...alle].sort((a, b) => rang(a) - rang(b));
  const n = Math.max(1, list.length), r = 60, C = 2 * Math.PI * r, teil = C / n;
  const luecke = n > 1 ? 30 : 0, seg = teil - luecke;
  const kreise = Array.from({ length: n }, (_, i) => {
    const a = list[i], cls = a ? (a.done ? 'd' : a.slip ? 's' : '') : '';
    return `<circle cx="74" cy="74" r="${r}" class="${cls}" stroke-dasharray="${seg.toFixed(2)} ${(C - seg).toFixed(2)}" stroke-dashoffset="${(-(i * teil + luecke / 2)).toFixed(2)}"/>`;
  }).join('');
  const erledigt = list.filter((a) => a.done).length;
  return `<div class="ring" role="img" aria-label="${erledigt} von ${list.length} erledigt"><svg viewBox="0 0 148 148">${kreise}</svg>
    <div class="mitte"><b>${erledigt}/${list.length}</b><span>erledigt</span></div></div>`;
}
function viewHeute() {
  const list = aufgabenHeute(), offen = list.filter((a) => !a.done && !a.slip).length;
  const sortiert = [...list].sort((a, b) => (a.done || a.slip) - (b.done || b.slip));
  const zeigen = sortiert.slice(0, 3), mehr = sortiert.slice(3);
  const titel = !list.length ? 'Leg los mit einer Gewohnheit.' : !offen ? 'Für heute erledigt.' : offen === list.length ? '30 Sekunden für heute.' : `Noch ${offen} offen.`;
  const panel = `<p class="datum">${datum()}</p>
    <div class="ringzeile">${tagesring(list)}<div class="ringtext"><h1>${titel}</h1>
    ${S._comeback ? `<p>Schön, dass du wieder da bist. Zurückkommen zählt mehr als nie fehlen.</p><span class="badge">Comeback Nr. ${S.comebacks}</span>` : ''}</div></div>`;
  let blatt = '';
  if (installPrompt) blatt += `<div class="aktion" style="margin:0 0 12px"><button class="btn btn-ghost" data-act="install">Als App installieren</button></div>`;
  const geld = zeigen.find((a) => a.geld);
  if (geld) blatt += geldCheck(geld);
  const zeilen = zeigen.filter((a) => !a.geld);
  if (zeilen.length) blatt += `<div class="gruppe">${zeilen.map(taskZeile).join('')}</div>`;
  if (!list.length) blatt += `<div class="card"><p>Noch keine Aufgaben. Unter Gewohnheiten legst du mit einem Tipp eine an.</p><button class="btn btn-primary aktion" data-act="tab" data-tab="gewohnheiten">Gewohnheit wählen</button></div>`;
  if (mehr.length) blatt += `<details class="gruppe"><summary>${mehr.length} weitere</summary>${mehr.map((a) => a.geld ? geldCheck(a) : taskZeile(a)).join('')}</details>`;
  if (S.woop && S.woop.plan) blatt += `<h2>Wenn es hakt</h2><div class="card"><p>${esc(S.woop.plan)}</p></div>`;
  if (S.geld.ziel) {
    const zs = zielStand();
    blatt += `<h2>Dein Geld-Ziel</h2><div class="card" data-act="tab" data-tab="geld" role="button"><div class="row"><div class="grow"><div class="label" style="font-weight:650">${esc(zielText())}</div>
      <div class="bar"><i style="width:${(zs.anteil * 100).toFixed(1)}%"></i></div><span class="muted small">${pct(zs.anteil * 100)} geschafft</span></div></div></div>`;
  }
  blatt += tipCard(tippDesTages());
  return seite(panel, blatt);
}
function geldCheck(a) {
  return `<div class="card warm"><h3>${esc(a.label)}</h3><p class="small">${esc(a.sub)}. Sichtbarer Fortschritt motiviert.</p>
    ${field('monatErspart', 'Erspartes insgesamt (€)', '', 'number', 'letztes Mal ' + euro(S.geld.erspart))}
    ${S.geld.schuldenStart ? field('monatSchulden', 'Schulden noch (€)', '', 'number', 'letztes Mal ' + euro(S.geld.schulden)) : ''}
    <button class="btn btn-primary" data-act="monat">Kontostand speichern</button></div>`;
}
function taskZeile(a) {
  const cls = a.done ? 'done' : '';
  return `<div class="task ${cls} ${a.slip ? 'slip' : ''}">
    <button class="check ${cls}" data-act="tick" data-id="${a.id}" aria-label="${a.done ? 'Rückgängig' : 'Abhaken'}">${HAKEN}</button>
    <div class="grow"><div class="label">${esc(a.label)}</div><div class="sub">${esc(a.sub)}</div>
    ${a.slip ? `<div class="hinweis"><b>Ausrutscher, kein Rückfall.</b> ${esc(a.h.rueckfall)}</div>` : ''}
    ${a.h && a.h.art === 'abgewoehnen' && !a.done && !a.slip ? `<button class="btn-link" style="padding:0;min-height:36px" data-act="slip" data-id="${a.h.id}">Ausrutscher melden</button>` : ''}</div>
  </div>`;
}
function tippDesTages() {
  const t = today(), n = Math.floor(new Date(t + 'T12:00') / 86400000);
  const slip = S.gewohnheiten.some((h) => h.log[t] === 's');
  const tag = slip ? 'ausrutscher' : S._comeback ? 'comeback' : new Date().getDay() === 1 ? 'montag' : n % 3 === 0 ? 'geld' : 'allgemein';
  const pool = window.TIPS.filter((x) => x.tag === tag);
  return pool[n % pool.length];
}
function tipCard(tp) { return tp ? `<h2>Aus der Forschung</h2><div class="card tip"><p>${esc(tp.text)}</p><div class="src">Quelle: ${esc(tp.src)}</div></div>` : ''; }

/* --- Gewohnheiten --- */
function viewGewohnheiten() {
  const tage = lastDays(30), heute = today();
  const geschafft = S.gewohnheiten.filter((h) => h.log[heute] === 'd').length;
  const panel = `<h1>Gewohnheiten</h1><p>${S.gewohnheiten.length} von 3 Plätzen belegt${S.gewohnheiten.length ? `, heute ${geschafft} geschafft` : ''}. Weniger ist leichter.</p>`;
  let blatt = S.gewohnheiten.map((h) => {
    const seit = Math.min(30, daysBetween(h.start, heute) + 1);
    const n = tage.slice(-seit).filter((d) => h.log[d] === 'd').length;
    return `<div class="card"><div class="muted small">${h.art === 'abgewoehnen' ? 'Abgewöhnen' : 'Aufbauen'}</div><h3>${esc(h.name)}</h3>
      <p class="small"><b>Wenn</b> ${esc(h.wenn)}, <b>dann</b> ${esc(h.dann)}.</p>
      <div class="dots">${tage.map((d) => `<i class="${h.log[d] === 'd' ? 'd' : h.log[d] === 's' ? 's' : ''}" title="${d}"></i>`).join('')}</div>
      <p class="small"><b>${n} von ${seit} Tagen.</b> <span class="muted">Einzelne Lücken sind normal und kein Grund, neu anzufangen.</span></p>
      <details><summary>Bearbeiten</summary>
        <div data-hid="${h.id}">${field('h_name', 'Name', h.name, 'text')}${field('h_wenn', 'Wenn …', h.wenn, 'text')}${field('h_dann', 'dann …', h.dann, 'text')}${field('h_rueck', 'Was tust du nach einem Ausrutscher?', h.rueckfall, 'text')}
        <div class="stack"><button class="btn btn-primary" data-act="h-save" data-id="${h.id}">Änderungen speichern</button>
        <button class="btn-link" data-act="h-del" data-id="${h.id}">Gewohnheit löschen</button></div></div>
      </details></div>`;
  }).join('');
  if (S.gewohnheiten.length < 3) {
    const frei = GEWOHNHEITEN.map((g, i) => ({ g, i })).filter(({ g }) => !S.gewohnheiten.some((h) => h.name === g.name));
    blatt += `<h2>Neue Gewohnheit hinzufügen</h2><div class="chips">${frei.map(({ g, i }) => `<button class="chip" data-act="h-add" data-i="${i}">${esc(g.name)}</button>`).join('')}
      <button class="chip" data-act="h-add" data-i="-1">Eigene anlegen</button></div>`;
  }
  blatt += tipCard(window.TIPS[5]);
  return seite(panel, blatt);
}

/* --- Geld --- */
function viewGeld() {
  const g = S.geld, sb = sparbetrag(), zs = zielStand(), ag = ausgesorgtZiel(), jahre = jahreBisAusgesorgt();
  const ng = g.ausgaben * 3;
  const stufen = [
    ['Notgroschen: 3 Monatsausgaben', g.erspart >= ng && ng > 0],
    ['Schuldenfrei, ohne Immobilie', g.schulden <= 0],
    ['Eine Jahresausgabe als Vermögen', g.erspart >= g.ausgaben * 12 && g.ausgaben > 0],
    ['Ausgesorgt (Schätzung)', ag > 0 && g.erspart >= ag]];
  const cur = stufen.findIndex((s) => !s[1]);
  const panel = g.ziel
    ? `<p class="datum">${esc(zielText())}</p><div class="zahl">${euro(zs.erreicht)} <small>von ${euro(g.ziel.betrag)}</small></div>
       <div class="meter"><i style="width:${(zs.anteil * 100).toFixed(1)}%"></i></div><p>Noch ${euro(zs.rest)}. Schätzungen, keine Anlageberatung.</p>`
    : `<p class="datum">Sparquote</p><div class="zahl">${pct(sparquote())}</div><p>Schätzungen, keine Anlageberatung.</p>`;
  let blatt = `<div class="card"><div class="row"><div class="grow"><h3>Sparquote ${pct(sparquote())}</h3>
    <p class="small muted">${sb > 0 ? `Du kannst ca. ${euro(sb)} im Monat zur Seite legen.` : 'Gerade bleibt nichts übrig. Erster Schritt: eine Ausgabe finden, die du nicht vermisst.'}</p></div></div></div>`;
  if (g.ziel) blatt += zielZerlegung();
  blatt += `<h2>Deine Stufen</h2><div class="card weg">${stufen.map((s, i) => `<div class="stufe ${s[1] ? 'ok' : i === cur ? 'cur' : ''}"><b>${s[1] ? '✓' : i + 1}</b><span>${s[0]}</span></div>`).join('')}</div>`;
  if (!g.dauerauftrag) blatt += `<h2>Der stärkste Hebel</h2><div class="card warm"><h3>Sparen automatisch laufen lassen</h3>
    <p class="small">Ein Dauerauftrag direkt nach dem Gehalt${sb > 0 ? `, z. B. ${euro(Math.max(25, Math.round(sb * 0.5 / 5) * 5))}` : ''}. Was automatisch läuft, klappt auch an faulen Tagen.</p>
    <ol class="steps"><li>Banking-App öffnen, „Dauerauftrag“ wählen.</li><li>Empfänger: dein Tagesgeld- oder Sparkonto. Datum: 1–2 Tage nach dem Gehalt.</li><li>Monatlich, ohne Enddatum. Fertig.</li></ol>
    <button class="btn btn-primary" data-act="dauerauftrag">Dauerauftrag ist eingerichtet</button></div>`;
  else blatt += `<div class="card small">Dauerauftrag läuft. Bei der nächsten Gehaltserhöhung den Sparbetrag direkt mit erhöhen.</div>`;
  blatt += `<h2>In 1, 5 und 10 Jahren</h2><div class="card"><p class="small muted">Bei ${euro(sb)} im Monat. Obere Zahl ohne Zinsen, untere mit angenommenen 3 % Rendite nach Inflation – nicht garantiert.</p>
    <div class="grid3">${[1, 5, 10].map((j) => `<div>${j} ${j === 1 ? 'Jahr' : 'Jahre'}<strong>${euro(hochrechnen(g.erspart, sb, j * 12, 0))}</strong>${euro(hochrechnen(g.erspart, sb, j * 12, REALRENDITE))}</div>`).join('')}</div></div>`;
  blatt += `<h2>Wann wäre ich ausgesorgt?</h2><div class="card">${ag ? `<h3>ca. ${euro(ag)}</h3><p class="small">Jahresausgaben geteilt durch 3,5 %. ${jahre === 0 ? 'Rechnerisch schon erreicht.' : jahre ? `Mit deinem jetzigen Sparbetrag in ca. <b>${Math.ceil(jahre)} Jahren</b>.` : 'Mit dem jetzigen Sparbetrag nicht absehbar. Jeder Euro mehr im Monat verkürzt das.'}</p>
    <p class="small muted">Nur eine Faustregel aus US-Daten. Steuern, Rente und Krisen sind nicht eingerechnet.</p>` : '<p>Trag deine monatlichen Ausgaben ein, dann rechnet die App es aus.</p>'}</div>`;
  if (g.verlauf.length) {
    const max = Math.max(...g.verlauf.map((x) => x.erspart), 1);
    blatt += `<h2>Verlauf</h2><div class="card">${g.verlauf.slice(-12).map((e) => `<div class="row small"><span style="width:54px" class="muted">${e.datum.slice(5, 7)}/${e.datum.slice(2, 4)}</span><div class="grow bar"><i style="width:${(e.erspart / max * 100).toFixed(1)}%"></i></div><span style="width:80px;text-align:right">${euro(e.erspart)}</span></div>`).join('')}</div>`;
  }
  blatt += `<h2>Anpassen</h2><details class="gruppe"><summary>Zahlen ändern</summary><div>
    ${field('netto', 'Netto pro Monat (€)', g.netto)}${field('ausgaben', 'Ausgaben pro Monat (€)', g.ausgaben)}${field('erspart', 'Erspartes heute (€)', g.erspart)}${field('schulden', 'Schulden heute (€)', g.schulden)}
    <button class="btn btn-primary" data-act="geld-save">Zahlen speichern</button></div></details>
    <details class="gruppe"><summary>Geld-Ziel ändern</summary><div><p class="small">Du wählst ein neues Geld-Ziel. Gewohnheiten und Beruf bleiben.</p>
    <button class="btn btn-ghost" data-act="ziel-neu">Neues Geld-Ziel wählen</button></div></details>`;
  blatt += tipCard(window.TIPS.filter((x) => x.tag === 'geld')[new Date().getDate() % 5]);
  return seite(panel, blatt);
}

/* --- Mehr --- */
function viewMehr() {
  const b = S.beruf;
  let blatt = `<h2>Tägliche Erinnerung</h2><div class="card"><p class="small">Eine Web-App kann sich ohne Server nicht zuverlässig selbst melden. Darum erinnert dich dein Kalender – einmal einrichten, dann täglich.</p>
    <label class="field"><span>Uhrzeit</span><input type="time" name="zeit" value="${esc(S.erinnerung)}"></label>
    <div class="stack"><button class="btn btn-primary" data-act="gcal">In Google Kalender eintragen</button>
    <button class="btn btn-ghost" data-act="ics">Kalender-Datei herunterladen</button></div>
    <p class="small muted">Noch einfacher: Leg das App-Symbol direkt neben die App, die du am häufigsten öffnest.</p></div>`;
  blatt += `<h2>Beruf-Ziel</h2><div class="card">${b ? `<h3>${esc(b.titel)}</h3><ol class="steps">${b.schritte.map((s, i) => `<li class="${i < b.aktuell ? 'ok' : i === b.aktuell ? 'cur' : ''}">${esc(s)}</li>`).join('')}</ol>
    ${b.aktuell >= b.schritte.length ? '<p><b>Alle Schritte geschafft.</b></p>' : ''}` : '<p>Noch kein Beruf-Ziel. Wähl eins:</p>'}
    <div class="chips">${Object.entries(BERUF).map(([k, x]) => chip('_beruf', k, x.titel, b && b.key).replace('data-act="chip"', 'data-act="beruf-set" data-k="' + k + '"')).join('')}</div></div>`;
  if (S.woop) blatt += `<h2>Dein Ziel-Plan</h2><div class="gruppe">
    <div class="task"><div class="grow"><div class="sub">Wunsch</div><div class="label">${esc(zielText())}</div></div></div>
    <div class="task"><div class="grow"><div class="sub">Bestes Ergebnis</div><div class="label">${esc(S.woop.ergebnis || '–')}</div></div></div>
    <div class="task"><div class="grow"><div class="sub">Hindernis</div><div class="label">${esc(S.woop.hindernis)}</div></div></div>
    <div class="task"><div class="grow"><div class="sub">Plan</div><div class="label">${esc(S.woop.plan)}</div></div></div></div>`;
  blatt += `<h2>Sicherung</h2><div class="card"><p class="small">Deine Daten liegen nur auf diesem Gerät. Speicher ab und zu eine Sicherung, sonst sind sie weg, wenn du die App oder die Browserdaten löschst.</p>
    <div class="stack"><button class="btn btn-ghost" data-act="export">Sicherung speichern</button>
    <label class="btn btn-ghost">Sicherung laden<input type="file" accept=".json,application/json" data-act="import" hidden></label></div></div>`;
  blatt += `<h2>Alle Tipps</h2><details class="gruppe"><summary>${window.TIPS.length} Tipps mit Quellen</summary><div>${window.TIPS.map((tp) => `<div class="card tip" style="margin-top:10px"><p>${esc(tp.text)}</p><div class="src">Quelle: ${esc(tp.src)}</div></div>`).join('')}</div></details>`;
  blatt += `<h2>Über die App</h2><div class="card small"><p>Jede Funktion beruht auf Studien. Keine Erfolgsgarantie, keine Anlageberatung. Daten nur auf diesem Gerät, kein Tracking.</p>
    <button class="btn-link" data-act="reset">Alle Daten löschen</button></div>`;
  return seite(`<h1>Mehr</h1><p>Erinnerung, Beruf-Ziel, Sicherung und Quellen.</p>`, blatt);
}

/* ---------- 5) Klicks ---------- */
document.addEventListener('click', (e) => {
  const el = e.target.closest('[data-act]'); if (!el || el.tagName === 'INPUT') return;
  const act = el.dataset.act, id = el.dataset.id;
  const t = today();
  switch (act) {
    case 'tab': tab = el.dataset.tab; render(); return;
    case 'ob-next': ob.step++; break;
    case 'ob-geld': {
      const g = S.geld; g.netto = num(val('netto')); g.ausgaben = num(val('ausgaben')); g.erspart = num(val('erspart'));
      g.schulden = num(val('schulden')); g.schuldenStart = g.schulden; ob.step++; break;
    }
    case 'chip': {
      const gr = el.dataset.g, v = el.dataset.v;
      if (gr === 'ziel') {
        const keep = S.geld.ziel && S.geld.ziel.monate;
        const betrag = v === 'notgroschen' ? S.geld.ausgaben * 3 : v === 'schulden' ? S.geld.schulden : num(val('zielBetrag'));
        S.geld.ziel = { typ: v, betrag, monate: keep || 12, start: t, name: '' };
      }
      if (gr === 'monate') { if (S.geld.ziel.typ === 'sparziel') { S.geld.ziel.betrag = num(val('zielBetrag')); S.geld.ziel.name = val('zielName'); } S.geld.ziel.monate = +v; }
      if (gr === 'gw') { const i = +v; ob.gw = ob.gw || []; ob.gw = ob.gw.includes(i) ? ob.gw.filter((x) => x !== i) : [...ob.gw, i].slice(-2); }
      if (gr === 'hindernis') { ob.woop = { ergebnis: val('ergebnis'), hindernis: v, plan: planFuer(v) }; }
      break;
    }
    case 'ob-ziel': {
      const z = S.geld.ziel;
      if (z.typ === 'sparziel') { z.betrag = num(val('zielBetrag')) || z.betrag; z.name = val('zielName') || z.name; }
      if (!z.betrag) { toast('Bitte einen Betrag eintragen.'); return; }
      if (ob.nurZiel) { S.fertig = true; ob = { step: 0 }; tab = 'geld'; toast('Neues Ziel gespeichert'); } else ob.step++;
      break;
    }
    case 'ob-beruf': { const k = el.dataset.k; S.beruf = k ? { key: k, titel: BERUF[k].titel, schritte: [...BERUF[k].schritte], aktuell: 0 } : null; ob.step++; break; }
    case 'ob-gw': { S.gewohnheiten = (ob.gw || []).map((i) => neueGewohnheit(GEWOHNHEITEN[i])); ob.step++; break; }
    case 'ob-fertig': {
      S.woop = { ...ob.woop, ergebnis: val('ergebnis'), plan: val('plan') || ob.woop.plan };
      // Erster Verlaufspunkt = heutige Zahlen, damit der Monats-Check erst nächsten Monat kommt
      S.geld.verlauf = [{ datum: t, erspart: S.geld.erspart, schulden: S.geld.schulden }];
      S.fertig = true; ob = { step: 0 }; tab = 'heute'; toast('Start-Analyse fertig 🎉'); break;
    }
    case 'tick': {
      if (id === 'beruf') {
        const b = S.beruf;
        if (b.fertigAm && daysBetween(b.fertigAm, t) < 7) { b.aktuell--; b.fertigAm = null; toast('Rückgängig gemacht'); break; }
        b.aktuell++; b.fertigAm = t;
        toast(b.aktuell < b.schritte.length ? 'Stark! Der nächste Schritt kommt nächste Woche.' : 'Beruf-Ziel komplett geschafft! 🎉'); break;
      }
      const h = S.gewohnheiten.find((x) => 'h:' + x.id === id); if (!h) return;
      if (h.log[t] === 'd' || h.log[t] === 's') delete h.log[t]; else { h.log[t] = 'd'; toast('✓ Erledigt. Genau so entstehen Gewohnheiten.'); }
      break;
    }
    case 'slip': { const h = S.gewohnheiten.find((x) => x.id === id); h.log[t] = 's'; toast('Ausrutscher notiert. Kein Rückfall – morgen geht\'s weiter.'); break; }
    case 'monat': {
      const v = num(val('monatErspart')); const s = val('monatSchulden');
      if (!v && !s) { toast('Bitte eine Zahl eintragen.'); return; }
      if (v) S.geld.erspart = v; if (s !== '') S.geld.schulden = num(s);
      S.geld.verlauf = S.geld.verlauf.filter((x) => x.datum.slice(0, 7) !== t.slice(0, 7));
      S.geld.verlauf.push({ datum: t, erspart: S.geld.erspart, schulden: S.geld.schulden }); toast('Gespeichert. Fortschritt sichtbar machen hilft!'); break;
    }
    case 'h-add': {
      const i = +el.dataset.i;
      const vorlage = i >= 0 ? GEWOHNHEITEN[i] : { name: 'Meine Gewohnheit', art: 'aufbauen', wenn: '…', dann: '…', rueckfall: 'Morgen einfach wieder.' };
      S.gewohnheiten.push(neueGewohnheit(vorlage)); toast(i >= 0 ? 'Hinzugefügt. Wenn-dann-Plan ist schon drin.' : 'Hinzugefügt – tippe auf „Bearbeiten“.'); break;
    }
    case 'h-save': {
      const h = S.gewohnheiten.find((x) => x.id === id), box = el.closest('[data-hid]');
      const g = (n) => box.querySelector(`[name="${n}"]`).value.trim();
      h.name = g('h_name') || h.name; h.wenn = g('h_wenn'); h.dann = g('h_dann'); h.rueckfall = g('h_rueck'); toast('Gespeichert'); break;
    }
    case 'h-del': if (!confirm('Diese Gewohnheit wirklich löschen?')) return; S.gewohnheiten = S.gewohnheiten.filter((x) => x.id !== id); break;
    case 'geld-save': {
      const g = S.geld; g.netto = num(val('netto')); g.ausgaben = num(val('ausgaben')); g.erspart = num(val('erspart'));
      const s = num(val('schulden')); if (s > g.schuldenStart) g.schuldenStart = s; g.schulden = s; toast('Gespeichert'); break;
    }
    case 'ziel-neu': S.fertig = false; ob = { step: 2, nurZiel: true }; S.geld.ziel = null; break;
    case 'dauerauftrag': S.geld.dauerauftrag = true; toast('Top! Das ist der stärkste Spar-Hebel.'); break;
    case 'beruf-set': { const k = el.dataset.k; if (S.beruf && S.beruf.key === k) return; if (S.beruf && !confirm('Beruf-Ziel wechseln? Der Fortschritt des alten Ziels geht verloren.')) return; S.beruf = { key: k, titel: BERUF[k].titel, schritte: [...BERUF[k].schritte], aktuell: 0 }; toast('Beruf-Ziel gesetzt'); break; }
    case 'gcal': S.erinnerung = val('zeit') || '08:00'; save(); window.open(googleKalender(), '_blank'); return;
    case 'ics': S.erinnerung = val('zeit') || '08:00'; save(); download('vorankommen-erinnerung.ics', icsDatei(), 'text/calendar'); return;
    case 'export': download(`vorankommen-sicherung-${t}.json`, JSON.stringify(S, null, 2), 'application/json'); toast('Sicherung gespeichert (Downloads)'); return;
    case 'install': installPrompt.prompt(); installPrompt.userChoice.finally(() => { installPrompt = null; render(); }); return;
    case 'reset': if (!confirm('Wirklich ALLE Daten auf diesem Gerät löschen? Das kann man nicht rückgängig machen.')) return; localStorage.removeItem(KEY); S = null; ob = { step: 0 }; break;
    default: return;
  }
  save(); render();
});

function neueGewohnheit(v) { return { id: uid(), name: v.name, art: v.art, wenn: v.wenn, dann: v.dann, rueckfall: v.rueckfall, start: today(), log: {} }; }

document.addEventListener('change', (e) => {
  if (e.target.dataset.act !== 'import') return;
  const f = e.target.files[0]; if (!f) return;
  f.text().then((txt) => {
    const data = JSON.parse(txt);
    if (!data || data.version !== 1 || !data.geld) throw new Error('keine Sicherung');
    if (!confirm('Sicherung laden? Die aktuellen Daten werden ersetzt.')) return;
    S = data; save(); toast('Sicherung geladen'); render();
  }).catch(() => toast('Diese Datei ist keine gültige Sicherung.'));
});

document.querySelectorAll('.tabs button').forEach((b) => b.addEventListener('click', () => { tab = b.dataset.tab; render(); }));

/* Kalender-Erinnerung (läuft komplett über deinen eigenen Kalender) */
function startZeit() {
  const [h, m] = (S.erinnerung || '08:00').split(':').map(Number), d = new Date(); d.setDate(d.getDate() + 1); d.setHours(h, m, 0, 0); return d;
}
function icsStamp(d) { return dkey(d).replace(/-/g, '') + 'T' + String(d.getHours()).padStart(2, '0') + String(d.getMinutes()).padStart(2, '0') + '00'; }
function googleKalender() {
  const s = startZeit(), e = new Date(s.getTime() + 5 * 60000), tz = Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Berlin';
  const p = new URLSearchParams({ action: 'TEMPLATE', text: 'Vorankommen – 30 Sekunden', details: 'Kurz die App öffnen und abhaken. Kleiner Schritt reicht.', dates: `${icsStamp(s)}/${icsStamp(e)}`, recur: 'RRULE:FREQ=DAILY', ctz: tz });
  return 'https://calendar.google.com/calendar/render?' + p.toString();
}
function icsDatei() {
  const s = startZeit(), now = new Date().toISOString().replace(/[-:]/g, '').slice(0, 15) + 'Z';
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Vorankommen//DE', 'BEGIN:VEVENT', `UID:${uid()}@vorankommen`, `DTSTAMP:${now}`,
    `DTSTART:${icsStamp(s)}`, 'DURATION:PT5M', 'RRULE:FREQ=DAILY', 'SUMMARY:Vorankommen – 30 Sekunden', 'DESCRIPTION:Kurz die App öffnen und abhaken.',
    'BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:Vorankommen', 'TRIGGER:PT0M', 'END:VALARM', 'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
}
function download(name, text, type) {
  const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([text], { type })); a.download = name;
  document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

/* Start: "Willkommen zurück" erkennen, App-Installation anbieten, Offline-Modus aktivieren */
function beimOeffnen() {
  if (!S) return;
  // App wurde mitten in "Geld-Ziel ändern" geschlossen: dort weitermachen statt ganz von vorn
  if (!S.fertig && S.woop && !ob.nurZiel) ob = { step: 2, nurZiel: true };
  if (!S.fertig) return;
  const t = today();
  if (S.lastOpen !== t) {
    S._comeback = daysBetween(S.lastOpen || t, t) >= 2;   // mindestens 1 Tag ausgelassen
    if (S._comeback) S.comebacks = (S.comebacks || 0) + 1;
    S._comebackTag = S._comeback ? t : null;
    S.lastOpen = t; save();
  } else S._comeback = S._comebackTag === t;
}
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installPrompt = e; if (S && S.fertig && tab === 'heute') render(); });
document.addEventListener('visibilitychange', () => { if (!document.hidden) { beimOeffnen(); render(); } });
if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) navigator.serviceWorker.register('sw.js');
beimOeffnen();
render();
