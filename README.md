# tillit · Dashboard (front)

Back office de l’équipe tillit. Même charte que la landing v2 : violet, corail, crème, Quicksand et
Nunito, mascotte.

**Tout tourne sur des données de démonstration**, tant que Dashboard-Back n’existe pas. Les
changements restent dans le navigateur (7 jours au plus). Pour repartir de zéro : Paramètres,
onglet Démonstration.

## Lancer

```bash
npm install
npm run dev        # http://localhost:5180
npm run typecheck
npm run build
```

Connexion de démonstration : n’importe quelle adresse e-mail et un mot de passe de 6 caractères ou
plus. **Ne pas mettre en ligne dans cet état** : n’importe qui pourrait entrer.

## Pages

| Route | Page |
|---|---|
| `/` | Vue d’ensemble : ce qui attend l’équipe, les 8 indicateurs du MVP, prêts par mois et par statut |
| `/prets`, `/prets/:id` | Prêts, export CSV. Fiche : étapes, échéancier, demandes, historique, rappel |
| `/remboursements` | En retard, à confirmer, non reçus, à venir, confirmés, et versements de départ |
| `/reamenagements` | Nouvelles dates et remboursements anticipés. Le prêteur décide, jamais l’équipe |
| `/utilisateurs`, `/utilisateurs/:id` | Comptes, export CSV. Fiche : suspension, suppression, export RGPD |
| `/support`, `/support/:id` | Demandes et désaccords : réponse, note interne, responsable |
| `/relances` | Messages automatiques (texte, pause) et historique des envois |
| `/liste-attente` | Inscrits de tillitapp.fr, export CSV, suppression |
| `/statistiques` | Parcours d’un prêt, invitations, montants, raisons |
| `/journal` | Toutes les actions de l’équipe |
| `/equipe` | Membres et rôles : administrateur, support, lecture seule |
| `/parametres` | Règles de prêt, FAQ, suivi des textes légaux |

Les filtres, le tri et la page d’une liste sont dans l’adresse. La touche `/` ouvre la recherche.

La vérification d’identité (KYC) a été retirée : le cahier des charges MVP v2.0 l’exclut.

## Voir la vraie liste d’attente

En développement seulement. Copier `.env.example` en `.env.local`, remplir le mot de passe admin du
site, relancer `npm run dev`. Le serveur de développement ajoute le mot de passe lui-même : il
n’arrive jamais dans le navigateur. **Une suppression est alors réelle.** Le site n’enregistre pas
encore les invitations, donc elles sont masquées dans ce mode.

## Organisation

```
src/
  styles/        couleurs, espacements et polices de la charte
  types/         types métier, statuts du cahier des charges
  data/          données de démonstration (mock.ts) et leur conservation (db.ts)
  services/      le seul accès aux données ; les pages importent services/api.ts
  lib/           formats français, libellés, connexion et droits, listes, exports
  components/    menu, recherche, notifications, tableau, fenêtres, graphiques
  pages/         une page par route
```

## Brancher Dashboard-Back

1. Dans `src/services/*.ts`, remplacer le corps de chaque fonction par `request('/…')`. La route
   prévue est écrite au-dessus de la plupart d’entre elles. Garder les mêmes types de retour.
2. Remplacer la connexion de `src/lib/auth.tsx` par la session du serveur (cookie httpOnly).
3. Vérifier les droits **sur le serveur**. Ici, les rôles ne font que masquer des boutons.
4. Écrire le journal sur le serveur, et vérifier le plafond de 1 500 € et le taux de 0 %.
5. Supprimer `src/data/`.
