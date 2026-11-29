'use client';

import { addDays, dayNum, longDate, monthName, todayParis, weekday } from '@/lib/dates';

export type DayStat = { total: number; left: number; orders: number };

// Calendrier des retraits pour l'admin : une case par jour (mardi → dimanche), pots à préparer.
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

  // Toutes les dates de la période (hors lundis) + les jours avec commandes hors période.
  const dates = new Set<string>();
  for (let d = start; d <= end; d = addDays(d, 1)) if (weekday(d) !== 1) dates.add(d);
  Object.keys(stats).forEach((d) => weekday(d) !== 1 && dates.add(d));
  const sorted = [...dates].sort();
  const months = [...new Set(sorted.map((d) => d.slice(0, 7)))];

  return (
    <div className="acal">
      {months.map((m) => {
        const days = sorted.filter((d) => d.startsWith(m));
        const monthTotal = days.reduce((n, d) => n + (stats[d]?.total ?? 0), 0);
        const monthLeft = days.reduce((n, d) => n + (stats[d]?.left ?? 0), 0);
        return (
          <div key={m} className="acal-month">
            <div className="acal-head">
              <span className="acal-title">{monthName(days[0])} {m.slice(0, 4)}</span>
              <span className="acal-sum">
                {monthTotal} pot{monthTotal > 1 ? 's' : ''} vendus · <b>{monthLeft} à remettre</b>
              </span>
            </div>
            <div className="acal-grid">
              {COLS.map((c) => (
                <div key={c} className="acal-dow">{c}</div>
              ))}
              {days.map((d) => {
                const st = stats[d];
                const isClosed = closed.includes(d);
                const out = d < start || d > end;
                const fill = cap > 0 && st ? Math.min(100, Math.round((st.total / cap) * 100)) : 0;
                const heat = st?.left && cap > 0 ? Math.min(1, st.total / cap) : 0;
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
                    style={{ gridColumnStart: colOf(d), ['--heat' as string]: heat.toFixed(2) }}
                    onClick={() => onSelect(selected === d ? '' : d)}
                    title={`${longDate(d)} : ${label}`}
                  >
                    <span className="acal-top">
                      <span className="acal-num">{dayNum(d)}</span>
                      {d === today && <span className="acal-today">aujourd’hui</span>}
                    </span>
                    {isClosed && !st ? (
                      <span className="acal-closed">fermé</span>
                    ) : st ? (
                      <>
                        <span className="acal-pots">
                          {st.total}
                          <small> pot{st.total > 1 ? 's' : ''}</small>
                        </span>
                        <span className="acal-left">
                          {st.left ? `${st.left} à remettre · ${st.orders} cde${st.orders > 1 ? 's' : ''}` : '✓ tout remis'}
                        </span>
                        {cap > 0 && (
                          <span className="acal-bar" title={`${st.total} / ${cap}`}>
                            <i style={{ width: `${fill}%` }} />
                          </span>
                        )}
                      </>
                    ) : (
                      <span className="acal-empty">—</span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        );
      })}
      <div className="acal-legend">
        <span><i className="lg todo" /> pots à remettre</span>
        <span><i className="lg done" /> tout remis</span>
        <span><i className="lg closed" /> fermé</span>
        <span>Barre : vendus / stock du jour ({cap}) · cliquez sur un jour pour voir ses retraits</span>
      </div>
    </div>
  );
}
