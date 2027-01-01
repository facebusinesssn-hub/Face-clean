# Face-clean

Le service d'entretien de sneakers de Face Boutique. On récupère, on nettoie, on ramène — partout à Dakar.

Service de nettoyage de chaussures à Dakar. Le site utilise React, TanStack Start, Nitro et Supabase. Les photos et les polices sont incluses. Dans le comparateur, la chaussure sale est à gauche et la chaussure propre à droite.

## Déployer sur Vercel

1. Depuis [Nouveau projet](https://vercel.com/new), importer le dépôt GitHub `facebusinesssn-hub/Face-clean` sur la branche `main`.
2. Garder la racine du dépôt, choisir le préréglage **Other** et utiliser Node.js 24. Laisser le dossier de sortie par défaut. Le fichier `vercel.json` lance `npm ci` puis `npm run build`.
3. Pour tester sans Supabase, déployer sans variables. Vérifier l’accueil, le comparateur, les devis simulés, `/suivi` et `/admin`. Les simulations restent dans l’onglet. Aucun devis réel n’est envoyé et la connexion administrateur est désactivée.

## Activer les services réels

Utiliser une base Supabase compatible. Les migrations figurent dans `drizzle/migrations`. Sur une nouvelle base uniquement, vérifier puis appliquer les migrations SQL dans l’ordre. Vérifier le stockage privé clean-media, les politiques d’accès et les rôles avant toute ouverture aux clients. Pour une base existante, contrôler les migrations déjà appliquées. Ne pas les rejouer à l’aveugle.

Créer le compte administrateur dans Supabase Auth et lui attribuer le rôle admin dans user_roles. Ne pas enregistrer le mot de passe dans le dépôt. Le code à quatre chiffres précède la connexion. Les droits réels dépendent de la session et des politiques d’accès.

Dans les paramètres du projet Vercel, remplir ensemble les six variables de `.env.example` puis redéployer.

| Variable | Valeur |
| --- | --- |
| SUPABASE_URL | URL du projet |
| SUPABASE_PUBLISHABLE_KEY | Clé publiable |
| SUPABASE_SERVICE_ROLE_KEY | Clé privilégiée réservée au serveur |
| VITE_SUPABASE_URL | Même URL publique |
| VITE_SUPABASE_PUBLISHABLE_KEY | Même clé publiable |
| ADMIN_ACCESS_CODE | Nouveau code de quatre chiffres, uniquement côté serveur |

Les médias renseignés dans site_settings ont priorité sur les images incluses. Vérifier les prix, le numéro WhatsApp, les droits sur les photos et le parcours de commande avant une mise en service publique.

## Vérifier en local

Avec Node.js 24, exécuter `npm ci`, puis `npm run dev`. Pour les contrôles, lancer `npm test`, `npx tsc --noEmit` et `npm run build`. La compilation Vercel produit `.vercel/output`.

## Notifications des devis

Chaque nouvelle commande enregistrée sur le site déclenche un e-mail avec le détail du devis et son PDF vers facebusiness.sn@gmail.com. Le mode démo et les changements de statut ne déclenchent aucun envoi.

1. Créer une clé d’envoi dans https://resend.com/api-keys et enregistrer le secret `RESEND_API_KEY` dans Vercel, environnement Production. Ne jamais utiliser le préfixe VITE_.
2. Pour un essai avec onboarding@resend.dev, le compte Resend doit avoir la même adresse que le destinataire. Pour la production, vérifier un domaine d’envoi dans https://resend.com/domains et renseigner `FACE_CLEAN_FROM` avec une adresse de ce domaine, sans nom d’affichage.
3. Redéployer, puis vérifier avec un devis fictif dans l’admin, dans Resend et dans Gmail. Les coordonnées et le PDF transitent par Resend.

La commande reste enregistrée en cas d’échec. Une deuxième tentative automatique est prévue en cas de problème réseau, de limite temporaire ou d’erreur serveur. La rubrique Commandes permet d’envoyer les devis sans confirmation, y compris les anciens. Vérifier le journal Resend avant toute relance si le résultat est incertain. Le reçu dans le stockage privé clean-media/mail-receipts contient uniquement l’identifiant du message accepté par Resend. Il ne garantit pas la livraison dans Gmail.
