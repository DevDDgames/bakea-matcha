import { NextResponse } from 'next/server';
import { getSettings, requireAdmin } from '@/lib/supabase-server';
import { addDays, pickupDays, todayParis } from '@/lib/dates';
import { sendAdminAlert, sendConfirmation, sendReminder } from '@/lib/mail';
import { Order } from '@/lib/types';

export const dynamic = 'force-dynamic';

// Envoie de vrais mails (via Gmail) avec une commande fictive de 2 pots, pour vérifier le rendu.
export async function POST(req: Request) {
  if (!(await requireAdmin(req))) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 });
  const { to, kind } = await req.json().catch(() => ({}));
  const email = String(to ?? '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) return NextResponse.json({ error: 'Adresse email invalide.' }, { status: 400 });

  const s = await getSettings();
  const days = pickupDays(s.start_date, s.end_date, s.closed_dates);
  const pickup = days[0] ?? addDays(todayParis(), 1);
  const order: Order = {
    id: '00000000-0000-0000-0000-000000000000', number: 0, created_at: new Date().toISOString(),
    first_name: 'Test', last_name: 'Bakea', email, quantity: 2, unit_price_cents: s.price_cents, amount_cents: s.price_cents * 2,
    pickup_date: pickup, status: 'a_recuperer', payment_id: null, paid_at: null, email_sent_at: null, note: null,
  };
  try {
    if (kind === 'confirmation') await sendConfirmation(order, s.product_name);
    else if (kind === 'reminder') await sendReminder(order, s.product_name);
    else if (kind === 'alert') await sendAdminAlert(order, s.product_name, { to: email });
    else if (kind === 'all') {
      await sendConfirmation(order, s.product_name);
      await sendReminder(order, s.product_name);
      await sendAdminAlert(order, s.product_name, { to: email });
    } else return NextResponse.json({ error: 'Type de mail inconnu.' }, { status: 400 });
  } catch (e) {
    console.error('Mail test impossible', e);
    return NextResponse.json({ error: `Échec de l'envoi : ${(e as Error).message}` }, { status: 500 });
  }
  return NextResponse.json({ ok: true, to: email });
}
