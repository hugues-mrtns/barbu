# Bar'Bu — caisse et comptes du bar

Site d'encaissement du Bar'Bu (commission du BDE Centrale Méditerranée) : caisse sur les ordis du bar,
comptes prépayés des membres, recharges par virement, stocks, stats, mode hors ligne.

- **En ligne :** GitHub Pages (adresse en `https://<compte>.github.io/barbu/`)
- **Données :** Supabase (projet `mbotzdbjnzdjxysfqajl`) : base Postgres, connexion, temps réel.
- **Hébergement :** GitHub Pages, mis en ligne automatiquement à chaque modification de `main` (`.github/workflows/pages.yml`).

## Organisation du code

```
src/index.html      squelette de la page (repères @css et @js)
src/css/app.css     styles
src/js/NN-*.js      code, un fichier par partie, dans l'ordre de chargement :
                    00 base · 01 connexion · 02 caisse · 03 stocks · 04 comptes · 05 trésorerie
                    06 historique · 07 stats · 08 paramètres · 09 recharges · 10 à l'affiche
                    11-16 espace et app membres, invitations, import, hors ligne, suppression
                    17 menu/rendu · 18 PWA · 19 cache local · 20-21 envoi au serveur
                    22 temps réel · 23 démarrage
src/sw.js           service worker (ouverture sans réseau)
public/             fichiers copiés tels quels (icônes, logo, supabase-js, en-têtes Netlify)
supabase/           base de données : migrations SQL, fonctions (inviter, postes), tests SQL
tests/              tests de bout en bout avec un faux Supabase
build.js            assemble dist/ (aucune dépendance)
```

Tous les fichiers de `src/js` partagent la même portée : `build.js` les met bout à bout dans un seul bloc.

## Travailler dessus

```bash
npm install        # une fois (prettier + playwright-core pour les tests)
npm run build      # crée dist/ ; ouvrir avec : npx serve dist
npm test           # build + tests de la caisse (Chrome nécessaire)
npm run format     # remet le code en forme
```

## Comment une opération d'argent part au serveur

1. Au clic (vente, recharge, Ecocup, annulation, suppression), `txAdd()` (fichier 20) l'ajoute à
   l'historique **et** à la file d'envoi, enregistrée tout de suite dans le navigateur (`barbu_outbox`).
2. `obFlush()` (fichier 21) envoie la file dans l'ordre. Chaque opération porte un identifiant unique :
   renvoyée deux fois, elle n'est comptée qu'une fois par la base.
3. Sans réponse en 25 s, l'envoi est réessayé ; la file survit à un rechargement ou à une coupure.
4. Un voyant en bas à droite reste affiché tant qu'une opération n'est pas confirmée :
   vert pendant l'envoi, orange hors ligne, rouge si le serveur ne confirme pas après 20 s.

Les autres réglages (produits, rôles, comptes…) sont détectés par comparaison avant/après (fichier 20).

## Règles de sécurité

Toutes les vérifications importantes sont faites **dans la base** (fonctions SQL de `supabase/migrations`) :
droits par rôle, découvert, Ecocups, postes liés à un ordi. Le site ne fait qu'afficher et appeler ces fonctions.
Ne jamais mettre la clé `service_role` dans le site.
