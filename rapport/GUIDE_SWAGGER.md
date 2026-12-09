# TaskFlow — Guide de test de l'API avec Swagger

> Ce guide explique, étape par étape, comment tester toutes les méthodes de l'API TaskFlow depuis le navigateur, sans aucun outil à installer.

---

## 1. Avant de commencer

L'API et la base de données doivent être lancées :

```bash
cd backend
npm install
npm run dev
```

Le terminal affiche `TaskFlow API running on http://localhost:5000`.

| Ce qu'il faut ouvrir | Adresse |
|---|---|
| **Swagger (documentation interactive)** | **http://localhost:5000/api/docs** |
| Spécification brute (import Postman / Insomnia) | http://localhost:5000/api/docs.json |

**Compte de démonstration** (déjà pré-rempli dans Swagger) :

- E-mail : `demo@taskflow.dev`
- Mot de passe : `TaskFlow2026!`

---

## 2. Comprendre l'écran Swagger

La page est organisée en **7 sections numérotées**, dans l'ordre où il faut les tester :

| Section | Contenu |
|---|---|
| 1. Système | Vérifier que l'API et MySQL répondent |
| 2. Authentification | Inscription, connexion, utilisateur courant |
| 3. Profil | Lire et modifier son profil, photo, mot de passe |
| 4. Projets (CRUD) | **C**réer, **R**ead (lire), **U**pdate (modifier), **D**elete (supprimer) |
| 5. Membres de projet | Ajouter et retirer des collaborateurs |
| 6. Tâches (CRUD) | CRUD des tâches + déplacement Kanban |
| 7. Espace de travail | Tableau de bord, activité, notifications |

Repères visuels :

- La **couleur** indique la méthode : `GET` lire, `POST` créer, `PUT` / `PATCH` modifier, `DELETE` supprimer.
- Un **cadenas** signifie que la route exige d'être connecté (jeton JWT).
- La **barre de filtre** en haut permet de chercher une route (par exemple `tasks`).

Pour tester une route, on suit toujours les mêmes 3 gestes :

1. cliquer sur la ligne pour l'ouvrir ;
2. cliquer sur **Try it out**, puis modifier l'exemple si besoin ;
3. cliquer sur **Execute**, puis lire la réponse (code HTTP et corps JSON) plus bas.

---

## 3. Étape 1 — Vérifier que l'API fonctionne

1. Section **1. Système**, ouvrir `GET /api/health`.
2. **Try it out**, puis **Execute**.
3. Résultat attendu : code **200** et `"success": true`.

---

## 4. Étape 2 — Se connecter et obtenir le jeton

1. Section **2. Authentification**, ouvrir `POST /api/auth/login`.
2. **Try it out**. Le corps est déjà rempli :

   ```json
   { "email": "demo@taskflow.dev", "password": "TaskFlow2026!" }
   ```

3. **Execute**. Résultat attendu : code **200** et une réponse contenant un champ `token` :

   ```json
   { "success": true, "message": "Connexion réussie", "token": "eyJhbGciOi...", "user": { "...": "..." } }
   ```

4. **Copier la valeur du `token`**, sans les guillemets.

---

## 5. Étape 3 — S'authentifier dans Swagger

1. Remonter en haut de la page et cliquer sur le bouton **Authorize**.
2. Coller le jeton dans le champ **Value**. Il ne faut pas écrire le mot `Bearer` : Swagger l'ajoute tout seul.
3. Cliquer sur **Authorize**, puis **Close**.

Les cadenas apparaissent maintenant fermés : toutes les routes protégées sont utilisables. Le jeton reste enregistré même si on recharge la page. Il expire au bout de 24 heures ; il suffit alors de refaire l'étape 2.

Pour vérifier : `GET /api/auth/profile` doit renvoyer **200** avec l'utilisateur connecté.

---

## 6. Étape 4 — Tester le CRUD des projets

Chaque opération est préfixée **C**, **R**, **U** ou **D** dans la section **4. Projets (CRUD)**.

### C — Créer un projet

`POST /api/projects` : **Try it out**, puis **Execute** avec l'exemple fourni :

```json
{ "name": "Refonte du site vitrine", "description": "Nouvelle charte et pages produits.", "color": "plum", "due_date": "2027-03-31" }
```

- Attendu : **201**. **Noter l'`id`** du projet renvoyé dans `data.id`, il servira pour la suite.
- `color` accepte : `sage`, `sand`, `slate`, `clay`, `plum`, `ink`.

### R — Lire

- `GET /api/projects` : tous vos projets, avec leurs compteurs. Attendu : **200**.
- `GET /api/projects/{id}` : saisir l'`id` noté. Attendu : **200**, avec la liste des membres.

### U — Modifier

`PUT /api/projects/{id}` : saisir l'`id`, modifier par exemple le nom, puis **Execute**. Attendu : **200** et `"message": "Projet modifié"`.

### D — Supprimer

Cette opération se fait à la fin du parcours, à l'étape 8, pour pouvoir d'abord créer des tâches dans le projet.

---

## 7. Étape 5 — Tester les membres

Dans la section **5. Membres de projet**, avec l'`id` du projet créé :

1. `POST /api/projects/{id}/members` avec :

   ```json
   { "email": "nadia.karim@taskflow.dev" }
   ```

   Attendu : **201** et `"Membre ajouté"`. Nadia reçoit une notification.

2. `GET /api/projects/{id}/members` : Nadia apparaît, avec le rôle `member`. **Noter son `id`.**
3. Refaire la même requête `POST` : attendu **409**, « Cette personne est déjà membre du projet ».

---

## 8. Étape 6 — Tester le CRUD des tâches

### C — Créer une tâche

`POST /api/tasks` : remplacer `project_id` par l'`id` de votre projet, et `assignee_id` par l'`id` de Nadia (ou mettre `null`) :

```json
{
  "title": "Préparer la démo client",
  "description": "Scénario de 10 minutes et jeu de données.",
  "priority": "High",
  "status": "To Do",
  "due_date": "2027-01-15",
  "project_id": 7,
  "assignee_id": 7
}
```

Attendu : **201**. **Noter l'`id` de la tâche.**

> Les valeurs `7` de l'exemple sont à remplacer par vos propres identifiants.

| Champ | Valeurs possibles |
|---|---|
| `priority` | `Low`, `Medium`, `High`, `Urgent` |
| `status` | `To Do`, `In Progress`, `In Review`, `Completed` |

### R — Lire et filtrer

- `GET /api/tasks/{id}` : la tâche créée.
- `GET /api/tasks` : toutes les tâches. Les filtres se combinent, par exemple :

| Paramètre | Exemple | Effet |
|---|---|---|
| `project_id` | `7` | Tâches d'un projet |
| `status` | `To Do` | Une colonne du Kanban |
| `priority` | `Urgent` | Une priorité |
| `assignee` | `me` | Mes tâches (`unassigned` = non assignées) |
| `search` | `démo` | Recherche dans le titre et la description |
| `due` | `overdue` | En retard (`today`, `week`, `none`) |
| `sort` | `priority` | Tri (`position`, `due`, `priority`, `recent`) |

### U — Modifier

`PUT /api/tasks/{id}` accepte une **modification partielle** : il suffit d'envoyer les champs à changer.

```json
{ "priority": "Urgent", "due_date": "2027-01-10" }
```

Attendu : **200**. Les autres champs sont inchangés.

### U — Déplacer une carte (glisser-déposer du Kanban)

`PATCH /api/tasks/{id}/move` :

```json
{ "status": "In Progress", "ordered_ids": [12] }
```

- `status` est la colonne d'arrivée.
- `ordered_ids` est l'ordre des cartes dans cette colonne. On peut n'y mettre que l'`id` de la tâche.

Attendu : **200**. Avec `"status": "Completed"`, le champ `completed_at` est rempli automatiquement.

### D — Supprimer

`DELETE /api/tasks/{id}` : attendu **200** et `"Tâche supprimée"`.

---

## 9. Étape 7 — Espace de travail

| Route | Ce qu'on vérifie |
|---|---|
| `GET /api/dashboard` | Totaux, répartition par statut et priorité, tendance sur 14 jours, charge par personne |
| `GET /api/activities?limit=5` | Les 5 dernières actions (on y retrouve les créations et déplacements faits plus haut) |
| `GET /api/users?search=in` | Recherche d'utilisateurs à inviter |
| `GET /api/notifications` | Les notifications et le compteur `unread` |
| `PATCH /api/notifications/{id}/read` | Marque une notification comme lue |
| `PATCH /api/notifications/read-all` | Marque tout comme lu (`unread` repasse à 0) |

---

## 10. Étape 8 — Nettoyer : supprimer le projet de test

1. `DELETE /api/projects/{id}/members/{userId}` avec l'`id` de Nadia : attendu **200**, « Membre retiré ».
2. `DELETE /api/projects/{id}` : attendu **200**, « Projet supprimé ».
3. `GET /api/projects/{id}` : attendu **404**, le projet n'existe plus.

> À savoir : supprimer un projet supprime aussi ses membres et son historique, mais **conserve ses tâches**. Elles deviennent des tâches personnelles de leur créateur.

---

## 11. Tester les cas d'erreur

Une bonne API doit refuser proprement les mauvaises requêtes. Quelques tests :

| Test | Comment | Réponse attendue |
|---|---|---|
| Sans jeton | Cliquer sur **Authorize**, puis **Logout**, et appeler `GET /api/projects` | **401** « Jeton d’authentification requis » (ou « Session invalide ou expirée » si le jeton est faux ou périmé) |
| Mauvais mot de passe | `POST /api/auth/login` avec un faux mot de passe | **401** « E-mail ou mot de passe incorrect » |
| E-mail déjà pris | `POST /api/auth/register` avec `demo@taskflow.dev` | **409** |
| Mot de passe trop court | `POST /api/auth/register` avec `"password": "123"` | **400** |
| Champ obligatoire manquant | `POST /api/tasks` avec `{}` | **400** « Titre : champ obligatoire » |
| Valeur interdite | `POST /api/tasks` avec `{ "title": "Test", "priority": "Énorme" }` | **400** « Priorité : valeur attendue parmi Low, Medium, High, Urgent » |
| Identifiant invalide | `GET /api/projects/abc` | **400** « Valeur invalide : identifiant de projet » |
| Ressource inexistante | `GET /api/tasks/999999` | **404** « Tâche introuvable » |
| Projet d'un autre | `GET /api/projects/{id}` d'un projet dont on n'est pas membre | **404** (le projet n'est pas révélé) |
| Action réservée au propriétaire | Se connecter avec `nadia.karim@taskflow.dev` (même mot de passe), puis `DELETE /api/projects/2` (elle en est membre, pas propriétaire) | **403** « Seul le propriétaire du projet peut effectuer cette action » |

---

## 12. Mémo des codes HTTP

| Code | Signification dans TaskFlow |
|---|---|
| **200** | Succès (lecture, modification, suppression) |
| **201** | Ressource créée |
| **400** | Données invalides (champ manquant, mauvais format, valeur hors liste) |
| **401** | Pas connecté, ou jeton invalide ou expiré |
| **403** | Connecté, mais action non autorisée (par exemple, pas propriétaire) |
| **404** | Introuvable, ou pas d'accès à la ressource |
| **409** | Conflit (e-mail déjà utilisé, membre déjà présent) |
| **413** | Envoi trop volumineux (photo de plus de 2 Mo) |
| **500** | Erreur serveur |

Toutes les réponses ont la même forme :

```json
{ "success": true,  "message": "...", "data": { } }
{ "success": false, "message": "Explication de l'erreur" }
```
