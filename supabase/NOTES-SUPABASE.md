# Bar'Bu : mise en place de Supabase

## État actuel (1er décembre 2026)
- Projet `barbu` (région Paris) : `https://mbotzdbjnzdjxysfqajl.supabase.co`
- Migrations 0001 à 0003 appliquées, fonctions `inviter` et `postes` déployées.
- Site URL `http://localhost:8000` ; redirections `http://localhost:8000/**` et `http://192.168.1.132:8000/**`.
- Comptes : Hugues Martens (Président 2026-2027, connexion par lien e-mail) ; poste1, poste2, poste3 créés, sans mot de passe, pas encore liés à un ordi.
- E-mails : SMTP Brevo (smtp-relay.brevo.com:587, expéditeur « Bar'Bu » (adresse Gmail du trésorier, à remplacer par une adresse de l'école)), modèles en français aux couleurs du Bar'Bu (activation, confirmation, connexion, mot de passe, changement d'adresse, code).
- Liens valables 24 h, mot de passe 8 caractères minimum, limite 300 e-mails/heure (Brevo gratuit : 300/jour).
- Limites par adresse IP relevées (connexions, vérifications) car tout le réseau de l'école partage la même IP.
- Reste à faire : branchement du site ; à terme, expéditeur sur le domaine de l'école.

Ce dossier contient tout ce qu'il faut pour créer la base de données du nouveau site.

| Fichier | Rôle |
|---|---|
| `migrations/0001_barbu_init.sql` | Toute la base : tables, droits d'accès, opérations de caisse, produits de départ |
| `functions/inviter/index.ts` | Fonction serveur qui crée les comptes et envoie les mails d'activation (« + Nouveau compte » et import) |
| `functions/postes/index.ts` | Comptes des ordis du bar, sans mot de passe : création des 3 postes et connexion par le jeton de l'ordi lié |
| `tests/` | Tests de la base sur un Postgres local (46 vérifications, toutes OK) |

## Ce que fait la base

- **Le solde ne se modifie jamais à la main.** Il ne bouge que par une opération : `encaisser`, `recharger`, `retour_ecocup`, `annuler`, `valider_virement`. Chaque opération écrit aussi la ligne d'historique, donc solde et historique restent toujours d'accord. Même le bureau ne peut pas taper un solde directement.
- **Synchronisation hors ligne sans doublon.** Chaque opération a un identifiant créé par le poste. Si le poste renvoie deux fois la même vente après une coupure, elle n'est comptée qu'une fois. La vente garde son heure réelle.
- **Droits selon le rôle.**
  - Membre : voit son profil, ses opérations et ses virements.
  - Organigramme (team) et postes : caisse, recherche de tous les membres, historique, stocks.
  - Bureau (Président, Vice-président, Trésorier) : en plus virements, BDE, suppression de comptes, réglages.
  - Organigramme modifiable par le président, le vice-président et les postes, jamais sur son propre rôle.
- **Postes liés à un ordi.** Un compte poste n'a aucun droit tant que la requête ne vient pas de l'ordi lié (jeton envoyé dans l'en-tête `x-barbu-device`).
- **Ecocup.** On ne rend que ce qui a été facturé dans la soirée. Le compteur repart à zéro à 6 h.
- **Virements.**
  1. Le membre déclare son virement, et une référence `BARBU U00042` est générée.
  2. Le bureau valide, et le compte est crédité.
  3. La notification au membre est gérée par le champ `vu`.
- **HelloAsso et reprise des soldes.** Ces deux crédits ne peuvent venir que d'une fonction serveur (clé service), jamais du site.

## Étapes

### 1. Créer le projet (10 min)
1. Va sur supabase.com et crée un compte, de préférence avec une adresse du bureau plutôt qu'une adresse perso, pour la passation.
2. Crée une organisation « Bar'Bu », puis un projet `barbu`.
3. Région : **West EU (Paris)**, pour garder les données en Europe.
4. Note le mot de passe de la base dans un gestionnaire de mots de passe.
5. Plan **Free** pour commencer (voir la remarque sur la mise en pause en bas).

### 2. Créer la base (2 min)
1. Ouvre SQL Editor › New query.
2. Colle tout le contenu de `migrations/0001_barbu_init.sql`, puis clique sur Run.
3. Vérifie dans Table Editor que les 9 tables existent et que la carte a bien 51 produits.

### 3. Réglages de connexion
- **Authentication › Sign In / Providers › Email** :
  - activé ;
  - « Confirm email » activé ;
  - longueur minimale du mot de passe : 8.
- **Authentication › URL Configuration** :
  - Site URL = l'adresse du futur site ;
  - ajoute aussi `http://localhost:8000` pour les tests.
- **Authentication › Emails › SMTP** : branche un vrai envoi d'e-mails, par exemple Brevo, dont l'offre gratuite suffit pour démarrer. L'envoi intégré de Supabase sert seulement aux tests et ne suffira pas pour inviter 3 000 personnes.
- **Authentication › Emails › Templates** : mets les modèles en français (voir plus bas).

### 4. Toi en président·e (premier compte du bureau)
1. Inscris-toi sur le site, ou crée ton compte dans Authentication › Users › Add user.
2. Dans SQL Editor, lance :
```sql
insert into membres_org (user_id, role, mandat)
select id, 'Président', '2026-2027' from profiles where email = 'ton.email@centrale-med.fr';
```
Ensuite, tout le reste de l'organigramme se fait depuis le site.

### 5. Les trois ordis du bar (fait automatiquement par la fonction `postes`, action `init`)
Les postes n'ont pas de mot de passe : ils se connectent avec le jeton de l'ordi lié.
Version manuelle, si besoin :
```sql
update profiles set type = 'poste', prenom = 'Ordi du bar n°' || right(split_part(email,'@',1),1), nom = split_part(email,'@',1)
where email like 'poste_@barbu.invalid';
insert into postes (user_id, libelle)
select id, prenom from profiles where type = 'poste';
```
3. Sur chaque ordi du bar, un membre du bureau se connecte et clique « Lier cet ordi » (Paramètres › PC du bar).

### 6. La fonction d'invitation
Depuis un terminal, dans ce dossier :
```bash
npx supabase login
npx supabase link --project-ref <id du projet>
npx supabase functions deploy inviter
npx supabase secrets set SITE_URL=https://<adresse du site>
```

### 7. Ce qu'il faut me donner pour brancher le site
Dans Project Settings › API, copie :
- la **Project URL** ;
- la clé **anon / publishable**, qui est publique et faite pour être dans le site.

Ne donne jamais la clé `service_role` / secret, ni à moi ni dans le code du site : elle contourne toutes les protections.

## Modèles d'e-mails en français

**Invite user** (objet : « Active ton compte Bar'Bu »)
```html
<h2>Bienvenue au Bar'Bu</h2>
<p>Un compte a été créé pour toi sur le site du bar.</p>
<p><a href="{{ .ConfirmationURL }}">Activer mon compte</a> et choisir mon mot de passe.</p>
<p>Ce lien est valable 7 jours.</p>
```

**Confirm signup** (objet : « Confirme ton adresse e-mail »)
```html
<p>Confirme ton adresse pour finir la création de ton compte Bar'Bu :</p>
<p><a href="{{ .ConfirmationURL }}">Confirmer mon adresse</a></p>
```

**Reset password** (objet : « Nouveau mot de passe Bar'Bu »)
```html
<p>Tu as demandé un nouveau mot de passe.</p>
<p><a href="{{ .ConfirmationURL }}">Choisir un nouveau mot de passe</a></p>
<p>Si ce n'est pas toi, ignore ce mail.</p>
```

## À savoir
- **Mise en pause (plan Free).** Un projet sans activité pendant une semaine est mis en pause, ce qui peut arriver pendant les vacances. On le relance en un clic depuis le tableau de bord, sans perte de données. Le plan Pro (25 $/mois) supprime ce risque et ajoute des sauvegardes quotidiennes.
- **Tester la base en local** (Postgres 16) :
```bash
createdb barbu_test
psql -d barbu_test -f tests/stub_supabase.sql
psql -d barbu_test -f migrations/0001_barbu_init.sql
psql -d barbu_test -f tests/scenarios.sql   # doit finir par « TOUS LES TESTS PASSENT »
```

## Prochaines étapes
1. Brancher le site sur la base : connexion, caisse, synchronisation hors ligne, temps réel.
2. Fonction webhook HelloAsso, qui crédite automatiquement après un paiement.
3. Import des comptes et soldes de l'ancien site.

## Tests de bout en bout (1er décembre 2026)
Faits sur la vraie base avec le poste 1 et deux comptes de test, supprimés ensuite :
connexion automatique du poste, recharge, achat avec Ecocup, retour Ecocup, annulation,
démarrage et ventes hors ligne puis synchronisation, mise à jour en direct d'un prix.
Correctif (migration 0005) : on ne peut plus annuler un achat dont l'Ecocup a déjà été rendu
(il faut annuler d'abord le retour Ecocup), sinon la consigne était remboursée deux fois.

## Hébergement
Site en ligne : https://barbu-centrale.netlify.app (Netlify, projet barbu-centrale, public).
Mise à jour : glisser le nouveau barbu-site.zip sur la page Deploys du projet.
Supabase → Auth → URL Configuration : Site URL = https://barbu-centrale.netlify.app, redirection https://barbu-centrale.netlify.app/** ajoutée.
