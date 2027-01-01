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
