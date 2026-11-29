import { NextResponse } from 'next/server';
import { db, getReserved, getSettings, supabaseConfigured } from '@/lib/supabase-server';
import { canChange, canOrder, deadlineLabel, longDate, pickupDays } from '@/lib/dates';
import { notifyAdmin, sendConfirmation } from '@/lib/mail';
import { Order } from '@/lib/types';

export const dynamic = 'force-dynamic';

// Le client change lui-même son jour de retrait (lien reçu par mail), jusqu'à 48 h avant.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!supabaseConfigured() || !/^[0-9a-f-]{36}$/i.test(id)) return NextResponse.json({ error: 'Commande introuvable.' }, { status: 404 });
  const { date } = await req.json().catch(() => ({ date: '' }));
  if (typeof date !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(date)) return NextResponse.json({ error: 'Date invalide.' }, { status: 400 });

  const { data: order } = await db().from('orders').select('*').eq('id', id).maybeSingle<Order>();
  if (!order || order.status !== 'a_recuperer') return NextResponse.json({ error: 'Cette commande ne peut pas être modifiée.' }, { status: 400 });
  if (!canChange(order.pickup_date))
    return NextResponse.json({ error: `Trop tard pour modifier en ligne (limite : ${deadlineLabel(order.pickup_date)}). Répondez à votre mail de confirmation.` }, { status: 400 });
  if (date === order.pickup_date) return NextResponse.json({ order });

  const s = await getSettings();
  if (!pickupDays(s.start_date, s.end_date, s.closed_dates).includes(date) || !canOrder(date))
    return NextResponse.json({ error: "Ce jour n'est pas disponible." }, { status: 400 });
  const reserved = await getReserved();
  if ((reserved[date] ?? 0) + order.quantity > s.daily_cap)
    return NextResponse.json({ error: 'Plus assez de pots ce jour-là, choisissez une autre date.' }, { status: 409 });

  const stamp = new Date().toLocaleString('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'short', timeStyle: 'short' });
  const note = [order.note, `Retrait déplacé par le client le ${stamp} (avant : ${longDate(order.pickup_date)})`].filter(Boolean).join('\n');
  const { data: updated, error } = await db()
    .from('orders')
    .update({ pickup_date: date, note })
    .eq('id', id)
    .eq('status', 'a_recuperer')
    .eq('pickup_date', order.pickup_date)
    .select('*')
    .maybeSingle<Order>();
  if (error || !updated) return NextResponse.json({ error: 'La modification a échoué, réessayez.' }, { status: 500 });

  try {
    await Promise.all([
      sendConfirmation(updated, s.product_name, { updated: true }),
      notifyAdmin(updated, s.product_name, { movedFrom: order.pickup_date }),
    ]);
  } catch (e) {
    console.error('Mail de modification', e);
  }
  return NextResponse.json({ order: updated });
}
