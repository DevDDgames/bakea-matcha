import { NextResponse } from 'next/server';
import type Stripe from 'stripe';
import { stripe } from '@/lib/stripe';
import { db, supabaseConfigured } from '@/lib/supabase-server';
import { syncPayment } from '@/lib/orders';

export const dynamic = 'force-dynamic';

const EVENTS = new Set([
  'checkout.session.completed',
  'checkout.session.async_payment_succeeded',
  'checkout.session.async_payment_failed',
  'checkout.session.expired',
]);

// Webhook Stripe : valide la commande même si le client ferme la page après avoir payé.
export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  const signature = req.headers.get('stripe-signature');
  if (!secret || !signature || !supabaseConfigured()) return NextResponse.json({ error: 'non configuré' }, { status: 400 });

  let event: Stripe.Event;
  try {
    event = stripe().webhooks.constructEvent(await req.text(), signature, secret);
  } catch {
    return NextResponse.json({ error: 'signature invalide' }, { status: 400 });
  }
  if (!EVENTS.has(event.type)) return NextResponse.json({ received: true });

  const session = event.data.object as Stripe.Checkout.Session;
  const { data } = await db().from('orders').select('id').eq('payment_id', session.id).maybeSingle();
  if (data) {
    try {
      await syncPayment(data.id); // relit la session chez Stripe, passe la commande « à récupérer » et envoie le mail
    } catch (e) {
      console.error('Webhook Stripe', e);
      return NextResponse.json({ error: 'erreur' }, { status: 500 }); // Stripe réessaiera
    }
  }
  return NextResponse.json({ received: true });
}
