import { getReserved, getSettings } from '@/lib/supabase-server';
import { SITE_URL } from '@/lib/site';
import { closedDaysInRange, periodLabel, dayNum, euros, monthName, hoursFor, pickupDays } from '@/lib/dates';
import { SHOP } from '@/lib/types';
import CoverArt from '@/components/CoverArt';
import RichText from '@/components/RichText';
import OrderForm, { DayOption } from '@/components/OrderForm';
import MobileCta from '@/components/MobileCta';

export const dynamic = 'force-dynamic';

export default async function Home() {
  const [s, reserved] = await Promise.all([getSettings(), getReserved()]);
  const openDays: DayOption[] = pickupDays(s.start_date, s.end_date, s.closed_dates).map((d) => ({
    date: d,
    hours: hoursFor(d),
    remaining: Math.max(0, s.daily_cap - (reserved[d] ?? 0)),
  }));
  const days: DayOption[] = [
    ...openDays,
    ...closedDaysInRange(s.start_date, s.end_date, s.closed_dates).map((d) => ({ date: d, hours: '', remaining: 0, closed: true })),
  ].sort((a, b) => a.date.localeCompare(b.date));
  const photos = s.gallery.filter((u): u is string => !!u); // seules les photos ajoutées
  const [titleMain, titleAt] = s.page_title.split('@');

  const spec: [string, string][] = [
    ['Produit', s.product_name],
    ['Contenance', s.volume],
    ['Prix', `${euros(s.price_cents)} le pot`],
    ['Ingrédients', s.ingredients],
    ['Allergènes', s.allergens],
    ['Origine', s.origin],
    ['Conservation', s.conservation],
    ['Date de durabilité', s.best_before],
    ['Fabriqué par', s.producer],
  ].filter(([, v]) => v && v.trim()) as [string, string][];

  const site = SITE_URL;
  const totalLeft = days.reduce((n, d) => n + d.remaining, 0);
  const jsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Product',
        name: `${s.product_name} — Bakea`,
        description: s.description.replace(/\s*\[[^\]]*\]/g, '').replace(/\*/g, ''),
        image: [s.product_image_url || `${site}/og.jpg`, ...s.gallery.filter(Boolean)],
        brand: { '@type': 'Brand', name: 'Bakea' },
        offers: {
          '@type': 'Offer',
          url: `${site}/`,
          priceCurrency: 'EUR',
          price: (s.price_cents / 100).toFixed(2),
          availability: s.sales_open && totalLeft > 0 ? 'https://schema.org/PreOrder' : 'https://schema.org/SoldOut',
          availableDeliveryMethod: 'https://schema.org/OnSitePickup',
          seller: { '@type': 'Organization', name: 'Bakea' },
        },
      },
      {
        '@type': 'CafeOrCoffeeShop',
        name: 'Bakea',
        description: 'Coffee shop à impact positif',
        image: `${site}/og.jpg`,
        url: `${site}/`,
        sameAs: [SHOP.instagram],
        address: { '@type': 'PostalAddress', streetAddress: '3 rue de Lancry', postalCode: '75010', addressLocality: 'Paris', addressCountry: 'FR' },
        openingHoursSpecification: [
          { '@type': 'OpeningHoursSpecification', dayOfWeek: ['Tuesday', 'Wednesday', 'Friday'], opens: '09:00', closes: '18:00' },
          { '@type': 'OpeningHoursSpecification', dayOfWeek: 'Thursday', opens: '13:00', closes: '18:00' },
          { '@type': 'OpeningHoursSpecification', dayOfWeek: 'Saturday', opens: '10:00', closes: '18:30' },
          { '@type': 'OpeningHoursSpecification', dayOfWeek: 'Sunday', opens: '10:00', closes: '18:00' },
        ],
        specialOpeningHoursSpecification: [
          { '@type': 'OpeningHoursSpecification', validFrom: '2027-01-01', validThrough: '2027-01-01', opens: '10:00', closes: '17:30' },
        ],
      },
    ],
  };

  return (
    <main className="page">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, '\\u003c') }} />
      {/* ---------- Colonne gauche ---------- */}
      <aside className="side side-top">
        <div className="cover o-1">
          {s.product_image_url ? <img src={s.product_image_url} alt={s.product_name} /> : <CoverArt />}
        </div>

      </aside>

      {/* ---------- Colonne principale ---------- */}
      <section className="main-col">
        <div className="o-2">
        <h1 className="title">
          {titleMain.trim()}
          {titleAt !== undefined && <> <em>@{titleAt.trim()}</em></>}
        </h1>

        <div className="meta">
          <div className="meta-icon">
            <div className="cal"><span>{monthName(s.start_date) === monthName(s.end_date) ? `${monthName(s.start_date).slice(0, 3).toUpperCase()}.` : `${monthName(s.start_date).slice(0, 3)}–${monthName(s.end_date).slice(0, 3)}`.toUpperCase()}</span><span>{dayNum(s.start_date)}<i className="cal-arrow" aria-hidden>→</i>{dayNum(s.end_date)}</span></div>
          </div>
          <div className="meta-text">
            <strong>Retrait {periodLabel(s.start_date, s.end_date)}</strong>
            <span>{SHOP.pickupDays}, aux horaires du café<br />{SHOP.closure}<br />{SHOP.newYear}</span>
          </div>
        </div>
        <a className="meta meta-link" href={SHOP.maps} target="_blank" rel="noopener noreferrer" aria-label={`Ouvrir Bakea, ${SHOP.address}, ${SHOP.city} dans Maps (nouvel onglet)`}>
          <div className="meta-icon" aria-hidden>
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><path d="M12 22s7-6.2 7-12a7 7 0 1 0-14 0c0 5.8 7 12 7 12z" /><circle cx="12" cy="10" r="2.5" /></svg>
          </div>
          <div className="meta-text">
            <strong>Bakea <span className="meta-arrow" aria-hidden>↗</span></strong>
            <span>{SHOP.address}, {SHOP.city}</span>
          </div>
        </a>

        </div>

        <div className="o-4">
        <div className="card" id="commander">
          <div className="card-head">Précommande</div>
          <div className="card-body">
            <div className="pickup-only">
              <span aria-hidden style={{ fontSize: 20 }}>📍</span>
              <div>
                <strong>Uniquement en retrait au café</strong>
                Bakea, {SHOP.address}, {SHOP.city}. Pas de livraison ni d’envoi. Le jour J, donnez simplement votre nom et prénom au comptoir.
              </div>
            </div>
            {s.sales_open ? (
              <OrderForm
                productName={s.product_name}
                volume={s.volume}
                priceCents={s.price_cents}
                maxPerOrder={s.max_per_order}
                days={days}
              />
            ) : (
              <p style={{ margin: 0 }}>Les précommandes sont fermées pour le moment. Suivez-nous sur Instagram pour la suite !</p>
            )}
          </div>
        </div>

        </div>

        {(s.description || s.tasting) && (
          <div className="section o-5">
            <h2>Le produit</h2>
            <div className="prose">
              {s.description && s.description.split(/\n{2,}/).map((p, i) => <p key={i}><RichText text={p} /></p>)}
            </div>
            {s.tasting && (
              <div className="tip">
                <strong>Conseil de dégustation</strong>
                <p><RichText text={s.tasting} /></p>
              </div>
            )}
          </div>
        )}

        <div className="section o-7">
          <h2>Fiche produit</h2>
          <table className="spec">
            <tbody>
              {spec.map(([k, v]) => (
                <tr key={k}><th>{k}</th><td style={{ whiteSpace: 'pre-line' }}><RichText text={v} /></td></tr>
              ))}
            </tbody>
          </table>
        </div>

      </section>

      <aside className="side side-bottom">
        <div className="section o-3">
          <h2>À propos</h2>
          <div className="prose">
            {s.intro.split(/\n{2,}/).map((p, i) => <p key={i}><RichText text={p} /></p>)}
          </div>
        </div>

        {photos.length > 0 && (
          <div className="section o-6">
            <h2>Photos</h2>
            <div className={`gallery n${photos.length}`}>
              {photos.map((url, i) => (
                <div className="ph filled" key={url}><img src={url} alt={`${s.product_name}, photo ${i + 1}`} /></div>
              ))}
            </div>
          </div>
        )}

        <div className="side-section o-8">
          <h3>Retrait en boutique</h3>
          <p>
            {SHOP.address}, {SHOP.city}
            <br />
            Mar, mer, ven : 9h – 18h
            <br />
            Jeu : 13h – 18h
            <br />
            Sam : 10h – 18h30
            <br />
            Dim : 10h – 18h
            <br />
            Fermé le lundi
            <br />
            <span className="closure">{SHOP.closure}</span>
            <br />
            <span className="closure">{SHOP.newYear}</span>
            <br />
            <span className="closure">En janvier, retraits du jeudi au dimanche</span>
            <br />
            <a href={SHOP.maps} target="_blank" rel="noopener noreferrer" className="maps-link">Ouvrir dans Maps ↗</a>
          </p>
        </div>

        <div className="tags o-9">
          <span className="tag"># Matcha</span>
          <span className="tag"># Édition Noël</span>
          <span className="tag"># Fait maison</span>
        </div>
      </aside>

      {s.sales_open && days.some((d) => d.remaining > 0) && <MobileCta label={`Précommander pour ${euros(s.price_cents)}`} />}
    </main>
  );
}
