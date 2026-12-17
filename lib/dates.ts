// Dates de retrait — tout est manipulé en chaînes 'YYYY-MM-DD' (heure de Paris).

// 0 = dimanche … 6 = samedi. Lundi (1) fermé.
export const OPENING_HOURS: Record<number, string> = {
  0: '10h – 18h',
  2: '9h – 18h',
  3: '9h – 18h',
  4: '13h – 18h',
  5: '9h – 18h',
  6: '10h – 18h30',
};

// Horaires exceptionnels (date précise → horaires / heure d'ouverture).
export const SPECIAL_HOURS: Record<string, { hours: string; start: string }> = {
  '2027-01-01': { hours: '10h – 17h30', start: '10:00' },
};

// En janvier, retraits uniquement du jeudi au dimanche.
export const THU_TO_SUN_FROM = '2027-01-01';

const DAYS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const MONTHS = ['janvier', 'février', 'mars', 'avril', 'mai', 'juin', 'juillet', 'août', 'septembre', 'octobre', 'novembre', 'décembre'];

const parse = (d: string) => new Date(d + 'T12:00:00Z');
const fmt = (d: Date) => d.toISOString().slice(0, 10);

export const weekday = (d: string) => parse(d).getUTCDay();
export const dayName = (d: string) => DAYS[weekday(d)];
export const dayNum = (d: string) => parse(d).getUTCDate();
export const monthName = (d: string) => MONTHS[parse(d).getUTCMonth()];

/** « mardi 1er décembre » */
export function longDate(d: string) {
  const n = dayNum(d);
  return `${dayName(d)} ${n === 1 ? '1er' : n} ${monthName(d)}`;
}

/** « du 5 au 31 décembre » (ou « du 28 novembre au 5 décembre » sur deux mois) */
export function periodLabel(start: string, end: string) {
  const n = (d: string) => (dayNum(d) === 1 ? '1er' : String(dayNum(d)));
  return monthName(start) === monthName(end)
    ? `du ${n(start)} au ${n(end)} ${monthName(end)}`
    : `du ${n(start)} ${monthName(start)} au ${n(end)} ${monthName(end)}`;
}

// Heure d'ouverture par jour (0 = dimanche), pour les délais de commande et de modification (48 h avant).
export const OPENING_START: Record<number, string> = { 0: '10:00', 2: '09:00', 3: '09:00', 4: '13:00', 5: '09:00', 6: '10:00' };

/** Horaires du café pour un jour donné (tient compte des horaires exceptionnels). */
export const hoursFor = (d: string) => SPECIAL_HOURS[d]?.hours ?? OPENING_HOURS[weekday(d)];
const startFor = (d: string) => SPECIAL_HOURS[d]?.start ?? OPENING_START[weekday(d)] ?? '09:00';

/** Jour de la semaine où l'on peut retirer : mar → dim en décembre, jeu → dim à partir de janvier. */
export function isPickupWeekday(d: string) {
  const w = weekday(d);
  if (w === 1) return false;
  if (d >= THU_TO_SUN_FROM && (w === 2 || w === 3)) return false;
  return true;
}

/** Date + heure actuelles à Paris, au format 'YYYY-MM-DDTHH:mm' (comparable en texte). */
export function nowParis() {
  return new Intl.DateTimeFormat('sv-SE', {
    timeZone: 'Europe/Paris', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false,
  }).format(new Date()).replace(' ', 'T');
}

export function addDays(d: string, n: number) {
  const x = parse(d);
  x.setUTCDate(x.getUTCDate() + n);
  return fmt(x);
}

/** Limite pour modifier un retrait : 48 h avant l'ouverture du café le jour du retrait. */
export const changeDeadline = (pickup: string) => `${addDays(pickup, -2)}T${startFor(pickup)}`;
export const canChange = (pickup: string) => nowParis() < changeDeadline(pickup);

/** Délai de commande : au moins 48 h avant l'ouverture du café le jour du retrait. */
export const ORDER_LEAD_DAYS = 2;
// Exceptions au délai de 48 h (jour de retrait → limite de commande, heure de Paris).
export const ORDER_DEADLINE_OVERRIDES: Record<string, string> = {
  '2026-12-20': '2026-12-19T18:30', // dimanche 20/12 : commandes jusqu'au samedi 19/12 à 18h30
};
export const orderDeadline = (pickup: string) =>
  ORDER_DEADLINE_OVERRIDES[pickup] ?? `${addDays(pickup, -ORDER_LEAD_DAYS)}T${startFor(pickup)}`;
export const canOrder = (pickup: string) => nowParis() < orderDeadline(pickup);
/** « vendredi 4 décembre à 10h » */
export function deadlineLabel(pickup: string) {
  const [h, m] = startFor(pickup).split(':');
  return `${longDate(addDays(pickup, -2))} à ${Number(h)}h${m === '00' ? '' : m}`;
}

export function todayParis() {
  return new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' }).format(new Date());
}

/** Jours de fermeture exceptionnelle à afficher (hors jours sans retrait), dans la période, encore à venir. */
export function closedDaysInRange(start: string, end: string, closed: string[] = []) {
  return closed.filter((d) => d >= start && d <= end && canOrder(d) && isPickupWeekday(d));
}

/** Jours de retrait possibles : mar → dim (jeu → dim en janvier), dans la période, commandables (48 h avant). */
export function pickupDays(start: string, end: string, closed: string[] = []) {
  const out: string[] = [];
  for (let d = parse(start); fmt(d) <= end; d.setUTCDate(d.getUTCDate() + 1)) {
    const s = fmt(d);
    if (!isPickupWeekday(s) || closed.includes(s) || !canOrder(s)) continue;
    out.push(s);
  }
  return out;
}

/** « de 10h à 18h30 » */
export const hoursText = (h: string) => `de ${h.replace(' – ', ' à ')}`;

export const euros = (cents: number) =>
  (cents / 100).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', minimumFractionDigits: cents % 100 ? 2 : 0 });

export const orderRef = (n: number) => 'BK-' + String(n).padStart(4, '0');
