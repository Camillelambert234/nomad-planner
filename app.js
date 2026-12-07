'use strict';

/* ============ Constants ============ */
const STORAGE_KEY = 'nomad-planner-v1';
const COLORS = ['#0f766e', '#3a6ea5', '#8e5bbf', '#2a9d5c', '#1d8fb5', '#5a6b8c', '#4d7c0f', '#64748b']; // no orange/pink: kept for Camille/Justine
const KIND = {
  stay:   { icon: '🏠', label: 'Stay' },
  flight: { icon: '✈️', label: 'Flight' },
  trip:   { icon: '🚌', label: 'Trip' },
};
const TRIP_MODES = { bus: '🚌 Bus', car: '🚗 Car / transfer', ferry: '⛴️ Boat / ferry', train: '🚆 Train', tour: '🥾 Tour / excursion', other: '📍 Other' };
const MODE_ICON = { bus: '🚌', car: '🚗', ferry: '⛴️', train: '🚆', tour: '🥾', other: '📍' };
const STATUS = { idea: 'Idea', shortlisted: 'Shortlisted', booked: 'Booked' };
const PLATFORMS = { airbnb: 'Airbnb', booking: 'Booking.com', hostel: 'Hostel / Hostelworld', direct: 'Direct with host', other: 'Other' };
const CURRENCIES = { BRL: 'BRL (R$)', EUR: 'EUR (€)', USD: 'USD ($)' };

/* ============ Small helpers ============ */
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 10);

const toDate = s => { const [y, m, d] = s.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)); };
const toStr = d => d.toISOString().slice(0, 10);
const addDays = (s, n) => { const d = toDate(s); d.setUTCDate(d.getUTCDate() + n); return toStr(d); };
const diffDays = (a, b) => Math.round((toDate(b) - toDate(a)) / 86400000);
const fmtDate = (s, opts = { day: 'numeric', month: 'short' }) => s ? toDate(s).toLocaleDateString('en-GB', { ...opts, timeZone: 'UTC' }) : '';
const todayStr = () => { const n = new Date(); return toStr(new Date(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()))); };

const hasLoc = l => l && typeof l.lat === 'number' && typeof l.lng === 'number' && !isNaN(l.lat) && !isNaN(l.lng);
const shortLoc = l => (l && l.label ? l.label.split(',')[0].trim() : '');
function km(a, b) {
  const R = 6371, r = x => x * Math.PI / 180;
  const dLat = r(b.lat - a.lat), dLng = r(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(h));
}
const fmtKm = n => `${Math.round(n).toLocaleString('en-GB')} km`;
function money(amount, currency) {
  try { return new Intl.NumberFormat('en-GB', { style: 'currency', currency: currency || 'EUR', maximumFractionDigits: 0 }).format(amount); }
  catch { return `${Math.round(amount)} ${currency || ''}`; }
}

/* ============ Default trip ============ */
// The real Brazil 2027 trip, dates and places only. This file is public, so it
// holds no confirmation codes, prices, hosts, flight numbers or exact addresses:
// those stay in the owner's browser (import the private plan file via ⚙︎).
const SAMPLE_VERSION = 3;
// Route after Pipa (proposal, prices are estimates): Noronha → Itacaré → Rio → Lençóis Maranhenses → Amazon → Curitiba → São Paulo
const PLAN_AFTER_PIPA = [
 {
  "id": "p2-flight-nat-fen",
  "kind": "flight",
  "from": {
   "label": "Natal Airport (NAT), Brazil",
   "lat": -5.7681,
   "lng": -35.3761
  },
  "to": {
   "label": "Fernando de Noronha Airport (FEN), Brazil",
   "lat": -3.8549,
   "lng": -32.4233
  },
  "stops": [],
  "date": "2027-03-12",
  "time": "",
  "arrDate": "2027-03-12",
  "arrTime": "",
  "airline": "Azul",
  "status": "idea",
  "price": "200",
  "currency": "USD",
  "url": "https://www.google.com/travel/flights?q=Flights%20from%20NAT%20to%20FEN%20on%202027-03-12%20one%20way",
  "notes": "Option: Azul, Natal → Noronha (about 1h). Round trip usually $270–500, one way roughly $140–250. Estimate from booking sites (2025–26 prices; 2027 fares not out yet). Pipa → Natal airport is about 1h30 by road."
 },
 {
  "id": "p2-stay-noronha",
  "kind": "stay",
  "name": "Fernando de Noronha (diving)",
  "location": {
   "label": "Vila dos Remédios, Fernando de Noronha, Brazil",
   "lat": -3.84,
   "lng": -32.411
  },
  "start": "2027-03-12",
  "end": "2027-03-15",
  "status": "idea",
  "price": "701",
  "currency": "BRL",
  "notes": "Price = island fees only: environmental tax (TPA) about R$105.79/day in 2026 → ~R$317 for 3 days, + marine park pass R$384 for foreigners (R$192 for Brazilians), valid 10 days. Pay online before going. Accommodation not included."
 },
 {
  "id": "p2-trip-diving",
  "kind": "trip",
  "mode": "tour",
  "title": "Scuba diving, 2 dives",
  "from": {
   "label": "Vila dos Remédios, Fernando de Noronha, Brazil",
   "lat": -3.84,
   "lng": -32.411
  },
  "date": "2027-03-13",
  "time": "",
  "provider": "e.g. Atlantis Divers, Atalaia Noronha",
  "status": "idea",
  "price": "260",
  "currency": "USD",
  "notes": "2 boat dives (~40 min each) seen around $250–275; needs a basic diving certificate (otherwise ask for a baptism dive). Book ahead."
 },
 {
  "id": "p2-flight-fen-ios",
  "kind": "flight",
  "from": {
   "label": "Fernando de Noronha Airport (FEN), Brazil",
   "lat": -3.8549,
   "lng": -32.4233
  },
  "to": {
   "label": "Ilhéus Airport (IOS), Bahia, Brazil",
   "lat": -14.816,
   "lng": -39.0333
  },
  "stops": [],
  "date": "2027-03-15",
  "time": "",
  "arrDate": "2027-03-15",
  "arrTime": "",
  "airline": "",
  "status": "idea",
  "price": "250",
  "currency": "USD",
  "url": "https://www.google.com/travel/flights?q=Flights%20from%20FEN%20to%20IOS%20on%202027-03-15%20one%20way",
  "notes": "No direct flight: connect via Recife or Salvador (Azul). Noronha → Salvador one way seen from ~$140; total to Ilhéus maybe $200–300. Alternative: fly to Salvador and take the bus/ferry south. Estimate from booking sites (2025–26 prices; 2027 fares not out yet)."
 },
 {
  "id": "p2-trip-ios-itacare",
  "kind": "trip",
  "mode": "car",
  "title": "Transfer Ilhéus airport → Itacaré",
  "from": {
   "label": "Ilhéus Airport (IOS), Bahia, Brazil",
   "lat": -14.816,
   "lng": -39.0333
  },
  "to": {
   "label": "Itacaré, Bahia, Brazil",
   "lat": -14.2777,
   "lng": -38.9966
  },
  "date": "2027-03-15",
  "time": "",
  "provider": "",
  "status": "idea",
  "price": "275",
  "currency": "BRL",
  "notes": "~75 km, about 1h30. Taxi/private transfer R$200–350 per car. Cheaper: taxi to Ilhéus bus station + bus (about 2h), R$55–110 per person in total."
 },
 {
  "id": "p2-stay-itacare",
  "kind": "stay",
  "name": "Itacaré",
  "location": {
   "label": "Itacaré, Bahia, Brazil",
   "lat": -14.2777,
   "lng": -38.9966
  },
  "start": "2027-03-15",
  "end": "2027-03-26",
  "status": "idea",
  "notes": "Dates are a proposal (11 nights): change them as you like. No accommodation booked."
 },
 {
  "id": "p2-flight-ios-rio",
  "kind": "flight",
  "from": {
   "label": "Ilhéus Airport (IOS), Bahia, Brazil",
   "lat": -14.816,
   "lng": -39.0333
  },
  "to": {
   "label": "Rio de Janeiro Santos Dumont (SDU), Brazil",
   "lat": -22.9105,
   "lng": -43.1631
  },
  "stops": [],
  "date": "2027-03-26",
  "time": "",
  "arrDate": "2027-03-26",
  "arrTime": "",
  "airline": "",
  "status": "idea",
  "price": "85",
  "currency": "USD",
  "url": "https://www.google.com/travel/flights?q=Flights%20from%20IOS%20to%20SDU%20on%202027-03-26%20one%20way",
  "notes": "Options: Azul, GOL or LATAM, often 1 stop. Ilhéus → Rio one way seen from ~$73 (to Santos Dumont, closer to the city) up to ~$180. Estimate from booking sites (2025–26 prices; 2027 fares not out yet). Plan the transfer back from Itacaré to Ilhéus airport (same as on the way in)."
 },
 {
  "id": "p2-stay-rio",
  "kind": "stay",
  "name": "Rio de Janeiro",
  "location": {
   "label": "Rio de Janeiro, Brazil",
   "lat": -22.9068,
   "lng": -43.1729
  },
  "start": "2027-03-26",
  "end": "2027-04-09",
  "status": "idea",
  "notes": "Dates are a proposal (14 nights). No accommodation booked."
 },
 {
  "id": "p2-flight-rio-slz",
  "kind": "flight",
  "from": {
   "label": "Rio de Janeiro Galeão (GIG), Brazil",
   "lat": -22.809,
   "lng": -43.2506
  },
  "to": {
   "label": "São Luís Airport (SLZ), Maranhão, Brazil",
   "lat": -2.5854,
   "lng": -44.2341
  },
  "stops": [],
  "date": "2027-04-09",
  "time": "",
  "arrDate": "2027-04-09",
  "arrTime": "",
  "airline": "",
  "status": "idea",
  "price": "110",
  "currency": "USD",
  "url": "https://www.google.com/travel/flights?q=Flights%20from%20GIG%20to%20SLZ%20on%202027-04-09%20one%20way",
  "notes": "Direct flights only from Galeão (GIG). One way seen around $80–135. Estimate from booking sites (2025–26 prices; 2027 fares not out yet)."
 },
 {
  "id": "p2-trip-slz-barreirinhas",
  "kind": "trip",
  "mode": "bus",
  "title": "São Luís → Barreirinhas (Lençóis Maranhenses)",
  "from": {
   "label": "São Luís Airport (SLZ), Maranhão, Brazil",
   "lat": -2.5854,
   "lng": -44.2341
  },
  "to": {
   "label": "Barreirinhas, Lençóis Maranhenses, Brazil",
   "lat": -2.7569,
   "lng": -42.8236
  },
  "date": "2027-04-09",
  "time": "",
  "provider": "Shared van, or Cisne Branco bus",
  "status": "idea",
  "price": "26",
  "currency": "USD",
  "notes": "About 250 km, ~4h. Shared van with airport/hotel pickup from ~$26; bus about R$60 (departures around 6:00, 10:30, 14:30, 18:00)."
 },
 {
  "id": "p2-stay-lencois",
  "kind": "stay",
  "name": "Lençóis Maranhenses (Barreirinhas)",
  "location": {
   "label": "Barreirinhas, Lençóis Maranhenses, Brazil",
   "lat": -2.7569,
   "lng": -42.8236
  },
  "start": "2027-04-09",
  "end": "2027-04-17",
  "status": "idea",
  "notes": "I understood « Lençóis » as the Lençóis Maranhenses dunes in the north (not Lençóis in Chapada Diamantina, Bahia): to confirm. 8 nights proposed. No accommodation booked."
 },
 {
  "id": "p2-trip-barreirinhas-slz",
  "kind": "trip",
  "mode": "bus",
  "title": "Barreirinhas → São Luís airport",
  "from": {
   "label": "Barreirinhas, Lençóis Maranhenses, Brazil",
   "lat": -2.7569,
   "lng": -42.8236
  },
  "to": {
   "label": "São Luís Airport (SLZ), Maranhão, Brazil",
   "lat": -2.5854,
   "lng": -44.2341
  },
  "date": "2027-04-17",
  "time": "",
  "provider": "Shared van",
  "status": "idea",
  "price": "26",
  "currency": "USD",
  "notes": "~4h: leave early to catch the flight to Manaus."
 },
 {
  "id": "p2-flight-slz-mao",
  "kind": "flight",
  "from": {
   "label": "São Luís Airport (SLZ), Maranhão, Brazil",
   "lat": -2.5854,
   "lng": -44.2341
  },
  "to": {
   "label": "Manaus Airport (MAO), Amazonas, Brazil",
   "lat": -3.0386,
   "lng": -60.0497
  },
  "stops": [],
  "date": "2027-04-17",
  "time": "",
  "arrDate": "2027-04-17",
  "arrTime": "",
  "airline": "",
  "status": "idea",
  "price": "120",
  "currency": "USD",
  "url": "https://www.google.com/travel/flights?q=Flights%20from%20SLZ%20to%20MAO%20on%202027-04-17%20one%20way",
  "notes": "No direct flight seen: 1 stop via Belém, Brasília or Recife (Azul, LATAM, GOL). One way seen from ~$60 up to ~$165. Estimate from booking sites (2025–26 prices; 2027 fares not out yet)."
 },
 {
  "id": "p2-stay-manaus",
  "kind": "stay",
  "name": "Manaus",
  "location": {
   "label": "Manaus, Amazonas, Brazil",
   "lat": -3.119,
   "lng": -60.0217
  },
  "start": "2027-04-17",
  "end": "2027-04-18",
  "status": "idea",
  "notes": "1 night before the lodge pickup."
 },
 {
  "id": "p2-stay-amazon",
  "kind": "stay",
  "name": "Amazon jungle lodge (3 days)",
  "location": {
   "label": "Amazon jungle lodge (around Manaus, exact place depends on the lodge)",
   "lat": -3.35,
   "lng": -60.25
  },
  "start": "2027-04-18",
  "end": "2027-04-21",
  "status": "idea",
  "price": "600",
  "currency": "USD",
  "notes": "3 days / 2–3 nights from Manaus, usually with pickup, meals and excursions. Seen from ~$300 (basic) to $600–1,300 (mid-range) and more for top lodges, per person. Exact place depends on the lodge chosen."
 },
 {
  "id": "p2-stay-curitiba",
  "kind": "stay",
  "name": "Curitiba, at my brother's",
  "location": {
   "label": "Curitiba, Paraná, Brazil",
   "lat": -25.4284,
   "lng": -49.2733
  },
  "start": "2027-04-27",
  "end": "2027-04-29",
  "status": "idea",
  "notes": "2 days with your brother. The days between the Amazon (21 Apr) and Curitiba (27 Apr) are free: decide where. A flight Manaus → Curitiba (1 stop) is seen around $80–120 one way."
 },
 {
  "id": "p2-trip-cwb-sp",
  "kind": "trip",
  "mode": "bus",
  "title": "Curitiba → São Paulo",
  "from": {
   "label": "Curitiba, Paraná, Brazil",
   "lat": -25.4284,
   "lng": -49.2733
  },
  "to": {
   "label": "São Paulo, Brazil",
   "lat": -23.5505,
   "lng": -46.6333
  },
  "date": "2027-04-29",
  "time": "",
  "provider": "",
  "status": "idea",
  "notes": "About 400 km by road (bus ~6h) or a short flight. Price not checked yet."
 },
 {
  "id": "p2-stay-sp",
  "kind": "stay",
  "name": "São Paulo (last night)",
  "location": {
   "label": "São Paulo, Brazil",
   "lat": -23.5505,
   "lng": -46.6333
  },
  "start": "2027-04-29",
  "end": "2027-04-30",
  "status": "idea"
 },
 {
  "id": "p2-flight-departure",
  "kind": "flight",
  "from": {
   "label": "São Paulo Guarulhos Airport (GRU), Brazil",
   "lat": -23.4356,
   "lng": -46.4731
  },
  "to": {
   "label": "",
   "lat": null,
   "lng": null
  },
  "stops": [],
  "date": "2027-04-30",
  "time": "",
  "arrDate": "2027-04-30",
  "arrTime": "",
  "airline": "",
  "status": "idea",
  "notes": "Departure from São Paulo. Return flight not booked yet: destination to set."
 }
];

function sampleState() {
  const P = (label, lat, lng) => ({ label, lat, lng });
  const p = {
    bru: P('Brussels Airport (BRU), Belgium', 50.9010, 4.4844),
    mad: P('Madrid Barajas Airport (MAD), Spain', 40.4936, -3.5668),
    ssa: P('Salvador Airport (SSA), Salvador, Bahia, Brazil', -12.9086, -38.3225),
    rec: P('Recife Airport (REC), Recife, Pernambuco, Brazil', -8.1265, -34.9236),
    pipa: P('Praia da Pipa, Tibau do Sul, Brazil', -6.2290, -35.0560),
    salvador: P('Salvador, Bahia, Brazil', -12.9777, -38.5016),
    recife: P('Recife, Pernambuco, Brazil', -8.0476, -34.8770),
  };
  // Route: Salvador → Recife → Pipa. Salvador and Recife have no accommodation booked yet.
  const items = [
    { id: 'plan-stay-salvador', kind: 'stay', name: 'Salvador', location: p.salvador, start: '2027-01-30', end: '2027-02-06', status: 'idea', notes: 'No accommodation booked yet.' },
    { id: 'plan-stay-recife', kind: 'stay', name: 'Recife', location: p.recife, start: '2027-02-06', end: '2027-02-09', status: 'idea', notes: 'No accommodation booked yet.' },
    { id: 'gm-flight-bru-ssa', kind: 'flight', owner: 'Camille', from: p.bru, to: p.ssa, stops: [{ place: p.mad, arrDate: '2027-01-30', arrTime: '13:15', depDate: '2027-01-30', depTime: '16:40' }], date: '2027-01-30', time: '10:45', arrDate: '2027-01-30', arrTime: '21:45', status: 'booked' },
    { id: 'gm-flight-ssa-rec', kind: 'flight', owner: 'Camille, Justine', from: p.ssa, to: p.rec, stops: [], date: '2027-02-06', time: '19:35', arrDate: '2027-02-06', arrTime: '20:50', status: 'booked' },
    { id: 'gm-stay-marmore', kind: 'stay', name: 'Pipa – Casa de Marmore', location: p.pipa, start: '2027-02-09', end: '2027-03-12', status: 'booked', platform: 'airbnb' },
    { id: 'gm-stay-centro', kind: 'stay', name: 'Pipa – centro', location: p.pipa, start: '2027-02-09', end: '2027-03-12', status: 'booked', platform: 'airbnb' },
  ];
  return { title: 'Brazil 2027', start: '2027-01-30', end: '2027-04-30', sample: true, sampleVersion: SAMPLE_VERSION, planAfterPipa: true, items: [...items, ...JSON.parse(JSON.stringify(PLAN_AFTER_PIPA))] };
}
const emptyState = () => ({ title: 'Brazil 2027', start: '2027-01-30', end: '2027-04-30', sample: false, items: [] });

/* ============ State ============ */
let state = load();
function load() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) { const s = JSON.parse(raw); if (s && Array.isArray(s.items) && !(s.sample && s.sampleVersion !== SAMPLE_VERSION)) return s; }  // an untouched old example is replaced by the new default trip

  } catch { /* storage unavailable: fall back to example */ }
  return sampleState();
}
// Add the route after Pipa once to plans built on the Brazil 2027 trip (never re-added if deleted later)
if (!state.planAfterPipa && state.items.some(i => i.id === 'gm-flight-bru-ssa')) {
  const have = new Set(state.items.map(i => i.id));
  PLAN_AFTER_PIPA.forEach(i => { if (!have.has(i.id)) state.items.push(JSON.parse(JSON.stringify(i))); });
  state.planAfterPipa = true;
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* ignore */ }
}
// Who is on the booked flights (from the booking emails). Only fills an empty "Who", never overwrites.
const KNOWN_OWNERS = { 'gm-flight-bru-ssa': 'Camille', 'gm-flight-ssa-rec': 'Camille, Justine' };
state.items.forEach(i => { if (KNOWN_OWNERS[i.id] && !i.owner) i.owner = KNOWN_OWNERS[i.id]; });
function save() {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch { /* ignore */ }
  render();
}

/* ============ Derived data ============ */
// "Who": each item can belong to one or more people (comma-separated names).
const PEOPLE = { Camille: '#f97316', Justine: '#ec4899' }; // orange, pink
const OWNER_COLORS = ['#0f766e', '#6d28d9', '#1d4ed8', '#4d7c0f'];
let ownerFilter = '';
const ownersOf = i => String(i.owner || '').split(',').map(x => x.trim()).filter(Boolean);
const allOwners = () => [...new Set([...Object.keys(PEOPLE), ...state.items.flatMap(ownersOf)])];
const ownerColor = name => PEOPLE[name] || OWNER_COLORS[Math.max(0, allOwners().indexOf(name) - Object.keys(PEOPLE).length) % OWNER_COLORS.length];
// Items shown with the current filter. Items without anyone set are shared, so always shown.
const viewItems = () => ownerFilter ? state.items.filter(i => { const o = ownersOf(i); return !o.length || o.includes(ownerFilter); }) : state.items;
const shareOwner = (a, b) => { const oa = ownersOf(a), ob = ownersOf(b); return !oa.length || !ob.length || oa.some(x => ob.includes(x)); };
const whoBadges = i => ownersOf(i).map(n => `<span class="who" style="--oc:${ownerColor(n)}">${esc(n)}</span>`).join('');
const whoInitials = i => ownersOf(i).map(n => `<i class="ini" style="--oc:${ownerColor(n)}" title="${esc(n)}">${esc(n[0].toUpperCase())}</i>`).join('');
const stays = () => viewItems().filter(i => i.kind === 'stay' && i.start && i.end).sort((a, b) => a.start.localeCompare(b.start));
const itemDate = i => (i.kind === 'stay' ? i.start : i.date) || '';
function stayColor(id) {
  // A stay for one person takes that person's colour (Camille orange, Justine pink)
  const item = state.items.find(i => i.id === id), who = item ? ownersOf(item) : [];
  if (who.length === 1) return ownerColor(who[0]);
  const idx = stays().findIndex(s => s.id === id);
  return COLORS[(idx < 0 ? 0 : idx) % COLORS.length];
}
function itemIcon(i) { return i.kind === 'trip' ? (MODE_ICON[i.mode] || '📍') : KIND[i.kind].icon; }
function itemTitle(i) {
  if (i.kind === 'stay') return i.name || shortLoc(i.location) || 'Stay';
  if (i.kind === 'flight') return `${shortLoc(i.from) || '?'} → ${shortLoc(i.to) || '?'}`;
  return i.title || `${shortLoc(i.from) || '?'} → ${shortLoc(i.to) || '?'}`;
}
function nightInfo(d) {
  const stay = stays().find(s => s.start <= d && d < s.end);
  const flight = !stay && viewItems().find(i => i.kind === 'flight' && i.date === d && i.arrDate && i.arrDate > d);
  return { stay, flight };
}
function gaps() {
  const res = []; let cur = null;
  for (let d = state.start; d < state.end; d = addDays(d, 1)) {
    const n = nightInfo(d);
    if (n.stay || n.flight) continue;
    if (cur && cur.end === d) cur.end = addDays(d, 1);
    else { cur = { kind: 'gap', start: d, end: addDays(d, 1) }; res.push(cur); }
  }
  return res;
}
function overlaps() {
  const s = stays(), res = [];
  for (let i = 1; i < s.length; i++) for (let j = 0; j < i; j++) if (s[i].start < s[j].end && shareOwner(s[i], s[j])) { res.push([s[j], s[i]]); break; }
  return res;
}
function totalNights() { return Math.max(0, diffDays(state.start, state.end)); }
function coveredNights(onlyBooked = false) {
  let n = 0;
  for (let d = state.start; d < state.end; d = addDays(d, 1)) {
    const info = nightInfo(d);
    if (onlyBooked ? (info.stay && info.stay.status === 'booked') : (info.stay || info.flight)) n++;
  }
  return n;
}
function totalDistance() {
  const s = stays().filter(x => hasLoc(x.location)); let t = 0;
  for (let i = 1; i < s.length; i++) t += km(s[i - 1].location, s[i].location);
  return t;
}
function sums(filter = () => true) {
  const out = {};
  viewItems().filter(filter).forEach(i => {
    const v = parseFloat(String(i.price || '').replace(',', '.'));
    if (!isNaN(v)) out[i.currency || 'EUR'] = (out[i.currency || 'EUR'] || 0) + v;
  });
  return out;
}
const fmtSums = o => Object.keys(o).length ? Object.entries(o).map(([c, v]) => money(v, c)).join(' + ') : '—';

/* ============ Links to Airbnb / Booking ============ */
function airbnbUrl(q, ci, co) {
  const u = new URL(`https://www.airbnb.com/s/${encodeURIComponent(q || 'Brazil')}/homes`);
  if (ci) u.searchParams.set('checkin', ci);
  if (co) u.searchParams.set('checkout', co);
  u.searchParams.set('adults', '1');
  return u.toString();
}
function bookingUrl(q, ci, co) {
  const u = new URL('https://www.booking.com/searchresults.html');
  u.searchParams.set('ss', q || 'Brazil');
  if (ci) u.searchParams.set('checkin', ci);
  if (co) u.searchParams.set('checkout', co);
  u.searchParams.set('group_adults', '1');
  u.searchParams.set('no_rooms', '1');
  return u.toString();
}
const stayQuery = s => (s.location && s.location.label) || s.name || '';

/* ============ Photo albums ============ */
// Only plain web links are allowed (no "javascript:" or other schemes).
const safeUrl = u => /^https?:\/\//i.test(String(u || '').trim()) ? String(u).trim() : '';
const albumLink = (i, label = '📷 Photos') => safeUrl(i.album)
  ? `<a class="btn small" href="${esc(safeUrl(i.album))}" target="_blank" rel="noopener" onclick="event.stopPropagation()">${label} ↗</a>` : '';
function albumHost(u) {
  try { const h = new URL(u).hostname; return /photos\.app\.goo\.gl|photos\.google/.test(h) ? 'Google Photos' : /icloud/.test(h) ? 'iCloud' : h.replace(/^www\./, ''); }
  catch { return ''; }
}
// The Photos tab is added from here (not index.html) so it shows up without waiting for the page cache.
function ensurePhotosTab() {
  if ($('#tab-photos')) return;
  $('.tabs').insertAdjacentHTML('beforeend', '<button data-tab="photos">📷 Photos</button>');
  $('.panel').insertAdjacentHTML('beforeend', '<div id="tab-photos" class="tab"><div id="photos"></div></div>');
}
function renderPhotos() {
  ensurePhotosTab();
  const items = [...viewItems()].sort((a, b) => itemDate(a).localeCompare(itemDate(b)));
  const withAlbum = items.filter(i => safeUrl(i.album));
  const withoutStays = items.filter(i => !safeUrl(i.album) && i.kind === 'stay');
  const when = i => i.kind === 'stay' ? `${fmtDate(i.start)} → ${fmtDate(i.end)}` : fmtDate(i.date);
  $('#photos').innerHTML = localGalleryHtml() + `
    <div class="note">📷 Create a <b>shared album</b> in Google Photos or iCloud for each place, paste its link in the stay (or flight, trip), and it shows up here.
      Anyone you give the album link to can see the photos, and add theirs if you allow it in the album settings. The photos themselves stay in Google Photos / iCloud.</div>
    ${withAlbum.length ? `<div class="albums">${withAlbum.map(i => `
      <div class="album" style="--c:${i.kind === 'stay' ? stayColor(i.id) : '#64748b'}">
        <div class="album-cover">${itemIcon(i)}</div>
        <div class="album-body">
          <div class="tl-title">${esc(itemTitle(i))} ${whoBadges(i)}</div>
          <div class="tl-sub">${when(i)} · ${esc(albumHost(i.album))}</div>
          <div class="search-row" style="margin-top:8px">${albumLink(i, 'Open album')}<button class="btn small ghost" data-edit="${i.id}">Edit</button></div>
        </div>
      </div>`).join('')}</div>` : '<p class="muted">No albums yet.</p>'}
    ${withoutStays.length ? `<h3 class="section-title">Places without an album yet</h3>
      ${withoutStays.map(s => `<div class="todo"><div><b>${esc(itemTitle(s))}</b> <span class="muted">· ${when(s)}</span> ${whoBadges(s)}</div>
        <button class="btn small" data-edit="${s.id}">＋ Add album link</button></div>`).join('')}` : ''}`;
}

/* ============ Rendering ============ */
function render() {
  renderHeader();
  renderBanner();
  renderOwnerBar();
  renderStats();
  renderTimeline();
  renderCalendar();
  renderBookings();
  renderPhotos();
  if (map || activeTab === 'map') renderMap(false);
}

function renderHeader() {
  $('#tripTitle').textContent = state.title || 'Nomad Planner';
  $('#tripDates').textContent = `${fmtDate(state.start, { day: 'numeric', month: 'long', year: 'numeric' })} → ${fmtDate(state.end, { day: 'numeric', month: 'long', year: 'numeric' })} · ${totalNights()} nights`;
  document.title = `${state.title || 'Nomad Planner'} · Nomad Planner`;
}

function renderBanner() {
  $('#banner').innerHTML = state.sample ? `
    <div class="banner">
      <span>🇧🇷 This is the <b>Brazil 2027 trip</b>, dates and places only. Booking details stay private: import your plan file with ⚙︎ to see them.</span>
      <span class="spacer"></span>
      <button class="btn small" data-action="keep-sample">OK, hide this</button>
      <button class="btn small" data-action="start-empty">Start empty</button>
    </div>` : '';
}

function renderOwnerBar() {
  const owners = allOwners();
  if (ownerFilter && !owners.includes(ownerFilter)) ownerFilter = '';
  $('#ownerBar').innerHTML = owners.length ? `
    <span class="muted">👥 Show:</span>
    <button class="chip ${ownerFilter ? '' : 'on'}" data-owner="">Everyone</button>
    ${owners.map(n => `<button class="chip ${ownerFilter === n ? 'on' : ''}" data-owner="${esc(n)}" style="--oc:${ownerColor(n)}"><i class="dot"></i>${esc(n)}</button>`).join('')}
    ${ownerFilter ? `<span class="muted" style="font-size:12px">Items with no one set are shown for everyone.</span>` : ''}` : '';
}

function renderStats() {
  const total = totalNights(), covered = coveredNights(), booked = coveredNights(true);
  const g = gaps();
  const gapNights = g.reduce((n, x) => n + diffDays(x.start, x.end), 0);
  $('#stats').innerHTML = `
    <div class="stat"><div class="v">${stays().length}</div><div class="l">places</div></div>
    <div class="stat"><div class="v">${covered}/${total}</div><div class="l">nights planned</div></div>
    <div class="stat"><div class="v">${booked}</div><div class="l">nights booked</div></div>
    <div class="stat ${gapNights ? 'warn' : ''}"><div class="v">${gapNights}</div><div class="l">nights with no place to sleep</div></div>
    <div class="stat"><div class="v">${fmtKm(totalDistance())}</div><div class="l">between places (straight line)</div></div>
    <div class="stat"><div class="v" style="font-size:16px">${fmtSums(sums())}</div><div class="l">estimated budget</div></div>`;
}

function timelineEntries() {
  const entries = [...viewItems(), ...gaps()];
  return entries.sort((a, b) =>
    (itemDate(a) || a.start || '9999').localeCompare(itemDate(b) || b.start || '9999') ||
    ((a.kind === 'stay' || a.kind === 'gap') - (b.kind === 'stay' || b.kind === 'gap')) ||
    (a.time || '').localeCompare(b.time || ''));
}

function renderTimeline() {
  const el = $('#timeline');
  if (!viewItems().length) {
    el.innerHTML = `<p class="muted">Nothing yet. Add your first <b>stay</b>, <b>flight</b> or <b>trip</b> with the buttons at the top, or click a day in the calendar.</p>`;
    return;
  }
  let html = '', month = '', prevStay = null;
  const ov = overlaps();
  timelineEntries().forEach(e => {
    const d = e.kind === 'gap' ? e.start : itemDate(e);
    const m = d ? fmtDate(d, { month: 'long', year: 'numeric' }) : 'No date';
    if (m !== month) { month = m; html += `<div class="tl-month">${esc(m)}</div>`; }

    if (e.kind === 'gap') {
      const n = diffDays(e.start, e.end);
      html += `<div class="tl-gap"><span>⚠️ No place to sleep: ${fmtDate(e.start)}${n > 1 ? ` → ${fmtDate(e.end)}` : ''} (${n} night${n > 1 ? 's' : ''})</span>
        <button class="btn small" data-add="stay" data-start="${e.start}" data-end="${e.end}">＋ Add stay</button></div>`;
      return;
    }
    if (e.kind === 'stay') {
      if (prevStay && hasLoc(prevStay.location) && hasLoc(e.location)) {
        html += `<div class="tl-dist">↓ ${fmtKm(km(prevStay.location, e.location))} from ${esc(prevStay.name)}</div>`;
      }
      const nights = e.start && e.end ? diffDays(e.start, e.end) : 0;
      const isOv = ov.some(pair => pair[1].id === e.id);
      html += `<div class="tl-item stay" data-edit="${e.id}" style="--c:${stayColor(e.id)}">
        <div class="tl-icon">🏠</div>
        <div class="tl-body">
          <div class="tl-title">${esc(itemTitle(e))} <span class="badge ${esc(e.status)}">${esc(STATUS[e.status] || 'Idea')}</span>${whoBadges(e)}${albumLink(e)}</div>
          <div class="tl-sub">${fmtDate(e.start)} → ${fmtDate(e.end)} · ${nights} night${nights > 1 ? 's' : ''}${e.platform ? ' · ' + esc(PLATFORMS[e.platform] || e.platform) : ''}${e.price ? ' · ' + money(+e.price || 0, e.currency) : ''}</div>
          ${isOv ? '<div class="tl-sub" style="color:var(--danger)">⚠️ Overlaps with another stay for the same person</div>' : ''}
        </div></div>`;
      prevStay = e;
      return;
    }
    const sub = e.kind === 'flight'
      ? `${fmtDate(e.date)}${e.time ? ' · ' + esc(e.time) : ''}${e.arrTime ? ' → ' + esc(e.arrTime) + (e.arrDate && e.arrDate !== e.date ? ' (+' + diffDays(e.date, e.arrDate) + 'd)' : '') : ''}${e.airline ? ' · ' + esc(e.airline) : ''}${e.number ? ' ' + esc(e.number) : ''}`
        + ((e.stops || []).length ? `<br>🔁 ${e.stops.length} stop${e.stops.length > 1 ? 's' : ''}, ${esc(stopsSummary(e))}` : e.status === 'booked' ? '<br>Direct' : '')
      : `${fmtDate(e.date)}${e.time ? ' · ' + esc(e.time) : ''}${e.provider ? ' · ' + esc(e.provider) : ''}${hasLoc(e.from) && hasLoc(e.to) ? ' · ' + fmtKm(km(e.from, e.to)) : ''}`;
    html += `<div class="tl-item" data-edit="${e.id}">
      <div class="tl-icon">${itemIcon(e)}</div>
      <div class="tl-body">
        <div class="tl-title">${esc(itemTitle(e))} <span class="badge ${esc(e.status)}">${esc(STATUS[e.status] || 'Idea')}</span>${whoBadges(e)}${albumLink(e)}</div>
        <div class="tl-sub">${sub}</div>
      </div></div>`;
  });
  el.innerHTML = html;
}

/* ---- Calendar ---- */
function renderCalendar() {
  const first = toDate(state.start), last = toDate(state.end);
  let y = first.getUTCFullYear(), m = first.getUTCMonth();
  let html = '';
  while (y < last.getUTCFullYear() || (y === last.getUTCFullYear() && m <= last.getUTCMonth())) {
    html += renderMonth(y, m);
    if (++m > 11) { m = 0; y++; }
  }
  $('#calendar').innerHTML = `
    <div class="cal-legend full" style="grid-column:1/-1">
      <span><i class="sw"></i> stay (faded = not booked yet)</span>
      <span>✈️ 🚌 ⛴️ flights &amp; trips</span>
      <span><i class="sw" style="background:repeating-linear-gradient(135deg,#fdecea,#fdecea 3px,#fff 3px,#fff 6px);border:1px solid #f4b7b0"></i> no place to sleep</span>
      <span>Click a day to add something</span>
    </div>` + html;
}

function renderMonth(y, m) {
  const monthStart = new Date(Date.UTC(y, m, 1));
  const name = monthStart.toLocaleDateString('en-GB', { month: 'long', year: 'numeric', timeZone: 'UTC' });
  const offset = (monthStart.getUTCDay() + 6) % 7; // Monday first
  const days = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  const today = todayStr();
  let cells = '';
  for (let i = 0; i < offset; i++) cells += '<div class="day empty"></div>';
  for (let d = 1; d <= days; d++) {
    const ds = toStr(new Date(Date.UTC(y, m, d)));
    const inTrip = ds >= state.start && ds <= state.end;
    const isNight = ds >= state.start && ds < state.end;
    const n = nightInfo(ds);
    const weekStart = (offset + d - 1) % 7 === 0;
    let cls = 'day';
    if (!inTrip) cls += ' out';
    if (isNight && !n.stay && !n.flight) cls += ' gap';
    if (ds === today) cls += ' today';

    let band = '';
    const nightStays = stays().filter(s => s.start <= ds && ds < s.end);
    if (nightStays.length) {
      band = nightStays.map(s => {
        const isStart = ds === s.start, isEnd = addDays(ds, 1) === s.end;
        const showName = isStart || weekStart || d === 1;
        const who = ownersOf(s).join(', ');
        return `<div class="band ${isStart ? 'start' : ''} ${isEnd ? 'end' : ''} ${esc(s.status)}" style="--c:${stayColor(s.id)}" data-edit="${s.id}" title="${esc(itemTitle(s))}${who ? ' · ' + esc(who) : ''}">${showName ? whoInitials(s) + esc(itemTitle(s)) : '&nbsp;'}</div>`;
      }).join('');
    } else if (n.flight) {
      band = `<div class="band air" data-edit="${n.flight.id}">✈ night flight</div>`;
    } else if (isNight) {
      band = `<div class="band gapband">No stay</div>`;
    }
    const events = viewItems().filter(i => i.kind !== 'stay' && i.date === ds).sort((a, b) => (a.time || '').localeCompare(b.time || ''));
    const ev = events.map(e => `<div class="ev" data-edit="${e.id}" title="${esc(itemTitle(e))}${ownersOf(e).length ? ' · ' + esc(ownersOf(e).join(', ')) : ''}">${itemIcon(e)} ${whoInitials(e)}${esc(itemTitle(e))}</div>`).join('');
    cells += `<div class="${cls}" data-day="${ds}"><div class="dnum">${d}</div>${band}${ev}</div>`;
  }
  const dow = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'].map(x => `<div>${x}</div>`).join('');
  return `<div class="month"><h3>${esc(name)}</h3><div class="dow">${dow}</div><div class="grid">${cells}</div></div>`;
}

/* ---- Map ---- */
let map = null, mapLayer = null;
function renderMap(fit) {
  renderMapToolbar();
  if (typeof L === 'undefined') {
    $('#map').innerHTML = '<p class="muted" style="padding:20px">The map could not load (no internet connection?).</p>';
    return;
  }
  if (!map) {
    map = L.map('map', { scrollWheelZoom: true });
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 18, attribution: '&copy; OpenStreetMap contributors',
    }).addTo(map);
    mapLayer = L.layerGroup().addTo(map);
    fit = true;
  }
  mapLayer.clearLayers();
  const bounds = [];
  const ss = stays().filter(s => hasLoc(s.location));

  // Flights: dashed grey lines
  viewItems().filter(i => i.kind === 'flight' && hasLoc(i.from) && hasLoc(i.to)).forEach(f => {
    const inBrazilish = Math.abs(f.from.lng - f.to.lng) < 40; // skip giant intercontinental lines from the auto-zoom
    const stopPts = (f.stops || []).filter(s => hasLoc(s.place));
    const pts = [f.from, ...stopPts.map(s => s.place), f.to];
    let dist = 0; for (let k = 1; k < pts.length; k++) dist += km(pts[k - 1], pts[k]);
    const via = stopsSummary(f);
    L.polyline(pts.map(p => [p.lat, p.lng]), { color: '#64748b', weight: 2, dashArray: '6 8' })
      .bindTooltip(`✈️ ${esc(itemTitle(f))} · ${fmtDate(f.date)} · ${fmtKm(dist)}${via ? '<br>' + esc(via) : ''}`)
      .addTo(mapLayer);
    stopPts.forEach(s => {
      const m = layoverMinutes(s);
      L.circleMarker([s.place.lat, s.place.lng], { radius: 5, color: '#fff', weight: 2, fillColor: '#64748b', fillOpacity: 1 })
        .bindTooltip(`🔁 Stop: ${esc(shortLoc(s.place))}${m !== null ? ' · ' + fmtDuration(Math.max(0, m)) : ''}`)
        .addTo(mapLayer);
    });
    if (inBrazilish) bounds.push([f.from.lat, f.from.lng], [f.to.lat, f.to.lng]);
  });

  // Route between consecutive stays, with distance labels
  for (let i = 1; i < ss.length; i++) {
    const a = ss[i - 1].location, b = ss[i].location;
    L.polyline([[a.lat, a.lng], [b.lat, b.lng]], { color: stayColor(ss[i].id), weight: 3, opacity: .8 })
      .bindTooltip(fmtKm(km(a, b)), { permanent: true, direction: 'center', className: 'dist' })
      .addTo(mapLayer);
  }

  // Numbered pins
  ss.forEach((s, i) => {
    const icon = L.divIcon({ className: 'pin', html: `<div class="pin-in" style="background:${stayColor(s.id)}">${i + 1}</div>`, iconSize: [28, 28], iconAnchor: [14, 14] });
    const nights = diffDays(s.start, s.end);
    L.marker([s.location.lat, s.location.lng], { icon })
      .bindPopup(`<b>${esc(itemTitle(s))}</b><br>${fmtDate(s.start)} → ${fmtDate(s.end)} · ${nights} night${nights > 1 ? 's' : ''}<br><span class="badge ${esc(s.status)}">${esc(STATUS[s.status] || 'Idea')}</span>${whoBadges(s)}<br><br>${albumLink(s)} <button class="btn small" data-edit="${s.id}">Edit</button>`)
      .addTo(mapLayer);
    bounds.push([s.location.lat, s.location.lng]);
  });

  drawLiveLayers();

  // Trips with two places: dotted line
  viewItems().filter(i => i.kind === 'trip' && hasLoc(i.from) && hasLoc(i.to)).forEach(t => {
    L.polyline([[t.from.lat, t.from.lng], [t.to.lat, t.to.lng]], { color: '#94a3b8', weight: 1.5, dashArray: '2 5' })
      .bindTooltip(`${itemIcon(t)} ${esc(itemTitle(t))} · ${fmtDate(t.date)}`)
      .addTo(mapLayer);
  });

  if (fit) {
    if (bounds.length) map.fitBounds(bounds, { padding: [40, 40], maxZoom: 9 });
    else map.setView([-14.2, -51.9], 4);
  }

  $('#mapLegend').innerHTML = ss.length
    ? ss.map((s, i) => `<span class="li" data-focus="${s.id}"><span class="pin-in" style="background:${stayColor(s.id)};width:20px;height:20px;font-size:11px">${i + 1}</span>${esc(itemTitle(s))}</span>`).join('')
      + `<span class="muted">· — — flights · ··· ground trips · distances are straight-line</span>`
    : '<span class="muted">Add stays with a location to see them on the map.</span>';
}

/* ---- Bookings & budget ---- */
function renderBookings() {
  const all = [...viewItems()].sort((a, b) => itemDate(a).localeCompare(itemDate(b)));
  const booked = sums(i => i.status === 'booked');
  const notBooked = sums(i => i.status !== 'booked');
  const toBook = stays().filter(s => s.status !== 'booked');

  const rows = all.map(i => {
    const where = i.kind === 'stay' ? (PLATFORMS[i.platform] || '') : i.kind === 'flight' ? [i.airline, i.number].filter(Boolean).join(' ') : (i.provider || TRIP_MODES[i.mode] || '');
    const when = i.kind === 'stay' ? `${fmtDate(i.start)} → ${fmtDate(i.end)}` : `${fmtDate(i.date)}${i.time ? ' ' + esc(i.time) : ''}`;
    const link = i.url ? `<a href="${esc(i.url)}" target="_blank" rel="noopener" onclick="event.stopPropagation()">Open ↗</a>` : '';
    return `<tr class="clickable" data-edit="${i.id}">
      <td>${when}</td><td>${itemIcon(i)} ${esc(itemTitle(i))}</td><td>${whoBadges(i)}</td><td>${esc(where)}</td>
      <td><span class="badge ${esc(i.status)}">${esc(STATUS[i.status] || 'Idea')}</span></td>
      <td>${esc(i.confirmation || '')}</td><td>${link}</td>
      <td class="num">${i.price ? money(parseFloat(i.price) || 0, i.currency) : ''}</td></tr>`;
  }).join('');

  $('#bookings').innerHTML = `
    <div class="cards">
      <div class="card"><h4>Booked &amp; confirmed</h4><div class="big">${fmtSums(booked)}</div></div>
      <div class="card"><h4>Still estimates (not booked)</h4><div class="big">${fmtSums(notBooked)}</div></div>
      <div class="card"><h4>Nights booked</h4><div class="big">${coveredNights(true)} / ${totalNights()}</div></div>
    </div>

    <div class="note">
      💡 <b>About Airbnb and Booking.com:</b> they don't let outside apps read your reservations automatically.
      So for each stay you can <b>search</b> straight from here with your dates already filled in,
      then paste the <b>confirmation link and number</b> into the stay once it's booked.
      <div style="margin-top:8px" class="search-row">
        <a class="btn small" href="https://www.airbnb.com/trips" target="_blank" rel="noopener">My Airbnb trips ↗</a>
        <a class="btn small" href="https://secure.booking.com/myreservations.html" target="_blank" rel="noopener">My Booking.com reservations ↗</a>
      </div>
    </div>

    <h3 class="section-title">🏠 Stays still to book (${toBook.length})</h3>
    ${toBook.length ? toBook.map(s => `
      <div class="todo">
        <div><b>${esc(itemTitle(s))}</b> <span class="muted">· ${fmtDate(s.start)} → ${fmtDate(s.end)} · ${diffDays(s.start, s.end)} nights</span></div>
        <div class="links">
          <a class="btn small" target="_blank" rel="noopener" href="${esc(airbnbUrl(stayQuery(s), s.start, s.end))}">Search Airbnb ↗</a>
          <a class="btn small" target="_blank" rel="noopener" href="${esc(bookingUrl(stayQuery(s), s.start, s.end))}">Search Booking ↗</a>
          <button class="btn small" data-edit="${s.id}">Mark as booked…</button>
        </div>
      </div>`).join('') : '<p class="muted">Everything is booked 🎉</p>'}

    <h3 class="section-title">🧾 Everything</h3>
    <div class="table-wrap"><table>
      <thead><tr><th>When</th><th>What</th><th>Who</th><th>Platform / company</th><th>Status</th><th>Confirmation #</th><th>Link</th><th class="num">Price</th></tr></thead>
      <tbody>${rows || '<tr><td colspan="8" class="muted">Nothing yet.</td></tr>'}</tbody>
    </table></div>`;
}

/* ============ Forms ============ */
const modal = $('#modal');
const form = $('#modalForm');

const field = (name, label, val, type = 'text', cls = '', attrs = '') =>
  `<label class="field ${cls}"><span>${label}</span><input type="${type}" name="${name}" value="${esc(val)}" ${attrs}></label>`;
const select = (name, label, opts, val, cls = '') =>
  `<label class="field ${cls}"><span>${label}</span><select name="${name}">${Object.entries(opts).map(([k, v]) => `<option value="${k}" ${k === val ? 'selected' : ''}>${esc(v)}</option>`).join('')}</select></label>`;
const textarea = (name, label, val) =>
  `<label class="field full"><span>${label}</span><textarea name="${name}" rows="2">${esc(val)}</textarea></label>`;
const locField = (name, label, loc) => `
  <div class="field full"><span>${label}</span>
    <div class="loc" data-loc="${name}">
      <input type="text" name="${name}_label" value="${esc(loc && loc.label)}" placeholder="Type a city, neighbourhood, address or airport…" autocomplete="off">
      <button type="button" class="btn" data-geo="${name}">🔎 Find</button>
      <input type="hidden" name="${name}_lat" value="${hasLoc(loc) ? loc.lat : ''}">
      <input type="hidden" name="${name}_lng" value="${hasLoc(loc) ? loc.lng : ''}">
      <div class="loc-status">${hasLoc(loc) ? '📍 Placed on the map' : ''}</div>
      <ul class="loc-results"></ul>
    </div>
  </div>`;

function stopRow(s = {}, n = 1, flightDate = '') {
  const key = uid();
  return `
    <div class="stop" data-stop="${key}">
      <div class="stop-head"><b class="stop-n">Stop ${n}</b><button type="button" class="btn small danger" data-remove-stop>Remove</button></div>
      <div class="grid2">
        ${locField(`stop_${key}`, 'Airport', s.place)}
        ${field(`stop_${key}_arrDate`, 'Land on', s.arrDate || flightDate, 'date')}
        ${field(`stop_${key}_arrTime`, 'Land at', s.arrTime, 'time')}
        ${field(`stop_${key}_depDate`, 'Take off on', s.depDate || s.arrDate || flightDate, 'date')}
        ${field(`stop_${key}_depTime`, 'Take off at', s.depTime, 'time')}
        ${field(`stop_${key}_number`, 'Next flight number', s.number, 'text', 'full', 'placeholder="e.g. TP 73"')}
      </div>
    </div>`;
}
function renumberStops() {
  form.querySelectorAll('.stop .stop-n').forEach((el, k) => { el.textContent = `Stop ${k + 1}`; });
}
// Minutes between landing and taking off at a stop (null if times are missing)
function layoverMinutes(s) {
  if (!s.arrDate || !s.arrTime || !s.depDate || !s.depTime) return null;
  const toMin = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
  return diffDays(s.arrDate, s.depDate) * 1440 + toMin(s.depTime) - toMin(s.arrTime);
}
const fmtDuration = min => `${Math.floor(min / 60)}h${String(min % 60).padStart(2, '0')}`;
function stopsSummary(f) {
  const stops = f.stops || [];
  if (!stops.length) return '';
  return 'via ' + stops.map(s => {
    const m = layoverMinutes(s);
    const warn = m !== null && m < 60 ? ' ⚠️ short connection' : '';
    return `${shortLoc(s.place) || '?'}${m !== null ? ` (${fmtDuration(Math.max(0, m))}${warn})` : ''}`;
  }).join(', ');
}

function ownerField(i) {
  const names = Object.keys(PEOPLE);
  const opts = { '': '— Not set', ...Object.fromEntries(names.map(n => [n, n])), [names.join(', ')]: `Both (${names.join(' + ')})` };
  const cur = ownersOf(i).join(', ');
  if (cur && !(cur in opts)) opts[cur] = cur; // keep any other value already saved
  return select('owner', 'Who', opts, cur, 'full');
}

function formFields(kind, i) {
  const common = (status) => `
    ${select('status', 'Status', STATUS, status || 'idea')}
    <div class="field"><span>Price</span><div style="display:flex;gap:6px"><input type="number" step="any" min="0" name="price" value="${esc(i.price)}" placeholder="0"><select name="currency" style="width:auto">${Object.entries(CURRENCIES).map(([k, v]) => `<option value="${k}" ${k === (i.currency || 'BRL') ? 'selected' : ''}>${k}</option>`).join('')}</select></div></div>
    ${field('confirmation', 'Confirmation number', i.confirmation)}
    ${field('url', 'Booking link', i.url, 'url', '', 'placeholder="https://…"')}
    ${field('album', '📷 Shared photo album link', i.album, 'url', 'full', 'placeholder="Google Photos or iCloud shared album link"')}
    ${textarea('notes', 'Notes', i.notes)}`;

  if (kind === 'stay') return `
    ${ownerField(i)}
    ${field('name', 'Name', i.name, 'text', 'full', 'placeholder="e.g. Rio – Copacabana flat"')}
    ${locField('location', 'Where', i.location)}
    ${field('start', 'Check-in', i.start, 'date')}
    ${field('end', 'Check-out', i.end, 'date')}
    <div class="full search-row">
      <span class="muted" style="font-size:12px">Look for a place with these dates:</span>
      <button type="button" class="btn small" data-search="airbnb">Search Airbnb ↗</button>
      <button type="button" class="btn small" data-search="booking">Search Booking.com ↗</button>
    </div>
    ${select('platform', 'Booked on', PLATFORMS, i.platform || 'airbnb')}
    ${common(i.status)}`;

  if (kind === 'flight') return `
    ${ownerField(i)}
    ${locField('from', 'From (airport or city)', i.from)}
    ${locField('to', 'To (airport or city)', i.to)}
    ${field('date', 'Departure date', i.date, 'date')}
    ${field('time', 'Departure time', i.time, 'time')}
    ${field('arrDate', 'Arrival date', i.arrDate, 'date')}
    ${field('arrTime', 'Arrival time', i.arrTime, 'time')}
    ${field('airline', 'Airline', i.airline)}
    ${field('number', 'Flight number (first flight)', i.number, 'text', '', 'placeholder="e.g. LA 3456"')}
    <div class="full stops-box">
      <div class="stops-head"><b>Stops / layovers</b><span class="muted" style="font-size:12px">Direct flight? Leave this empty.</span></div>
      <div id="stops">${(i.stops || []).map((s, k) => stopRow(s, k + 1, i.date)).join('')}</div>
      <button type="button" class="btn small" data-add-stop>＋ Add a stop</button>
    </div>
    ${common(i.status)}`;

  return `
    ${ownerField(i)}
    ${select('mode', 'Type', TRIP_MODES, i.mode || 'bus')}
    ${field('title', 'Title', i.title, 'text', '', 'placeholder="e.g. Bus to Paraty"')}
    ${locField('from', 'From', i.from)}
    ${locField('to', 'To (optional)', i.to)}
    ${field('date', 'Date', i.date, 'date')}
    ${field('time', 'Time', i.time, 'time')}
    ${field('provider', 'Company / guide', i.provider, 'text', 'full')}
    ${common(i.status)}`;
}

function openForm(kind, item = {}, isNew = true) {
  form.innerHTML = `
    <header class="m-head"><h2>${KIND[kind].icon} ${isNew ? 'Add' : 'Edit'} ${KIND[kind].label.toLowerCase()}</h2><button type="button" class="x" data-close aria-label="Close">✕</button></header>
    <div class="m-body grid2">${formFields(kind, item)}</div>
    <footer class="m-foot">
      ${isNew ? '' : `<button type="button" class="btn danger" data-delete="${item.id}">Delete</button>`}
      <span class="form-error"></span><span class="spacer"></span>
      <button type="button" class="btn ghost" data-close>Cancel</button>
      <button type="submit" class="btn primary">Save</button>
    </footer>`;
  form.dataset.mode = 'item';
  form.dataset.kind = kind;
  form.dataset.id = isNew ? '' : item.id;
  modal.showModal();
}

function openChooser(date) {
  form.innerHTML = `
    <header class="m-head"><h2>Add on ${fmtDate(date, { weekday: 'long', day: 'numeric', month: 'long' })}</h2><button type="button" class="x" data-close>✕</button></header>
    <div class="m-body"><div class="chooser">
      <button type="button" data-add="stay" data-start="${date}" data-end="${addDays(date, 1)}"><span class="big">🏠</span>Stay</button>
      <button type="button" data-add="flight" data-date="${date}"><span class="big">✈️</span>Flight</button>
      <button type="button" data-add="trip" data-date="${date}"><span class="big">🚌</span>Trip</button>
    </div></div>`;
  form.dataset.mode = 'chooser';
  modal.showModal();
}

function openMenu() {
  form.innerHTML = `
    <header class="m-head"><h2>⚙︎ Trip settings</h2><button type="button" class="x" data-close>✕</button></header>
    <div class="m-body">
      <div class="grid2">
        ${field('title', 'Trip name', state.title, 'text', 'full')}
        ${field('start', 'First night', state.start, 'date')}
        ${field('end', 'Leave on', state.end, 'date')}
      </div>
      <h3 class="section-title">Your data</h3>
      <p class="muted" style="margin-top:0">Everything is saved in this browser only. Export a file to keep a backup or move to another computer.</p>
      <div class="menu-list">
        <button type="button" class="btn" data-action="export">⬇️ Export my plan (file)</button>
        <button type="button" class="btn" data-action="import">⬆️ Import a plan file</button>
        <button type="button" class="btn" data-action="load-sample">🇧🇷 Reset to the Brazil 2027 trip (dates &amp; places)</button>
        <button type="button" class="btn danger" data-action="start-empty">🗑️ Start from a blank trip</button>
      </div>
    </div>
    <footer class="m-foot"><span class="form-error"></span><span class="spacer"></span>
      <button type="button" class="btn ghost" data-close>Cancel</button>
      <button type="submit" class="btn primary">Save settings</button></footer>`;
  form.dataset.mode = 'settings';
  modal.showModal();
}

function formError(msg) { const e = $('.form-error', form); if (e) e.textContent = msg; }

function readLoc(fd, name) {
  const lat = parseFloat(fd.get(name + '_lat')), lng = parseFloat(fd.get(name + '_lng'));
  return { label: String(fd.get(name + '_label') || '').trim(), lat: isNaN(lat) ? null : lat, lng: isNaN(lng) ? null : lng };
}

async function fillMissingCoords(loc) {
  if (!loc.label || hasLoc(loc)) return loc;
  try { const r = await geocode(loc.label); if (r[0]) return { label: loc.label, lat: r[0].lat, lng: r[0].lng }; } catch { /* keep without coords */ }
  return loc;
}

async function saveForm() {
  const fd = new FormData(form);
  const get = k => String(fd.get(k) || '').trim();

  if (form.dataset.mode === 'settings') {
    if (!get('start') || !get('end') || get('end') <= get('start')) return formError('"Leave on" must be after the first night.');
    state.title = get('title') || 'My trip';
    state.start = get('start'); state.end = get('end');
    modal.close(); save(); return;
  }

  const kind = form.dataset.kind, id = form.dataset.id;
  const owner = get('owner').split(',').map(x => x.trim()).filter(Boolean).join(', ');
  const base = { kind, owner, status: get('status'), price: get('price'), currency: get('currency'), confirmation: get('confirmation'), url: get('url'), album: safeUrl(get('album')), notes: get('notes') };
  let it;
  formError('Saving…');
  if (kind === 'stay') {
    it = { ...base, name: get('name'), location: await fillMissingCoords(readLoc(fd, 'location')), start: get('start'), end: get('end'), platform: get('platform') };
    if (!it.start || !it.end) return formError('Please set check-in and check-out.');
    if (it.end <= it.start) return formError('Check-out must be after check-in.');
    if (!it.name) it.name = shortLoc(it.location) || 'New stay';
  } else if (kind === 'flight') {
    const stops = [];
    for (const row of form.querySelectorAll('[data-stop]')) {
      const k = `stop_${row.dataset.stop}`;
      const place = await fillMissingCoords(readLoc(fd, k));
      if (!place.label) continue; // empty stop row: ignore
      stops.push({ place, arrDate: get(`${k}_arrDate`), arrTime: get(`${k}_arrTime`), depDate: get(`${k}_depDate`), depTime: get(`${k}_depTime`), number: get(`${k}_number`) });
    }
    it = { ...base, from: await fillMissingCoords(readLoc(fd, 'from')), to: await fillMissingCoords(readLoc(fd, 'to')), stops, date: get('date'), time: get('time'), arrDate: get('arrDate') || get('date'), arrTime: get('arrTime'), airline: get('airline'), number: get('number') };
    if (!it.date) return formError('Please set the departure date.');
    if (it.arrDate < it.date) return formError('Arrival can’t be before departure.');
  } else {
    it = { ...base, mode: get('mode'), title: get('title'), from: await fillMissingCoords(readLoc(fd, 'from')), to: await fillMissingCoords(readLoc(fd, 'to')), date: get('date'), time: get('time'), provider: get('provider') };
    if (!it.date) return formError('Please set the date.');
  }

  if (owner) state.lastOwner = owner;
  if (id) {
    const idx = state.items.findIndex(i => i.id === id);
    if (idx >= 0) state.items[idx] = { ...state.items[idx], ...it };
  } else {
    state.items.push({ id: uid(), ...it });
  }
  modal.close();
  save();
}

/* ---- Place search (OpenStreetMap) ---- */
const PLACE_ICON = {
  aerodrome: '✈️', airport: '✈️', bus_station: '🚌', station: '🚆', ferry_terminal: '⛴️',
  city: '🏙️', town: '🏘️', village: '🏡', hotel: '🏨', hostel: '🏨', guest_house: '🏨', beach: '🏖️',
};
async function geocode(q) {
  const r = await fetch(`https://nominatim.openstreetmap.org/search?format=jsonv2&limit=6&addressdetails=1&accept-language=en&q=${encodeURIComponent(q)}`);
  if (!r.ok) throw new Error('Place search failed');
  const data = await r.json();
  return data.map(x => {
    const a = x.address || {};
    const name = x.name || x.display_name.split(',')[0];
    const city = a.city || a.town || a.village || a.municipality || a.county || '';
    // "Name, City, State, Country" without the street, skipping repeats
    const parts = [name, city, a.state, a.country].filter((p, i, arr) => p && arr.indexOf(p) === i);
    return { label: parts.join(', '), lat: +x.lat, lng: +x.lon, icon: PLACE_ICON[x.type] || PLACE_ICON[x.addresstype] || '📍' };
  });
}

async function runGeo(name) {
  const box = $(`[data-loc="${name}"]`, form);
  const input = $(`[name="${name}_label"]`, box), status = $('.loc-status', box), list = $('.loc-results', box);
  const q = input.value.trim();
  if (!q) { status.textContent = 'Type a place first.'; return; }
  status.textContent = 'Searching…'; list.innerHTML = '';
  try {
    const res = await geocode(q);
    if (!res.length) { status.textContent = 'Nothing found. Try adding the city or country.'; return; }
    status.textContent = 'Pick the right one:';
    list.innerHTML = res.map((r, k) => `<li data-pick="${k}">${r.icon} ${esc(r.label)}</li>`).join('');
    list.onclick = ev => {
      const li = ev.target.closest('[data-pick]'); if (!li) return;
      const r = res[+li.dataset.pick];
      input.value = r.label;
      $(`[name="${name}_lat"]`, box).value = r.lat;
      $(`[name="${name}_lng"]`, box).value = r.lng;
      status.textContent = '📍 Placed on the map';
      list.innerHTML = '';
      const nameInput = $('[name="name"]', form);
      if (name === 'location' && nameInput && !nameInput.value) nameInput.value = r.label.split(',')[0];
    };
  } catch {
    status.textContent = 'Place search is unavailable right now (internet?). You can still save; it will be placed later.';
  }
}

/* ============ Live map: my position + my photos (this device only) ============ */
const TRACK_KEY = 'nomad-planner-track', FOLLOW_KEY = 'nomad-planner-follow';
let here = null, watchId = null, liveStatus = '';
let localPhotos = []; // { id, thumb, lat, lng, date, source, addedAt }
const lsGet = (k, d) => { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } };
const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* full or blocked */ } };

// --- Photo storage (IndexedDB: small "meta" records with a thumbnail, full images apart)
const PhotoDB = (() => {
  let dbp = null;
  const open = () => dbp || (dbp = new Promise((res, rej) => {
    const r = indexedDB.open('nomad-planner', 1);
    r.onupgradeneeded = () => { r.result.createObjectStore('meta', { keyPath: 'id' }); r.result.createObjectStore('blobs'); };
    r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
  }));
  const run = async (store, mode, fn) => {
    const db = await open();
    return new Promise((res, rej) => {
      const t = db.transaction(store, mode), req = fn(t.objectStore(store));
      t.oncomplete = () => res(req && 'result' in req ? req.result : undefined);
      t.onerror = () => rej(t.error);
    });
  };
  return {
    all: () => run('meta', 'readonly', st => st.getAll()),
    blob: id => run('blobs', 'readonly', st => st.get(id)),
    put: async (meta, blob) => { await run('blobs', 'readwrite', st => st.put(blob, meta.id)); await run('meta', 'readwrite', st => st.put(meta)); },
    del: async id => { await run('meta', 'readwrite', st => st.delete(id)); await run('blobs', 'readwrite', st => st.delete(id)); },
  };
})();

// --- Read where/when a JPEG photo was taken (EXIF GPS + date)
function readExif(buf) {
  const v = new DataView(buf);
  if (v.byteLength < 4 || v.getUint16(0) !== 0xFFD8) return {};
  let off = 2;
  while (off + 4 <= v.byteLength) {
    const marker = v.getUint16(off), size = v.getUint16(off + 2);
    if (marker === 0xFFE1 && off + 10 <= v.byteLength && v.getUint32(off + 4) === 0x45786966) return parseTiff(v, off + 10);
    if ((marker & 0xFF00) !== 0xFF00 || marker === 0xFFDA) break;
    off += 2 + size;
  }
  return {};
}
function parseTiff(v, start) {
  const out = {};
  try {
    const little = v.getUint16(start) === 0x4949;
    const u16 = o => v.getUint16(start + o, little), u32 = o => v.getUint32(start + o, little);
    const ifd = o => { const tags = {}, n = u16(o); for (let k = 0; k < n; k++) { const e = o + 2 + k * 12; tags[u16(e)] = { count: u32(e + 4), at: e + 8 }; } return tags; };
    const ascii = t => { const o = t.count > 4 ? u32(t.at) : t.at; let str = ''; for (let k = 0; k < t.count - 1; k++) str += String.fromCharCode(v.getUint8(start + o + k)); return str; };
    const rat = o => u32(o) / u32(o + 4);
    const dms = t => { const o = u32(t.at); return rat(o) + rat(o + 8) / 60 + rat(o + 16) / 3600; };
    const ifd0 = ifd(u32(4));
    if (ifd0[0x8769]) { const ex = ifd(u32(ifd0[0x8769].at)); const dt = ex[0x9003] || ex[0x9004]; if (dt) out.date = ascii(dt); }
    if (!out.date && ifd0[0x0132]) out.date = ascii(ifd0[0x0132]);
    if (ifd0[0x8825]) {
      const g = ifd(u32(ifd0[0x8825].at));
      if (g[2] && g[4]) {
        let lat = dms(g[2]), lng = dms(g[4]);
        if (g[1] && String.fromCharCode(v.getUint8(start + g[1].at)) === 'S') lat = -lat;
        if (g[3] && String.fromCharCode(v.getUint8(start + g[3].at)) === 'W') lng = -lng;
        if (isFinite(lat) && isFinite(lng) && !(lat === 0 && lng === 0)) { out.lat = lat; out.lng = lng; }
      }
    }
  } catch { /* unreadable EXIF: ignore */ }
  if (out.date && /^\d{4}:\d{2}:\d{2}/.test(out.date)) out.date = out.date.slice(0, 10).replace(/:/g, '-'); else delete out.date;
  return out;
}
async function shrink(bmp, max, quality) {
  const r = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.round(bmp.width * r)); c.height = Math.max(1, Math.round(bmp.height * r));
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise(res => c.toBlob(res, 'image/jpeg', quality));
}
const blobToDataUrl = b => new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(b); });
// Where to put a photo with no GPS: the place you were staying that day, or where you are now
function placeForDate(date) {
  const s = state.items.find(i => i.kind === 'stay' && i.start <= date && date < i.end && hasLoc(i.location));
  if (s) return { lat: s.location.lat, lng: s.location.lng, source: `at ${itemTitle(s)} (no location in the photo)` };
  if (here && date === todayStr()) return { lat: here.lat, lng: here.lng, source: 'where you were when adding it' };
  return null;
}
async function addPhotos(files) {
  const res = { gps: 0, guessed: 0, none: 0, failed: 0 };
  try { navigator.storage && navigator.storage.persist && navigator.storage.persist(); } catch { /* optional */ }
  let n = 0;
  for (const file of files) {
    setLive(`Adding photo ${++n} of ${files.length}…`);
    try {
      const ex = readExif(await file.arrayBuffer());
      const bmp = await createImageBitmap(file);
      const full = await shrink(bmp, 1600, 0.82), thumb = await blobToDataUrl(await shrink(bmp, 160, 0.7));
      const fileDate = file.lastModified ? toStr(new Date(Date.UTC(new Date(file.lastModified).getFullYear(), new Date(file.lastModified).getMonth(), new Date(file.lastModified).getDate()))) : todayStr();
      const date = ex.date || fileDate;
      let place = hasLoc(ex) ? { lat: ex.lat, lng: ex.lng, source: 'where the photo was taken' } : placeForDate(date);
      res[place ? (hasLoc(ex) ? 'gps' : 'guessed') : 'none']++;
      const meta = { id: uid() + uid(), thumb, date, addedAt: Date.now(), lat: place ? place.lat : null, lng: place ? place.lng : null, source: place ? place.source : 'no location' };
      await PhotoDB.put(meta, full);
      localPhotos.push(meta);
    } catch { res.failed++; }
  }
  const parts = [];
  if (res.gps) parts.push(`${res.gps} placed where taken`);
  if (res.guessed) parts.push(`${res.guessed} placed at that day's stay`);
  if (res.none) parts.push(`${res.none} without a place (in the Photos tab only)`);
  if (res.failed) parts.push(`${res.failed} could not be read (format not supported by this browser)`);
  setLive(`📷 ${parts.join(' · ') || 'No photo added'}`);
  render();
}
async function loadLocalPhotos() {
  try { localPhotos = await PhotoDB.all(); } catch { localPhotos = []; }
  render();
}

// --- Follow me (only while the page is open)
const track = () => lsGet(TRACK_KEY, []);
function setLive(msg) { liveStatus = msg; const el = $('#liveStatus'); if (el) el.textContent = msg; }
function startFollow() {
  if (!navigator.geolocation) { setLive('This browser cannot share your position.'); return; }
  lsSet(FOLLOW_KEY, true);
  setLive('📍 Looking for your position…');
  watchId = navigator.geolocation.watchPosition(onPosition, err => {
    setLive(err.code === 1 ? '📍 Position blocked: allow location for this site in your browser settings.' : '📍 Position not available right now.');
  }, { enableHighAccuracy: true, maximumAge: 30000, timeout: 60000 });
  renderMapToolbar();
}
function stopFollow() {
  if (watchId !== null) navigator.geolocation.clearWatch(watchId);
  watchId = null; lsSet(FOLLOW_KEY, false); setLive(''); renderMapToolbar(); renderMap(false);
}
function onPosition(p) {
  here = { lat: p.coords.latitude, lng: p.coords.longitude, acc: p.coords.accuracy, t: Date.now() };
  const pts = track(), last = pts[pts.length - 1];
  if (!last || km(last, here) > 0.2 || here.t - last.t > 15 * 60000) { pts.push({ lat: here.lat, lng: here.lng, t: here.t }); lsSet(TRACK_KEY, pts.slice(-5000)); }
  setLive(`📍 Following you · updated ${new Date(here.t).toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit' })}`);
  if (map) { renderMap(false); if (activeTab === 'map') map.setView([here.lat, here.lng], Math.max(map.getZoom(), 13)); }
}
function ensureMapToolbar() {
  if (!$('#mapToolbar')) $('#map').insertAdjacentHTML('beforebegin', '<div id="mapToolbar" class="map-toolbar"></div>');
  if (!$('#photoInput')) document.body.insertAdjacentHTML('beforeend', '<input type="file" id="photoInput" accept="image/*" multiple hidden>');
}
function renderMapToolbar() {
  ensureMapToolbar();
  const n = track().length;
  $('#mapToolbar').innerHTML = `
    ${watchId === null ? '<button class="btn small primary" data-action="follow">📍 Follow me</button>' : '<button class="btn small" data-action="stop-follow">⏹ Stop following</button>'}
    <button class="btn small" data-action="add-photos">📷 Add photos</button>
    ${n ? `<button class="btn small ghost" data-action="clear-track">🧹 Clear my path (${n} points)</button>` : ''}
    <span id="liveStatus" class="muted" style="font-size:12px">${esc(liveStatus)}</span>`;
}
// Drawn on the map on top of the plan
function drawLiveLayers() {
  const pts = track();
  if (pts.length > 1) L.polyline(pts.map(p => [p.lat, p.lng]), { color: '#2563eb', weight: 3, opacity: .7 }).bindTooltip('Your path').addTo(mapLayer);
  localPhotos.filter(ph => hasLoc(ph)).forEach(ph => {
    const icon = L.divIcon({ className: 'pin', html: `<img class="photo-pin" src="${esc(ph.thumb)}" alt="">`, iconSize: [40, 40], iconAnchor: [20, 20] });
    L.marker([ph.lat, ph.lng], { icon, zIndexOffset: 1000 }).bindPopup(`<img src="${esc(ph.thumb)}" style="width:160px;border-radius:8px;display:block" alt=""><div style="margin-top:6px">${fmtDate(ph.date, { day: 'numeric', month: 'long', year: 'numeric' })}<br><span class="muted">📍 ${esc(ph.source)}</span></div><div style="margin-top:6px"><button class="btn small" data-photo="${esc(ph.id)}">View</button></div>`).addTo(mapLayer);
  });
  if (here) {
    L.circle([here.lat, here.lng], { radius: Math.min(here.acc || 50, 2000), color: '#2563eb', weight: 1, fillOpacity: .12 }).addTo(mapLayer);
    L.circleMarker([here.lat, here.lng], { radius: 8, color: '#fff', weight: 3, fillColor: '#2563eb', fillOpacity: 1 }).bindTooltip('You are here').addTo(mapLayer);
  }
}
async function openPhoto(id) {
  const ph = localPhotos.find(p => p.id === id); if (!ph) return;
  let src = ph.thumb;
  try { const b = await PhotoDB.blob(id); if (b) src = URL.createObjectURL(b); } catch { /* fall back to thumbnail */ }
  form.innerHTML = `
    <header class="m-head"><h2>📷 ${fmtDate(ph.date, { day: 'numeric', month: 'long', year: 'numeric' })}</h2><button type="button" class="x" data-close>✕</button></header>
    <div class="m-body"><img src="${esc(src)}" alt="" style="width:100%;border-radius:10px;display:block"><p class="muted">📍 ${esc(ph.source)}</p></div>
    <footer class="m-foot"><button type="button" class="btn danger" data-del-photo="${esc(ph.id)}">Delete photo</button><span class="spacer"></span><button type="button" class="btn ghost" data-close>Close</button></footer>`;
  form.dataset.mode = 'photo';
  modal.showModal();
}
function localGalleryHtml() {
  const list = [...localPhotos].sort((a, b) => (b.date || '').localeCompare(a.date || '') || b.addedAt - a.addedAt);
  return `
    <div class="search-row" style="justify-content:space-between;margin-bottom:10px">
      <h3 class="section-title" style="margin:0">📱 Photos on this phone (${list.length})</h3>
      <button class="btn small primary" data-action="add-photos">📷 Add photos</button>
    </div>
    ${list.length ? `<div class="gallery">${list.map(ph => `<button class="thumb" data-photo="${esc(ph.id)}" title="${esc(fmtDate(ph.date))}"><img src="${esc(ph.thumb)}" alt="">${hasLoc(ph) ? '' : '<span class="noloc">no place</span>'}</button>`).join('')}</div>`
      : '<p class="muted">Add photos from this phone: they appear on the map where they were taken.</p>'}
    <p class="muted" style="font-size:12px">Saved on this device only, not shared and not included in « Export my plan ».</p>
    <h3 class="section-title">🔗 Shared albums</h3>`;
}

/* ============ Events ============ */
let activeTab = 'calendar';
function switchTab(tab) {
  activeTab = tab;
  document.querySelectorAll('.tabs button').forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  document.querySelectorAll('.tab').forEach(t => t.classList.toggle('active', t.id === 'tab-' + tab));
  if (tab === 'map') setTimeout(() => { renderMap(true); map && map.invalidateSize(); }, 0);
}

document.addEventListener('click', e => {
  const t = e.target;
  const close = t.closest('[data-close]');
  if (close) { modal.close(); return; }

  const add = t.closest('[data-add]');
  if (add) {
    const kind = add.dataset.add;
    const preset = {};
    if (add.dataset.start) { preset.start = add.dataset.start; preset.end = add.dataset.end; }
    if (add.dataset.date) { preset.date = add.dataset.date; preset.arrDate = add.dataset.date; }
    if (kind === 'stay' && !preset.start) {
      const last = stays().slice(-1)[0];
      preset.start = last ? last.end : state.start;
      preset.end = addDays(preset.start, 7);
    }
    preset.owner = ownerFilter || state.lastOwner || '';
    if (modal.open) modal.close();
    openForm(kind, preset, true);
    return;
  }

  const edit = t.closest('[data-edit]');
  if (edit) {
    const item = state.items.find(i => i.id === edit.dataset.edit);
    if (item) { if (modal.open) modal.close(); openForm(item.kind, item, false); }
    return;
  }

  const del = t.closest('[data-delete]');
  if (del) {
    const item = state.items.find(i => i.id === del.dataset.delete);
    if (item && confirm(`Delete "${itemTitle(item)}"?`)) {
      state.items = state.items.filter(i => i.id !== item.id);
      modal.close(); save();
    }
    return;
  }

  if (t.closest('[data-add-stop]')) {
    const box = $('#stops', form);
    box.insertAdjacentHTML('beforeend', stopRow({}, box.children.length + 1, String(new FormData(form).get('date') || '')));
    return;
  }
  const rmStop = t.closest('[data-remove-stop]');
  if (rmStop) { rmStop.closest('[data-stop]').remove(); renumberStops(); return; }

  const ownerBtn = t.closest('[data-owner]');
  if (ownerBtn) { ownerFilter = ownerBtn.dataset.owner; render(); if (activeTab === 'map') renderMap(true); return; }

  const geo = t.closest('[data-geo]');
  if (geo) { runGeo(geo.dataset.geo); return; }

  const search = t.closest('[data-search]');
  if (search) {
    const fd = new FormData(form);
    const q = String(fd.get('location_label') || fd.get('name') || '').trim();
    const ci = fd.get('start'), co = fd.get('end');
    window.open(search.dataset.search === 'airbnb' ? airbnbUrl(q, ci, co) : bookingUrl(q, ci, co), '_blank', 'noopener');
    return;
  }

  const tab = t.closest('[data-tab]');
  if (tab) { switchTab(tab.dataset.tab); return; }

  const focus = t.closest('[data-focus]');
  if (focus && map) {
    const s = state.items.find(i => i.id === focus.dataset.focus);
    if (s && hasLoc(s.location)) map.setView([s.location.lat, s.location.lng], 11);
    return;
  }

  const photoBtn = t.closest('[data-photo]');
  if (photoBtn) { openPhoto(photoBtn.dataset.photo); return; }
  const delPhoto = t.closest('[data-del-photo]');
  if (delPhoto) {
    if (confirm('Delete this photo from this phone?')) {
      PhotoDB.del(delPhoto.dataset.delPhoto).catch(() => {});
      localPhotos = localPhotos.filter(p => p.id !== delPhoto.dataset.delPhoto);
      modal.close(); render();
    }
    return;
  }

  const action = t.closest('[data-action]');
  if (action) { handleAction(action.dataset.action); return; }

  const day = t.closest('[data-day]');
  if (day) { openChooser(day.dataset.day); return; }
});

function handleAction(a) {
  if (a === 'follow') startFollow();
  if (a === 'stop-follow') stopFollow();
  if (a === 'add-photos') { ensureMapToolbar(); $('#photoInput').click(); }
  if (a === 'clear-track' && confirm('Clear the path recorded on this phone?')) { lsSet(TRACK_KEY, []); renderMap(false); }
  if (a === 'keep-sample') { state.sample = false; save(); }
  if (a === 'start-empty') {
    if (!state.items.length || confirm('Remove everything and start from a blank trip?')) {
      const keep = { title: state.title, start: state.start, end: state.end };
      state = { ...emptyState(), ...keep };
      if (modal.open) modal.close();
      save();
    }
  }
  if (a === 'load-sample') {
    if (confirm('Replace your current plan with the Brazil 2027 trip (dates and places only)?')) { state = sampleState(); modal.close(); save(); }
  }
  if (a === 'export') {
    const blob = new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' });
    const link = document.createElement('a');
    link.href = URL.createObjectURL(blob);
    link.download = `${(state.title || 'trip').replace(/[^\w-]+/g, '-').toLowerCase()}-plan.json`;
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 1000);
  }
  if (a === 'import') $('#importFile').click();
}

$('#importFile').addEventListener('change', async e => {
  const file = e.target.files[0]; if (!file) return;
  try {
    const data = JSON.parse(await file.text());
    if (!data || !Array.isArray(data.items) || !data.start || !data.end) throw new Error('bad file');
    state = { ...data, sample: false };
    if (modal.open) modal.close();
    save();
  } catch { alert('This file doesn’t look like a Nomad Planner export.'); }
  e.target.value = '';
});

form.addEventListener('submit', e => { e.preventDefault(); saveForm(); });
form.addEventListener('keydown', e => {
  const input = e.target.closest('.loc input[type=text]');
  if (input && e.key === 'Enter') { e.preventDefault(); runGeo(input.closest('[data-loc]').dataset.loc); }
});
form.addEventListener('input', e => {
  const input = e.target.closest('.loc input[type=text]');
  if (!input) return;
  const box = input.closest('[data-loc]'), name = box.dataset.loc;
  $(`[name="${name}_lat"]`, box).value = '';
  $(`[name="${name}_lng"]`, box).value = '';
  $('.loc-status', box).textContent = 'Press Find (or Enter) to place it on the map.';
});
$('#menuBtn').addEventListener('click', openMenu);
modal.addEventListener('click', e => { if (e.target === modal) modal.close(); });

document.addEventListener('change', e => {
  if (e.target.id === 'photoInput' && e.target.files.length) { addPhotos([...e.target.files]); e.target.value = ''; }
});
render();
loadLocalPhotos();
if (lsGet(FOLLOW_KEY, false)) startFollow();
