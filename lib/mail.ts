import 'server-only';
import nodemailer from 'nodemailer';
import { SITE_URL } from './site';
import { Order, SHOP } from './types';
import { euros, hoursText, longDate, OPENING_HOURS, weekday, deadlineLabel } from './dates';

// Envoi via le Gmail de Bakea (SMTP + « mot de passe d'application » Google).
function transport() {
  return nodemailer.createTransport({
    service: 'gmail',
    auth: { user: process.env.GMAIL_USER, pass: process.env.GMAIL_APP_PASSWORD },
  });
}

// Logo Bakea intégré au mail (pièce jointe « inline ») : s'affiche sans charger d'image externe.
let logoCache: Buffer | null = null;
async function logoAttachment() {
  try {
    if (!logoCache) {
      const res = await fetch(`${SITE_URL}/logo.png`, { cache: 'force-cache' });
      if (res.ok) logoCache = Buffer.from(await res.arrayBuffer());
    }
  } catch {
    /* pas de logo : le texte alternatif « bakea » s'affiche */
  }
  return logoCache ? [{ filename: 'bakea.png', content: logoCache, cid: 'logo@bakea', contentType: 'image/png' }] : [];
}

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

export function confirmationEmail(o: Order, productName: string, siteUrl: string, opts: { updated?: boolean } = {}) {
  const date = longDate(o.pickup_date);
  const hours = OPENING_HOURS[weekday(o.pickup_date)];
  const manageUrl = `${siteUrl}/commande/${o.id}`;
  const deadline = deadlineLabel(o.pickup_date);
  const subject = opts.updated
    ? `Nouvelle date de retrait : ${date} (Bakea)`
    : `Votre précommande Bakea : retrait le ${date}`;

  const text = `Bonjour ${o.first_name},

${opts.updated ? 'Votre date de retrait a bien été modifiée.' : 'Merci pour votre précommande chez Bakea !'}

${o.quantity} × ${productName} — ${euros(o.amount_cents)} (payé)

RETRAIT UNIQUEMENT EN BOUTIQUE
Le ${date}, ${hoursText(hours)}
Bakea, ${SHOP.address}, ${SHOP.city}
Itinéraire : ${SHOP.maps}

Le jour du retrait, venez au comptoir et donnez simplement votre nom et prénom.
Pas d'envoi postal ni de livraison.

Un imprévu ? Vous pouvez changer de jour de retrait jusqu'au ${deadline} :
${manageUrl}

À très vite,
L'équipe Bakea
${siteUrl}`;

  const row = (k: string, v: string) =>
    `<tr><td style="padding:10px 0;border-bottom:1px solid #eadfcb;color:#8a7a66;font-size:14px;width:40%">${k}</td><td style="padding:10px 0;border-bottom:1px solid #eadfcb;font-size:15px;color:#2a1d12;font-weight:600">${v}</td></tr>`;

  const html = `<!doctype html><html lang="fr"><body style="margin:0;background:#f6efe1;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#2a1d12">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f6efe1;padding:32px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:520px;background:#fffaf0;border-radius:20px;overflow:hidden;border:1px solid #eadfcb">
<tr><td style="padding:28px 28px 8px;text-align:center">
  <img src="cid:logo@bakea" width="140" alt="bakea" style="display:inline-block;width:140px;height:auto;border:0">
  <div style="font-family:Georgia,serif;font-style:italic;color:#ff4a1c;font-size:16px;margin-top:6px">Coffee shop à impact positif</div>
</td></tr>
<tr><td style="padding:16px 28px 0">
  <h1 style="font-family:Georgia,serif;font-size:26px;margin:0 0 8px;color:#2a1d12">${opts.updated ? 'C’est noté' : 'Merci'} ${esc(o.first_name)} !</h1>
  <p style="margin:0 0 16px;font-size:15px;line-height:1.5;color:#4b3b2b">${opts.updated ? 'Votre date de retrait a bien été modifiée. Voici votre récapitulatif à jour.' : 'Votre précommande est confirmée et payée. On vous attend au café pour la récupérer.'}</p>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
    ${row('Produit', `${o.quantity} × ${esc(productName)}`)}
    ${row('Total payé', euros(o.amount_cents))}
    ${row('Retrait', `${date}<br><span style="font-weight:400;color:#4b3b2b">${hoursText(hours)}</span>`)}
  </table>
</td></tr>
<tr><td style="padding:20px 28px">
  <div style="background:#ff4a1c;color:#fffaf0;border-radius:14px;padding:16px 18px;font-size:14px;line-height:1.5">
    <strong style="font-size:15px">📍 Retrait uniquement en boutique</strong><br>
    <a href="${SHOP.maps}" style="color:#fffaf0;text-decoration:underline">Bakea, ${SHOP.address}, ${SHOP.city}</a> (ouvrir dans Maps)<br>
    Le jour du retrait, venez au comptoir et donnez simplement votre <strong>nom et prénom</strong>.<br>
    Aucune livraison ni envoi postal.
  </div>
</td></tr>
<tr><td style="padding:0 28px 20px">
  <div style="border:1px solid #eadfcb;border-radius:14px;padding:14px 16px;font-size:14px;line-height:1.5;color:#4b3b2b">
    <strong style="color:#2a1d12">Un imprévu ?</strong> Vous pouvez changer de jour de retrait jusqu’au <strong>${deadline}</strong>.<br>
    <a href="${manageUrl}" style="display:inline-block;margin-top:10px;background:#2a1d12;color:#fffaf0;text-decoration:none;border-radius:10px;padding:10px 16px;font-weight:600">Modifier ma date de retrait</a>
  </div>
</td></tr>
<tr><td style="padding:0 28px 28px;font-size:13px;color:#8a7a66;line-height:1.5">
  Une autre question ? Répondez simplement à ce mail.<br>
  À très vite,<br>L'équipe Bakea<br><a href="${SHOP.instagram}" style="color:#ff4a1c">@bakea.coffee</a>
</td></tr>
</table>
<p style="font-size:11px;color:#a8977f;margin-top:16px"><a href="${siteUrl}/cgv" style="color:#a8977f">Conditions générales de vente</a></p>
</td></tr></table></body></html>`;

  return { subject, text, html };
}

export async function sendConfirmation(o: Order, productName: string, opts: { updated?: boolean } = {}) {
  const siteUrl = SITE_URL;
  const { subject, text, html } = confirmationEmail(o, productName, siteUrl, opts);
  await transport().sendMail({
    attachments: await logoAttachment(),
    from: `"Bakea" <${process.env.GMAIL_USER}>`,
    to: o.email,
    replyTo: process.env.GMAIL_USER,
    subject,
    text,
    html,
  });
}

/* ------------------------------------------------------------------ */
// Mail interne pour Bakea : nouvelle commande payée, ou date de retrait modifiée par le client.
export function adminEmail(o: Order, productName: string, siteUrl: string, opts: { movedFrom?: string } = {}) {
  const date = longDate(o.pickup_date);
  const name = `${o.first_name} ${o.last_name}`;
  const pots = `${o.quantity} pot${o.quantity > 1 ? 's' : ''}`;
  const subject = opts.movedFrom
    ? `📅 Nouvelle date : ${name}, ${pots}, ${longDate(opts.movedFrom)} → ${date}`
    : `🛒 +${euros(o.amount_cents)} : t’es riche ma belle ! ${name}, ${pots}, ${date}`;
  const lines: [string, string][] = [
    ['Client', name],
    ['Email', o.email],
    ['Produit', `${o.quantity} × ${productName}`],
    ['Montant', `${euros(o.amount_cents)} (payé)`],
    ...(opts.movedFrom ? ([['Ancienne date', longDate(opts.movedFrom)]] as [string, string][]) : []),
    ['Retrait', `${date}, ${OPENING_HOURS[weekday(o.pickup_date)]}`],
  ];
  const text = `${opts.movedFrom ? 'Un client a changé sa date de retrait.' : `Nouvelle précommande payée : +${euros(o.amount_cents)}, t’es riche ma belle ! 💸`}

${lines.map(([k, v]) => `${k} : ${v}`).join('\n')}

Toutes les commandes : ${siteUrl}/adminzoo`;
  const html = `<!doctype html><html lang="fr"><body style="margin:0;background:#f6efe1;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#2a1d12">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#fffaf0;border-radius:16px;border:1px solid #eadfcb">
<tr><td style="padding:22px 24px 6px">
  <div style="font-size:13px;font-weight:700;letter-spacing:.04em;text-transform:uppercase;color:${opts.movedFrom ? '#5f7f2c' : '#ff4a1c'}">${opts.movedFrom ? 'Nouvelle date de retrait' : 'Nouvelle commande'}</div>
  ${opts.movedFrom ? '' : `<div style="margin-top:8px;font-family:Georgia,serif;font-style:italic;font-size:20px;color:#ff4a1c">+${euros(o.amount_cents)}, t’es riche ma belle ! 💸</div>`}
  <h1 style="font-family:Georgia,serif;font-size:24px;margin:6px 0 4px">${esc(name)}</h1>
  <p style="margin:0;font-size:15px;color:#4b3b2b">${pots}, retrait le <strong>${date}</strong></p>
</td></tr>
<tr><td style="padding:12px 24px 4px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">
${lines.map(([k, v]) => `<tr><td style="padding:8px 0;border-bottom:1px solid #eadfcb;color:#8a7a66;font-size:13px;width:38%">${k}</td><td style="padding:8px 0;border-bottom:1px solid #eadfcb;font-size:14px;font-weight:600">${esc(v)}</td></tr>`).join('')}
</table></td></tr>
<tr><td style="padding:16px 24px 22px">
  <a href="${siteUrl}/adminzoo" style="display:inline-block;background:#2a1d12;color:#fffaf0;text-decoration:none;border-radius:10px;padding:10px 16px;font-weight:600;font-size:14px">Voir les commandes</a>
  <p style="margin:12px 0 0;font-size:12px;color:#8a7a66">Répondre à ce mail écrit directement au client.</p>
</td></tr>
</table></td></tr></table></body></html>`;
  return { subject, text, html };
}

/** Prévient Bakea (ADMIN_EMAIL, sinon l'adresse Gmail d'envoi). N'échoue jamais : un souci ici ne bloque pas la commande. */
export async function notifyAdmin(o: Order, productName: string, opts: { movedFrom?: string } = {}) {
  try {
    await sendAdminAlert(o, productName, opts);
  } catch (e) {
    console.error('Notification admin impossible', e);
  }
}

/** Envoie l'alerte à Bakea et remonte l'erreur (utilisé par le bouton de l'admin). Renvoie l'adresse destinataire. */
export async function sendAdminAlert(o: Order, productName: string, opts: { movedFrom?: string; to?: string } = {}) {
  const to = opts.to || process.env.ADMIN_EMAIL || process.env.GMAIL_USER;
  if (!to) throw new Error('Missing credentials');
  const { subject, text, html } = adminEmail(o, productName, SITE_URL, opts);
  await transport().sendMail({ from: `"Site Bakea" <${process.env.GMAIL_USER}>`, to, replyTo: o.email, subject, text, html });
  return to;
}

/* ------------------------------------------------------------------ */
// Rappel envoyé au client la veille du retrait (tâche planifiée Vercel, 19h).
export function reminderEmail(o: Order, productName: string) {
  const date = longDate(o.pickup_date);
  const hours = OPENING_HOURS[weekday(o.pickup_date)];
  const pots = `${o.quantity} pot${o.quantity > 1 ? 's' : ''}`;
  const subject = `Rappel : vos ${pots} vous attendent demain chez Bakea`;
  const text = `Bonjour ${o.first_name},

Petit rappel : demain, ${date}, vos ${pots} de ${productName} vous attendent chez Bakea.

Où : ${SHOP.address}, ${SHOP.city}
Itinéraire : ${SHOP.maps}
Quand : ${hoursText(hours)}
Au comptoir : donnez simplement votre nom et prénom.

À demain !
L'équipe Bakea`;
  const html = `<!doctype html><html lang="fr"><body style="margin:0;background:#f6efe1;font-family:-apple-system,Segoe UI,Helvetica,Arial,sans-serif;color:#2a1d12">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px"><tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:480px;background:#fffaf0;border-radius:18px;border:1px solid #eadfcb">
<tr><td style="padding:26px 26px 8px">
  <img src="cid:logo@bakea" width="110" alt="bakea" style="display:inline-block;width:110px;height:auto;border:0">
</td></tr>
<tr><td style="padding:10px 26px 0">
  <h1 style="font-family:Georgia,serif;font-size:24px;line-height:1.25;margin:0 0 10px">À demain ${esc(o.first_name)} !</h1>
  <p style="margin:0;font-size:16px;line-height:1.5;color:#4b3b2b">Vos <strong style="color:#ff4a1c">${pots}</strong> de ${esc(productName)} vous attendent demain, <strong>${date}</strong>.</p>
</td></tr>
<tr><td style="padding:18px 26px">
  <div style="background:#ff4a1c;color:#fffaf0;border-radius:14px;padding:16px 18px;font-size:15px;line-height:1.6">
    📍 <a href="${SHOP.maps}" style="color:#fffaf0;font-weight:700;text-decoration:underline">Bakea, ${SHOP.address}, ${SHOP.city}</a><br>
    🕒 Ouvert ${hoursText(hours)}<br>
    🙋 Au comptoir, donnez simplement votre <strong>nom et prénom</strong>.
  </div>
</td></tr>
<tr><td style="padding:0 26px 24px;font-size:13px;color:#8a7a66;line-height:1.5">
  Un empêchement ? Répondez à ce mail.<br>L'équipe Bakea
</td></tr>
</table></td></tr></table></body></html>`;
  return { subject, text, html };
}

export async function sendReminder(o: Order, productName: string) {
  const { subject, text, html } = reminderEmail(o, productName);
  await transport().sendMail({ attachments: await logoAttachment(), from: `"Bakea" <${process.env.GMAIL_USER}>`, to: o.email, replyTo: process.env.GMAIL_USER, subject, text, html });
}
