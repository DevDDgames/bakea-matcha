import 'server-only';
import { db, getSettings } from './supabase-server';
import { getCheckout } from './stripe';
import { notifyAdmin, sendConfirmation } from './mail';
import { Order } from './types';

/**
 * Vérifie le paiement Stripe d'une commande en attente et la passe « à récupérer »
 * (puis envoie le mail une seule fois). Idempotent : peut être appelé plusieurs fois.
 */
export async function syncPayment(orderId: string): Promise<Order | null> {
  const { data: order } = await db().from('orders').select('*').eq('id', orderId).maybeSingle<Order>();
  if (!order) return null;
  if (order.status !== 'en_attente_paiement' || !order.payment_id) return order;

  const session = await getCheckout(order.payment_id);

  if (session.payment_status === 'paid' || session.payment_status === 'no_payment_required') {
    // Le filtre sur le statut garantit qu'un seul appel « gagne » (pas de double mail).
    const { data: updated } = await db()
      .from('orders')
      .update({ status: 'a_recuperer', paid_at: new Date().toISOString() })
      .eq('id', orderId)
      .eq('status', 'en_attente_paiement')
      .select('*')
      .maybeSingle<Order>();
    if (!updated) return (await db().from('orders').select('*').eq('id', orderId).single<Order>()).data;
    const [result] = await Promise.all([sendAndMark(updated), getSettings().then((s) => notifyAdmin(updated, s.product_name))]);
    return result;
  }

  if (session.status === 'expired') {
    const { data } = await db().from('orders').update({ status: 'annule' }).eq('id', orderId).select('*').single<Order>();
    return data;
  }
  return order;
}

export async function sendAndMark(order: Order): Promise<Order> {
  try {
    const s = await getSettings();
    await sendConfirmation(order, s.product_name);
    const { data } = await db()
      .from('orders')
      .update({ email_sent_at: new Date().toISOString() })
      .eq('id', order.id)
      .select('*')
      .single<Order>();
    return data ?? order;
  } catch (e) {
    console.error('Envoi du mail impossible', e);
    return order;
  }
}
