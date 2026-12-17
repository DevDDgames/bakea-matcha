# Bakea · Précommande pâte à tartiner matcha

Landing page de précommande (style Luma, DA Bakea) avec paiement **Stripe** (carte, Apple Pay, Google Pay), commandes dans **Supabase**,
email de confirmation envoyé depuis le **Gmail de Bakea**, et un **espace admin** (connexion Supabase Auth).

- `/` : la page publique (fiche produit, 3 photos, choix du jour de retrait, formulaire, paiement)
- `/commande/<id>` : page de retour après paiement (vérifie le paiement, envoie le mail)
- `/adminzoo` : espace admin, non lié depuis le site. Deux onglets :
  - **Commandes** : tri sur chaque colonne, recherche, filtres statut / jour, statut *À récupérer → Terminé*,
    vérifier un paiement, renvoyer le mail, export CSV, totaux par jour
  - **Réglages** : photos (visuel + 3 photos), textes, fiche produit, prix, stock par jour,
    quantité max, dates, jours fermés, ouverture/fermeture des précommandes
- `/cgv`, `/mentions-legales`, `/confidentialite` : à compléter (passages surlignés en jaune)

## Mise en place (≈ 20 min)

### 1. Supabase
1. Créer un projet sur supabase.com (région **EU – Paris/Frankfurt**).
2. *SQL Editor* → coller tout `supabase/schema.sql` → **Run**.
3. *Authentication → Users → Add user* : email + mot de passe de l'admin (cocher *Auto confirm*).
4. *SQL Editor* :
   ```sql
   insert into public.admins (user_id) select id from auth.users where email = 'EMAIL_DE_L_ADMIN';
   ```
5. *Authentication → Sign In / Providers* : désactiver **Allow new users to sign up** (seuls les comptes créés à la main peuvent se connecter).
6. *Project Settings → API* : récupérer l'URL, la clé `anon` et la clé `service_role`.

### 2. Stripe
1. Compte sur dashboard.stripe.com → *Développeurs → Clés API* : copier la **clé secrète** (`sk_test_…` pour tester, `sk_live_…` en production).
2. *Développeurs → Webhooks → Ajouter un endpoint* :
   - URL : `https://VOTRE-SITE/api/webhooks/stripe`
   - Événements : `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`
   - Copier le **secret de signature** (`whsec_…`).
3. Cartes de test : `4242 4242 4242 4242`, date future, CVC au choix.
4. Pour Apple Pay / Google Pay : *Paramètres → Moyens de paiement* (activés par défaut) et ajouter le domaine du site dans *Domaines des moyens de paiement*.

### 3. Gmail (expéditeur des confirmations)
1. Sur le compte Google de Bakea : activer la **validation en 2 étapes**.
2. *Compte Google → Sécurité → Mots de passe des applications* → créer « Bakea site » → copier le code à 16 caractères.

### 4. Vercel
Importer le projet, puis renseigner les variables de `.env.example` dans *Settings → Environment Variables* :

| Variable | Valeur |
|---|---|
| `NEXT_PUBLIC_SUPABASE_URL` | URL Supabase |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | clé `anon` |
| `SUPABASE_SERVICE_ROLE_KEY` | clé `service_role` (secrète) |
| `STRIPE_SECRET_KEY` | Clé secrète Stripe (`sk_test_…` puis `sk_live_…`) |
| `STRIPE_WEBHOOK_SECRET` | Secret de signature du webhook (`whsec_…`) |
| `GMAIL_USER` | adresse Gmail de Bakea |
| `GMAIL_APP_PASSWORD` | mot de passe d'application |
| `NEXT_PUBLIC_SITE_URL` | URL du site, ex. `https://precommande.bakea.fr` |

Redéployer après avoir ajouté les variables.

## Fonctionnement
1. Le client choisit un jour (mardi → dimanche en décembre, jeudi → dimanche en janvier, entre les dates définies dans l'admin, jamais le jour même),
   une quantité (1 à 10), saisit prénom/nom/email et accepte les CGV.
2. Le serveur crée la commande **« Paiement en attente »** dans Supabase (stock vérifié de façon atomique : un panier
   bloque son stock 30 min) puis redirige vers la page de paiement Stripe (expire au bout de 30 min).
3. Au retour, le paiement est vérifié auprès de Stripe (et aussi via le webhook) → commande **« À récupérer »** + email de confirmation (une seule fois).
4. Si le client ferme son navigateur après avoir payé, le webhook valide la commande ; en secours,
   bouton **Vérifier paiement** dans l'admin.
5. Au comptoir : passer la commande en **« Terminé »**.
6. Annulation/remboursement : rembourser depuis le tableau de bord Stripe, puis passer la commande en « Annulé » (le stock du jour est libéré).

## Développement
```bash
npm install
cp .env.example .env.local   # remplir
npm run dev
```
