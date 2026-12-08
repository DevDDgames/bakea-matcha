import { NextResponse } from 'next/server';
import { db, getSettings, supabaseConfigured } from '@/lib/supabase-server';
import { addDays, todayParis } from '@/lib/dates';
import { sendReminder } from '@/lib/mail';
import { Order } from '@/lib/types';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

// Tâche planifiée (vercel.json) : chaque soir, rappel aux clients qui retirent leur commande le lendemain.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  const auth = req.headers.get('authorization');
  const fromVercelCron = (req.headers.get('user-agent') || '').startsWith('vercel-cron');
  if (secret ? auth !== `Bearer ${secret}` : !fromVercelCron) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 });
  if (!supabaseConfigured()) return NextResponse.json({ error: 'Supabase non configuré' }, { status: 503 });

  const tomorrow = addDays(todayParis(), 1);
  const { data, error } = await db().from('orders').select('*').eq('pickup_date', tomorrow).eq('status', 'a_recuperer');
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });

  const s = await getSettings();
  const orders = ((data ?? []) as (Order & { reminder_sent_at?: string | null })[]).filter((o) => !o.reminder_sent_at);
  let sent = 0;
  const failed: string[] = [];
  for (const o of orders) {
    try {
      await sendReminder(o, s.product_name);
      sent++;
      // marque le rappel comme envoyé (colonne ajoutée par la migration du 08/12 ; ignoré si absente)
      await db().from('orders').update({ reminder_sent_at: new Date().toISOString() }).eq('id', o.id);
    } catch (e) {
      console.error('Rappel impossible', o.id, e);
      failed.push(o.id);
    }
  }
  return NextResponse.json({ date: tomorrow, sent, failed: failed.length });
}
