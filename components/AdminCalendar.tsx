'use client';

import { addDays, dayNum, isPickupWeekday, longDate, monthName, todayParis, weekday } from '@/lib/dates';

export type DayStat = { total: number; left: number; orders: number };

// Calendrier des retraits pour l'admin : une case par jour de retrait (mar → dim, jeu → dim en janvier), pots à préparer.
const COLS = ['mar', 'mer', 'jeu', 'ven', 'sam', 'dim'];
const colOf = (d: string) => ({ 2: 1, 3: 2, 4: 3, 5: 4, 6: 5, 0: 6 } as Record<number, number>)[weekday(d)];

export default function AdminCalendar(props: {
  start: string;
  end: string;
  closed: string[];
  cap: number;
  stats: Record<string, DayStat>;
  selected: string;
  onSelect: (d: string) => void;
}) {
  const { start, end, closed, cap, stats, selected, onSelect } = props;
  const today = todayParis();

  // Tous les jours de retrait de la période + les jours avec commandes (même hors période).
  const dates = new Set<string>();
  for (let d = start; d <= end; d = addDays(d, 1)) if (isPickupWeekday(d)) dates.add(d);
  Object.keys(stats).forEach((d) => weekday(d) !== 1 && dates.add(d));
  const sorted = [...dates].sort();
  const months = [...new Set(sorted.map((d) => d.slice(0, 7)))];

  return (
    <div className="acal">
      {months.map((m) => {
        const days = sorted.filter((d) => d.startsWith(m));
        const monthLeft = days.reduce((n, d) => n + (stats[d]?.left ?? 0), 0);
        return (
          <div key={m} className="acal-month">
            <div className="acal-head">
              <span className="acal-title">{monthName(days[0])} {m.slice(0, 4)}</span>
              <span className="acal-sum"><b>{monthLeft}</b> pot{monthLeft > 1 ? 's' : ''} à remettre</span>
            </div>
            <div className="acal-grid">
              {COLS.map((c) => (
                <div key={c} className="acal-dow">{c}</div>
              ))}
              {days.map((d) => {
                const st = stats[d];
                const isClosed = closed.includes(d);
                const out = d < start || d > end;
                const cls = ['acal-day'];
                if (selected === d) cls.push('sel');
                if (isClosed) cls.push('closed');
                if (out) cls.push('out');
                if (d === today) cls.push('today');
                if (d < today) cls.push('past');
                if (st?.total) cls.push(st.left ? 'todo' : 'done');
                const label = st
                  ? `${st.total} pot(s), ${st.left} à remettre, ${st.orders} commande(s)`
                  : isClosed
                    ? 'fermé'
                    : 'aucune commande';
                return (
                  <button
                    key={d}
                    type="button"
                    className={cls.join(' ')}
                    style={{ gridColumnStart: colOf(d) }}
                    onClick={() => onSelect(selected === d ? '' : d)}
                    title={`${longDate(d)} : ${label}`}
                  >
                    <span className="acal-num">{dayNum(d)}</span>
                    {isClosed && !st ? (
                      <span className="acal-mark closed-mark">fermé</span>
                    ) : st ? (
                      st.left ? (
                        <span className="acal-mark">{st.left}<small>{st.left > 1 ? ' pots' : ' pot'}</small></span>
                      ) : (
                        <span className="acal-mark ok">✓</span>
                      )
                    ) : null}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
      <p className="acal-legend">Chiffre = pots à remettre, ✓ = tout remis. Touchez un jour pour voir ses retraits.</p>
    </div>
  );
}
