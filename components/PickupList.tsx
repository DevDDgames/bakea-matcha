'use client';

import { longDate, todayParis } from '@/lib/dates';
import type { Order } from '@/lib/types';

// « Retraits du jour » : qui vient, combien de pots, et un bouton pour marquer « remis » (annulable).
export default function PickupList(props: {
  day: string;
  orders: Order[];
  busyId: string;
  onToggle: (o: Order, done: boolean) => void;
  onShowAll?: () => void;
  nextDay?: string;
}) {
  const { day, orders, busyId, onToggle, onShowAll, nextDay } = props;
  const isToday = day === todayParis();
  const list = orders
    .filter((o) => o.pickup_date === day && (o.status === 'a_recuperer' || o.status === 'termine'))
    .sort((a, b) => Number(a.status === 'termine') - Number(b.status === 'termine') || a.last_name.localeCompare(b.last_name, 'fr'));
  const left = list.filter((o) => o.status === 'a_recuperer');
  const pots = (l: Order[]) => l.reduce((n, o) => n + o.quantity, 0);

  return (
    <section className="pickups">
      <div className="pickups-head">
        <div>
          <h2>{isToday ? 'Retraits du jour' : 'Retraits du'} <span>{longDate(day)}</span></h2>
          <p>
            {list.length
              ? <><b>{pots(left)} pot{pots(left) > 1 ? 's' : ''} à remettre</b> · {left.length} personne{left.length > 1 ? 's' : ''} sur {list.length}</>
              : 'Aucun retrait prévu ce jour-là.'}
          </p>
        </div>
        {onShowAll && <button type="button" className="link-btn" onClick={onShowAll}>Revenir à aujourd’hui</button>}
      </div>

      {list.length > 0 ? (
        <ul className="pickups-list">
          {list.map((o) => {
            const done = o.status === 'termine';
            const busy = busyId === o.id;
            return (
              <li key={o.id} className={done ? 'done' : ''}>
                <div className="pk-who">
                  <strong>{o.first_name} {o.last_name}</strong>
                  <span>{o.email}</span>
                </div>
                <div className="pk-qty"><b>{o.quantity}</b> pot{o.quantity > 1 ? 's' : ''}</div>
                {done ? (
                  <div className="pk-done">
                    <span className="pk-badge">✓ Remis</span>
                    <button type="button" className="link-btn" disabled={busy} onClick={() => onToggle(o, false)}>
                      {busy ? '…' : 'Annuler'}
                    </button>
                  </div>
                ) : (
                  <button type="button" className="pk-btn" disabled={busy} onClick={() => onToggle(o, true)}>
                    {busy ? '…' : 'Remis ✓'}
                  </button>
                )}
              </li>
            );
          })}
        </ul>
      ) : nextDay ? (
        <p className="pickups-next">Prochain retrait : <b>{longDate(nextDay)}</b> (cliquez dessus dans le calendrier).</p>
      ) : null}
    </section>
  );
}
