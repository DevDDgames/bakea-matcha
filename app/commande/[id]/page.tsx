import Link from 'next/link';
import { syncPayment } from '@/lib/orders';
import { getReserved, getSettings, supabaseConfigured } from '@/lib/supabase-server';
import Reschedule from '@/components/Reschedule';
import { canChange, canOrder, deadlineLabel, euros, hoursText, longDate, OPENING_HOURS, pickupDays, weekday } from '@/lib/dates';
import { SHOP } from '@/lib/types';

export const dynamic = 'force-dynamic';
export const metadata = { robots: { index: false } };

export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const valid = /^[0-9a-f-]{36}$/i.test(id);
  const order = valid && supabaseConfigured() ? await syncPayment(id).catch(() => null) : null;
  const s = await getSettings();

  if (!order) {
    return (
      <main className="narrow">
        <h1>Commande introuvable</h1>
        <p><Link href="/">← Retour à la précommande</Link></p>
      </main>
    );
  }

  const paid = order.status === 'a_recuperer' || order.status === 'termine';

  if (!paid) {
    return (
      <main className="narrow">
        <h1>{order.status === 'annule' ? 'Paiement non abouti' : 'Paiement en cours de vérification…'}</h1>
        <p>
          {order.status === 'annule'
            ? 'Votre paiement n’a pas été validé, aucune somme n’a été débitée. Vous pouvez refaire une précommande.'
            : 'Nous n’avons pas encore la confirmation de votre banque. Rafraîchissez cette page dans quelques instants.'}
        </p>
        <p><Link href="/#commander" style={{ color: 'var(--orange)' }}>← Revenir à la précommande</Link></p>
      </main>
    );
  }

  return (
    <main className="narrow">
      <p style={{ fontSize: 40, margin: 0 }}>🍵</p>
      <h1>Merci {order.first_name}, c’est réservé !</h1>
      <p className="mail-note">
        📩 Un mail de confirmation a été envoyé à <b>{order.email}</b>. Vous ne le voyez pas ? Pensez à regarder dans vos <b>spams</b> (ou l’onglet « Promotions »).
      </p>
      <div className="card" style={{ margin: '0 0 20px' }}>
        <div className="card-head">Votre précommande</div>
        <div className="card-body">
          <table className="spec">
            <tbody>
              <tr><th>Produit</th><td>{order.quantity} × {s.product_name} ({s.volume})</td></tr>
              <tr><th>Total payé</th><td>{euros(order.amount_cents)}</td></tr>
              <tr><th>Retrait</th><td><b>{longDate(order.pickup_date)}</b><br />{hoursText(OPENING_HOURS[weekday(order.pickup_date)])}</td></tr>
              <tr><th>Adresse</th><td><a href={SHOP.maps} target="_blank" rel="noopener noreferrer" className="maps-link">Bakea, {SHOP.address}, {SHOP.city} ↗</a></td></tr>
            </tbody>
          </table>
        </div>
      </div>
      <div className="pickup-only">
        <span aria-hidden style={{ fontSize: 20 }}>📍</span>
        <div><strong>Uniquement en retrait au café</strong>Le jour du retrait, venez au comptoir et donnez simplement votre nom et prénom.</div>
      </div>
      {order.status === 'a_recuperer' && (canChange(order.pickup_date) ? (
        <Reschedule
          orderId={order.id}
          current={order.pickup_date}
          deadline={deadlineLabel(order.pickup_date)}
          days={await rescheduleDays(s, order.quantity)}
        />
      ) : (
        <p className="reschedule-note">La date ne peut plus être modifiée en ligne. Un imprévu ? Répondez à votre mail de confirmation.</p>
      ))}
      <p><Link href="/" style={{ color: 'var(--orange)' }}>← Retour</Link></p>
    </main>
  );
}

async function rescheduleDays(s: Awaited<ReturnType<typeof getSettings>>, qty: number) {
  const reserved = await getReserved();
  return pickupDays(s.start_date, s.end_date, s.closed_dates)
    .filter(canOrder)
    .map((d) => ({ date: d, hours: OPENING_HOURS[weekday(d)], available: (reserved[d] ?? 0) + qty <= s.daily_cap }));
}
