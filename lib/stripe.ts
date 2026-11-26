import 'server-only';
import Stripe from 'stripe';

// Stripe Checkout (page de paiement hébergée : carte, Apple Pay, Google Pay, Link…).
let client: Stripe | null = null;

export const stripeConfigured = () => !!process.env.STRIPE_SECRET_KEY;

export function stripe() {
  if (!process.env.STRIPE_SECRET_KEY) throw new Error('STRIPE_SECRET_KEY manquante');
  if (!client) client = new Stripe(process.env.STRIPE_SECRET_KEY);
  return client;
}

export function createCheckout(p: {
  orderId: string;
  reference: string;
  productName: string;
  description: string;
  unitAmount: number;
  quantity: number;
  email: string;
  successUrl: string;
  cancelUrl: string;
}) {
  return stripe().checkout.sessions.create({
    mode: 'payment',
    locale: 'fr',
    customer_email: p.email,
    client_reference_id: p.orderId,
    metadata: { order_id: p.orderId, reference: p.reference },
    payment_intent_data: { description: `Bakea ${p.reference}`, metadata: { order_id: p.orderId, reference: p.reference } },
    line_items: [
      {
        quantity: p.quantity,
        price_data: {
          currency: 'eur',
          unit_amount: p.unitAmount,
          product_data: { name: p.productName, description: p.description },
        },
      },
    ],
    // Stripe impose 30 min minimum : aligné (à 1 min près) sur la réservation de stock.
    expires_at: Math.floor(Date.now() / 1000) + 31 * 60,
    success_url: p.successUrl,
    cancel_url: p.cancelUrl,
  });
}

export const getCheckout = (id: string) => stripe().checkout.sessions.retrieve(id);
