/* =========================================================
   Green Gateway · Azerbaijan Pass — prototype logic
   Vanilla JS, no build step, no network calls.
   All prices, timetables and partner services are illustrative.
   ========================================================= */
(function () {
  'use strict';

  /* ---------------- Helpers ---------------- */
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => Array.from(r.querySelectorAll(s));
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const sum = (arr) => arr.reduce((a, b) => a + b, 0);
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const icon = (id, cls = '') => `<svg class="icon ${cls}" aria-hidden="true"><use href="#${id}"/></svg>`;
  const uid = () => Math.random().toString(36).slice(2, 9);
  const plural = (n, one, many) => `${n} ${n === 1 ? one : (many || one + 's')}`;

  const store = {
    get(key, fallback) {
      try { const v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch (e) { return fallback; }
    },
    set(key, value) {
      try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* storage unavailable: keep in memory */ }
    },
    clear() {
      try { Object.keys(localStorage).filter((k) => k.startsWith('gg.')).forEach((k) => localStorage.removeItem(k)); } catch (e) { /* ignore */ }
    }
  };

  /* dates */
  const pad = (n) => String(n).padStart(2, '0');
  const isoDate = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parseDate = (s) => { const [y, m, d] = String(s).split('-').map(Number); return new Date(y, (m || 1) - 1, d || 1); };
  const addDays = (s, n) => { const d = parseDate(s); d.setDate(d.getDate() + n); return isoDate(d); };
  const todayIso = () => isoDate(new Date());
  const fmtDate = (s, opts) => parseDate(s).toLocaleDateString('en-GB', opts || { weekday: 'short', day: 'numeric', month: 'short' });
  const fmtDateLong = (s) => fmtDate(s, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
  const daysUntil = (s) => Math.round((parseDate(s) - parseDate(todayIso())) / 86400000);
  const toMin = (hhmm) => { const [h, m] = hhmm.split(':').map(Number); return h * 60 + m; };
  const fmtTime = (min) => { const m = ((min % 1440) + 1440) % 1440; return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`; };

  /* Hosted inside a sandboxed frame (e.g. a claude.ai artifact): downloads and printing are blocked there */
  const EMBED = (() => { try { return window.self !== window.top; } catch (e) { return true; } })();
  /* Running inside the Green Gateway Android app (WebView): no downloads or printing, share sheet instead */
  const APP = /GreenGatewayApp\//.test(navigator.userAgent);

  /* ---------------- Data (illustrative) ---------------- */
  const RATES = { AZN: 1, USD: 1 / 1.7, EUR: 1 / 1.98 };

  const MODES = {
    flight: { color: 'var(--flight)', icon: 'i-plane', label: 'Flight' },
    bus: { color: 'var(--bus)', icon: 'i-bus', label: 'Airport bus' },
    rail: { color: 'var(--rail)', icon: 'i-train', label: 'Train' },
    shuttle: { color: 'var(--explore)', icon: 'i-car', label: 'Shuttle' },
    stay: { color: 'var(--explore)', icon: 'i-bed', label: 'Stay' },
    explore: { color: 'var(--explore)', icon: 'i-mountain', label: 'Experiences' },
    city: { color: 'var(--city)', icon: 'i-card', label: 'City travel' },
    esim: { color: 'var(--city)', icon: 'i-wifi', label: 'eSIM' },
    climate: { color: 'var(--climate)', icon: 'i-leaf', label: 'Climate' }
  };

  const ORIGINS = [
    { code: 'IST', city: 'Istanbul', fare: 420, km: 1770, no: 'J2 078', back: 'J2 077', dep: '07:50', arr: '10:50' },
    { code: 'DXB', city: 'Dubai', fare: 520, km: 1890, no: 'J2 052', back: 'J2 051', dep: '08:10', arr: '11:05' },
    { code: 'DOH', city: 'Doha', fare: 560, km: 1640, no: 'J2 074', back: 'J2 073', dep: '07:30', arr: '10:55' },
    { code: 'TBS', city: 'Tbilisi', fare: 260, km: 450, no: 'J2 224', back: 'J2 223', dep: '09:40', arr: '11:45' },
    { code: 'ALA', city: 'Almaty', fare: 610, km: 2100, no: 'J2 156', back: 'J2 155', dep: '09:00', arr: '10:40' },
    { code: 'RUH', city: 'Riyadh', fare: 640, km: 2000, no: 'J2 084', back: 'J2 083', dep: '06:40', arr: '10:35' },
    { code: 'FRA', city: 'Frankfurt', fare: 860, km: 3150, no: 'J2 024', back: 'J2 023', dep: '06:15', arr: '14:05' },
    { code: 'MXP', city: 'Milan', fare: 780, km: 3050, no: 'J2 060', back: 'J2 059', dep: '06:30', arr: '14:10' },
    { code: 'CDG', city: 'Paris', fare: 900, km: 3600, no: 'J2 038', back: 'J2 037', dep: '07:05', arr: '15:20' },
    { code: 'LHR', city: 'London', fare: 980, km: 4000, no: 'J2 016', back: 'J2 015', dep: '07:40', arr: '16:45' }
  ];

  const PRICES = { airportBus: 3, metro: 9, rail: { econ: 18, business: 34 }, shuttle: 8, taxi: 20, climatePerKg: 0.045 };
  const ESIM = {
    none: { label: 'No eSIM', price: 0 },
    '5gb': { label: '5 GB, 7 days', price: 14 },
    '15gb': { label: '15 GB, 15 days', price: 27 },
    '40gb': { label: '40 GB, 30 days', price: 45 }
  };
  const STAYS = {
    none: { name: 'No stay', desc: 'I have my own accommodation', rate: 0 },
    guesthouse: { name: 'Village guesthouse', place: 'Lekit', desc: 'Family-run rooms, breakfast from the garden', rate: 75 },
    ecolodge: { name: 'Forest eco-lodge', place: 'Vandam', desc: 'Timber cabins, solar hot water, trail access', rate: 145 },
    resort: { name: 'Mountain resort', place: 'Gabala', desc: 'Hotel with spa, pool and restaurant', rate: 240 }
  };

  const EXPERIENCES = [
    { id: 'waterfall-trail', name: 'Forest trail to Yeddi Gozel waterfall', cat: 'nature', dur: '4 h', price: 35, img: 'gabala-waterfall.jpg', icon: 'i-mountain', desc: 'A guided walk through beech forest to the Seven Beauties waterfall, with tea at a farmhouse on the way down.' },
    { id: 'slow-food', name: 'Honey, chestnut and tandir lunch', cat: 'food', dur: '3 h', price: 45, img: 'mountain-beehives.jpg', icon: 'i-utensils', desc: 'Meet beekeepers in the hills above Lekit, bake bread in a tandir oven and share lunch with a host family.' },
    { id: 'birdwatching', name: 'Dawn birdwatching by the river', cat: 'nature', dur: '3 h', price: 40, img: 'gabala-river-trail.jpg', icon: 'i-bird', desc: 'Look for raptors and songbirds along the forest edge with a local birder. Binoculars provided.' },
    { id: 'tufandag', name: 'Tufandag cable car and ridge walk', cat: 'adventure', dur: '5 h', price: 38, img: 'gabala-chalets.jpg', icon: 'i-mountain', desc: 'Ride up for wide views of the Greater Caucasus, then walk back down through summer meadows.' },
    { id: 'ridge-hike', name: 'Guided day hike in the Vandam forests', cat: 'adventure', dur: '7 h', price: 55, img: 'hero-forest-trail.jpg', icon: 'i-mountain', desc: 'A full day on marked trails with a certified guide, a picnic lunch and a village pick-up at the end.' },
    { id: 'village-market', name: 'Village walk and Slow Food tasting', cat: 'food', dur: '2.5 h', price: 30, img: 'village-walk.jpg', icon: 'i-utensils', desc: 'Walk between orchards and workshops, taste cheese, jam and fruit lavash made by local producers.' },
    { id: 'resort-spa', name: 'Mountain spa afternoon', cat: 'wellness', dur: '3 h', price: 60, img: 'gabala-resort.jpg', icon: 'i-leaf', desc: 'Pools, sauna and a mountain view, with herbal tea from local growers. Good after a long hike.' }
  ];
  const EXP_CATS = [
    { id: 'all', label: 'All' },
    { id: 'nature', label: 'Nature' },
    { id: 'food', label: 'Food and villages' },
    { id: 'adventure', label: 'Adventure' },
    { id: 'wellness', label: 'Wellness' }
  ];

  const TIERS = [
    {
      id: 'city', name: 'City Pass', img: 'bakubus-electric.jpg', discount: 0.08,
      tagline: 'For short stays in Baku',
      defaults: { flight: { on: false, origin: 'IST', cabin: 'econ' }, airportBus: true, metroCard: true, rail: { on: false, cls: 'econ' }, shuttle: false, stay: 'none', nights: 0, exps: [], esim: '5gb', taxi: true, climate: false },
      includes: ['Airport bus both ways', '72-hour metro and bus card', '5 GB eSIM', 'BakuTaxi ride credit']
    },
    {
      id: 'rail', name: 'Rail Pass', img: 'stadler-train.jpg', discount: 0.10,
      tagline: 'Airport to Gabala, for travellers who already have flights',
      defaults: { flight: { on: false, origin: 'IST', cabin: 'econ' }, airportBus: true, metroCard: true, rail: { on: true, cls: 'econ' }, shuttle: true, stay: 'none', nights: 2, exps: [], esim: '5gb', taxi: false, climate: false },
      includes: ['Airport bus both ways', 'Train Baku to Gabala and back', 'Station shuttle in Gabala', '72-hour metro and bus card', '5 GB eSIM']
    },
    {
      id: 'flight-to-forest', name: 'Flight to Forest', img: 'azal-787.jpg', discount: 0.10, badge: 'Pilot pass',
      tagline: 'Fly in, take the train and stay with a host',
      defaults: { flight: { on: true, origin: 'IST', cabin: 'econ' }, airportBus: true, metroCard: false, rail: { on: true, cls: 'econ' }, shuttle: true, stay: 'guesthouse', nights: 2, exps: ['waterfall-trail'], esim: '5gb', taxi: false, climate: true },
      includes: ['AZAL return flight', 'Airport bus and train to Gabala', '2 nights in a village guesthouse', 'Guided waterfall trail', 'eSIM and climate contribution']
    },
    {
      id: 'slow-gabala', name: 'Slow Gabala', img: 'gabala-chalets.jpg', discount: 0.12,
      tagline: 'Four nights with food, birds and mountains',
      defaults: { flight: { on: true, origin: 'IST', cabin: 'econ' }, airportBus: true, metroCard: true, rail: { on: true, cls: 'business' }, shuttle: true, stay: 'ecolodge', nights: 4, exps: ['slow-food', 'birdwatching', 'tufandag'], esim: '15gb', taxi: true, climate: true },
      includes: ['AZAL return flight', 'Business class train seats', '4 nights in a forest eco-lodge', 'Three local experiences', '15 GB eSIM, city card and taxi credit']
    },
    {
      id: 'regions', name: 'Regions Pass', img: 'shusha-gate.jpg', future: true,
      tagline: 'Gabala, Shusha and Khinalig on one pass',
      includes: ['Several regions on one booking', 'Rail, bus and regional flights where they run', 'Community stays in each region', 'Planned for a later phase, as access and services allow']
    }
  ];
  const BOOKABLE = TIERS.filter((t) => !t.future);

  const ROUTE_STOPS = [
    { id: 'gyd', name: 'Heydar Aliyev Airport', time: '10:50', mode: 'flight', title: 'Land at GYD', operator: 'AZAL', img: 'azal-aircraft.png', contain: true,
      text: 'Your pass starts with the flight. Green signs in arrivals lead to the airport bus stop, and your eSIM connects as soon as you land.', passes: ['flight-to-forest', 'slow-gabala'] },
    { id: 'may28', name: '28 May hub', time: '12:15', mode: 'bus', title: 'Airport bus to 28 May', operator: 'BakuBus', img: 'bakubus-electric.jpg',
      text: 'A low-emission airport bus runs to the 28 May interchange, beside Baku Railway Station and the metro. Scan your pass when you board.', passes: ['city', 'rail', 'flight-to-forest', 'slow-gabala'] },
    { id: 'gabala', name: 'Gabala station', time: '16:20', mode: 'rail', title: 'Train to Gabala', operator: 'ADY', img: 'stadler-train.jpg',
      text: 'Electric Stadler trains run from Baku to Gabala. Your seat is reserved, and if a late flight means you miss it, you move to the next train automatically.', passes: ['rail', 'flight-to-forest', 'slow-gabala'] },
    { id: 'villages', name: 'Lekit and Aghali', time: '17:00', mode: 'shuttle', title: 'Shuttle to your host', operator: 'Local hosts', img: 'village-walk.jpg',
      text: 'A station shuttle takes you to guesthouses and trailheads. Lekit and Aghali are among five villages recognised by the FAO for sustainable rural development.', passes: ['rail', 'flight-to-forest', 'slow-gabala'] },
    { id: 'act', name: 'Trails and footprint', time: 'Day 2', mode: 'climate', title: 'Explore and give back', operator: 'Local guides; proposed: AllTrails, CarbonClick', img: 'gabala-waterfall.jpg',
      text: 'Walk curated trails with local guides, buy from local producers and see an estimate of your trip’s footprint. A climate contribution can be added to any pass.', passes: ['flight-to-forest', 'slow-gabala'] }
  ];

  const DESTINATIONS = [
    { name: 'Shusha', img: 'shusha-gate.jpg', text: 'ECO Tourism Capital 2026. Heritage walks and mountain views in Karabakh.', when: 'Planned next' },
    { name: 'Khinalig', img: 'khinalig.jpg', text: 'High mountain village named a UN Tourism Best Tourism Village in 2025.', when: 'Under review' },
    { name: 'Laza and Ilisu', img: 'village-walk.jpg', text: 'Slow Food Travel villages with guesthouses, local food and rural trails.', when: 'Under review' }
  ];

  const FAQ = [
    ['What does one ticket mean in practice?', 'You book and pay once and get one QR code. Bus validators, train gates and your host scan the same code. Behind it, each partner still issues its own ticket, so nothing changes in how their services run.'],
    ['What happens if my flight is late?', 'Legs in a pass are linked. If a delay means you miss the train, you are moved to the next one at no extra cost, and your shuttle and host are told your new arrival time. If the last train has gone, you can choose a later option in My trip.'],
    ['Can I book without a flight?', 'Yes. The City Pass and Rail Pass start at the airport bus, and you can switch the flight off in any pass if you already have one.'],
    ['How is the price worked out?', 'Each service keeps its own price. Passes take 8 to 12 percent off ground transport, stays and experiences. Flight fares are shown as AZAL would sell them. All prices in this prototype are illustrative.'],
    ['Do I need a visa for Azerbaijan?', 'It depends on your nationality. Many visitors apply for an e-visa online before they travel. Check the official requirements for your passport before you book.'],
    ['How is the footprint estimated?', 'We compare the CO₂e of your ground journey with the same trip by private car, using standard emission factors. The method will be agreed with partners before launch. A climate contribution through a proposed partner is optional.']
  ];

  const NATIONALITIES = ['Azerbaijan', 'China', 'Croatia', 'France', 'Georgia', 'Germany', 'India', 'Israel', 'Italy', 'Japan', 'Kazakhstan', 'Netherlands', 'Pakistan', 'Poland', 'Qatar', 'Russia', 'Saudi Arabia', 'South Korea', 'Spain', 'Sweden', 'Türkiye', 'United Arab Emirates', 'United Kingdom', 'United States', 'Uzbekistan'];

  /* timetable rules (illustrative) */
  const T = { immigration: 40, busEvery: 20, busRide: 35, minConnect: 15, trains: ['08:10', '12:40', '16:20', '20:05'].map(toMin), railRide: 220, shuttleWait: 15, shuttleRide: 25 };
  const TRAIN_NO = { 490: '651', 760: '653', 980: '655', 1205: '657' };

  /* ---------------- State ---------------- */
  const defaultDate = addDays(todayIso(), 30);
  const state = {
    currency: store.get('gg.currency', 'AZN'),
    cart: store.get('gg.cart', []),
    booking: store.get('gg.booking', null),
    prefill: store.get('gg.prefill', null),
    builder: null,
    editing: null,
    passFilter: 'all',
    expFilter: 'all',
    routeStop: 2,
    promo: null,
    co: null,
    pvTab: 'overview',
    quiz: null
  };
  if (!RATES[state.currency]) state.currency = 'AZN';

  function save() {
    store.set('gg.cart', state.cart);
    store.set('gg.booking', state.booking);
    store.set('gg.currency', state.currency);
    store.set('gg.prefill', state.prefill);
  }

  /* ---------------- Lookups & formatting ---------------- */
  const tierById = (id) => TIERS.find((t) => t.id === id) || TIERS[2];
  const origin = (code) => ORIGINS.find((o) => o.code === code) || ORIGINS[0];
  const expById = (id) => EXPERIENCES.find((e) => e.id === id);
  const modeStyle = (m) => `--c:${(MODES[m] || MODES.explore).color}`;

  function money(azn) {
    const cur = state.currency;
    const v = azn * RATES[cur];
    try {
      return new Intl.NumberFormat('en-US', { style: 'currency', currency: cur, maximumFractionDigits: 0, minimumFractionDigits: 0 }).format(Math.round(v));
    } catch (e) { return `${cur} ${Math.round(v)}`; }
  }

  function travellersLabel(a, c) {
    return plural(a, 'adult') + (c ? `, ${plural(c, 'child', 'children')}` : '');
  }

  /* ---------------- Pricing ---------------- */
  function roomsFor(cfg) { return Math.max(1, Math.ceil(cfg.adults / 2)); }

  function groundCo2(cfg) {
    // kg CO2e per person, return trip (illustrative factors)
    const pass = (cfg.rail.on ? 225 * 2 * 0.035 : 0) + (cfg.airportBus ? 25 * 2 * 0.03 : 0);
    const car = cfg.rail.on ? (250 * 2 * 0.175) / 1.5 : (cfg.airportBus ? (25 * 2 * 0.175) / 1.5 : 0);
    return { pass, car };
  }

  function flightKg(cfg) {
    const pax = cfg.adults + cfg.children;
    if (cfg.flight.on) {
      const o = origin(cfg.flight.origin);
      return o.km * 2 * 0.095 * (cfg.flight.cabin === 'business' ? 2 : 1) * pax;
    }
    return groundCo2(cfg).pass * pax;
  }

  function priceConfig(cfg) {
    const tier = tierById(cfg.tierId);
    const A = cfg.adults, C = cfg.children;
    const units = A + C * 0.5;
    const lines = [];
    const add = (key, label, mode, amount, opts = {}) => {
      if (amount > 0) lines.push({ key, label, mode, amount: Math.round(amount), sub: opts.sub || '', disc: opts.disc !== false });
    };
    if (cfg.flight.on) {
      const o = origin(cfg.flight.origin);
      const biz = cfg.flight.cabin === 'business';
      add('flight', `AZAL flight, ${o.city} return`, 'flight', o.fare * (biz ? 2.6 : 1) * (A + C * 0.75), { sub: `${biz ? 'Business' : 'Economy'}, ${travellersLabel(A, C)}`, disc: false });
    }
    if (cfg.airportBus) add('bus', 'Airport bus, both ways', 'bus', PRICES.airportBus * units, { sub: 'GYD and 28 May' });
    if (cfg.rail.on) add('rail', 'Train Baku to Gabala, return', 'rail', PRICES.rail[cfg.rail.cls] * units, { sub: cfg.rail.cls === 'business' ? 'Business class' : 'Economy class' });
    if (cfg.shuttle && cfg.rail.on) add('shuttle', 'Gabala station shuttle', 'shuttle', PRICES.shuttle * units);
    if (cfg.stay !== 'none' && cfg.nights > 0) {
      const s = STAYS[cfg.stay];
      const rooms = roomsFor(cfg);
      add('stay', s.name, 'stay', s.rate * cfg.nights * rooms, { sub: `${plural(cfg.nights, 'night')}, ${plural(rooms, 'room')}` });
    }
    cfg.exps.forEach((id) => { const e = expById(id); if (e) add('exp-' + id, e.name, 'explore', e.price * units); });
    if (cfg.metroCard) add('metro', 'Metro and bus card, 72 h', 'city', PRICES.metro * units);
    if (cfg.esim !== 'none') add('esim', `eSIM, ${ESIM[cfg.esim].label}`, 'esim', ESIM[cfg.esim].price * A, { sub: plural(A, 'device') });
    if (cfg.taxi) add('taxi', 'BakuTaxi ride credit', 'city', PRICES.taxi, { disc: false });
    const discountable = sum(lines.filter((l) => l.disc).map((l) => l.amount));
    const discount = Math.round(discountable * (tier.discount || 0));
    const kg = flightKg(cfg);
    if (cfg.climate) {
      lines.push({ key: 'climate', label: 'Climate contribution', mode: 'climate', amount: Math.max(2, Math.round(kg * PRICES.climatePerKg)), sub: `covers ≈ ${Math.round(kg)} kg CO₂e`, disc: false });
    }
    const subtotal = sum(lines.map((l) => l.amount));
    const total = subtotal - discount;
    const local = sum(lines.filter((l) => ['stay', 'shuttle'].includes(l.key) || l.key.startsWith('exp-')).map((l) => l.amount));
    return { lines, subtotal, discount, total, perPerson: total / Math.max(1, A + C), kg, ground: groundCo2(cfg), local, tier };
  }

  function defaultConfig(tierId, overrides) {
    const tier = tierById(tierId);
    const d = clone(tier.defaults);
    const p = state.prefill || {};
    const cfg = Object.assign({ tierId: tier.id, date: p.date || defaultDate, adults: p.adults || 2, children: 0 }, d);
    if (p.origin && p.origin !== 'none') cfg.flight.origin = p.origin;
    if (p.origin === 'none') cfg.flight.on = false;
    if (typeof p.nights === 'number' && tier.id !== 'city' && p.nights > 0) cfg.nights = p.nights;
    if (cfg.date < todayIso()) cfg.date = defaultDate;
    return Object.assign(cfg, overrides || {});
  }

  function fromPrice(tier) {
    return priceConfig(defaultConfig(tier.id, { adults: 1, children: 0 })).total;
  }

  function itemTotal(item) {
    if (item.kind === 'pass') return priceConfig(item.cfg).total;
    const e = expById(item.expId);
    return e ? e.price * item.qty : 0;
  }

  function cartTotals() {
    let subtotal = 0, savings = 0, promoBase = 0;
    state.cart.forEach((item) => {
      if (item.kind === 'pass') {
        const p = priceConfig(item.cfg);
        subtotal += p.subtotal; savings += p.discount;
        const flight = (p.lines.find((l) => l.key === 'flight') || {}).amount || 0;
        const climate = (p.lines.find((l) => l.key === 'climate') || {}).amount || 0;
        promoBase += p.total - flight - climate;
      } else {
        const t = itemTotal(item); subtotal += t; promoBase += t;
      }
    });
    const promo = state.promo === 'GREEN10' ? Math.min(100, Math.round(promoBase * 0.1)) : 0;
    return { subtotal, savings, promo, total: subtotal - savings - promo, count: state.cart.length };
  }

  /* ---------------- Journey ---------------- */
  function nextBus(t) { const r = t % T.busEvery; return r === 0 ? t : t + (T.busEvery - r); }

  function computeJourney(cfg, opts = {}) {
    const delay = opts.delay || 0;
    const alt = opts.alt || 'auto';
    const legs = [];
    const o = cfg.flight.on ? origin(cfg.flight.origin) : null;
    const stay = cfg.stay !== 'none' && cfg.nights > 0 ? STAYS[cfg.stay] : null;
    const pax = cfg.adults + cfg.children;
    const seats = pax > 1 ? `Seats 21–${20 + pax}` : 'Seat 21';
    let arr = (o ? toMin(o.arr) : toMin('11:30')) + delay;

    legs.push({ key: 'flight', day: 0, mode: 'flight', time: arr, title: o ? `${o.no} ${o.city} to Baku` : 'Arrive at Heydar Aliyev Airport',
      desc: o ? `Departs ${o.code} ${o.dep}, lands GYD ${fmtTime(arr)}` : 'Your own flight. Add the number in My trip.', op: o ? 'AZAL' : '', extra: o ? [cfg.flight.cabin === 'business' ? 'Business' : 'Economy', pax === 1 ? 'Seat 14A' : (pax <= 3 ? `Row 14, ${pax} seats` : `Rows 14–${13 + Math.ceil(pax / 3)}`)] : [] });

    let cursor = arr + T.immigration;
    if (alt === 'private' && cfg.rail.on) {
      const dep = cursor + 10;
      legs.push({ key: 'private', day: 0, mode: 'shuttle', time: dep, title: 'Private transfer to Gabala', desc: `Driver meets you in arrivals. Arrives about ${fmtTime(dep + 195)}`, op: 'BakuTaxi', extra: ['Changed after delay'] });
      cursor = dep + 195;
    } else {
      if (cfg.airportBus) {
        const dep = nextBus(cursor);
        legs.push({ key: 'bus', day: 0, mode: 'bus', time: dep, title: 'Airport bus to 28 May', desc: `Stop A, arrivals level. Arrives 28 May ${fmtTime(dep + T.busRide)}`, op: 'BakuBus', extra: ['Scan pass QR'] });
        cursor = dep + T.busRide;
      } else {
        cursor += 45;
      }
      if (cfg.rail.on) {
        let dep = T.trains.find((t) => t >= cursor + T.minConnect);
        if (alt === 'later') {
          const later = T.trains.find((t) => dep != null && t > dep);
          if (later != null) dep = later;
        }
        let day = 0;
        if (dep == null) { dep = T.trains[0]; day = 1; }
        legs.push({ key: 'rail', day, mode: 'rail', time: dep, title: `Train ${TRAIN_NO[dep] || '651'} to Gabala`, desc: `Baku Railway Station, platform 2. Arrives Gabala ${fmtTime(dep + T.railRide)}`, op: 'ADY', extra: [cfg.rail.cls === 'business' ? 'Business, coach 1' : 'Economy, coach 3', seats] });
        cursor = dep + T.railRide + day * 1440;
      }
    }

    if (cfg.rail.on && (cfg.shuttle || alt === 'private')) {
      if (alt !== 'private') {
        const dep = cursor + T.shuttleWait;
        legs.push({ key: 'shuttle', day: Math.floor(dep / 1440), mode: 'shuttle', time: dep % 1440, title: 'Station shuttle', desc: stay ? `To ${stay.place}, arrives ${fmtTime(dep + T.shuttleRide)}` : `To Gabala town centre, arrives ${fmtTime(dep + T.shuttleRide)}`, op: 'Local operator', extra: [] });
        cursor = dep + T.shuttleRide;
      }
    }
    if (stay) {
      legs.push({ key: 'stay', day: Math.floor(cursor / 1440), mode: 'stay', time: (cursor + 5) % 1440, title: `Check in: ${stay.name}`, desc: `${stay.place}, ${plural(cfg.nights, 'night')}. Your host has your arrival time.`, op: 'Local host', extra: [] });
    }
    if (cfg.metroCard) {
      legs.push({ key: 'metro', day: 0, mode: 'city', time: arr + T.immigration, title: 'Metro and bus card active', desc: 'Tap the pass QR at metro gates and on city buses for 72 hours.', op: 'Baku Metro, BakuBus', extra: [] });
    }

    const maxDay = Math.max(1, cfg.nights - 1);
    const slots = ['09:30', '15:00', '18:00'].map(toMin);
    cfg.exps.forEach((id, i) => {
      const e = expById(id); if (!e) return;
      const day = 1 + (i % maxDay);
      legs.push({ key: 'exp-' + id, day, mode: 'explore', time: slots[Math.floor(i / maxDay) % slots.length], title: e.name, desc: `Meet your guide at your stay. Lasts about ${e.dur}.`, op: 'Local guide', extra: [] });
    });

    if (cfg.rail.on && cfg.nights > 0) {
      const d = cfg.nights;
      if (cfg.shuttle) legs.push({ key: 'r-shuttle', day: d, mode: 'shuttle', time: toMin('06:50'), title: 'Shuttle to Gabala station', desc: 'Pick-up at your stay', op: 'Local operator', extra: [] });
      legs.push({ key: 'r-rail', day: d, mode: 'rail', time: toMin('07:30'), title: 'Train 652 to Baku', desc: 'Arrives Baku Railway Station 11:10', op: 'ADY', extra: [cfg.rail.cls === 'business' ? 'Business, coach 1' : 'Economy, coach 4'] });
      if (cfg.airportBus) legs.push({ key: 'r-bus', day: d, mode: 'bus', time: toMin('11:20'), title: 'Airport bus to GYD', desc: 'From 28 May, arrives 11:55', op: 'BakuBus', extra: [] });
      if (o) legs.push({ key: 'r-flight', day: d, mode: 'flight', time: toMin('14:30'), title: `${o.back} Baku to ${o.city}`, desc: 'Check-in closes 13:45', op: 'AZAL', extra: [] });
    } else if (o) {
      legs.push({ key: 'r-flight', day: Math.max(1, cfg.nights || 3), mode: 'flight', time: toMin('14:30'), title: `${o.back} Baku to ${o.city}`, desc: 'Check-in closes 13:45', op: 'AZAL', extra: [] });
    }

    legs.forEach((l) => { if (l.time >= 1440) { l.day += Math.floor(l.time / 1440); l.time = l.time % 1440; } });
    legs.sort((a, b) => a.day - b.day || a.time - b.time);
    return legs;
  }

  /* ---------------- Shared render pieces ---------------- */
  const MODE_STRIP = ['flight', 'bus', 'rail', 'stay', 'explore'];

  function modesStrip(cfg) {
    const on = {
      flight: cfg.flight.on, bus: cfg.airportBus, rail: cfg.rail.on,
      stay: cfg.stay !== 'none' && cfg.nights > 0, explore: cfg.exps.length > 0
    };
    const label = MODE_STRIP.filter((m) => on[m]).map((m) => MODES[m].label).join(', ');
    return `<ul class="modes" aria-label="Included: ${esc(label || 'none')}">${MODE_STRIP.map((m) =>
      `<li class="${on[m] ? '' : 'off'}" style="${modeStyle(m)}" title="${MODES[m].label}${on[m] ? '' : ' (not included)'}">${icon(MODES[m].icon)}</li>`).join('')}</ul>`;
  }

  function passCard(tier, opts = {}) {
    const compact = !!opts.compact;
    if (tier.future) {
      return `<article class="pass-card pass-card--future ${opts.wide ? 'pass-card--wide' : ''} ${compact ? 'pass-card--compact' : ''}">
        <div class="pass-card__img"><img src="assets/img/${tier.img}" alt="Gate of Shusha fortress"><span class="chip chip--dark pass-card__badge">Later phase</span></div>
        <div class="pass-card__body">
          <h3 class="pass-card__name">${tier.name}</h3>
          <p class="pass-card__for">${tier.tagline}</p>
          ${compact ? '' : `<ul class="pass-card__incl">${tier.includes.map((i) => `<li><span class="dot" style="--c:var(--moss)"></span>${i}</li>`).join('')}</ul>`}
          <div class="pass-card__foot">
            <p class="price-from">Launch<strong>Phase 2</strong></p>
            <button class="btn btn--light btn--sm" type="button" data-action="notify">Get updates</button>
          </div>
        </div>
      </article>`;
    }
    const cfg = defaultConfig(tier.id, { adults: 1, children: 0 });
    const rec = opts.recommended ? 'is-recommended' : '';
    const badge = opts.recommended ? '<span class="chip chip--ok pass-card__badge">Matches your trip</span>' : (tier.badge ? `<span class="chip chip--outline pass-card__badge">${tier.badge}</span>` : '');
    const flightNote = cfg.flight.on ? `with flight from ${origin(cfg.flight.origin).city}` : 'per person, ground only';
    return `<article class="pass-card ${rec} ${compact ? 'pass-card--compact' : ''}">
      <div class="pass-card__img"><img src="assets/img/${tier.img}" alt="">${badge}</div>
      <div class="pass-card__body">
        <h3 class="pass-card__name">${tier.name}</h3>
        <p class="pass-card__for">${tier.tagline}</p>
        ${modesStrip(cfg)}
        ${compact ? '' : `<ul class="pass-card__incl">${tier.includes.map((i) => `<li>${icon('i-check', 'icon--sm')}${i}</li>`).join('')}</ul>`}
        <div class="pass-card__foot">
          <p class="price-from">From<strong>${money(fromPrice(tier))}</strong>${flightNote}</p>
          <button class="btn btn--primary btn--sm" type="button" data-action="customise" data-tier="${tier.id}">Customise</button>
        </div>
      </div>
    </article>`;
  }

  /* QR-like pattern (deterministic demo code, not a scannable QR) */
  function qrSvg(seed) {
    const N = 29;
    let h = 2166136261;
    for (let i = 0; i < seed.length; i++) { h ^= seed.charCodeAt(i); h = Math.imul(h, 16777619); }
    const rnd = () => { h += 0x6D2B79F5; let t = h; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    const cells = [];
    const finder = (x, y) => x < 7 && y < 7 ? (x === 0 || y === 0 || x === 6 || y === 6 || (x >= 2 && x <= 4 && y >= 2 && y <= 4)) : null;
    for (let y = 0; y < N; y++) {
      for (let x = 0; x < N; x++) {
        let v = null;
        const f1 = finder(x, y), f2 = finder(N - 1 - x, y), f3 = finder(x, N - 1 - y);
        if (f1 !== null) v = f1; else if (f2 !== null) v = f2; else if (f3 !== null) v = f3;
        else if ((x === 7 || y === 7) && (x < 8 && y < 8)) v = false;
        else if ((x === N - 8 && y < 8) || (y === 7 && x >= N - 8)) v = false;
        else if ((y === N - 8 && x < 8) || (x === 7 && y >= N - 8)) v = false;
        else if (y === 6) v = x % 2 === 0; else if (x === 6) v = y % 2 === 0;
        else v = rnd() > 0.52;
        if (v) cells.push(`<rect x="${x}" y="${y}" width="1.02" height="1.02"/>`);
      }
    }
    return `<svg viewBox="0 0 ${N} ${N}" role="img" aria-label="Demo pass code"><g fill="#15281F">${cells.join('')}</g></svg>`;
  }

  /* ---------------- Toasts ---------------- */
  function toast(msg, action) {
    const host = $('#toasts');
    const el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = `${icon('i-check')}<span>${msg}</span>${action ? (action.href ? `<a href="${action.href}">${action.label}</a>` : `<button type="button">${action.label}</button>`) : ''}`;
    if (action && action.onClick) el.querySelector('button').addEventListener('click', () => { action.onClick(); dismiss(); });
    if (action && action.href) el.querySelector('a').addEventListener('click', () => dismiss());
    host.appendChild(el);
    while (host.children.length > 2) host.firstElementChild.remove();
    function dismiss() { el.classList.add('out'); setTimeout(() => el.remove(), 260); }
    setTimeout(dismiss, 4200);
  }

  /* ---------------- Modal ---------------- */
  const modal = $('#modal');
  function openModal(html, opts = {}) {
    $('#modalContent').innerHTML = html;
    modal.classList.toggle('modal--wide', !!opts.wide);
    if (!modal.open) {
      if (typeof modal.showModal === 'function') modal.showModal(); else modal.setAttribute('open', '');
    }
    const first = $('#modalContent').querySelector('input, select, button:not(.modal__close), a');
    if (first && opts.focus !== false) setTimeout(() => first.focus(), 30);
  }
  function closeModal() { if (modal.open) { if (typeof modal.close === 'function') modal.close(); else modal.removeAttribute('open'); } }
  modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });

  /* ---------------- Cart drawer ---------------- */
  let lastFocus = null;
  function openCart() {
    renderDrawer();
    lastFocus = document.activeElement;
    $('#drawerBackdrop').hidden = false;
    const d = $('#cartDrawer');
    d.classList.add('is-open');
    d.setAttribute('aria-hidden', 'false');
    setTimeout(() => d.focus(), 50);
  }
  function closeCart() {
    const d = $('#cartDrawer');
    if (!d.classList.contains('is-open')) return;
    d.classList.remove('is-open');
    d.setAttribute('aria-hidden', 'true');
    $('#drawerBackdrop').hidden = true;
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  function itemMeta(item) {
    if (item.kind === 'pass') {
      const tier = tierById(item.cfg.tierId);
      return { img: tier.img, title: tier.name, sub: `${fmtDate(item.cfg.date)}, ${travellersLabel(item.cfg.adults, item.cfg.children)}` };
    }
    const e = expById(item.expId);
    return { img: e.img, title: e.name, sub: `${fmtDate(item.date)}, ${plural(item.qty, 'person', 'people')}` };
  }

  function renderDrawer() {
    const body = $('#drawerBody'), foot = $('#drawerFoot');
    if (!state.cart.length) {
      body.innerHTML = `<div class="empty" style="border:0;padding:48px 8px"><span class="mode-icon" style="${modeStyle('explore')}">${icon('i-bag')}</span><h2>Your cart is empty</h2><p>Start with a pass, or add a single experience in Gabala.</p><div class="empty__actions"><a class="btn btn--primary" href="#passes">Compare passes</a></div></div>`;
      foot.innerHTML = '';
      return;
    }
    body.innerHTML = state.cart.map((item) => {
      const m = itemMeta(item);
      return `<div class="d-item"><img src="assets/img/${m.img}" alt=""><div><strong>${esc(m.title)}</strong><span>${esc(m.sub)}</span></div><span class="d-item__price">${money(itemTotal(item))}</span></div>`;
    }).join('');
    const t = cartTotals();
    foot.innerHTML = `${t.savings ? `<div class="d-total" style="font-weight:600;font-size:.9375rem;color:var(--ok)"><span>Pass savings</span><span>−${money(t.savings)}</span></div>` : ''}
      <div class="d-total"><span>Total</span><span>${money(t.total)}</span></div>
      <a class="btn btn--primary btn--block" href="#checkout">Checkout</a>
      <a class="btn btn--secondary btn--block" href="#cart">View cart</a>`;
  }

  function updateCartCount(bump) {
    const n = state.cart.length;
    const el = $('#cartCount');
    el.hidden = n === 0;
    el.textContent = n;
    $('.cart-btn').setAttribute('aria-label', `Open cart, ${plural(n, 'item')}`);
    if (bump) { el.classList.remove('bump'); void el.offsetWidth; el.classList.add('bump'); }
  }

  /* =========================================================
     PAGES
     ========================================================= */

  /* ---------------- Home ---------------- */
  function renderHome() {
    // planner
    const from = $('#pFrom');
    if (!from.options.length) {
      from.innerHTML = ORIGINS.map((o) => `<option value="${o.code}">${o.city} (${o.code})</option>`).join('') + '<option value="none">I already have a flight</option>';
      const p = state.prefill || {};
      from.value = p.origin || 'IST';
      $('#pDate').value = p.date && p.date >= todayIso() ? p.date : defaultDate;
      $('#pDate').min = todayIso();
      if (p.adults) $('#pAdults').value = String(p.adults);
      if (typeof p.nights === 'number') $('#pNights').value = String(p.nights);
    }
    renderRouteBoard();
    $('#homePasses').innerHTML = TIERS.map((t) => passCard(t, { compact: true })).join('');
    $('#destGrid').innerHTML = DESTINATIONS.map((d) => `<article class="dest"><img src="assets/img/${d.img}" alt="${esc(d.name)}"><div class="dest__body"><h3>${d.name}</h3><p>${d.text}</p><div class="dest__foot"><span class="chip">${d.when}</span><button class="btn btn--light btn--sm" type="button" data-action="notify" data-dest="${esc(d.name)}">Get updates</button></div></div></article>`).join('');
    $('#expCount').textContent = `${EXPERIENCES.length} to choose from`;
    if (!$('#faqList').children.length) {
      $('#faqList').innerHTML = FAQ.map((f, i) => `<div class="acc-item"><h3><button class="acc-trigger" type="button" aria-expanded="${i === 0}" aria-controls="faq-${i}" id="faqb-${i}" data-action="acc">${f[0]}${icon('i-chevron-down')}</button></h3><div class="acc-panel" id="faq-${i}" role="region" aria-labelledby="faqb-${i}" ${i === 0 ? '' : 'hidden'}><p>${f[1]}</p></div></div>`).join('');
    }
  }

  function renderRouteBoard() {
    const active = state.routeStop;
    const stops = ROUTE_STOPS.map((s, i) => {
      const m = MODES[s.mode];
      return `<li class="route__stop ${i === active ? 'is-active' : ''}" style="--seg:${m.color}">
        <span class="route__mode" title="${m.label}">${icon(m.icon)}</span>
        <button class="route__node" type="button" data-action="route-stop" data-i="${i}" aria-pressed="${i === active}" aria-label="${esc(s.name)}, ${esc(s.title)}"></button>
        <span class="route__name">${s.name}</span>
        <span class="route__time">${s.time}</span>
      </li>`;
    }).join('');
    const s = ROUTE_STOPS[active];
    const m = MODES[s.mode];
    const passes = s.passes.map((id) => `<a href="#build-${id}" data-action="customise" data-tier="${id}">${tierById(id).name}</a>`).join(', ');
    $('#routeBoard').innerHTML = `<ol class="route" aria-label="Journey from the airport to Gabala">${stops}</ol>
      <div class="route-detail" aria-live="polite">
        <img class="route-detail__img" src="assets/img/${s.img}" alt="" style="${s.contain ? 'object-fit:contain;padding:28px;background:color-mix(in srgb, var(--flight) 10%, white)' : ''}">
        <div>
          <h3>${s.title}</h3>
          <div class="route-detail__meta"><span class="chip chip--mode" style="${modeStyle(s.mode)}">${icon(m.icon)}${m.label}</span><span class="chip">${esc(s.operator)}</span><span class="chip">${s.time}</span></div>
          <p>${s.text}</p>
          <p class="route-detail__passes">Included in: ${passes}</p>
        </div>
      </div>`;
  }

  /* ---------------- Passes ---------------- */
  function recommendedTier() {
    const p = state.prefill;
    if (!p) return null;
    if (p.nights === 0) return 'city';
    if (p.origin === 'none') return 'rail';
    if (p.nights >= 4) return 'slow-gabala';
    return 'flight-to-forest';
  }

  function renderPasses() {
    $$('#passFilter button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.filter === state.passFilter)));
    const rec = recommendedTier();
    const note = $('#prefillNote');
    if (state.prefill) {
      const p = state.prefill;
      note.hidden = false;
      note.innerHTML = `${icon('i-sparkle')}<span>Showing prices for arrival on <strong>${fmtDate(p.date)}</strong>, ${plural(p.adults, 'adult')}${p.origin === 'none' ? ', own flight' : `, flying from ${origin(p.origin).city}`}. Prices on cards are per person.</span><button class="btn btn--ghost btn--sm" type="button" data-action="clear-prefill" style="margin-left:auto">Clear</button>`;
    } else { note.hidden = true; }
    const list = TIERS.filter((t) => {
      if (state.passFilter === 'all') return true;
      if (t.future) return false;
      return state.passFilter === 'flight' ? t.defaults.flight.on : !t.defaults.flight.on;
    });
    $('#passGrid').innerHTML = list.map((t) => passCard(t, { recommended: t.id === rec, wide: t.future })).join('');
    renderCompare();
  }

  function renderCompare() {
    const tiers = BOOKABLE;
    const d = (t) => t.defaults;
    const yes = (txt) => `<span class="yes">${icon('i-check', 'icon--sm')}${txt ? ` ${txt}` : ''}</span><span class="sr-only">Included</span>`;
    const opt = '<span class="opt">Add-on</span>';
    const rows = [
      ['flight', 'AZAL return flight', (t) => d(t).flight.on ? yes() : opt],
      ['bus', 'Airport bus, both ways', (t) => d(t).airportBus ? yes() : opt],
      ['rail', 'Train Baku to Gabala', (t) => d(t).rail.on ? yes(d(t).rail.cls === 'business' ? 'Business' : 'Economy') : opt],
      ['shuttle', 'Gabala station shuttle', (t) => d(t).shuttle ? yes() : opt],
      ['stay', 'Stay in Gabala', (t) => d(t).stay !== 'none' ? yes(`${d(t).nights} nights`) : opt],
      ['explore', 'Local experiences', (t) => d(t).exps.length ? yes(String(d(t).exps.length)) : opt],
      ['city', 'Metro and bus card, 72 h', (t) => d(t).metroCard ? yes() : opt],
      ['esim', 'eSIM data', (t) => d(t).esim !== 'none' ? yes(ESIM[d(t).esim].label.split(',')[0]) : opt],
      ['city', 'BakuTaxi ride credit', (t) => d(t).taxi ? yes() : opt],
      ['climate', 'Climate contribution', (t) => d(t).climate ? yes() : opt]
    ];
    $('#compareTable').innerHTML = `<table class="ctable">
      <thead><tr><th scope="col">Included by default</th>${tiers.map((t) => `<th scope="col">${t.name}</th>`).join('')}</tr></thead>
      <tbody>${rows.map((r) => `<tr><th scope="row"><span class="mode-icon mode-icon--sm" style="${modeStyle(r[0])}">${icon(MODES[r[0]].icon)}</span>${r[1]}</th>${tiers.map((t) => `<td>${r[2](t)}</td>`).join('')}</tr>`).join('')}
        <tr><th scope="row"><span class="mode-icon mode-icon--sm" style="${modeStyle('climate')}">${icon('i-tag')}</span>Pass saving on ground, stays and experiences</th>${tiers.map((t) => `<td><strong>${Math.round(t.discount * 100)}%</strong></td>`).join('')}</tr>
      </tbody>
      <tfoot><tr><th scope="row">From, per person</th>${tiers.map((t) => `<td>${money(fromPrice(t))}</td>`).join('')}</tr>
      <tr><th scope="row"></th>${tiers.map((t) => `<td><button class="btn btn--secondary btn--sm" type="button" data-action="customise" data-tier="${t.id}">Customise</button></td>`).join('')}</tr></tfoot>
    </table>`;
  }

  /* ---------------- Builder ---------------- */
  function switchRow(field, title, desc, mode, priceKey) {
    return `<div class="b-row">
      <div class="b-row__main"><span class="mode-icon mode-icon--sm" style="${modeStyle(mode)}">${icon(MODES[mode].icon)}</span><div><div class="b-row__title">${title}</div><div class="b-row__desc">${desc}</div></div></div>
      <div class="b-row__end"><span class="b-price" data-price-for="${priceKey}"></span>
        <label class="switch"><input type="checkbox" data-bfield="${field}"><span class="switch__track"></span><span class="sr-only">${title}</span></label></div>
    </div>`;
  }

  function stepperField(label, field, hint) {
    return `<div class="field"><span class="label" id="lbl-${field}">${label}</span>
      <div class="stepper" role="group" aria-labelledby="lbl-${field}">
        <button type="button" data-action="step" data-field="${field}" data-delta="-1" aria-label="Fewer">${icon('i-minus', 'icon--sm')}</button>
        <output data-out="${field}" aria-live="polite"></output>
        <button type="button" data-action="step" data-field="${field}" data-delta="1" aria-label="More">${icon('i-plus', 'icon--sm')}</button>
      </div>${hint ? `<span class="field__hint">${hint}</span>` : ''}</div>`;
  }

  function renderBuilder(tierId) {
    const tier = tierById(tierId);
    if (tier.future) { location.hash = '#passes'; return; }
    if (!state.builder || state.builder.tierId !== tier.id) state.builder = defaultConfig(tier.id);
    const editing = state.editing && state.cart.find((i) => i.uid === state.editing);

    $('#builder').innerHTML = `
      <nav class="crumbs" aria-label="Breadcrumb"><a href="#passes">Passes</a>${icon('i-chevron-right')}<span aria-current="page">${editing ? 'Edit pass' : 'Customise'}</span></nav>
      <div class="builder-head">
        <div><h1 class="page-title">${editing ? 'Edit your pass' : 'Customise your pass'}</h1><p>Start from a pass, then change anything. The price updates as you go.</p></div>
        <div class="seg tier-switch" role="group" aria-label="Starting pass">${BOOKABLE.map((t) => `<button type="button" data-action="tier-switch" data-tier="${t.id}" aria-pressed="false">${t.name}</button>`).join('')}</div>
      </div>
      <div class="builder">
        <div class="b-sections">
          <section class="b-section" aria-labelledby="bs-basics">
            <div class="b-section__head"><span class="mode-icon" style="--c:var(--pine)">${icon('i-calendar')}</span><div><h2 id="bs-basics">Trip basics</h2><p>When you land in Baku and who is travelling</p></div></div>
            <div class="b-grid">
              <div class="field"><label for="bDate">Arrival date</label><input id="bDate" type="date" data-bfield="date" min="${todayIso()}"></div>
              ${stepperField('Nights in Gabala', 'nights')}
              ${stepperField('Adults', 'adults')}
              ${stepperField('Children', 'children', 'Under 12, half price on the ground')}
            </div>
          </section>

          <section class="b-section" aria-labelledby="bs-flight">
            <div class="b-section__head"><span class="mode-icon" style="${modeStyle('flight')}">${icon('i-plane')}</span><div><h2 id="bs-flight">Flight</h2><p>AZAL return flight to Baku</p></div>
              <label class="switch"><input type="checkbox" data-bfield="flightOn"><span class="switch__track"></span><span class="switch__text">Include</span></label></div>
            <div id="flightBody">
              <div class="b-grid b-grid--2">
                <div class="field"><label for="bOrigin">Flying from</label><select id="bOrigin" data-bfield="origin">${ORIGINS.map((o) => `<option value="${o.code}">${o.city} (${o.code})</option>`).join('')}</select></div>
                <div class="field"><span class="label">Cabin</span><div class="seg" role="group" aria-label="Cabin"><button type="button" data-action="set" data-field="cabin" data-value="econ">Economy</button><button type="button" data-action="set" data-field="cabin" data-value="business">Business</button></div></div>
              </div>
              <div class="flight-card" id="flightCard"></div>
            </div>
            <p class="b-note" id="flightOff">${icon('i-info')}<span>You can add your own flight number after booking, so we can protect your connection to the train.</span></p>
          </section>

          <section class="b-section" aria-labelledby="bs-ground">
            <div class="b-section__head"><span class="mode-icon" style="${modeStyle('rail')}">${icon('i-train')}</span><div><h2 id="bs-ground">Getting around</h2><p>Bus, train and city travel, all on the same QR code</p></div></div>
            ${switchRow('airportBus', 'Airport bus, both ways', 'GYD to 28 May interchange, about 35 minutes', 'bus', 'bus')}
            ${switchRow('railOn', 'Train Baku to Gabala, return', 'Reserved seats on electric trains, about 3 h 40 min', 'rail', 'rail')}
            <div class="b-row" id="railClassRow"><div class="b-row__main" style="padding-left:46px"><div class="b-row__desc">Train class</div></div>
              <div class="seg" role="group" aria-label="Train class"><button type="button" data-action="set" data-field="railCls" data-value="econ">Economy</button><button type="button" data-action="set" data-field="railCls" data-value="business">Business</button></div></div>
            ${switchRow('shuttle', 'Gabala station shuttle', 'To your stay and back, timed to the train', 'shuttle', 'shuttle')}
            ${switchRow('metroCard', 'Metro and bus card', '72 hours of unlimited travel in Baku', 'city', 'metro')}
            ${switchRow('taxi', 'BakuTaxi ride credit', 'For late arrivals or heavy bags', 'city', 'taxi')}
          </section>

          <section class="b-section" aria-labelledby="bs-stay">
            <div class="b-section__head"><span class="mode-icon" style="${modeStyle('stay')}">${icon('i-bed')}</span><div><h2 id="bs-stay">Stay in Gabala</h2><p id="roomsNote"></p></div></div>
            <div class="options options--4" role="radiogroup" aria-labelledby="bs-stay">
              ${Object.keys(STAYS).map((k) => `<label class="opt opt--plain opt--radio"><input type="radio" name="stay" value="${k}" data-bfield="stay"><span class="opt__check">${icon('i-check')}</span><span class="opt__body"><span class="opt__title">${STAYS[k].name}</span><span class="opt__desc">${STAYS[k].desc}</span><span class="opt__price">${k === 'none' ? ' ' : `${money(STAYS[k].rate)} per room per night`}</span></span></label>`).join('')}
            </div>
          </section>

          <section class="b-section" aria-labelledby="bs-exp">
            <div class="b-section__head"><span class="mode-icon" style="${modeStyle('explore')}">${icon('i-mountain')}</span><div><h2 id="bs-exp">Experiences</h2><p>Run by local guides and hosts. Price per adult.</p></div></div>
            <div class="options options--3">
              ${EXPERIENCES.map((e) => `<label class="opt"><input type="checkbox" value="${e.id}" data-bfield="exp"><img class="opt__img" src="assets/img/${e.img}" alt=""><span class="opt__check">${icon('i-check')}</span><span class="opt__body"><span class="opt__title">${e.name}</span><span class="opt__desc">${e.dur}</span><span class="opt__price">${money(e.price)}</span></span></label>`).join('')}
            </div>
          </section>

          <section class="b-section" aria-labelledby="bs-esim">
            <div class="b-section__head"><span class="mode-icon" style="${modeStyle('esim')}">${icon('i-wifi')}</span><div><h2 id="bs-esim">Stay connected</h2><p>Local eSIM for each adult. Install before you fly. Provider to be confirmed.</p></div></div>
            <div class="options options--4" role="radiogroup" aria-labelledby="bs-esim">
              ${Object.keys(ESIM).map((k) => `<label class="opt opt--plain opt--radio"><input type="radio" name="esim" value="${k}" data-bfield="esim"><span class="opt__check">${icon('i-check')}</span><span class="opt__body"><span class="opt__title">${ESIM[k].label.split(',')[0]}</span><span class="opt__desc">${k === 'none' ? 'Use my own roaming' : ESIM[k].label.split(', ')[1]}</span><span class="opt__price">${k === 'none' ? ' ' : money(ESIM[k].price)}</span></span></label>`).join('')}
            </div>
          </section>

          <section class="b-section" aria-labelledby="bs-climate">
            <div class="b-section__head"><span class="mode-icon" style="${modeStyle('climate')}">${icon('i-leaf')}</span><div><h2 id="bs-climate">Climate contribution</h2><p id="climateDesc"></p></div>
              <label class="switch"><input type="checkbox" data-bfield="climate"><span class="switch__track"></span><span class="switch__text">Add</span></label></div>
            <p class="b-note">${icon('i-info')}<span>Proposed partner: CarbonClick, not yet agreed. Funds would go to verified carbon projects and sustainable aviation fuel.</span></p>
          </section>
        </div>
        <aside class="summary" id="summary" aria-label="Price summary"></aside>
      </div>
      <div class="mobile-bar" id="mobileBar"></div>`;
    refreshBuilder();
  }

  function syncBuilderInputs() {
    const c = state.builder;
    const set = (sel, fn) => $$(sel, $('#builder')).forEach(fn);
    set('[data-bfield="date"]', (el) => { if (el.value !== c.date) el.value = c.date; });
    set('[data-bfield="origin"]', (el) => { el.value = c.flight.origin; });
    set('[data-bfield="flightOn"]', (el) => { el.checked = c.flight.on; });
    set('[data-bfield="airportBus"]', (el) => { el.checked = c.airportBus; });
    set('[data-bfield="railOn"]', (el) => { el.checked = c.rail.on; });
    set('[data-bfield="shuttle"]', (el) => { el.checked = c.shuttle; el.disabled = !c.rail.on; });
    set('[data-bfield="metroCard"]', (el) => { el.checked = c.metroCard; });
    set('[data-bfield="taxi"]', (el) => { el.checked = c.taxi; });
    set('[data-bfield="climate"]', (el) => { el.checked = c.climate; });
    set('[data-bfield="stay"]', (el) => { el.checked = el.value === c.stay; });
    set('[data-bfield="esim"]', (el) => { el.checked = el.value === c.esim; });
    set('[data-bfield="exp"]', (el) => { el.checked = c.exps.includes(el.value); });
    set('[data-action="set"][data-field="cabin"]', (el) => el.setAttribute('aria-pressed', String(el.dataset.value === c.flight.cabin)));
    set('[data-action="set"][data-field="railCls"]', (el) => el.setAttribute('aria-pressed', String(el.dataset.value === c.rail.cls)));
    set('[data-action="tier-switch"]', (el) => el.setAttribute('aria-pressed', String(el.dataset.tier === c.tierId)));
    const limits = { nights: [0, 7], adults: [1, 8], children: [0, 6] };
    Object.keys(limits).forEach((f) => {
      const out = $(`[data-out="${f}"]`); if (out) out.textContent = c[f];
      $$(`[data-action="step"][data-field="${f}"]`).forEach((b) => {
        const d = Number(b.dataset.delta);
        b.disabled = d < 0 ? c[f] <= limits[f][0] : c[f] >= limits[f][1];
      });
    });
  }

  function refreshBuilder() {
    const c = state.builder;
    if (!c || !$('#summary')) return;
    syncBuilderInputs();
    const p = priceConfig(c);
    const priceOf = (k) => (p.lines.find((l) => l.key === k) || {}).amount;
    $$('[data-price-for]').forEach((el) => { const v = priceOf(el.dataset.priceFor); el.textContent = v ? money(v) : ''; });

    $('#flightBody').hidden = !c.flight.on;
    $('#flightOff').hidden = c.flight.on;
    $('#railClassRow').hidden = !c.rail.on;
    if (c.flight.on) {
      const o = origin(c.flight.origin);
      $('#flightCard').innerHTML = `<div class="flight-card__times"><div><strong>${o.dep}</strong><span>${o.code}</span></div><span class="flight-card__line"></span><div><strong>${o.arr}</strong><span>GYD</span></div></div>
        <div><div class="b-row__title">${o.no} ${o.city} to Baku</div><div class="b-row__desc">Return ${o.back} on ${fmtDate(addDays(c.date, Math.max(1, c.nights || 3)))}. Times are illustrative.</div><div class="b-price" style="margin-top:4px">${money(priceOf('flight') || 0)}</div></div>
        <img src="assets/img/azal-aircraft.png" alt="">`;
    }
    const rooms = roomsFor(c);
    $('#roomsNote').textContent = c.nights > 0 ? `${plural(c.nights, 'night')}, ${plural(rooms, 'room')} for ${travellersLabel(c.adults, c.children)}` : 'Add at least one night to book a stay';
    $('#climateDesc').textContent = `Covers an estimated ${Math.round(p.kg)} kg CO₂e for ${c.flight.on ? 'your flights' : 'your ground journey'}: ${money(Math.max(2, Math.round(p.kg * PRICES.climatePerKg)))}`;

    const tier = tierById(c.tierId);
    const editing = state.editing && state.cart.find((i) => i.uid === state.editing);
    const g = p.ground;
    $('#summary').innerHTML = `
      <div class="summary__head"><h2>${tier.name}</h2><p>${fmtDate(c.date)}${c.nights ? ` to ${fmtDate(addDays(c.date, c.nights))}` : ''}, ${travellersLabel(c.adults, c.children)}</p></div>
      <div class="summary__body">
        ${modesStrip(c)}
        <ul class="lines">${p.lines.map((l) => `<li><span><span class="dot" style="${modeStyle(l.mode)}"></span><span>${esc(l.label)}${l.sub ? `<span class="sub">${esc(l.sub)}</span>` : ''}</span></span><span>${money(l.amount)}</span></li>`).join('') || '<li><span>Nothing selected yet</span><span></span></li>'}
        ${p.discount ? `<li class="save"><span>Pass saving, ${Math.round(tier.discount * 100)}%</span><span>−${money(p.discount)}</span></li>` : ''}</ul>
        <div class="total"><span>Total</span><strong>${money(p.total)}</strong></div>
        <p class="total-pp">${money(p.perPerson)} per traveller</p>
        ${c.rail.on ? `<p class="eco-note">${icon('i-leaf')}<span>Ground journey ≈ ${Math.round(g.pass)} kg CO₂e per person, against ≈ ${Math.round(g.car)} kg by private car. Estimate.</span></p>` : '<div style="height:16px"></div>'}
        <button class="btn btn--primary btn--block btn--lg" type="button" data-action="${editing ? 'update-cart' : 'add-pass'}">${editing ? 'Update cart' : 'Add to cart'}</button>
        <a class="btn btn--ghost btn--block" href="#passes">Compare passes</a>
      </div>`;
    $('#mobileBar').innerHTML = `<div><strong>${money(p.total)}</strong><span>${travellersLabel(c.adults, c.children)}</span></div>
      <div class="mobile-bar__btns"><button class="btn btn--secondary btn--sm" type="button" data-action="open-summary">Details</button><button class="btn btn--primary btn--sm" type="button" data-action="${editing ? 'update-cart' : 'add-pass'}">${editing ? 'Update' : 'Add to cart'}</button></div>`;
  }

  function builderField(el) {
    const c = state.builder; if (!c) return;
    const f = el.dataset.bfield;
    switch (f) {
      case 'date': if (el.value) c.date = el.value; break;
      case 'origin': c.flight.origin = el.value; break;
      case 'flightOn': c.flight.on = el.checked; break;
      case 'airportBus': c.airportBus = el.checked; break;
      case 'railOn': c.rail.on = el.checked; if (!el.checked) c.shuttle = false; else if (c.stay !== 'none') c.shuttle = true; break;
      case 'shuttle': c.shuttle = el.checked; break;
      case 'metroCard': c.metroCard = el.checked; break;
      case 'taxi': c.taxi = el.checked; break;
      case 'climate': c.climate = el.checked; break;
      case 'stay': c.stay = el.value; if (c.stay !== 'none' && c.nights === 0) c.nights = 2; break;
      case 'esim': c.esim = el.value; break;
      case 'exp': c.exps = el.checked ? Array.from(new Set(c.exps.concat(el.value))) : c.exps.filter((x) => x !== el.value); break;
      default: return;
    }
    refreshBuilder();
  }

  function addPassToCart(update) {
    const c = state.builder;
    if (!c.date || c.date < todayIso()) { toast('Choose an arrival date from today onwards'); const d = $('#bDate'); if (d) d.focus(); return; }
    const p = priceConfig(c);
    if (p.total <= 0) { toast('Add at least one service to your pass'); return; }
    if (update && state.editing) {
      const item = state.cart.find((i) => i.uid === state.editing);
      if (item) item.cfg = clone(c);
      state.editing = null;
      save(); updateCartCount(true);
      toast('Pass updated');
      location.hash = '#cart';
      return;
    }
    state.cart.push({ uid: uid(), kind: 'pass', cfg: clone(c) });
    save(); updateCartCount(true);
    openCart();
  }

  /* ---------------- Discover ---------------- */
  function renderDiscover() {
    $('#expFilter').innerHTML = EXP_CATS.map((c) => `<button role="tab" type="button" aria-selected="${c.id === state.expFilter}" data-action="filter-exp" data-cat="${c.id}">${c.label}</button>`).join('');
    const list = EXPERIENCES.filter((e) => state.expFilter === 'all' || e.cat === state.expFilter);
    $('#expGrid').innerHTML = list.map((e) => `<article class="exp-card">
      <div class="exp-card__img"><img src="assets/img/${e.img}" alt=""><span class="chip">${icon(e.icon)}${EXP_CATS.find((c) => c.id === e.cat).label}</span></div>
      <div class="exp-card__body">
        <h3>${e.name}</h3>
        <div class="exp-card__meta"><span>${icon('i-clock')}${e.dur}</span><span>${icon('i-pin')}Gabala district</span><span>${icon('i-user')}Local guide</span></div>
        <p>${e.desc}</p>
        <div class="exp-card__foot"><span class="exp-card__price">${money(e.price)} <small>per adult</small></span><button class="btn btn--primary btn--sm" type="button" data-action="add-exp" data-id="${e.id}">${icon('i-plus', 'icon--sm')}Add to trip</button></div>
      </div></article>`).join('') || '<p class="empty-filter">No experiences in this category yet.</p>';
  }

  function addExperience(id) {
    const e = expById(id); if (!e) return;
    const existing = state.cart.find((i) => i.kind === 'exp' && i.expId === id);
    if (existing) existing.qty = Math.min(12, existing.qty + 1);
    else {
      const pass = state.cart.find((i) => i.kind === 'pass');
      const date = pass ? addDays(pass.cfg.date, 1) : addDays((state.prefill && state.prefill.date) || defaultDate, 1);
      state.cart.push({ uid: uid(), kind: 'exp', expId: id, qty: pass ? pass.cfg.adults : 1, date });
    }
    save(); updateCartCount(true);
    toast(`${esc(e.name)} added`, { label: 'View cart', href: '#cart' });
  }

  /* ---------------- Cart page ---------------- */
  function renderCartPage() {
    const host = $('#cartPage');
    if (!state.cart.length) {
      host.innerHTML = `<div class="empty"><span class="mode-icon" style="${modeStyle('explore')}">${icon('i-bag')}</span><h2>Your cart is empty</h2><p>Choose a pass for the whole journey, or add an experience in Gabala on its own.</p><div class="empty__actions"><a class="btn btn--primary" href="#passes">Compare passes</a><a class="btn btn--secondary" href="#discover">Discover Gabala</a></div></div>`;
      return;
    }
    const t = cartTotals();
    host.innerHTML = `<div class="cart-layout">
      <ul class="cart-list">${state.cart.map(cartItemHtml).join('')}</ul>
      <aside class="order-box" aria-label="Order summary">
        <h2>Order summary</h2>
        ${orderLines(t)}
        <form class="promo" data-form="promo"><label class="sr-only" for="promoInput">Promo code</label><input id="promoInput" placeholder="Promo code" value="${state.promo || ''}" autocomplete="off"><button class="btn btn--secondary btn--sm" type="submit">Apply</button></form>
        <p class="promo-msg ${state.promo ? 'ok' : ''}" id="promoMsg" aria-live="polite">${state.promo ? 'GREEN10 applied: 10% off ground services and experiences' : 'Demo code: GREEN10'}</p>
        <a class="btn btn--primary btn--block btn--lg" href="#checkout" style="margin-top:12px">Continue to checkout</a>
        <ul class="trust">
          <li>${icon('i-ticket')}One payment and one QR code for every leg</li>
          <li>${icon('i-shield')}Protected connections between flight, bus and train</li>
          <li>${icon('i-refresh')}Free changes up to 48 hours before travel (to be confirmed with partners)</li>
        </ul>
      </aside></div>`;
  }

  function orderLines(t) {
    return `<ul class="lines">
      <li><span>Services</span><span>${money(t.subtotal)}</span></li>
      ${t.savings ? `<li class="save"><span>Pass savings</span><span>−${money(t.savings)}</span></li>` : ''}
      ${t.promo ? `<li class="save"><span>Promo GREEN10</span><span>−${money(t.promo)}</span></li>` : ''}
    </ul>
    <div class="total"><span>Total</span><strong>${money(t.total)}</strong></div>
    <p class="total-pp">Taxes included. Charged in ${state.currency === 'AZN' ? 'AZN' : `AZN, shown in ${state.currency}`}</p>`;
  }

  function cartItemHtml(item) {
    if (item.kind === 'pass') {
      const c = item.cfg, tier = tierById(c.tierId), p = priceConfig(c);
      return `<li class="cart-item">
        <img class="cart-item__img" src="assets/img/${tier.img}" alt="">
        <div>
          <h3>${tier.name}</h3>
          <div class="cart-item__meta"><span>${icon('i-calendar')}${fmtDate(c.date)}${c.nights ? ` to ${fmtDate(addDays(c.date, c.nights))}` : ''}</span><span>${icon('i-user')}${travellersLabel(c.adults, c.children)}</span>${c.flight.on ? `<span>${icon('i-plane')}From ${origin(c.flight.origin).city}</span>` : ''}</div>
          ${modesStrip(c)}
          <details><summary>What's included (${p.lines.length})</summary>
            <ul class="lines">${p.lines.map((l) => `<li><span><span class="dot" style="${modeStyle(l.mode)}"></span>${esc(l.label)}</span><span>${money(l.amount)}</span></li>`).join('')}
            ${p.discount ? `<li class="save"><span>Pass saving</span><span>−${money(p.discount)}</span></li>` : ''}</ul></details>
        </div>
        <div class="cart-item__end"><span class="cart-item__price">${money(p.total)}</span>
          <div class="cart-item__actions"><button class="btn btn--ghost btn--sm" type="button" data-action="edit-item" data-uid="${item.uid}">${icon('i-edit', 'icon--sm')}Edit</button><button class="btn btn--danger-ghost btn--sm" type="button" data-action="remove-item" data-uid="${item.uid}">${icon('i-trash', 'icon--sm')}Remove</button></div></div>
      </li>`;
    }
    const e = expById(item.expId);
    return `<li class="cart-item">
      <img class="cart-item__img" src="assets/img/${e.img}" alt="">
      <div><h3>${e.name}</h3>
        <div class="cart-item__meta"><span>${icon('i-calendar')}${fmtDate(item.date)}</span><span>${icon('i-clock')}${e.dur}</span><span>${money(e.price)} per person</span></div>
        <div style="margin-top:12px" class="qty" role="group" aria-label="Number of people">
          <button type="button" data-action="qty" data-uid="${item.uid}" data-delta="-1" aria-label="One fewer person" ${item.qty <= 1 ? 'disabled' : ''}>${icon('i-minus')}</button>
          <output aria-live="polite">${item.qty}</output>
          <button type="button" data-action="qty" data-uid="${item.uid}" data-delta="1" aria-label="One more person" ${item.qty >= 12 ? 'disabled' : ''}>${icon('i-plus')}</button>
        </div>
      </div>
      <div class="cart-item__end"><span class="cart-item__price">${money(itemTotal(item))}</span>
        <div class="cart-item__actions"><button class="btn btn--danger-ghost btn--sm" type="button" data-action="remove-item" data-uid="${item.uid}">${icon('i-trash', 'icon--sm')}Remove</button></div></div>
    </li>`;
  }

  /* ---------------- Checkout ---------------- */
  function travellersNeeded() {
    let adults = 0, children = 0;
    state.cart.forEach((i) => {
      if (i.kind === 'pass') { adults = Math.max(adults, i.cfg.adults); children = Math.max(children, i.cfg.children); }
      else adults = Math.max(adults, Math.min(i.qty, 8));
    });
    return { adults: Math.max(1, adults), children };
  }
  const needsPassport = () => state.cart.some((i) => i.kind === 'pass' && (i.cfg.flight.on || i.cfg.rail.on));

  function ensureCheckoutState() {
    const need = travellersNeeded();
    if (!state.co) state.co = { step: 1, maxStep: 1, travellers: [], contact: { email: '', code: '+994', phone: '', diet: 'none', access: [], notes: '', whatsapp: true }, pay: { method: 'card', name: '', number: '', exp: '', cvc: '', country: '', terms: false }, errors: {} };
    const list = [];
    for (let i = 0; i < need.adults; i++) list.push(Object.assign({ type: 'adult', first: '', last: '', nat: '', passport: '' }, state.co.travellers.filter((t) => t.type === 'adult')[i] || {}));
    for (let i = 0; i < need.children; i++) list.push(Object.assign({ type: 'child', first: '', last: '', dob: '' }, state.co.travellers.filter((t) => t.type === 'child')[i] || {}));
    state.co.travellers = list;
  }

  const V = {
    name: (v) => !v.trim() ? 'Enter a name as it appears on the passport' : (!/^[\p{L}][\p{L}\s'’.-]*$/u.test(v.trim()) ? 'Use letters only' : ''),
    nat: (v) => v ? '' : 'Choose a nationality',
    passport: (v) => !v.trim() ? 'Enter the passport number' : (!/^[A-Za-z0-9]{6,9}$/.test(v.replace(/\s/g, '')) ? 'Passport numbers have 6 to 9 letters and digits' : ''),
    dob: (v) => {
      if (!v) return 'Enter a date of birth';
      if (v > todayIso()) return 'Date of birth cannot be in the future';
      const pass = state.cart.find((i) => i.kind === 'pass');
      const travel = parseDate(pass ? pass.cfg.date : todayIso());
      const d = parseDate(v); const age = travel.getFullYear() - d.getFullYear() - ((travel.getMonth() < d.getMonth() || (travel.getMonth() === d.getMonth() && travel.getDate() < d.getDate())) ? 1 : 0);
      return age >= 12 ? 'Children must be under 12 on the travel date' : '';
    },
    email: (v) => !v.trim() ? 'Enter an email address' : (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? 'Enter an email like name@example.com' : ''),
    phone: (v) => { const d = v.replace(/[\s()-]/g, ''); return !d ? 'Enter a mobile number' : (!/^\d{6,12}$/.test(d) ? 'Use 6 to 12 digits, without the country code' : ''); },
    required: (v) => v ? '' : 'Choose an option',
    cardName: (v) => v.trim().length < 2 ? 'Enter the name on the card' : '',
    card: (v) => { const d = v.replace(/\s/g, ''); if (!d) return 'Enter the card number'; if (!/^\d{13,19}$/.test(d) || !luhn(d)) return 'Check the card number'; return ''; },
    exp: (v) => {
      const m = /^(\d{2})\s?\/\s?(\d{2})$/.exec(v.trim()); if (!m) return 'Use the format MM/YY';
      const mm = Number(m[1]), yy = 2000 + Number(m[2]); if (mm < 1 || mm > 12) return 'Month must be 01 to 12';
      const now = new Date(); if (yy < now.getFullYear() || (yy === now.getFullYear() && mm < now.getMonth() + 1)) return 'This card has expired';
      return '';
    },
    cvc: (v) => /^\d{3,4}$/.test(v.trim()) ? '' : 'Enter the 3 or 4 digit code',
    terms: (v) => v ? '' : 'Accept the booking conditions to continue'
  };
  function luhn(num) { let s = 0, dbl = false; for (let i = num.length - 1; i >= 0; i--) { let n = Number(num[i]); if (dbl) { n *= 2; if (n > 9) n -= 9; } s += n; dbl = !dbl; } return s % 10 === 0; }
  function cardBrand(num) { const d = num.replace(/\s/g, ''); if (/^4/.test(d)) return 'Visa'; if (/^(5[1-5]|2[2-7])/.test(d)) return 'Mastercard'; if (/^3[47]/.test(d)) return 'Amex'; return ''; }

  function getPath(path) { return path.split('.').reduce((o, k) => (o == null ? o : o[k]), state.co); }
  function setPath(path, value) { const ks = path.split('.'); const last = ks.pop(); const o = ks.reduce((a, k) => a[k], state.co); o[last] = value; }

  function fieldHtml(o) {
    const val = getPath(o.path);
    const err = state.co.errors[o.path];
    const id = 'f-' + o.path.replace(/\./g, '-');
    const attrs = `id="${id}" name="${o.path}" data-co="${o.path}" data-v="${o.v || ''}" ${err ? `aria-invalid="true" aria-describedby="${id}-err"` : ''} ${o.attrs || ''}`;
    let control;
    if (o.type === 'select') control = `<select ${attrs}>${o.options.map((op) => `<option value="${esc(op[0])}" ${String(val) === String(op[0]) ? 'selected' : ''}>${esc(op[1])}</option>`).join('')}</select>`;
    else if (o.type === 'textarea') control = `<textarea ${attrs} rows="3">${esc(val)}</textarea>`;
    else control = `<input type="${o.type || 'text'}" value="${esc(val)}" ${attrs}>`;
    return `<div class="field ${o.cls || ''} ${err ? 'is-invalid' : ''}"><label for="${id}">${o.label}</label>${o.affix ? `<div class="input-affix">${control}${o.affix}</div>` : control}${err ? `<span class="field__error" id="${id}-err">${icon('i-alert', 'icon--sm')}${err}</span>` : (o.hint ? `<span class="field__hint">${o.hint}</span>` : '')}</div>`;
  }

  function stepFields(step) {
    const f = [];
    if (step === 1) {
      state.co.travellers.forEach((t, i) => {
        f.push([`travellers.${i}.first`, 'name'], [`travellers.${i}.last`, 'name']);
        if (t.type === 'adult') { f.push([`travellers.${i}.nat`, 'nat']); if (needsPassport()) f.push([`travellers.${i}.passport`, 'passport']); }
        else f.push([`travellers.${i}.dob`, 'dob']);
      });
    } else if (step === 2) {
      f.push(['contact.email', 'email'], ['contact.phone', 'phone']);
    } else if (step === 3) {
      if (state.co.pay.method === 'card') f.push(['pay.name', 'cardName'], ['pay.number', 'card'], ['pay.exp', 'exp'], ['pay.cvc', 'cvc']);
      f.push(['pay.country', 'required'], ['pay.terms', 'terms']);
    }
    return f;
  }

  function validateStep(step) {
    let ok = true;
    stepFields(step).forEach(([path, rule]) => {
      const msg = V[rule](getPath(path));
      if (msg) { state.co.errors[path] = msg; ok = false; } else delete state.co.errors[path];
    });
    return ok;
  }

  function renderCheckout() {
    const host = $('#checkout');
    if (!state.cart.length) {
      host.innerHTML = `<div class="empty"><span class="mode-icon" style="${modeStyle('explore')}">${icon('i-bag')}</span><h2>Nothing to check out yet</h2><p>Add a pass or an experience to your cart first.</p><div class="empty__actions"><a class="btn btn--primary" href="#passes">Compare passes</a></div></div>`;
      return;
    }
    ensureCheckoutState();
    const co = state.co;
    const steps = ['Travellers', 'Contact', 'Payment'];
    const t = cartTotals();
    const natOpts = [['', 'Choose']].concat(NATIONALITIES.map((n) => [n, n]));
    let body = '';
    const errCount = stepFields(co.step).filter(([p]) => co.errors[p]).length;
    const alert = errCount ? `<div class="form-alert" role="alert">${icon('i-alert')}<span>${errCount === 1 ? 'One field needs' : `${errCount} fields need`} your attention.</span></div>` : '';

    if (co.step === 1) {
      body = `<div class="form-card"><div class="form-card__head"><div><h2>Who is travelling</h2><p>Names must match passports. ${needsPassport() ? 'ADY and AZAL need passport numbers for tickets.' : ''}</p></div><button class="btn btn--ghost btn--sm" type="button" data-action="fill-sample">${icon('i-sparkle', 'icon--sm')}Fill sample details</button></div>
        ${alert}
        ${co.travellers.map((tr, i) => `<div class="traveller"><h3>${icon('i-user', 'icon--sm')}${tr.type === 'adult' ? `Adult ${i + 1}${i === 0 ? ', lead traveller' : ''}` : `Child ${i + 1 - co.travellers.filter((x) => x.type === 'adult').length}`}</h3>
          <div class="form-grid">
            ${fieldHtml({ path: `travellers.${i}.first`, label: 'First name', v: 'name', attrs: 'autocomplete="given-name"' })}
            ${fieldHtml({ path: `travellers.${i}.last`, label: 'Last name', v: 'name', attrs: 'autocomplete="family-name"' })}
            ${tr.type === 'adult' ? fieldHtml({ path: `travellers.${i}.nat`, label: 'Nationality', type: 'select', options: natOpts, v: 'nat' }) : fieldHtml({ path: `travellers.${i}.dob`, label: 'Date of birth', type: 'date', v: 'dob', attrs: `max="${todayIso()}"` })}
            ${tr.type === 'adult' && needsPassport() ? fieldHtml({ path: `travellers.${i}.passport`, label: 'Passport number', v: 'passport', attrs: 'autocapitalize="characters" spellcheck="false"', hint: '6 to 9 letters and digits' }) : ''}
          </div></div>`).join('')}
        <div class="info-box">${icon('i-info')}<span>Check whether you need an e-visa for Azerbaijan before you travel. This prototype does not check entry rules.</span></div>
      </div>`;
    } else if (co.step === 2) {
      body = `<div class="form-card"><div class="form-card__head"><div><h2>Contact and preferences</h2><p>We send tickets and live travel alerts here.</p></div><button class="btn btn--ghost btn--sm" type="button" data-action="fill-sample">${icon('i-sparkle', 'icon--sm')}Fill sample details</button></div>
        ${alert}
        <div class="form-grid">
          ${fieldHtml({ path: 'contact.email', label: 'Email', type: 'email', v: 'email', attrs: 'autocomplete="email"', cls: 'span-2' })}
          ${fieldHtml({ path: 'contact.code', label: 'Country code', type: 'select', options: [['+994', 'Azerbaijan +994'], ['+90', 'Türkiye +90'], ['+971', 'UAE +971'], ['+44', 'United Kingdom +44'], ['+49', 'Germany +49'], ['+33', 'France +33'], ['+39', 'Italy +39'], ['+1', 'United States +1'], ['+7', 'Kazakhstan / Russia +7'], ['+995', 'Georgia +995'], ['+966', 'Saudi Arabia +966'], ['+974', 'Qatar +974']] })}
          ${fieldHtml({ path: 'contact.phone', label: 'Mobile number', type: 'tel', v: 'phone', attrs: 'autocomplete="tel-national" inputmode="tel"' })}
          ${fieldHtml({ path: 'contact.diet', label: 'Food preferences for hosts', type: 'select', options: [['none', 'No preference'], ['vegetarian', 'Vegetarian'], ['vegan', 'Vegan'], ['halal', 'Halal'], ['gluten', 'Gluten-free'], ['allergy', 'Allergy, see notes']] })}
          <div class="field"><span class="label">Updates</span><label class="check" style="min-height:46px;align-items:center"><input type="checkbox" data-co="contact.whatsapp" ${co.contact.whatsapp ? 'checked' : ''}>Send live alerts by WhatsApp as well as email</label></div>
          <div class="field span-all"><span class="label">Accessibility</span><div class="checks">
            ${[['stepfree', 'Step-free access on trains and shuttles'], ['assist', 'Assistance at the airport'], ['quiet', 'Quiet carriage where available']].map((a) => `<label class="check"><input type="checkbox" data-co-access="${a[0]}" ${co.contact.access.includes(a[0]) ? 'checked' : ''}>${a[1]}</label>`).join('')}
          </div></div>
          ${fieldHtml({ path: 'contact.notes', label: 'Notes for your host or guide (optional)', type: 'textarea', cls: 'span-all' })}
        </div></div>`;
    } else {
      const brand = cardBrand(co.pay.number);
      body = `<div class="form-card"><div class="form-card__head"><div><h2>Payment</h2><p>Demo only. Do not enter real card details; use the test card.</p></div><button class="btn btn--ghost btn--sm" type="button" data-action="fill-sample">${icon('i-sparkle', 'icon--sm')}Use test card</button></div>
        ${alert}
        <div class="pay-methods" role="radiogroup" aria-label="Payment method">
          ${[['card', 'Card', 'i-card'], ['apple', 'Apple Pay', 'i-phone'], ['google', 'Google Pay', 'i-phone']].map((m) => `<label class="opt opt--plain opt--radio"><input type="radio" name="paymethod" value="${m[0]}" data-co-method ${co.pay.method === m[0] ? 'checked' : ''}><span class="opt__check">${icon('i-check')}</span><span class="opt__body">${icon(m[2])}<span class="opt__title">${m[1]}</span></span></label>`).join('')}
        </div>
        ${co.pay.method === 'card' ? `<div class="form-grid">
          ${fieldHtml({ path: 'pay.name', label: 'Name on card', v: 'cardName', attrs: 'autocomplete="off"', cls: 'span-2' })}
          ${fieldHtml({ path: 'pay.number', label: 'Card number', v: 'card', attrs: 'inputmode="numeric" autocomplete="off" maxlength="23" placeholder="1234 5678 9012 3456"', cls: 'span-2', affix: brand ? `<span class="card-brand" style="position:absolute;right:14px;top:50%;transform:translateY(-50%)">${brand}</span>` : icon('i-lock', 'icon--sm'), hint: 'Test card: 4242 4242 4242 4242' })}
          ${fieldHtml({ path: 'pay.exp', label: 'Expiry date', v: 'exp', attrs: 'inputmode="numeric" autocomplete="off" placeholder="MM/YY" maxlength="5"' })}
          ${fieldHtml({ path: 'pay.cvc', label: 'Security code', v: 'cvc', attrs: 'inputmode="numeric" autocomplete="off" maxlength="4" placeholder="123"' })}
        </div>` : `<div class="wallet-pane">${icon('i-phone', 'icon--lg')}<p style="margin-top:8px">You will confirm with ${co.pay.method === 'apple' ? 'Apple Pay' : 'Google Pay'} on your device. In this prototype the wallet step is simulated.</p></div>`}
        <div class="form-grid" style="margin-top:16px">
          ${fieldHtml({ path: 'pay.country', label: 'Billing country', type: 'select', options: [['', 'Choose']].concat(NATIONALITIES.map((n) => [n, n])), v: 'required' })}
        </div>
        <div class="field ${co.errors['pay.terms'] ? 'is-invalid' : ''}" style="margin-top:18px"><label class="check"><input type="checkbox" data-co="pay.terms" id="f-pay-terms" ${co.pay.terms ? 'checked' : ''} ${co.errors['pay.terms'] ? 'aria-invalid="true" aria-describedby="f-pay-terms-err"' : ''}>I accept the booking conditions and the protected connection policy. Each partner's own conditions of carriage apply.</label>${co.errors['pay.terms'] ? `<span class="field__error" id="f-pay-terms-err">${icon('i-alert', 'icon--sm')}${co.errors['pay.terms']}</span>` : ''}</div>
      </div>`;
    }

    const nav = steps.map((s, i) => {
      const n = i + 1;
      const cls = n === co.step ? 'is-current' : (n < co.maxStep || n < co.step ? 'is-done' : '');
      return `<li class="${cls}"><button type="button" data-action="co-step" data-step="${n}" ${n > co.maxStep ? 'disabled' : ''} ${n === co.step ? 'aria-current="step"' : ''}><span class="n">${n < co.step ? icon('i-check', 'icon--sm') : n}</span><span>${s}</span></button></li>`;
    }).join('');

    host.innerHTML = `<div class="checkout">
      <div>
        <ol class="stepper-nav" aria-label="Checkout steps">${nav}</ol>
        <form id="coForm" novalidate>${body}
          <div class="form-actions">
            ${co.step > 1 ? `<button class="btn btn--secondary" type="button" data-action="co-back">${icon('i-arrow-left', 'icon--sm')}Back</button>` : '<a class="btn btn--ghost" href="#cart">Back to cart</a>'}
            ${co.step < 3 ? `<button class="btn btn--primary btn--lg" type="submit">Continue</button>` : `<button class="btn btn--primary btn--lg" type="submit" id="payBtn">${icon('i-lock', 'icon--sm')}Pay ${money(t.total)}</button>`}
          </div>
          ${co.step === 3 ? `<p class="secure" style="margin-top:12px;justify-content:flex-end">${icon('i-shield')}Simulated payment. Card details stay in this browser tab and are not stored.</p>` : ''}
        </form>
      </div>
      <aside class="order-box" aria-label="Order summary">
        <h2>Your order</h2>
        <ul class="lines" style="margin-bottom:12px">${state.cart.map((item) => { const m = itemMeta(item); return `<li><span><span>${esc(m.title)}<span class="sub">${esc(m.sub)}</span></span></span><span>${money(itemTotal(item))}</span></li>`; }).join('')}</ul>
        ${orderLines(t)}
      </aside>
    </div>`;
  }

  function coFieldInput(el, commit) {
    const path = el.dataset.co;
    let v = el.type === 'checkbox' ? el.checked : el.value;
    if (path === 'pay.number') { const d = String(v).replace(/\D/g, '').slice(0, 19); v = d.replace(/(.{4})/g, '$1 ').trim(); if (el.value !== v) el.value = v; }
    if (path === 'pay.exp' && typeof v === 'string') { const d = v.replace(/\D/g, '').slice(0, 4); v = d.length > 2 ? `${d.slice(0, 2)}/${d.slice(2)}` : d; if (el.value !== v) el.value = v; }
    if (path.endsWith('.passport') && typeof v === 'string') { v = v.toUpperCase(); if (el.value !== v) el.value = v; }
    setPath(path, v);
    const rule = el.dataset.v || (path === 'pay.terms' ? 'terms' : '');
    if (!rule || !V[rule]) return;
    const msg = V[rule](v);
    const had = !!state.co.errors[path];
    if (commit || had) {
      if (msg && commit) state.co.errors[path] = msg; else if (!msg) delete state.co.errors[path];
      paintFieldError(el, commit ? msg : (msg && had ? state.co.errors[path] : ''));
    }
    if (path === 'pay.number') {
      const affix = el.parentElement.querySelector('.card-brand, .icon');
      const b = cardBrand(v);
      if (affix && b) affix.outerHTML = `<span class="card-brand" style="position:absolute;right:14px;top:50%;transform:translateY(-50%)">${b}</span>`;
    }
  }

  function paintFieldError(el, msg) {
    const field = el.closest('.field'); if (!field) return;
    let err = field.querySelector('.field__error');
    const hint = field.querySelector('.field__hint');
    field.classList.toggle('is-invalid', !!msg);
    if (msg) {
      el.setAttribute('aria-invalid', 'true');
      if (!err) { err = document.createElement('span'); err.className = 'field__error'; err.id = el.id + '-err'; field.appendChild(err); }
      err.innerHTML = `${icon('i-alert', 'icon--sm')}${msg}`;
      el.setAttribute('aria-describedby', err.id);
      if (hint) hint.hidden = true;
    } else {
      el.removeAttribute('aria-invalid');
      if (err) err.remove();
      if (hint) hint.hidden = false;
    }
  }

  function fillSample() {
    const co = state.co;
    if (co.step === 1) {
      const adults = [['Emma', 'Novak', 'Croatia', 'P7731942'], ['Luka', 'Novak', 'Croatia', 'P7731958'], ['Sara', 'Lindqvist', 'Sweden', 'AA4410273'], ['Omar', 'Haddad', 'United Arab Emirates', 'N2287711'], ['Yuki', 'Tanaka', 'Japan', 'TK0938124'], ['Marco', 'Rossi', 'Italy', 'YA1123456'], ['Anna', 'Schmidt', 'Germany', 'C01X00T47'], ['Daniel', 'Cohen', 'United Kingdom', '533380006']];
      const kids = [['Mia', 'Novak', addDays(todayIso(), -365 * 7)], ['Leo', 'Novak', addDays(todayIso(), -365 * 4)], ['Ivy', 'Novak', addDays(todayIso(), -365 * 9)]];
      let a = 0, k = 0;
      co.travellers.forEach((t) => {
        if (t.type === 'adult') { const s = adults[a++ % adults.length]; Object.assign(t, { first: s[0], last: s[1], nat: s[2], passport: s[3] }); }
        else { const s = kids[k++ % kids.length]; Object.assign(t, { first: s[0], last: s[1], dob: s[2] }); }
      });
    } else if (co.step === 2) {
      Object.assign(co.contact, { email: 'emma.novak@example.com', code: '+44', phone: '7700 900123', diet: 'vegetarian' });
    } else {
      Object.assign(co.pay, { method: 'card', name: `${(co.travellers[0] && co.travellers[0].first) || 'Emma'} ${(co.travellers[0] && co.travellers[0].last) || 'Novak'}`, number: '4242 4242 4242 4242', exp: `12/${String((new Date().getFullYear() + 3) % 100).padStart(2, '0')}`, cvc: '123', country: (co.travellers[0] && co.travellers[0].nat) || 'Croatia', terms: true });
    }
    co.errors = {};
    renderCheckout();
  }

  function submitCheckout() {
    const co = state.co;
    if (!validateStep(co.step)) {
      renderCheckout();
      const first = $('#coForm [aria-invalid="true"]');
      if (first) first.focus();
      return;
    }
    if (co.step < 3) {
      co.step += 1; co.maxStep = Math.max(co.maxStep, co.step);
      renderCheckout();
      $('#checkout').scrollIntoView({ block: 'start' });
      const f = $('#coForm input, #coForm select'); if (f) f.focus({ preventScroll: true });
      return;
    }
    const btn = $('#payBtn');
    btn.disabled = true;
    btn.innerHTML = '<span class="spinner" aria-hidden="true"></span>Processing payment';
    setTimeout(() => {
      const t = cartTotals();
      const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
      let ref = 'GG-'; for (let i = 0; i < 6; i++) ref += chars[Math.floor(Math.random() * chars.length)];
      state.booking = {
        ref, createdAt: new Date().toISOString(), items: clone(state.cart), totals: t, currency: state.currency,
        travellers: co.travellers.map((x) => ({ type: x.type, first: x.first, last: x.last })),
        contact: { email: co.contact.email, phone: `${co.contact.code} ${co.contact.phone}`, diet: co.contact.diet, whatsapp: co.contact.whatsapp },
        payMethod: co.pay.method, delay: 0, alt: 'auto', acknowledged: false, esimInstalled: false
      };
      state.cart = []; state.co = null; state.promo = null; state.builder = null; state.editing = null;
      save(); updateCartCount(false);
      location.hash = '#confirmation';
    }, 1500);
  }

  /* ---------------- Confirmation ---------------- */
  function legsHtml(legs, baseline) {
    let lastDay = -1;
    return `<ol class="legs">${legs.map((l) => {
      const m = MODES[l.mode];
      const before = baseline && baseline.find((b) => b.key === l.key);
      const changed = before && (before.time !== l.time || before.day !== l.day);
      const dayHead = l.day !== lastDay ? `<li class="legs-day">${l.day === 0 ? 'Arrival day' : `Day ${l.day + 1}`}${l.dayDate ? `, ${l.dayDate}` : ''}</li>` : '';
      lastDay = l.day;
      return `${dayHead}<li class="leg ${changed ? 'is-changed' : ''}" style="${modeStyle(l.mode)}">
        <span class="leg__time">${fmtTime(l.time)}${changed ? `<s>${fmtTime(before.time)}</s>` : ''}</span>
        <span class="mode-icon" style="${modeStyle(l.mode)}">${icon(m.icon)}</span>
        <div class="leg__body"><div class="leg__title">${esc(l.title)}</div><div class="leg__desc">${esc(l.desc)}</div>
          ${(l.extra && l.extra.length) || l.op ? `<div class="leg__extra">${l.op ? `<span class="chip chip--outline">${esc(l.op)}</span>` : ''}${(l.extra || []).map((x) => `<span class="chip">${esc(x)}</span>`).join('')}</div>` : ''}</div>
      </li>`;
    }).join('')}</ol>`;
  }

  function withDates(legs, date) { return legs.map((l) => Object.assign({}, l, { dayDate: fmtDate(addDays(date, l.day)) })); }

  function renderConfirmation() {
    const host = $('#confirmation');
    const b = state.booking;
    if (!b) {
      host.innerHTML = `<div class="empty" style="margin-top:48px"><span class="mode-icon" style="${modeStyle('explore')}">${icon('i-ticket')}</span><h2>No booking yet</h2><p>Once you pay, your tickets and journey appear here.</p><div class="empty__actions"><a class="btn btn--primary" href="#passes">Compare passes</a><button class="btn btn--secondary" type="button" data-action="load-sample">Load a sample booking</button></div></div>`;
      return;
    }
    const lead = b.travellers[0] || { first: 'Guest', last: '' };
    const passes = b.items.filter((i) => i.kind === 'pass');
    const exps = b.items.filter((i) => i.kind === 'exp');
    const tickets = passes.map((item, idx) => {
      const c = item.cfg, tier = tierById(c.tierId);
      const legs = withDates(computeJourney(c), c.date);
      return `<article class="ticket">
        <div class="ticket__main">
          <div class="ticket__band"><h2>${tier.name}</h2><span>${fmtDate(c.date)}${c.nights ? ` to ${fmtDate(addDays(c.date, c.nights))}` : ''}, ${travellersLabel(c.adults, c.children)}</span></div>
          <div class="ticket__route">${legsHtml(legs)}</div>
        </div>
        <div class="ticket__stub">
          <div class="qr">${qrSvg(b.ref + idx)}</div>
          <strong>${esc(lead.first)} ${esc(lead.last)}${b.travellers.length > 1 ? ` +${b.travellers.length - 1}` : ''}</strong>
          <span>${b.ref}${passes.length > 1 ? `-${idx + 1}` : ''}</span>
          <span>Show this code on every leg</span>
        </div>
      </article>`;
    }).join('');
    const expBlock = exps.length ? `<section class="exp-tickets"><h2>Experiences</h2>${exps.map((i) => { const e = expById(i.expId); return `<div class="exp-row"><img src="assets/img/${e.img}" alt=""><div><strong>${e.name}</strong><span>${fmtDate(i.date)}, 09:30, ${plural(i.qty, 'person', 'people')}</span></div><span class="chip chip--ok">${icon('i-check')}Confirmed</span></div>`; }).join('')}</section>` : '';
    const primary = passes[0] && passes[0].cfg;
    const p = primary ? priceConfig(primary) : null;
    const localShare = p && p.total ? Math.round((p.local / p.total) * 100) : 0;
    const esim = primary && primary.esim !== 'none';

    host.innerHTML = `
      <div class="conf-head"><span class="conf-check">${icon('i-check')}</span><div><h1 id="confTitle">Your trip is booked</h1><p>Confirmation sent to <strong>${esc(b.contact.email)}</strong>. Booking reference <strong>${b.ref}</strong>.</p></div></div>
      <div class="conf-layout">
        <div>${tickets}${expBlock}
          <p class="fine" style="margin-top:16px">Flight numbers, train times and seats are illustrative. The QR pattern is a demo and does not scan.</p>
        </div>
        <aside class="conf-side">
          <div class="side-card"><h2>Booking</h2><p class="ref">${b.ref}</p>
            <dl class="kv" style="margin-top:12px"><div><dt>Paid</dt><dd>${money(b.totals.total)}</dd></div><div><dt>Method</dt><dd>${b.payMethod === 'card' ? 'Card' : b.payMethod === 'apple' ? 'Apple Pay' : 'Google Pay'}</dd></div><div><dt>Travellers</dt><dd>${b.travellers.length}</dd></div></dl>
          </div>
          <div class="side-card conf-actions no-print">
            <a class="btn btn--primary btn--block" href="#trip">${icon('i-pin', 'icon--sm')}Open My trip</a>
            ${EMBED || APP ? `<button class="btn btn--secondary btn--block" type="button" data-action="copy-itinerary">${icon(APP ? 'i-send' : 'i-calendar', 'icon--sm')}${APP ? 'Share itinerary' : 'Copy itinerary'}</button>` : `<button class="btn btn--secondary btn--block" type="button" data-action="download-ics">${icon('i-calendar', 'icon--sm')}Add to calendar</button>
            <button class="btn btn--secondary btn--block" type="button" data-action="print">${icon('i-print', 'icon--sm')}Print itinerary</button>`}
          </div>
          ${esim ? `<div class="side-card no-print"><h2>Your eSIM</h2><p class="muted" style="font-size:.9375rem">${ESIM[primary.esim].label}. Install it before you fly; it connects when you land in Baku.</p><button class="btn btn--secondary btn--block" style="margin-top:12px" type="button" data-action="install-esim">${icon('i-qr', 'icon--sm')}Show eSIM code</button></div>` : ''}
          ${p && primary.rail.on ? `<div class="side-card"><h2>Trip footprint</h2><p class="stat-big">${Math.round(p.ground.pass)} kg</p><p class="muted" style="font-size:.875rem">CO₂e per person for the ground journey, against about ${Math.round(p.ground.car)} kg by private car. ${localShare ? `About ${localShare}% of your spend goes to local hosts and guides.` : ''}</p></div>` : ''}
        </aside>
      </div>`;
  }

  function downloadIcs() {
    const b = state.booking; if (!b) return;
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
    const ev = [];
    b.items.filter((i) => i.kind === 'pass').forEach((item) => {
      computeJourney(item.cfg, { delay: b.delay, alt: b.alt }).forEach((l, i) => {
        const date = addDays(item.cfg.date, l.day).replace(/-/g, '');
        const start = `${date}T${fmtTime(l.time).replace(':', '')}00`;
        const endMin = l.time + 60;
        const end = endMin >= 1440 ? `${date}T235900` : `${date}T${fmtTime(endMin).replace(':', '')}00`;
        ev.push(['BEGIN:VEVENT', `UID:${b.ref}-${i}@greengateway.demo`, `DTSTAMP:${stamp}`, `DTSTART:${start}`, `DTEND:${end}`, `SUMMARY:${l.title}`, `DESCRIPTION:${l.desc} (Booking ${b.ref})`, 'END:VEVENT'].join('\r\n'));
      });
    });
    b.items.filter((i) => i.kind === 'exp').forEach((item, i) => {
      const e = expById(item.expId); const d = item.date.replace(/-/g, '');
      ev.push(['BEGIN:VEVENT', `UID:${b.ref}-x${i}@greengateway.demo`, `DTSTAMP:${stamp}`, `DTSTART:${d}T093000`, `DTEND:${d}T123000`, `SUMMARY:${e.name}`, `DESCRIPTION:Booking ${b.ref}`, 'END:VEVENT'].join('\r\n'));
    });
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Green Gateway//Prototype//EN', ...ev, 'END:VCALENDAR'].join('\r\n');
    const url = URL.createObjectURL(new Blob([ics], { type: 'text/calendar' }));
    const a = document.createElement('a'); a.href = url; a.download = `green-gateway-${b.ref}.ics`;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    toast('Calendar file downloaded');
  }

  function copyItinerary() {
    const b = state.booking; if (!b) return;
    const lines = [`Green Gateway booking ${b.ref}`];
    b.items.filter((i) => i.kind === 'pass').forEach((item) => {
      lines.push('', `${tierById(item.cfg.tierId).name}, ${fmtDateLong(item.cfg.date)}`);
      computeJourney(item.cfg, { delay: b.delay, alt: b.alt }).forEach((l) => lines.push(`${fmtDate(addDays(item.cfg.date, l.day))} ${fmtTime(l.time)}  ${l.title}. ${l.desc}`));
    });
    b.items.filter((i) => i.kind === 'exp').forEach((i) => lines.push(`${fmtDate(i.date)} 09:30  ${expById(i.expId).name}`));
    const text = lines.join('\n');
    if (APP && window.GGAndroid && typeof window.GGAndroid.share === 'function') { window.GGAndroid.share(text); return; }
    try {
      navigator.clipboard.writeText(text).then(() => toast('Itinerary copied'), () => toast('Copying is not available here'));
    } catch (e) { toast('Copying is not available here'); }
  }

  function showEsim() {
    const b = state.booking;
    openModal(`<h2 id="modalTitle">Install your eSIM</h2><p class="modal__lead">Scan this with the phone you will travel with, before you leave home.</p>
      <div class="modal__body" style="grid-template-columns:180px 1fr;align-items:center">
        <div class="qr" style="width:180px;height:180px;border:1px solid var(--line)">${qrSvg('esim' + (b ? b.ref : 'demo'))}</div>
        <ol style="padding-left:20px;display:grid;gap:8px;color:var(--ink-2)"><li>Open Settings, then Mobile data</li><li>Choose Add eSIM and scan the code</li><li>Turn on data roaming for this line when you land</li></ol>
      </div>
      <p class="fine" style="margin-top:16px">Demo code. The eSIM provider is not yet confirmed.</p>
      <div class="modal__actions"><button class="btn btn--primary" type="button" data-action="esim-done">I've installed it</button></div>`);
  }

  /* ---------------- My trip ---------------- */
  function sampleBooking() {
    const cfg = defaultConfig('flight-to-forest', { date: addDays(todayIso(), 12), adults: 2, children: 0 });
    cfg.flight.origin = 'IST';
    const t = (() => { const p = priceConfig(cfg); return { subtotal: p.subtotal, savings: p.discount, promo: 0, total: p.total, count: 1 }; })();
    state.booking = { ref: 'GG-7K4Q2X', createdAt: new Date().toISOString(), items: [{ uid: uid(), kind: 'pass', cfg }], totals: t, currency: state.currency,
      travellers: [{ type: 'adult', first: 'Emma', last: 'Novak' }, { type: 'adult', first: 'Luka', last: 'Novak' }],
      contact: { email: 'emma.novak@example.com', phone: '+44 7700 900123', diet: 'vegetarian', whatsapp: true }, payMethod: 'card', delay: 0, alt: 'auto', acknowledged: false, esimInstalled: false };
    save();
  }

  function renderTrip() {
    const host = $('#trip');
    const b = state.booking;
    const pass = b && b.items.find((i) => i.kind === 'pass');
    if (!b || !pass) {
      host.innerHTML = `<div class="trip-head"><div><h1>My trip</h1><p>Your live journey, tickets and alerts in one place.</p></div></div>
        <div class="empty"><span class="mode-icon" style="${modeStyle('rail')}">${icon('i-train')}</span><h2>No trip booked yet</h2><p>Book a pass to see your live journey here, or load a sample trip to try delay handling.</p><div class="empty__actions"><button class="btn btn--primary" type="button" data-action="load-sample">Load a sample trip</button><a class="btn btn--secondary" href="#passes">Compare passes</a></div></div>`;
      return;
    }
    const c = pass.cfg, tier = tierById(c.tierId);
    const base = withDates(computeJourney(c), c.date);
    const live = withDates(computeJourney(c, { delay: b.delay, alt: b.alt }), c.date);
    const days = Math.max(0, daysUntil(c.date));
    const o = c.flight.on ? origin(c.flight.origin) : null;
    const p = priceConfig(c);
    const points = Math.round(p.total / 10) + (c.rail.on ? 150 : 0) + (c.climate ? 50 : 0);

    let alertBlock = '';
    if (b.delay) {
      const bRail = base.find((l) => l.key === 'rail'), lRail = live.find((l) => l.key === 'rail');
      const flightLeg = live.find((l) => l.key === 'flight');
      const arrive = live.find((l) => l.key === 'stay') || live.find((l) => l.key === 'shuttle') || lRail;
      let what;
      if (b.alt === 'private') what = `You chose a private transfer to Gabala. Your driver meets you in arrivals and your host expects you at about ${arrive ? fmtTime(arrive.time) : 'the new time'}.`;
      else if (lRail && bRail && (lRail.time !== bRail.time || lRail.day !== bRail.day)) what = `You are now on the <strong>${fmtTime(lRail.time)} train</strong>${lRail.day > bRail.day ? ' the next morning' : ''} instead of ${fmtTime(bRail.time)}. Your bus${c.shuttle ? ', shuttle' : ''} and host have the new times. No extra cost.`;
      else what = 'Your connections still work. No changes needed.';
      alertBlock = `<div class="disruption ${b.acknowledged ? 'disruption--ok' : ''}" role="status">
        <div class="disruption__head">${icon(b.acknowledged ? 'i-check' : 'i-refresh')}${b.acknowledged ? 'New plan confirmed' : `${o ? o.no : 'Your flight'} is ${b.delay} minutes late`}</div>
        <p>${o ? `Now landing at ${fmtTime(flightLeg.time)}. ` : ''}${what}</p>
        ${b.acknowledged ? '' : `<div class="disruption__actions"><button class="btn btn--primary btn--sm" type="button" data-action="accept-plan">Keep this plan</button><button class="btn btn--secondary btn--sm" type="button" data-action="alternatives">See other options</button></div>`}
      </div>`;
    }

    const esimOn = c.esim !== 'none';
    host.innerHTML = `
      <div class="trip-head">
        <div><h1>Your trip to ${c.rail.on ? 'Gabala' : 'Baku'}</h1><p>${tier.name}, ${fmtDateLong(c.date)}. Booking ${b.ref}.</p></div>
        <div class="countdown" aria-label="Time until departure"><div><strong>${days}</strong><span>days to go</span></div><div><strong>${live.filter((l) => ['flight', 'bus', 'rail', 'shuttle', 'private'].includes(l.key)).length}</strong><span>travel legs</span></div><div><strong>${b.travellers.length}</strong><span>travellers</span></div></div>
      </div>
      <div class="trip-layout">
        <div class="trip-main">
          ${alertBlock}
          <div class="demo-controls no-print"><strong>Demo:</strong>
            <button class="btn btn--secondary btn--sm" type="button" data-action="simulate-delay" data-min="95">${icon('i-alert', 'icon--sm')}Delay flight 95 min</button>
            <button class="btn btn--secondary btn--sm" type="button" data-action="simulate-delay" data-min="420">Delay 7 hours</button>
            ${b.delay ? `<button class="btn btn--ghost btn--sm" type="button" data-action="reset-delay">Reset</button>` : ''}
          </div>
          <section class="trip-card" aria-labelledby="journeyTitle">
            <div class="trip-card__head"><h2 id="journeyTitle">Journey</h2><span class="chip ${b.delay ? 'chip--warn' : 'chip--ok'}">${icon(b.delay ? 'i-refresh' : 'i-shield')}${b.delay ? 'Rebooked automatically' : 'Connections protected'}</span></div>
            ${legsHtml(live, b.delay ? base : null)}
          </section>
        </div>
        <aside class="trip-main">
          <section class="trip-card"><div class="trip-card__head"><h2>Pass code</h2></div>
            <div style="display:flex;gap:16px;align-items:center"><div class="qr" style="width:112px;height:112px;border:1px solid var(--line)">${qrSvg(b.ref + '0')}</div><p class="muted" style="font-size:.875rem">Scan on the bus, at the train gate and when you check in. Works offline.</p></div>
          </section>
          ${esimOn ? `<section class="trip-card"><div class="trip-card__head"><h2>eSIM</h2><span class="chip ${b.esimInstalled ? 'chip--ok' : 'chip--warn'}">${b.esimInstalled ? 'Installed' : 'Not installed'}</span></div>
            <div class="esim-status"><span class="mode-icon" style="${modeStyle('esim')}">${icon('i-wifi')}</span><p style="font-size:.9375rem">${ESIM[c.esim].label}${b.esimInstalled ? '. Connects when you land.' : '. Install before you fly.'}</p></div>
            ${b.esimInstalled ? '' : `<button class="btn btn--secondary btn--block btn--sm" style="margin-top:14px" type="button" data-action="install-esim">${icon('i-qr', 'icon--sm')}Install eSIM</button>`}</section>` : ''}
          <section class="trip-card"><div class="trip-card__head"><h2>Green points</h2><span class="chip">Concept</span></div>
            <p class="stat-big">${points}</p><div class="meter" aria-hidden="true"><div style="width:${Math.min(100, (points / 500) * 100)}%"></div></div>
            <p class="muted" style="font-size:.875rem">${points >= 500 ? 'Enough for a free experience with a local host.' : `${500 - points} more points for a free experience with a local host.`}</p></section>
          <section class="trip-card"><div class="trip-card__head"><h2>Booking</h2></div>
            <dl class="kv"><div><dt>Lead traveller</dt><dd>${esc(b.travellers[0].first)} ${esc(b.travellers[0].last)}</dd></div><div><dt>Alerts to</dt><dd>${esc(b.contact.email)}</dd></div>${o ? `<div><dt>Flight</dt><dd>${o.no}</dd></div>` : ''}<div><dt>Paid</dt><dd>${money(b.totals.total)}</dd></div></dl>
            <button class="btn btn--ghost btn--block btn--sm" style="margin-top:12px" type="button" data-action="open-assistant">${icon('i-chat', 'icon--sm')}Ask the trip assistant</button></section>
        </aside>
      </div>`;
  }

  function showAlternatives() {
    const b = state.booking; const pass = b.items.find((i) => i.kind === 'pass'); const c = pass.cfg;
    const opt = (alt) => computeJourney(c, { delay: b.delay, alt });
    const rail = (legs) => legs.find((l) => l.key === 'rail');
    const auto = rail(opt('auto')), later = rail(opt('later'));
    const items = [
      ['auto', 'Next train', auto ? `Train at ${fmtTime(auto.time)}${auto.day ? ' next day' : ''}. Bus and shuttle moved to match.` : 'Next available connection', 'No extra cost'],
      ['later', 'A later train', later && auto && later.time !== auto.time ? `Train at ${fmtTime(later.time)}. Time for dinner in Baku first.` : 'No later train today, keeps the next train', 'No extra cost'],
      ['private', 'Private transfer to Gabala', 'Driver meets you in arrivals, about 3 h 15 min by road.', `+ ${money(120)}`]
    ];
    openModal(`<h2 id="modalTitle">Other ways to reach Gabala</h2><p class="modal__lead">Pick the option that suits you. Your host and guide are updated automatically.</p>
      <div class="modal__body alt-options" role="radiogroup" aria-label="Alternatives">${items.map((it) => `<label class="opt opt--plain opt--row opt--radio"><input type="radio" name="alt" value="${it[0]}" ${b.alt === it[0] ? 'checked' : ''}><span class="opt__check">${icon('i-check')}</span><span class="opt__body"><span class="opt__title">${it[1]}</span><span class="opt__desc">${it[2]}</span></span><span class="opt__price nowrap">${it[3]}</span></label>`).join('')}</div>
      <div class="modal__actions"><button class="btn btn--secondary" type="button" data-action="close-modal">Cancel</button><button class="btn btn--primary" type="button" data-action="choose-alt">Confirm option</button></div>`);
  }

  /* ---------------- Partner view ---------------- */
  const PV = {
    weeks: [182, 214, 236, 268, 301, 347, 388, 421, 466, 519, 562, 611],
    forecast: [648, 702, 741, 790],
    markets: [['Türkiye', 24], ['Gulf states', 21], ['Europe', 19], ['Russia and Caucasus', 14], ['Central Asia', 12], ['Other', 10]],
    trains: ['08:10', '12:40', '16:20', '20:05'],
    load: { Mon: [42, 61, 58, 37], Tue: [38, 55, 52, 33], Wed: [41, 58, 60, 35], Thu: [47, 66, 71, 44], Fri: [55, 78, 94, 67], Sat: [72, 88, 81, 52], Sun: [49, 63, 90, 76] },
    split: [['AZAL', 61, 'var(--flight)'], ['Local hosts and guides', 17, 'var(--explore)'], ['ADY', 9, 'var(--rail)'], ['eSIM and city travel', 5, 'var(--city)'], ['BakuBus', 3, 'var(--bus)'], ['Platform', 5, 'var(--pine)']]
  };

  function lineChart() {
    const W = 640, H = 240, L = 40, R = 12, Tp = 12, B = 30;
    const all = PV.weeks.concat(PV.forecast);
    const max = 800;
    const x = (i) => L + (i * (W - L - R)) / (all.length - 1);
    const y = (v) => Tp + (1 - v / max) * (H - Tp - B);
    const pts = PV.weeks.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
    const fpts = [PV.weeks[PV.weeks.length - 1]].concat(PV.forecast).map((v, i) => `${x(i + PV.weeks.length - 1).toFixed(1)},${y(v).toFixed(1)}`).join(' ');
    const band = [PV.weeks[PV.weeks.length - 1]].concat(PV.forecast).map((v, i) => [x(i + PV.weeks.length - 1), y(v * (1 + 0.025 * i))]);
    const bandLow = [PV.weeks[PV.weeks.length - 1]].concat(PV.forecast).map((v, i) => [x(i + PV.weeks.length - 1), y(v * (1 - 0.025 * i))]).reverse();
    const area = `${L},${y(0)} ${pts} ${x(PV.weeks.length - 1)},${y(0)}`;
    const grid = [0, 200, 400, 600, 800].map((v) => `<line x1="${L}" x2="${W - R}" y1="${y(v)}" y2="${y(v)}" stroke="#E3E8DF"/><text x="${L - 8}" y="${y(v) + 4}" text-anchor="end">${v}</text>`).join('');
    const xl = all.map((_, i) => i % 2 === 0 ? `<text x="${x(i)}" y="${H - 8}" text-anchor="middle">W${i + 1}</text>` : '').join('');
    return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Weekly pass bookings rising from 182 to 611 over 12 weeks, forecast to reach 790 by week 16">
      ${grid}${xl}
      <polygon points="${band.concat(bandLow).map((p) => p.join(',')).join(' ')}" style="fill:color-mix(in srgb, var(--pine) 12%, white)"/>
      <polygon points="${area}" style="fill:color-mix(in srgb, var(--pine) 8%, transparent)"/>
      <polyline points="${pts}" fill="none" style="stroke:var(--pine)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"/>
      <polyline points="${fpts}" fill="none" style="stroke:var(--pine)" stroke-width="2.5" stroke-dasharray="6 5" stroke-linecap="round"/>
      <circle cx="${x(PV.weeks.length - 1)}" cy="${y(PV.weeks[PV.weeks.length - 1])}" r="4.5" style="fill:var(--pine)"/>
      <text x="${x(PV.weeks.length - 1)}" y="${y(PV.weeks[PV.weeks.length - 1]) - 12}" text-anchor="middle" style="fill:var(--ink);font-weight:700">611</text>
    </svg>`;
  }

  function hbars(rows, color) {
    const max = Math.max(...rows.map((r) => r[1]));
    return `<div class="hbars">${rows.map((r) => `<div class="hbar"><span>${r[0]}</span><div class="hbar__track"><div class="hbar__fill" style="--w:${(r[1] / max) * 100}%;--c:${r[2] || color}"></div></div><strong>${r[1]}%</strong></div>`).join('')}</div>`;
  }

  function renderPartners() {
    const tabs = [['overview', 'Overview'], ['ops', 'Corridor operations'], ['impact', 'Impact and settlement']];
    let panel = '';
    if (state.pvTab === 'overview') {
      panel = `<div class="kpis">
          <div class="kpi"><div class="kpi__label">Pass bookings, last 30 days</div><div class="kpi__value">2,140</div><div class="kpi__delta">+18% on previous 30 days</div></div>
          <div class="kpi"><div class="kpi__label">Travellers on the corridor</div><div class="kpi__value">4,870</div><div class="kpi__delta">+22% on previous 30 days</div></div>
          <div class="kpi"><div class="kpi__label">Airport arrivals continuing by rail</div><div class="kpi__value">38%</div><div class="kpi__delta">+6 points since launch</div></div>
          <div class="kpi"><div class="kpi__label">Average booking value</div><div class="kpi__value">${money(1240)}</div><div class="kpi__delta neutral">Flat on previous 30 days</div></div>
        </div>
        <div class="pv-grid">
          <section class="chart-card"><h2>Weekly pass bookings</h2><p>Solid line: bookings. Dashed line and band: demand forecast for the next four weeks.</p><div class="chart">${lineChart()}</div>
            <div class="legend"><span><i style="--c:var(--pine)"></i>Actual</span><span><i style="--c:color-mix(in srgb, var(--pine) 35%, white)"></i>Forecast range</span></div></section>
          <section class="chart-card"><h2>Where travellers come from</h2><p>Share of pass bookings by market</p>${hbars(PV.markets, 'var(--flight)')}</section>
        </div>
        <div class="pv-grid pv-grid--even">
          <section class="chart-card"><h2>Base case from the presentation</h2><p>Azerbaijan Pass, AZCON-wide, 2027 to 2031</p>
            <div class="case"><div><strong>AZN 17.0m</strong><span>5-year NPV at 12%</span></div><div><strong>112%</strong><span>5-year cumulative ROI</span></div><div><strong>2028</strong><span>Payback year</span></div><div><strong>AZN 3.0m</strong><span>2027 platform build CAPEX</span></div></div>
            <p class="fine" style="margin-top:12px">Source: Green Gateway – Azerbaijan Pass workbook, as shown in the presentation. Not prototype data.</p></section>
          <section class="chart-card"><h2>What partners see first</h2><p>Signals the platform would surface every morning</p>
            <ul class="recs">
              <li><span class="mode-icon mode-icon--sm" style="${modeStyle('rail')}">${icon('i-train')}</span><div><strong>Friday 16:20 train at 94% booked</strong><span>Forecast suggests adding a carriage for the next three Fridays.</span></div></li>
              <li><span class="mode-icon mode-icon--sm" style="${modeStyle('explore')}">${icon('i-bed')}</span><div><strong>Lekit guesthouses full on 3 weekends</strong><span>Offer the eco-lodge or Aghali hosts to new bookings on those dates.</span></div></li>
              <li><span class="mode-icon mode-icon--sm" style="${modeStyle('flight')}">${icon('i-plane')}</span><div><strong>Gulf demand up 31% for May</strong><span>Worth testing a Flight to Forest offer on Dubai and Doha routes.</span></div></li>
            </ul></section>
        </div>`;
    } else if (state.pvTab === 'ops') {
      panel = `<div class="kpis">
          <div class="kpi"><div class="kpi__label">Connections made</div><div class="kpi__value">96.8%</div><div class="kpi__delta">Flight to train, last 30 days</div></div>
          <div class="kpi"><div class="kpi__label">Rebooked automatically</div><div class="kpi__value">41</div><div class="kpi__delta neutral">After flight delays</div></div>
          <div class="kpi"><div class="kpi__label">Median time to rebook</div><div class="kpi__value">2 min</div><div class="kpi__delta">No call centre needed</div></div>
          <div class="kpi"><div class="kpi__label">Manual interventions</div><div class="kpi__value">3</div><div class="kpi__delta neutral">Last train missed</div></div>
        </div>
        <div class="pv-grid">
          <section class="chart-card"><h2>Forecast seat load, Baku to Gabala</h2><p>Share of seats booked by pass holders and other passengers, next 7 days</p>
            <div class="table-scroll" style="border:0"><table class="heat"><thead><tr><th scope="col">Day</th>${PV.trains.map((t) => `<th scope="col">${t}</th>`).join('')}</tr></thead>
            <tbody>${Object.keys(PV.load).map((d) => `<tr><th scope="row">${d}</th>${PV.load[d].map((v) => `<td class="${v >= 75 ? 'hot' : ''}" style="--p:${Math.round(v * 0.9)}%">${v}%</td>`).join('')}</tr>`).join('')}</tbody></table></div></section>
          <section class="chart-card"><h2>Suggested actions</h2><p>Generated from bookings, flight schedules and the forecast</p>
            <ul class="recs">
              <li><span class="mode-icon mode-icon--sm" style="${modeStyle('rail')}">${icon('i-train')}</span><div><strong>Add a carriage to Fri 16:20</strong><span>94% forecast load and 22 travellers on late flights that day.</span></div></li>
              <li><span class="mode-icon mode-icon--sm" style="${modeStyle('bus')}">${icon('i-bus')}</span><div><strong>Extra airport bus at 14:40 on Sundays</strong><span>Three flights land between 13:50 and 14:20.</span></div></li>
              <li><span class="mode-icon mode-icon--sm" style="${modeStyle('shuttle')}">${icon('i-car')}</span><div><strong>Hold the Sun 20:05 shuttle 15 minutes</strong><span>Train 657 has averaged 9 minutes late this month.</span></div></li>
            </ul></section>
        </div>`;
    } else {
      panel = `<div class="kpis">
          <div class="kpi"><div class="kpi__label">Estimated CO₂e avoided</div><div class="kpi__value">61 t</div><div class="kpi__delta">Against the same trips by car</div></div>
          <div class="kpi"><div class="kpi__label">Spend with local businesses</div><div class="kpi__value">${money(412000)}</div><div class="kpi__delta">Hosts, guides and producers</div></div>
          <div class="kpi"><div class="kpi__label">Local hosts and guides active</div><div class="kpi__value">86</div><div class="kpi__delta">In 9 villages</div></div>
          <div class="kpi"><div class="kpi__label">Climate contributions</div><div class="kpi__value">${money(18300)}</div><div class="kpi__delta neutral">Proposed partner, not agreed</div></div>
        </div>
        <div class="pv-grid pv-grid--even">
          <section class="chart-card"><h2>How travellers get from the airport to Gabala</h2><p>Share of trips by pass holders compared with all visitors</p>
            ${hbars([['Train and bus, pass', 38, 'var(--rail)'], ['Car or taxi', 47, '#8E9A93'], ['Coach or minibus', 15, 'var(--city)']])}</section>
          <section class="chart-card"><h2>Settlement preview</h2><p>Where each manat from the pass goes, after the pass saving</p>
            <div class="split-bar" role="img" aria-label="${PV.split.map((s) => `${s[0]} ${s[1]}%`).join(', ')}">${PV.split.map((s) => `<div style="--w:${s[1]}%;--c:${s[2]}" title="${s[0]} ${s[1]}%"></div>`).join('')}</div>
            <div class="legend">${PV.split.map((s) => `<span><i style="--c:${s[2]}"></i>${s[0]} ${s[1]}%</span>`).join('')}</div>
            <p class="fine" style="margin-top:12px">Settlement rules, missed-connection costs and commercial terms are still to be agreed between partners.</p></section>
        </div>`;
    }
    $('#partnerView').innerHTML = `
      <div class="pv-head"><div><h1 id="partnerTitle">Partner view</h1><p>What AZAL, ADY, BakuBus, Baku Metro and local hosts would see: demand, connections, impact and settlement in one place.</p></div></div>
      <div class="pv-banner" role="note">${icon('i-info')}Illustrative data for the pilot concept. These are not real figures.</div>
      <div class="seg pv-tabs" role="tablist" aria-label="Partner view sections">${tabs.map((t) => `<button role="tab" type="button" id="pvt-${t[0]}" aria-controls="pvp" aria-selected="${state.pvTab === t[0]}" data-action="pv-tab" data-tab="${t[0]}">${t[1]}</button>`).join('')}</div>
      <div class="tabpanel" id="pvp" role="tabpanel" aria-labelledby="pvt-${state.pvTab}">${panel}</div>`;
  }

  /* ---------------- Quiz (Help me choose) ---------------- */
  const QUIZ = [
    { key: 'flight', q: 'Do you need a flight to Baku?', multi: false, opts: [['yes', 'Yes, from abroad'], ['no', 'No, I already have one']] },
    { key: 'nights', q: 'How long can you spend outside Baku?', multi: false, opts: [['0', 'I am staying in Baku'], ['2', 'One or two nights'], ['4', 'Three nights or more']] },
    { key: 'likes', q: 'What would you enjoy most?', multi: true, opts: [['hiking', 'Hiking and forests'], ['food', 'Food and village life'], ['birds', 'Birds and wildlife'], ['comfort', 'Comfort and wellness']] }
  ];
  function openQuiz() { state.quiz = { i: 0, a: { flight: '', nights: '', likes: [] } }; renderQuiz(); }
  function renderQuiz() {
    const z = state.quiz;
    if (z.i >= QUIZ.length) return renderQuizResult();
    const q = QUIZ[z.i];
    openModal(`<h2 id="modalTitle">Help me choose</h2><p class="modal__lead">Three questions, then a suggested pass you can change.</p>
      <div class="quiz-progress" aria-hidden="true">${QUIZ.map((_, i) => `<span class="${i <= z.i ? 'on' : ''}"></span>`).join('')}</div>
      <div class="modal__body"><fieldset class="quiz-q" style="border:0;padding:0;margin:0"><legend style="font-weight:700;margin-bottom:10px">${q.q}</legend>
        <div class="options ${q.opts.length === 4 ? 'options--2' : ''}">${q.opts.map((o) => {
          const checked = q.multi ? z.a.likes.includes(o[0]) : z.a[q.key] === o[0];
          return `<label class="opt opt--plain opt--row ${q.multi ? '' : 'opt--radio'}"><input type="${q.multi ? 'checkbox' : 'radio'}" name="quiz" value="${o[0]}" ${checked ? 'checked' : ''}><span class="opt__check">${icon('i-check')}</span><span class="opt__body"><span class="opt__title">${o[1]}</span></span></label>`;
        }).join('')}</div></fieldset>
        <p class="field__error" id="quizErr" hidden></p></div>
      <div class="modal__actions">${z.i > 0 ? '<button class="btn btn--secondary" type="button" data-action="quiz-back">Back</button>' : ''}<button class="btn btn--primary" type="button" data-action="quiz-next">${z.i === QUIZ.length - 1 ? 'See my pass' : 'Next'}</button></div>`);
  }
  function quizNext() {
    const z = state.quiz, q = QUIZ[z.i];
    const inputs = $$('#modalContent input[name="quiz"]');
    if (q.multi) z.a.likes = inputs.filter((i) => i.checked).map((i) => i.value);
    else { const sel = inputs.find((i) => i.checked); if (!sel) { const e = $('#quizErr'); e.hidden = false; e.textContent = 'Choose one option to continue'; return; } z.a[q.key] = sel.value; }
    z.i += 1; renderQuiz();
  }
  function quizResult() {
    const a = state.quiz.a;
    const nights = Number(a.nights);
    const tier = nights === 0 ? 'city' : a.flight === 'no' ? 'rail' : nights >= 4 ? 'slow-gabala' : 'flight-to-forest';
    const map = { hiking: ['waterfall-trail', 'ridge-hike'], food: ['slow-food', 'village-market'], birds: ['birdwatching'], comfort: ['resort-spa'] };
    const exps = tier === 'city' ? [] : Array.from(new Set(a.likes.flatMap((l) => map[l] || []))).slice(0, 4);
    return { tier, exps, nights };
  }
  function renderQuizResult() {
    const r = quizResult(), t = tierById(r.tier), a = state.quiz.a;
    const why = [];
    why.push(a.flight === 'yes' ? 'Includes your AZAL flight, so delays are covered all the way to Gabala' : 'Starts at the airport bus, because you already have a flight');
    if (r.tier !== 'city') why.push(r.nights >= 4 ? 'Gives you four nights to slow down' : 'Fits a short trip of one or two nights');
    else why.push('Keeps you in Baku with unlimited metro and bus travel');
    if (r.exps.length) why.push(`Adds ${r.exps.map((id) => expById(id).name.toLowerCase()).join(', ')}`);
    openModal(`<h2 id="modalTitle">We suggest ${t.name}</h2><p class="modal__lead">A starting point. You can change every part of it.</p>
      <div class="modal__body"><div class="rec"><img src="assets/img/${t.img}" alt=""><div><h3>${t.name}</h3><ul>${why.map((w) => `<li>${icon('i-check', 'icon--sm')} ${w}</li>`).join('')}</ul></div></div>
      <p class="fine">Rule-based suggestion in this prototype. The full platform would also use availability and demand forecasts.</p></div>
      <div class="modal__actions"><button class="btn btn--secondary" type="button" data-action="close-modal">Compare all passes</button><button class="btn btn--primary" type="button" data-action="quiz-apply">Customise ${t.name}</button></div>`);
  }

  function openNotify(dest) {
    openModal(`<h2 id="modalTitle">Get updates${dest ? ` on ${esc(dest)}` : ' on the Regions Pass'}</h2><p class="modal__lead">We will email you when new regions join the pass. No other messages.</p>
      <form class="modal__body" data-form="notify" novalidate>
        <div class="field"><label for="nEmail">Email</label><input id="nEmail" type="email" autocomplete="email" placeholder="name@example.com"></div>
        <fieldset style="border:0;padding:0;margin:0"><legend class="label" style="font-weight:600;font-size:.875rem;color:var(--ink-2);margin-bottom:8px">Regions</legend><div class="checks">${['Shusha', 'Khinalig', 'Tugh reserve', 'Laza and Ilisu'].map((r) => `<label class="check"><input type="checkbox" value="${r}" ${!dest || dest.includes(r.split(' ')[0]) ? 'checked' : ''}>${r}</label>`).join('')}</div></fieldset>
        <div class="modal__actions" style="margin-top:4px"><button class="btn btn--primary" type="submit">Notify me</button></div>
      </form>`);
  }

  /* ---------------- Assistant ---------------- */
  const CHIPS = ['My flight is late', 'How does the eSIM work?', 'Best time to visit Gabala', 'Travelling with children', 'Do I need a visa?'];
  function botReply(q) {
    const s = q.toLowerCase();
    const b = state.booking; const pass = b && b.items.find((i) => i.kind === 'pass');
    if (/\bmy (train|trip|booking|journey)\b|when do i|what time/.test(s) && pass) {
      const legs = computeJourney(pass.cfg, { delay: b.delay, alt: b.alt });
      const rail = legs.find((l) => l.key === 'rail');
      return { text: rail ? `Your train to Gabala leaves Baku Railway Station at ${fmtTime(rail.time)} on ${fmtDate(addDays(pass.cfg.date, rail.day))}. The airport bus gets you there with time to spare. Everything is on your pass QR code.` : `Your trip starts on ${fmtDate(pass.cfg.date)}. Open My trip for every leg and time.`, action: { label: 'Open My trip', href: '#trip' } };
    }
    if (/late|delay|miss|connection|cancel+ed flight/.test(s)) return { text: 'If your flight is late, the pass moves your airport bus and train to the next departures at no extra cost, and tells your host. You get an alert with the new times. If the last train has gone, My trip shows other options, such as a private transfer.', action: { label: 'Try it in My trip', href: '#trip' } };
    if (/esim|sim|data|internet|roaming|wifi/.test(s)) return { text: 'Your eSIM code comes with your booking confirmation. Install it at home over Wi-Fi, then turn on data roaming for that line when you land in Baku. Plans run from 5 GB for 7 days to 40 GB for 30 days. The provider is still to be confirmed.' };
    if (/visa|entry|passport|border/.test(s)) return { text: 'Many visitors need an e-visa before travelling to Azerbaijan, and the rules depend on your nationality. Check the official requirements for your passport before you book. This prototype does not check entry rules.' };
    if (/weather|season|best time|when to|month|snow/.test(s)) return { text: 'Late May and June are green and mild. September and October bring autumn colours in the forests. July and August are warm in the valleys but cooler on the trails, and Tufandag has snow in winter.' };
    if (/child|kid|family|baby|infant/.test(s)) return { text: 'Children under 12 travel at half price on buses, trains and shuttles, and pay half for most experiences. Guesthouses can add a cot if you mention it at checkout.' };
    if (/luggage|bag|suitcase|bike/.test(s)) return { text: 'On the train you can bring one large suitcase and one small bag each. Bicycles and big sports bags need a reservation. These rules are illustrative and will follow ADY’s conditions.' };
    if (/vegetarian|vegan|halal|food|diet|allerg|eat/.test(s)) return { text: 'Hosts cook with local produce: honey, chestnuts, herbs and fruit. Choose your food preferences at checkout and they are passed to every host and guide on your trip.' };
    if (/refund|change|cancel/.test(s)) return { text: 'In the pilot, changes would be free up to 48 hours before travel. Exact refund rules are still being agreed with each partner.' };
    if (/carbon|co2|climate|offset|footprint|emission/.test(s)) return { text: 'Each booking shows an estimate of the CO₂e of your ground journey compared with the same trip by car. You can add an optional climate contribution. CarbonClick is a proposed partner for this, not yet agreed.' };
    if (/train|rail|gabala|station|ady/.test(s)) return { text: 'Trains to Gabala leave from Baku Railway Station, next to the 28 May metro and the airport bus stop. The journey takes about 3 hours 40 minutes on electric Stadler trains. Times in this prototype are illustrative.' };
    if (/pay|card|currency|price|cost|cheap/.test(s)) return { text: 'You pay once for the whole pass. Prices show in AZN, USD or EUR, and you are charged in AZN. Passes take 8 to 12 percent off ground transport, stays and experiences.' };
    if (/which pass|recommend|suggest|choose|best pass/.test(s)) return { text: 'Answer three quick questions and I will suggest a pass you can then change.', action: { label: 'Help me choose', run: 'open-quiz' } };
    if (/^(hi|hello|hey|salam|salaam)\b/.test(s)) return { text: 'Salam! Ask me about trains, delays, your eSIM, visas or what to do in Gabala.' };
    return { text: 'I can help with trains, delays, eSIM, visas, luggage, food, children and payment. In the full platform I would also see your booking and live timetables.' };
  }
  function addMsg(text, who, action) {
    const log = $('#assistantLog');
    const el = document.createElement('div');
    el.className = `msg msg--${who}`;
    el.textContent = text;
    if (action) {
      const btn = document.createElement(action.href ? 'a' : 'button');
      btn.className = 'btn btn--secondary btn--sm';
      btn.style.marginTop = '10px'; btn.style.display = 'flex'; btn.style.width = 'max-content';
      btn.textContent = action.label;
      if (action.href) { btn.href = action.href; btn.addEventListener('click', closeAssistant); }
      else { btn.type = 'button'; btn.addEventListener('click', () => { closeAssistant(); if (action.run === 'open-quiz') openQuiz(); }); }
      el.appendChild(btn);
    }
    log.appendChild(el);
    log.scrollTop = log.scrollHeight;
  }
  function ask(q) {
    if (!q.trim()) return;
    addMsg(q, 'user');
    const log = $('#assistantLog');
    const typing = document.createElement('div');
    typing.className = 'msg msg--bot msg--typing'; typing.innerHTML = '<i></i><i></i><i></i>'; typing.setAttribute('aria-label', 'Assistant is typing');
    log.appendChild(typing); log.scrollTop = log.scrollHeight;
    setTimeout(() => { typing.remove(); const r = botReply(q); addMsg(r.text, 'bot', r.action); }, 650);
  }
  function openAssistant() {
    const a = $('#assistant');
    a.hidden = false;
    $('.assistant-fab').hidden = true;
    if (!$('#assistantLog').children.length) {
      addMsg(state.booking ? `Salam ${state.booking.travellers[0].first}! I can see booking ${state.booking.ref}. Ask me about your trip, or anything about travelling to Gabala.` : 'Salam! I can answer questions about the pass, trains, eSIM and Gabala.', 'bot');
      $('#assistantChips').innerHTML = (state.booking ? ['When is my train?'].concat(CHIPS.slice(0, 4)) : CHIPS).map((c) => `<button type="button" data-action="ask" data-q="${esc(c)}">${c}</button>`).join('');
    }
    setTimeout(() => $('#assistantInput').focus(), 50);
  }
  function closeAssistant() { $('#assistant').hidden = true; $('.assistant-fab').hidden = false; }

  /* =========================================================
     Router
     ========================================================= */
  const PAGES = {
    home: { title: 'Green Gateway · Azerbaijan Pass', render: renderHome },
    passes: { title: 'Passes · Green Gateway', render: renderPasses },
    build: { title: 'Customise your pass · Green Gateway', render: renderBuilder },
    discover: { title: 'Discover Gabala · Green Gateway', render: renderDiscover },
    cart: { title: 'Cart · Green Gateway', render: renderCartPage },
    checkout: { title: 'Checkout · Green Gateway', render: renderCheckout },
    confirmation: { title: 'Booking confirmed · Green Gateway', render: renderConfirmation },
    trip: { title: 'My trip · Green Gateway', render: renderTrip },
    partners: { title: 'Partner view · Green Gateway', render: renderPartners }
  };
  let currentPage = null;

  function route(opts = {}) {
    const raw = location.hash.replace(/^#\/?/, '');
    let page, param;
    if (raw.includes('/')) [page, param] = raw.split('/');
    else if (raw.startsWith('build-')) { page = 'build'; param = raw.slice(6); }
    else page = raw;
    if (!PAGES[page]) page = 'home';
    if (page === 'build' && !param) param = (state.builder && state.builder.tierId) || 'flight-to-forest';
    if (page !== 'build' && currentPage === 'build' && state.editing && page !== 'cart') state.editing = null;
    $$('.page').forEach((s) => { s.hidden = s.dataset.page !== page; });
    PAGES[page].render(param);
    $$('[data-nav]').forEach((a) => { if (a.dataset.nav === page) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current'); });
    document.title = PAGES[page].title;
    document.body.classList.toggle('has-mobile-bar', page === 'build');
    if (page !== 'home') document.body.classList.remove('fab-away');
    closeMenu(); closeCart();
    if (!opts.keepScroll && currentPage !== null) {
      window.scrollTo(0, 0);
      $('#main').focus({ preventScroll: true });
    }
    currentPage = page;
  }

  function rerender() { route({ keepScroll: true }); renderDrawer(); }

  function closeMenu() {
    const btn = $('.menu-btn');
    $('#mobileNav').hidden = true;
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-label', 'Open menu');
  }

  /* =========================================================
     Events
     ========================================================= */
  document.addEventListener('click', (e) => {
    const t = e.target.closest('[data-action]');
    if (!t) return;
    const a = t.dataset.action;
    switch (a) {
      case 'hide-proto': $('#protoBar').hidden = true; store.set('gg.protoHidden', true); break;
      case 'open-cart': openCart(); break;
      case 'close-cart': closeCart(); break;
      case 'toggle-menu': {
        const nav = $('#mobileNav'); const open = nav.hidden;
        nav.hidden = !open; t.setAttribute('aria-expanded', String(open)); t.setAttribute('aria-label', open ? 'Close menu' : 'Open menu');
        break;
      }
      case 'route-stop': { state.routeStop = Number(t.dataset.i); renderRouteBoard(); const nb = $(`.route__node[data-i="${t.dataset.i}"]`); if (nb) nb.focus(); break; }
      case 'filter-pass': { state.passFilter = t.dataset.filter; renderPasses(); const fb = $(`#passFilter [data-filter="${state.passFilter}"]`); if (fb) fb.focus(); break; }
      case 'acc': {
        const open = t.getAttribute('aria-expanded') === 'true';
        t.setAttribute('aria-expanded', String(!open));
        $('#' + t.getAttribute('aria-controls')).hidden = open;
        break;
      }
      case 'customise': e.preventDefault(); state.editing = null; state.builder = defaultConfig(t.dataset.tier); location.hash = `#build-${t.dataset.tier}`; break;
      case 'notify': openNotify(t.dataset.dest); break;
      case 'clear-prefill': state.prefill = null; save(); renderPasses(); break;
      case 'open-quiz': openQuiz(); break;
      case 'quiz-next': quizNext(); break;
      case 'quiz-back': state.quiz.i = Math.max(0, state.quiz.i - 1); renderQuiz(); break;
      case 'quiz-apply': {
        const r = quizResult();
        state.editing = null;
        state.builder = defaultConfig(r.tier);
        if (r.exps.length) state.builder.exps = Array.from(new Set(state.builder.exps.concat(r.exps)));
        if (r.tier !== 'city' && r.nights) state.builder.nights = r.nights;
        closeModal();
        location.hash = `#build-${r.tier}`;
        break;
      }
      case 'tier-switch': {
        const c = state.builder;
        const next = defaultConfig(t.dataset.tier, { date: c.date, adults: c.adults, children: c.children });
        if (next.flight.on || c.flight.on) next.flight.origin = c.flight.origin;
        state.builder = next;
        try { history.replaceState(null, '', `#build-${t.dataset.tier}`); } catch (err) { /* frame may block it */ }
        refreshBuilder();
        toast(`Switched to ${tierById(t.dataset.tier).name} defaults`);
        break;
      }
      case 'step': {
        const c = state.builder, f = t.dataset.field, d = Number(t.dataset.delta);
        const lim = { nights: [0, 7], adults: [1, 8], children: [0, 6] }[f];
        c[f] = Math.min(lim[1], Math.max(lim[0], c[f] + d));
        if (f === 'nights' && c.nights === 0) c.stay = 'none';
        refreshBuilder();
        break;
      }
      case 'set': {
        const c = state.builder;
        if (t.dataset.field === 'cabin') c.flight.cabin = t.dataset.value;
        if (t.dataset.field === 'railCls') c.rail.cls = t.dataset.value;
        refreshBuilder();
        break;
      }
      case 'add-pass': addPassToCart(false); break;
      case 'update-cart': addPassToCart(true); break;
      case 'open-summary': {
        const s = $('#summary');
        openModal(`<h2 id="modalTitle">Price details</h2><div class="modal__body">${s ? s.querySelector('.summary__body').innerHTML : ''}</div>`, { focus: false });
        break;
      }
      case 'filter-exp': { state.expFilter = t.dataset.cat; renderDiscover(); const eb = $(`#expFilter [data-cat="${state.expFilter}"]`); if (eb) eb.focus(); break; }
      case 'add-exp': addExperience(t.dataset.id); break;
      case 'remove-item': {
        const item = state.cart.find((i) => i.uid === t.dataset.uid);
        state.cart = state.cart.filter((i) => i.uid !== t.dataset.uid);
        save(); updateCartCount(false); rerender();
        if (item) toast(`${esc(itemMeta(item).title)} removed`, { label: 'Undo', onClick: () => { state.cart.push(item); save(); updateCartCount(true); rerender(); } });
        break;
      }
      case 'edit-item': {
        const item = state.cart.find((i) => i.uid === t.dataset.uid);
        if (!item) break;
        state.editing = item.uid; state.builder = clone(item.cfg);
        location.hash = `#build-${item.cfg.tierId}`;
        break;
      }
      case 'qty': {
        const item = state.cart.find((i) => i.uid === t.dataset.uid);
        if (item) {
          item.qty = Math.min(12, Math.max(1, item.qty + Number(t.dataset.delta))); save(); rerender();
          const qb = $(`#cartPage [data-action="qty"][data-uid="${item.uid}"][data-delta="${t.dataset.delta}"]`);
          if (qb && !qb.disabled) qb.focus(); else { const ob = $(`#cartPage [data-action="qty"][data-uid="${item.uid}"]:not([disabled])`); if (ob) ob.focus(); }
        }
        break;
      }
      case 'co-step': if (state.co && Number(t.dataset.step) <= state.co.maxStep) { state.co.step = Number(t.dataset.step); renderCheckout(); } break;
      case 'co-back': state.co.step = Math.max(1, state.co.step - 1); renderCheckout(); break;
      case 'fill-sample': fillSample(); break;
      case 'download-ics': downloadIcs(); break;
      case 'print': window.print(); break;
      case 'copy-itinerary': copyItinerary(); break;
      case 'install-esim': showEsim(); break;
      case 'esim-done': if (state.booking) { state.booking.esimInstalled = true; save(); } closeModal(); rerender(); toast('eSIM marked as installed'); break;
      case 'load-sample': sampleBooking(); rerender(); toast('Sample trip loaded'); break;
      case 'simulate-delay': state.booking.delay = Number(t.dataset.min); state.booking.alt = 'auto'; state.booking.acknowledged = false; save(); renderTrip(); toast(`Flight delayed ${Number(t.dataset.min) < 120 ? `${t.dataset.min} minutes` : `${Number(t.dataset.min) / 60} hours`}. Connections recalculated`); break;
      case 'reset-delay': state.booking.delay = 0; state.booking.alt = 'auto'; state.booking.acknowledged = false; save(); renderTrip(); break;
      case 'accept-plan': state.booking.acknowledged = true; save(); renderTrip(); toast('New plan confirmed. Your host has been told'); break;
      case 'alternatives': showAlternatives(); break;
      case 'choose-alt': {
        const sel = $('#modalContent input[name="alt"]:checked');
        if (sel) { state.booking.alt = sel.value; state.booking.acknowledged = true; save(); }
        closeModal(); renderTrip(); toast('Journey updated');
        break;
      }
      case 'pv-tab': state.pvTab = t.dataset.tab; renderPartners(); { const b = $(`#pvt-${state.pvTab}`); if (b) b.focus(); } break;
      case 'open-assistant': openAssistant(); break;
      case 'close-assistant': closeAssistant(); $('.assistant-fab').focus(); break;
      case 'ask': ask(t.dataset.q); break;
      case 'close-modal': closeModal(); break;
      case 'go-android': {
        const goApp = () => { const el = $('#androidApp'); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); };
        if (currentPage === 'home') goApp(); else { location.hash = '#home'; setTimeout(goApp, 80); }
        break;
      }
      case 'reset-demo': store.clear(); location.hash = '#home'; location.reload(); break;
      default: break;
    }
  });

  // builder + checkout field changes
  document.addEventListener('change', (e) => {
    const el = e.target;
    if (el.matches('[data-bfield]')) { builderField(el); return; }
    if (el.matches('[data-co]')) { coFieldInput(el, true); return; }
    if (el.matches('[data-co-access]')) {
      const list = state.co.contact.access; const v = el.dataset.coAccess;
      state.co.contact.access = el.checked ? Array.from(new Set(list.concat(v))) : list.filter((x) => x !== v);
      return;
    }
    if (el.matches('[data-co-method]')) { state.co.pay.method = el.value; ['pay.name', 'pay.number', 'pay.exp', 'pay.cvc'].forEach((p) => delete state.co.errors[p]); renderCheckout(); return; }
    if (el.id === 'currencySelect') { state.currency = el.value; save(); rerender(); }
  });
  document.addEventListener('input', (e) => {
    const el = e.target;
    if (el.matches('[data-co]') && el.type !== 'checkbox') coFieldInput(el, false);
  });
  document.addEventListener('focusout', (e) => {
    const el = e.target;
    if (el.matches && el.matches('[data-co]') && el.type !== 'checkbox' && el.value) coFieldInput(el, true);
  });

  document.addEventListener('submit', (e) => {
    const f = e.target;
    if (f.id === 'plannerForm') {
      e.preventDefault();
      const date = $('#pDate').value;
      if (!date || date < todayIso()) { $('#pDate').focus(); toast('Choose an arrival date from today onwards'); return; }
      state.prefill = { origin: $('#pFrom').value, date, adults: Number($('#pAdults').value), nights: Number($('#pNights').value) };
      state.builder = null;
      save();
      location.hash = '#passes';
      return;
    }
    if (f.id === 'coForm') { e.preventDefault(); submitCheckout(); return; }
    if (f.id === 'assistantForm') { e.preventDefault(); const i = $('#assistantInput'); ask(i.value); i.value = ''; return; }
    if (f.dataset.form === 'promo') {
      e.preventDefault();
      const code = $('#promoInput').value.trim().toUpperCase();
      const msg = $('#promoMsg');
      if (!code) { state.promo = null; rerender(); return; }
      if (code === 'GREEN10') { state.promo = 'GREEN10'; rerender(); toast('Promo code applied'); }
      else { msg.className = 'promo-msg err'; msg.textContent = `${esc(code)} is not a valid code. Try GREEN10.`; }
      return;
    }
    if (f.dataset.form === 'notify') {
      e.preventDefault();
      const input = $('#nEmail');
      const err = V.email(input.value);
      paintFieldError(input, err);
      if (err) { input.focus(); return; }
      $('#modalContent').innerHTML = `<h2 id="modalTitle">You're on the list</h2><p class="modal__lead">We will write to ${esc(input.value.trim())} when new regions join. This prototype does not send emails.</p><div class="modal__actions"><button class="btn btn--primary" type="button" data-action="close-modal">Done</button></div>`;
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if ($('#cartDrawer').classList.contains('is-open')) closeCart();
      else if (!$('#assistant').hidden) { closeAssistant(); $('.assistant-fab').focus(); }
      else if (!$('#mobileNav').hidden) closeMenu();
    }
    // keep keyboard focus inside the open drawer
    if (e.key === 'Tab' && $('#cartDrawer').classList.contains('is-open')) {
      const f = $$('#cartDrawer a, #cartDrawer button').filter((x) => !x.disabled);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && (document.activeElement === first || document.activeElement === $('#cartDrawer'))) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }
  });
  $('#drawerBackdrop').addEventListener('click', closeCart);
  $('#cartDrawer').addEventListener('click', (e) => { if (e.target.closest('a[href]')) closeCart(); });
  window.addEventListener('hashchange', () => route());
  window.addEventListener('resize', () => { if (window.innerWidth > 1020) closeMenu(); });

  /* Android back button: close whatever is open on top before going back a screen */
  window.__ggBack = () => {
    if (modal.open) { closeModal(); return true; }
    if ($('#cartDrawer').classList.contains('is-open')) { closeCart(); return true; }
    if (!$('#assistant').hidden) { closeAssistant(); return true; }
    if (!$('#mobileNav').hidden) { closeMenu(); return true; }
    return false;
  };

  /* keep the assistant button clear of the hero planner */
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => document.body.classList.toggle('fab-away', en.isIntersecting && currentPage === 'home'));
    }, { threshold: 0.01 });
    io.observe($('#plannerForm'));
  }

  /* ---------------- Init ---------------- */
  if (APP) { const ab = $('#androidApp'); if (ab) ab.hidden = true; const fl = $('[data-action="go-android"]'); if (fl) fl.closest('li').hidden = true; }
  if (EMBED) { const pc = $('.proto-bar__close'); if (pc) pc.hidden = true; }
  else if (store.get('gg.protoHidden', false)) $('#protoBar').hidden = true;
  $('#currencySelect').value = state.currency;
  updateCartCount(false);
  route();
})();
