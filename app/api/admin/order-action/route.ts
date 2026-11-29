import { NextResponse } from 'next/server';
import { db, getSettings, requireAdmin } from '@/lib/supabase-server';
import { sendAdminAlert, sendConfirmation } from '@/lib/mail';
import { syncPayment } from '@/lib/orders';
import { getCheckout, stripe } from '@/lib/stripe';
import { Order } from '@/lib/types';

export const dynamic = 'force-dynamic';

// Actions admin qui nécessitent le serveur : vérifier un paiement, renvoyer les mails, rembourser.
export async function POST(req: Request) {
  if (!(await requireAdmin(req))) return NextResponse.json({ error: 'Non autorisé' }, { status: 401 });
  const { id, action } = await req.json();

  try {
    if (action === 'verify') {
      return NextResponse.json({ order: await syncPayment(id) });
    }
    if (action === 'refund') {
      const { data: order } = await db().from('orders').select('*').eq('id', id).single<Order>();
      if (!order || !['a_recuperer', 'termine'].includes(order.status))
        return NextResponse.json({ error: 'Seule une commande payée peut être remboursée.' }, { status: 400 });
      if (!order.payment_id) return NextResponse.json({ error: 'Paiement Stripe introuvable pour cette commande.' }, { status: 400 });
      try {
        const checkout = await getCheckout(order.payment_id);
        const pi = typeof checkout.payment_intent === 'string' ? checkout.payment_intent : checkout.payment_intent?.id;
        if (!pi) return NextResponse.json({ error: 'Paiement Stripe introuvable pour cette commande.' }, { status: 400 });
        await stripe().refunds.create(
          { payment_intent: pi, reason: 'requested_by_customer', metadata: { order_id: order.id } },
          { idempotencyKey: `refund-${order.id}` },
        );
      } catch (e) {
        console.error('Remboursement impossible', e);
        const err = e as { code?: string; message?: string };
        if (err.code === 'charge_already_refunded') {
          // déjà remboursé dans Stripe : on aligne simplement le statut
        } else {
          return NextResponse.json({ error: `Remboursement refusé par Stripe : ${err.message ?? 'erreur inconnue'}` }, { status: 502 });
        }
      }
      const stamp = new Date().toLocaleString('fr-FR', { timeZone: 'Europe/Paris', dateStyle: 'short', timeStyle: 'short' });
      const note = [order.note, `Annulée et remboursée depuis l'admin le ${stamp}`].filter(Boolean).join('\n');
      const { data: updated } = await db().from('orders').update({ status: 'annule', note }).eq('id', id).select('*').single<Order>();
      return NextResponse.json({ order: updated ?? order });
    }
    if (action === 'alert') {
      const { data: order } = await db().from('orders').select('*').eq('id', id).single<Order>();
      if (!order || !['a_recuperer', 'termine'].includes(order.status))
        return NextResponse.json({ error: 'Commande non payée' }, { status: 400 });
      try {
        const settings = await getSettings();
        const to = await sendAdminAlert(order, settings.product_name);
        return NextResponse.json({ order, sentTo: to });
      } catch (e) {
        console.error('Alerte admin impossible', e);
        return NextResponse.json({ error: `Échec de l'envoi : ${mailErrorHint(e)}` }, { status: 500 });
      }
    }
    if (action === 'resend') {
      const { data: order } = await db().from('orders').select('*').eq('id', id).single<Order>();
      if (!order || !['a_recuperer', 'termine'].includes(order.status))
        return NextResponse.json({ error: 'Commande non payée' }, { status: 400 });
      // Envoi direct pour pouvoir afficher la vraie raison en cas d'échec.
      try {
        const settings = await getSettings();
        await sendConfirmation(order, settings.product_name);
      } catch (e) {
        console.error('Envoi du mail impossible', e);
        return NextResponse.json({ error: `Échec de l'envoi : ${mailErrorHint(e)}` }, { status: 500 });
      }
      const { data: updated } = await db().from('orders').update({ email_sent_at: new Date().toISOString() }).eq('id', id).select('*').single<Order>();
      return NextResponse.json({ order: updated ?? order });
    }
  } catch (e) {
    console.error(e);
    return NextResponse.json({ error: String((e as Error).message) }, { status: 500 });
  }
  return NextResponse.json({ error: 'Action inconnue' }, { status: 400 });
}

// Traduit les erreurs d'envoi Gmail les plus courantes (visible par l'admin uniquement).
function mailErrorHint(e: unknown) {
  const err = e as { code?: string; responseCode?: number; message?: string };
  const msg = err?.message || '';
  if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD || /Missing credentials/i.test(msg))
    return 'variables GMAIL_USER et/ou GMAIL_APP_PASSWORD absentes dans Vercel (puis redéployer).';
  if (err?.code === 'EAUTH' || err?.responseCode === 535)
    return 'Gmail refuse la connexion. GMAIL_APP_PASSWORD doit être un « mot de passe d’application » de 16 lettres (pas le mot de passe du compte), créé sur le compte ' + process.env.GMAIL_USER + ' avec la validation en 2 étapes activée.';
  return msg.slice(0, 200) || 'erreur inconnue';
}
