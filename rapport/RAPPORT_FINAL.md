# TaskFlow — Rapport final

> Application web de gestion de projets et de tâches en tableau Kanban.
> Front-end **Angular 22**, API REST **Express 5**, base **MySQL 8**.

---

## Sommaire

1. [Présentation](#1-présentation)
2. [Technologies](#2-technologies)
3. [Architecture générale](#3-architecture-générale)
4. [Arborescence du projet](#4-arborescence-du-projet)
5. [Backend : API Express](#5-backend--api-express)
6. [Base de données](#6-base-de-données)
7. [Le CRUD en détail](#7-le-crud-en-détail)
8. [Frontend : application Angular](#8-frontend--application-angular)
9. [Le CRUD côté frontend](#9-le-crud-côté-frontend)
10. [Design system, palette et mode sombre](#10-design-system-palette-et-mode-sombre)
11. [Documentation Swagger : tester l'API](#11-documentation-swagger--tester-lapi)
12. [Sécurité](#12-sécurité)
13. [Tests et qualité](#13-tests-et-qualité)
14. [Installation et lancement](#14-installation-et-lancement)
15. [Limites et pistes d'amélioration](#15-limites-et-pistes-damélioration)

---

## 1. Présentation

TaskFlow permet à une équipe de :

- créer des **projets**, y inviter des **membres** et suivre leur avancement ;
- gérer des **tâches** (titre, description, priorité, statut, échéance, personne assignée) ;
- les déplacer par **glisser-déposer** sur un tableau Kanban à quatre colonnes : *À faire → En cours → En revue → Terminé* ;
- suivre l'activité sur un **tableau de bord** (indicateurs, graphiques, charge par personne) ;
- recevoir des **notifications** quand une tâche leur est assignée ou change de colonne ;
- gérer son **profil** (photo, informations, mot de passe).

Un jeu de données de démonstration (7 membres, 6 projets, 38 tâches) est créé automatiquement au premier lancement.
Compte de démonstration : `demo@taskflow.dev` / `TaskFlow2026!`.

---

## 2. Technologies

| Couche | Technologie | Rôle |
|---|---|---|
| Front-end | Angular 22 (composants *standalone*, *signals*, sans zone.js) | Interface, routage, état |
| | Angular CDK `drag-drop` | Glisser-déposer du Kanban |
| | Angular SSR | Pré-rendu de la landing, de la connexion et de l'inscription |
| | RxJS 7.8 | Appels HTTP |
| | WebGL (natif) | Sphère de particules 3D de la landing |
| | Outfit, Plus Jakarta Sans, Bootstrap Icons | Typographie et icônes |
| Back-end | Node.js, Express 5 | API REST |
| | mysql2 (pool de connexions, requêtes préparées) | Accès à MySQL |
| | jsonwebtoken, bcryptjs | Authentification JWT, hachage des mots de passe |
| | swagger-ui-express | Documentation interactive `/api/docs` |
| Base | MySQL 8 (InnoDB, utf8mb4) | Persistance |
| Outils | Vitest (via `ng test`), Docker Compose | Tests, conteneurs |

---

## 3. Architecture générale

```mermaid
flowchart TB
    subgraph Navigateur
        A[Angular 22<br/>composants + signals] -->|HttpClient + intercepteur JWT| B
    end
    B[(API REST<br/>Express 5 :5000)] --> C[Middleware auth<br/>vérifie le JWT]
    C --> D[Contrôleurs<br/>validation + règles d'accès]
    D --> E[Modèles<br/>requêtes SQL préparées]
    E --> F[(MySQL 8)]
    D --> G[Activity.log<br/>journal + notifications]
    G --> F
```

L'application suit une architecture **client / serveur en couches** :

- **Le front-end** ne parle à la base qu'à travers l'API. Il envoie le jeton JWT dans l'en-tête `Authorization`.
- **L'API** est découpée en quatre couches : *routes → middleware → contrôleurs → modèles*. Chaque couche a une seule responsabilité.
- **La base** garantit l'intégrité (clés étrangères, contraintes d'unicité, ENUM).

---

## 4. Arborescence du projet

```
angular_projet/
├── backend/
│   └── src/
│       ├── server.js              Point d'entrée : middlewares, routes, Swagger, erreurs
│       ├── config/db.js           Pool de connexions MySQL
│       ├── database/              Schéma, migrations idempotentes, données de démo
│       │   ├── schema.js          CREATE TABLE + colonnes/index/ENUM ajoutés si absents
│       │   ├── seed-data.js       7 utilisateurs, 6 projets, 38 tâches
│       │   ├── seed.js            Insertion idempotente des données de démo
│       │   └── cli.js             npm run db:seed / db:reset
│       ├── middlewares/authMiddleware.js   Vérification du JWT
│       ├── routes/                Déclaration des URL (une route = une méthode de contrôleur)
│       ├── controllers/           Validation, droits d'accès, réponses HTTP
│       ├── models/                Requêtes SQL (User, Project, Task, Activity, Dashboard)
│       ├── utils/http.js          HttpError, handle(), validateurs partagés
│       └── swagger/openapi.js     Spécification OpenAPI 3 de toute l'API
├── frontend/
│   └── src/app/
│       ├── core/                  Configuration, garde de routes, intercepteur, services
│       ├── features/              Pages : landing, auth, dashboard, projects, tasks, profile
│       ├── shared/                Layout, navbar, sidebar, UI (dialog, avatar, toasts…), pipes
│       └── models/                Interfaces TypeScript (User, Project, Task, Activity)
├── docker-compose.yml
└── rapport/RAPPORT_FINAL.md       Ce document
```

---

## 5. Backend : API Express

### 5.1 Point d'entrée (`server.js`)

Dans l'ordre :

1. `cors` : autorise le front (`CLIENT_URL`).
2. `express.json` : limite de 3 Mo pour l'envoi de photo de profil, 100 ko pour tout le reste.
3. `/uploads` : sert les photos envoyées (cache long, 404 propre si absent).
4. `/api/docs` : Swagger UI, et `/api/docs.json` pour la spécification brute.
5. Les routes : `/api/auth`, `/api/projects`, `/api/tasks`, `/api/profile`, `/api` (tableau de bord, utilisateurs, activité, notifications).
6. `/api/health` : vérifie que MySQL répond.
7. Gestionnaire 404 et gestionnaire d'erreurs global (dont 413 pour un corps trop lourd).

Au démarrage, le serveur crée ou met à jour le schéma, puis insère les données de démonstration si `SEED_ON_START` est activé.

### 5.2 Les quatre couches

| Couche | Fichier type | Responsabilité |
|---|---|---|
| **Route** | `routes/taskRoutes.js` | Associe une URL et une méthode HTTP à une fonction du contrôleur. Applique le middleware d'authentification. |
| **Middleware** | `middlewares/authMiddleware.js` | Lit `Authorization: Bearer <jwt>`, vérifie la signature et l'expiration, place l'utilisateur dans `req.user`. Sinon : `401`. |
| **Contrôleur** | `controllers/TaskController.js` | Valide les entrées, vérifie les droits (membre ? propriétaire ?), appelle le modèle, journalise l'activité, renvoie la réponse JSON. |
| **Modèle** | `models/Task.js` | Contient le SQL. Toutes les valeurs passent par des **requêtes préparées** (`?`), ce qui empêche l'injection SQL. |

### 5.3 Utilitaires partagés (`utils/http.js`)

- **`HttpError(status, message)`** : une erreur métier qui porte son code HTTP.
- **`handle(fn, messageParDéfaut)`** : enveloppe chaque méthode de contrôleur. Une `HttpError` devient une réponse JSON propre avec son code ; toute autre erreur est journalisée côté serveur et renvoyée en `500` avec un message générique, sans fuite de détails techniques.
- **Validateurs** :
  - `parseId` : entier strictement positif ;
  - `parseDate` : format `AAAA-MM-JJ` ;
  - `requireText` : texte obligatoire, nettoyé, longueur maximale ;
  - `optionalText`, `optionalId` ;
  - `oneOf` : valeur choisie dans une liste, par exemple les statuts.

Toutes les réponses ont la même forme :

```json
{ "success": true, "message": "Tâche créée", "data": { "...": "..." } }
{ "success": false, "message": "Projet introuvable" }
```

### 5.4 Journal d'activité et notifications

`Activity.log({ userId, projectId, taskId, type, message, notify })` enregistre chaque action importante dans `activities`. Pour chaque destinataire de `notify`, il crée aussi une ligne dans `notifications` ; l'auteur de l'action n'est jamais notifié de sa propre action.

| Événement | Type | Notifié |
|---|---|---|
| Création de projet | `project_created` | — |
| Ajout d'un membre | `member_added` | la personne ajoutée |
| Création de tâche | `task_created` | — |
| Assignation | `task_assigned` | la personne assignée |
| Changement de colonne | `task_moved` / `task_completed` | l'assigné et le créateur |
| Modification simple | `task_updated` | — |
| Suppression de tâche | `task_deleted` | — |

### 5.5 Photos de profil

`PUT /api/profile/avatar` reçoit une image en *data URL* base64. Le contrôleur :

1. vérifie le type annoncé (JPEG, PNG, WebP) **et** les premiers octets du fichier (*magic bytes*), pour qu'un faux fichier soit refusé ;
2. refuse les images de plus de 2 Mo ;
3. écrit le fichier dans `backend/uploads/avatars/<id>-<aléa>.<ext>` ;
4. supprime l'ancienne photo envoyée.

Côté front, l'image est d'abord recadrée en carré de 400 px et recompressée en JPEG (`shared/utils/image.ts`).

---

## 6. Base de données

### 6.1 Schéma relationnel

```mermaid
erDiagram
    USERS ||--o{ PROJECTS : "possède"
    USERS ||--o{ PROJECT_MEMBERS : "est membre"
    PROJECTS ||--o{ PROJECT_MEMBERS : "a pour membres"
    PROJECTS ||--o{ TASKS : "contient"
    USERS ||--o{ TASKS : "crée"
    USERS ||--o{ TASKS : "est assigné"
    USERS ||--o{ ACTIVITIES : "réalise"
    PROJECTS ||--o{ ACTIVITIES : "concerne"
    ACTIVITIES ||--o{ NOTIFICATIONS : "génère"
    USERS ||--o{ NOTIFICATIONS : "reçoit"

    USERS {
        int id PK
        varchar name
        varchar email UK
        varchar password_hash
        varchar avatar_url
        varchar job_title
    }
    PROJECTS {
        int id PK
        varchar name
        text description
        varchar color
        date due_date
        int user_id FK
    }
    PROJECT_MEMBERS {
        int project_id PK
        int user_id PK
        enum role "owner | member"
    }
    TASKS {
        int id PK
        varchar title
        text description
        enum priority "Low..Urgent"
        enum status "To Do..Completed"
        int position
        date due_date
        timestamp completed_at
        int project_id FK
        int user_id FK
        int assignee_id FK
    }
    ACTIVITIES {
        int id PK
        int user_id FK
        int project_id FK
        int task_id FK
        varchar type
        varchar message
    }
    NOTIFICATIONS {
        int id PK
        int user_id FK
        int activity_id FK
        bool is_read
    }
```

### 6.2 Règles d'intégrité

| Clé étrangère | Comportement à la suppression |
|---|---|
| `projects.user_id → users` | `CASCADE` |
| `project_members → projects / users` | `CASCADE` |
| `tasks.user_id → users` | `CASCADE` |
| `tasks.project_id → projects` | `SET NULL` : les tâches d'un projet supprimé deviennent des tâches personnelles de leur créateur |
| `tasks.assignee_id → users` | `SET NULL` |
| `activities.project_id → projects` | `CASCADE` |
| `notifications.activity_id → activities` | `CASCADE` |

Des **index** accélèrent les requêtes fréquentes : `tasks(status, position)` pour le Kanban, `tasks(assignee_id)`, `notifications(user_id, is_read)`, `activities(project_id, created_at)`.

### 6.3 Migrations idempotentes (`database/schema.js`)

Le schéma peut être appliqué autant de fois qu'on veut sans erreur :

- `CREATE TABLE IF NOT EXISTS` pour les tables ;
- les colonnes, index et clés ajoutés après la première version ne sont créés que s'ils sont absents (vérification dans `information_schema`) ;
- les ENUM sont seulement **élargis** (`In Review`, `Urgent`), donc les données existantes restent valides.

Les données de démonstration (`seed.js`) sont elles aussi idempotentes : un utilisateur, projet ou tâche déjà présent n'est pas dupliqué. Les photos que les utilisateurs ont envoyées ne sont pas écrasées.

---

## 7. Le CRUD en détail

Le CRUD (*Create, Read, Update, Delete*) porte sur deux ressources principales, les **projets** et les **tâches**, complétées par les membres et le profil.

### 7.1 CRUD des projets

| Opération | Méthode et URL | Qui peut le faire | Réponse |
|---|---|---|---|
| **C**reate | `POST /api/projects` | Tout utilisateur connecté | `201` + projet |
| **R**ead (liste) | `GET /api/projects` | Ses projets (propriétaire ou membre) | `200` + liste avec compteurs |
| **R**ead (un) | `GET /api/projects/:id` | Membre du projet | `200` + projet et membres |
| **U**pdate | `PUT /api/projects/:id` | Propriétaire uniquement | `200` + projet modifié |
| **D**elete | `DELETE /api/projects/:id` | Propriétaire uniquement | `200` |

**Création, pas à pas** (`ProjectController.createProject`) :

1. `readProjectBody` valide le corps :
   - `name` est obligatoire, nettoyé, 150 caractères au maximum ;
   - `description` est facultative, 2 000 caractères au maximum ;
   - `color` doit appartenir à la liste `sage | sand | slate | clay | plum | ink` ;
   - `due_date` doit être une date valide.
2. `Project.create` insère le projet **et** ajoute le créateur dans `project_members` avec le rôle `owner`.
3. `Activity.log` enregistre « a créé le projet ».
4. La réponse est `201 Created`.

**Contrôle d'accès** (`requireMembership`). Le rôle de l'utilisateur dans le projet est lu en base :

- s'il n'est pas membre, la réponse est **404** (et non 403), pour ne pas révéler l'existence d'un projet privé ;
- s'il est membre mais que l'action est réservée au propriétaire, la réponse est **403**.

**Lecture** : `Project.findAllForUser` calcule en une seule requête SQL le nombre de tâches, de tâches terminées, de tâches en retard et de membres de chaque projet, avec des sous-requêtes agrégées. Il n'y a donc pas de requête par projet (pas de problème « N+1 »).

### 7.2 CRUD des tâches

| Opération | Méthode et URL | Particularités |
|---|---|---|
| **C**reate | `POST /api/tasks` | Tâche personnelle (sans projet) ou tâche de projet |
| **R**ead (liste) | `GET /api/tasks?…` | Filtres combinables, tri |
| **R**ead (une) | `GET /api/tasks/:id` | Accessible au créateur, à l'assigné ou à un membre du projet |
| **U**pdate | `PUT /api/tasks/:id` | Mise à jour **partielle** |
| **U**pdate (Kanban) | `PATCH /api/tasks/:id/move` | Change la colonne et l'ordre, en transaction |
| **D**elete | `DELETE /api/tasks/:id` | Créateur ou propriétaire du projet |

**Validation** (`readTaskBody`) :

- `title` est obligatoire (200 caractères au maximum) ;
- `priority` vaut `Low`, `Medium`, `High` ou `Urgent` ;
- `status` vaut `To Do`, `In Progress`, `In Review` ou `Completed` ;
- avec un `project_id`, l'utilisateur doit être membre du projet, et l'assigné aussi ;
- sans projet, la tâche ne peut être assignée qu'à soi-même.

**Mise à jour partielle.** `readTaskBody` reçoit la tâche existante : chaque champ absent du corps garde sa valeur actuelle. On peut donc envoyer `{ "priority": "Urgent" }` seul.

**Filtres de la liste** (`GET /api/tasks`) :

| Paramètre | Valeurs |
|---|---|
| `project_id` | identifiant |
| `status`, `priority` | valeurs des ENUM |
| `assignee` | `me`, `unassigned` ou un identifiant |
| `search` | texte cherché dans le titre et la description |
| `due` | `overdue`, `today`, `week`, `none` |
| `sort` | `position` (défaut), `due`, `priority`, `recent` |

Le tri passe par une **liste blanche** (`SORTS`) : la valeur reçue n'est jamais concaténée dans le SQL.

**Déplacement Kanban** (`Task.move`), dans une **transaction** MySQL :

```mermaid
sequenceDiagram
    participant U as Utilisateur
    participant F as Angular (task-workspace)
    participant A as API Express
    participant DB as MySQL
    U->>F: dépose la carte dans « En cours »
    F->>F: mise à jour immédiate de l'écran (optimiste)
    F->>A: PATCH /api/tasks/12/move { status, ordered_ids }
    A->>A: vérifie le JWT, l'accès et le statut
    A->>DB: BEGIN
    A->>DB: UPDATE tasks SET status, completed_at
    A->>DB: UPDATE tasks SET position = CASE id …
    A->>DB: COMMIT
    A->>DB: INSERT activities / notifications
    A-->>F: 200 { data: tâche }
    Note over F: en cas d'erreur, l'écran revient<br/>à l'état d'avant (snapshot)
```

`completed_at` est renseigné quand la tâche passe à `Completed` et vidé si elle en sort. Le graphique « tâches terminées sur 14 jours » s'appuie sur ce champ.

### 7.3 Membres de projet

| Action | Route | Règle |
|---|---|---|
| Lister | `GET /api/projects/:id/members` | Membre |
| Ajouter | `POST /api/projects/:id/members` `{ user_id }` ou `{ email }` | Propriétaire ; `409` si la personne est déjà membre |
| Retirer | `DELETE /api/projects/:id/members/:userId` | Le propriétaire retire n'importe qui, un membre peut se retirer lui-même ; le propriétaire ne peut pas être retiré |

### 7.4 Profil

| Action | Route |
|---|---|
| Lire le profil et ses statistiques | `GET /api/profile` |
| Modifier le nom, la fonction ou l'e-mail (unicité vérifiée) | `PATCH /api/profile` |
| Envoyer une photo | `PUT /api/profile/avatar` |
| Retirer la photo | `DELETE /api/profile/avatar` |
| Changer le mot de passe (l'ancien est vérifié) | `PUT /api/profile/password` |

### 7.5 Tableau récapitulatif des 29 opérations

| # | Méthode | URL | Auth |
|---|---|---|---|
| 1 | GET | `/api/health` | — |
| 2 | POST | `/api/auth/register` | — |
| 3 | POST | `/api/auth/login` | — |
| 4 | GET | `/api/auth/profile` | JWT |
| 5 | GET | `/api/profile` | JWT |
| 6 | PATCH | `/api/profile` | JWT |
| 7 | PUT | `/api/profile/avatar` | JWT |
| 8 | DELETE | `/api/profile/avatar` | JWT |
| 9 | PUT | `/api/profile/password` | JWT |
| 10 | POST | `/api/projects` | JWT |
| 11 | GET | `/api/projects` | JWT |
| 12 | GET | `/api/projects/:id` | JWT |
| 13 | PUT | `/api/projects/:id` | JWT (propriétaire) |
| 14 | DELETE | `/api/projects/:id` | JWT (propriétaire) |
| 15 | GET | `/api/projects/:id/members` | JWT |
| 16 | POST | `/api/projects/:id/members` | JWT (propriétaire) |
| 17 | DELETE | `/api/projects/:id/members/:userId` | JWT |
| 18 | POST | `/api/tasks` | JWT |
| 19 | GET | `/api/tasks` | JWT |
| 20 | GET | `/api/tasks/:id` | JWT |
| 21 | PUT | `/api/tasks/:id` | JWT |
| 22 | DELETE | `/api/tasks/:id` | JWT (créateur ou propriétaire) |
| 23 | PATCH | `/api/tasks/:id/move` | JWT |
| 24 | GET | `/api/dashboard` | JWT |
| 25 | GET | `/api/users?search=` | JWT |
| 26 | GET | `/api/activities` | JWT |
| 27 | GET | `/api/notifications` | JWT |
| 28 | PATCH | `/api/notifications/read-all` | JWT |
| 29 | PATCH | `/api/notifications/:id/read` | JWT |

---

## 8. Frontend : application Angular

### 8.1 Principes

- **Composants standalone** : pas de `NgModule`. Chaque composant déclare ses propres imports.
- **Signals** pour l'état (`signal`, `computed`, `effect`). L'application fonctionne **sans zone.js** et tous les composants sont en `ChangeDetectionStrategy.OnPush` : Angular ne met à jour que ce qui dépend d'un signal modifié.
- **Nouveau contrôle de flux** : `@if`, `@for`, `@switch`.
- **Chargement paresseux** : chaque page est chargée par `loadComponent`, seulement quand on y navigue.
- **SSR et pré-rendu** : la landing, la connexion et l'inscription sont générées en HTML statique au build. Elles s'affichent donc instantanément et sont lisibles par les moteurs de recherche. Les pages de l'application sont rendues côté client.

### 8.2 Routes (`app.routes.ts`)

| URL | Page | Protection |
|---|---|---|
| `/` | Landing | — |
| `/login`, `/register` | Connexion, inscription | `guestGuard` (redirige vers le tableau de bord si déjà connecté) |
| `/dashboard` | Tableau de bord | `authGuard` |
| `/projects`, `/projects/:id` | Liste et détail d'un projet | `authGuard` |
| `/tasks` | Kanban et liste (`?mine=1` pour « Mes tâches ») | `authGuard` |
| `/profile` | Profil | `authGuard` |

Les pages protégées partagent `MainLayout` (barre latérale, barre supérieure, zone de contenu).

### 8.3 Le dossier `core`

| Élément | Rôle |
|---|---|
| `config/api.ts` | Jeton d'injection `API_URL` et type générique `ApiResponse<T>` |
| `guards/auth.guard.ts` | `authGuard` (session requise, mémorise `returnUrl`) et `guestGuard` |
| `interceptors/auth.interceptor.ts` | Ajoute `Authorization: Bearer …` à chaque requête ; déconnecte si l'API répond `401` |
| `services/auth.service.ts` | Connexion, inscription, session dans le `localStorage`, utilisateur courant en signal |
| `services/project.service.ts` | Appels HTTP du CRUD projets et membres |
| `services/task.service.ts` | Appels HTTP du CRUD tâches et du déplacement |
| `services/workspace.service.ts` | Tableau de bord, activité, notifications (compteur de non-lues en signal) |
| `services/profile.service.ts` | Profil, photo, mot de passe |
| `services/theme.service.ts` | Thème clair / sombre |
| `services/toast.service.ts`, `confirm.service.ts` | Messages éphémères et boîtes de confirmation |

### 8.4 Les pages (`features`)

| Dossier | Contenu |
|---|---|
| `landing/` | Page d'accueil : hero sombre avec particules WebGL (`hero-scene.ts`), maquette produit 3D qui se redresse au défilement (`product-board.ts`), fragments d'interface (`feature-fragment.ts`), équipe de démonstration, compteurs animés |
| `auth/` | `auth-shell` (vitrine produit et carte de formulaire), `login`, `register` |
| `dashboard/` | Indicateurs, histogramme sur 14 jours, flux par statut, projets, priorités, charge par personne |
| `projects/` | Liste filtrable, détail avec membres et activité, formulaire de projet |
| `tasks/` | `task-workspace` (Kanban et liste, filtres, glisser-déposer, clavier), `task-card`, `task-form` |
| `profile/` | Photo (glisser-déposer ou parcourir), informations, sécurité |

### 8.5 Le dossier `shared`

- `layout/main-layout`, `components/navbar`, `components/sidebar` : la structure de l'application.
- `ui/` : composants réutilisables (`dialog`, `avatar`, `logo`, `empty-state`, `toasts`, `confirm-host`, `theme-toggle`).
- `pipes/` : libellés français des statuts et priorités, dates relatives (« il y a 2 h »).
- `directives/reveal.ts` : apparition des sections au défilement (`IntersectionObserver`).

---

## 9. Le CRUD côté frontend

Le même schéma est utilisé pour toutes les ressources :

```mermaid
flowchart LR
    C[Composant<br/>formulaire réactif] -->|appelle| S[Service<br/>HttpClient]
    S -->|Observable| I[Intercepteur<br/>ajoute le JWT]
    I --> API[(API)]
    API -->|JSON success/data| S
    S -->|map res => res.data| C
    C -->|met à jour un signal| V[Vue OnPush]
    C -->|ToastService| T[Message de succès / d'erreur]
```

### Create et Update : formulaires réactifs

`task-form` et `project-form` utilisent `FormBuilder` et des `Validators`, avec les mêmes contraintes que l'API (`required`, `maxLength(200)` pour un titre de tâche, `maxLength(150)` pour un nom de projet). Le même formulaire sert à la création et à la modification. Il s'ouvre dans une boîte de dialogue (`ui/dialog`). À l'enregistrement, le composant parent met à jour sa liste (signal) sans recharger la page, puis affiche un toast.

### Read : chargement, états vides, erreurs

Chaque liste gère trois états : chargement (squelettes animés), liste vide (`empty-state` avec une action) et erreur (message et bouton « Réessayer »). Les filtres du Kanban sont synchronisés avec l'URL : une vue filtrée peut être partagée par lien.

### Update par glisser-déposer : mise à jour optimiste

Dans `task-workspace.ts`, quand une carte est déposée :

1. on garde une copie de l'état des colonnes (`snapshot`) ;
2. on applique immédiatement le déplacement à l'écran (`moveItemInArray` ou `transferArrayItem` du CDK) ;
3. on envoie `PATCH /api/tasks/:id/move` avec le nouveau statut et l'ordre complet de la colonne ;
4. en cas d'erreur, on restaure le `snapshot` et on affiche un toast.

Le déplacement est aussi possible au clavier, avec `Alt + ←` et `Alt + →` sur la carte sélectionnée.

### Delete : confirmation

Une suppression de projet ou de tâche, ou le retrait d'un membre, passe d'abord par `ConfirmService.ask(...)`, qui ouvre une boîte de confirmation accessible et renvoie une `Promise<boolean>`. L'appel HTTP n'est fait qu'après confirmation.

---

## 10. Design system, palette et mode sombre

### 10.1 Tokens CSS (`src/styles.scss`)

Toutes les couleurs, rayons, ombres et polices sont des **variables CSS**. Les composants n'utilisent que ces variables, c'est ce qui rend le mode sombre possible.

| Rôle | Clair | Sombre |
|---|---|---|
| Fond (`--bg`) | `#f6f2ff` lavande | `#0e0c24` nuit |
| Surface (`--surface`) | `#ffffff` | `#1a1738` |
| Texte (`--text`) | `#201d47` marine | `#ece9ff` |
| Texte secondaire (`--muted`) | `#615e86` | `#9b97c4` |
| Accent (`--accent`) | `#8b3dff` violet | `#9747ff` |
| Dégradé de marque | `#6d6fff → #9747ff → #c86bff` | identique |

Les statuts (*À faire, En cours, En revue, Terminé*) et les priorités ont chacun une couleur dédiée, toujours accompagnée d'un libellé : l'information ne repose jamais sur la couleur seule.

Typographie : **Outfit** pour les titres, **Plus Jakarta Sans** pour le texte, **JetBrains Mono** pour les raccourcis clavier.

### 10.2 Mode clair / sombre

- `ThemeService` garde le thème dans un signal. Il le mémorise dans le `localStorage` (`taskflow.theme`) et, sans choix enregistré, suit la préférence du système (`prefers-color-scheme`).
- Le thème est appliqué par l'attribut `data-theme` de `<html>`. Le bloc `[data-theme="dark"]` de `styles.scss` redéfinit les mêmes variables avec des valeurs sombres.
- Un court script dans `index.html` applique le thème **avant** le chargement d'Angular, ce qui évite un flash clair au rechargement.
- Le bouton `ui-theme-toggle` (lune / soleil) se trouve dans la barre supérieure de l'application, sur la landing et sur les pages de connexion et d'inscription.

### 10.3 Landing et animations

- Hero sombre avec aurore violette animée, grain léger et **sphère de particules WebGL**. Le rendu se met en pause quand l'onglet est caché ; sans WebGL, un dégradé de remplacement s'affiche.
- **Maquette produit en 3D** (vraies cartes issues des données de démonstration) inclinée en `rotateX`, qui se redresse avec le défilement. Des éléments flottent à différentes profondeurs (`translateZ`).
- Une seule écoute du défilement, passive et limitée à une image par rafraîchissement, expose la progression en variables CSS. Les transformations se font ensuite sur le GPU.
- `prefers-reduced-motion` est respecté : toutes les animations sont coupées.

---

## 11. Documentation Swagger : tester l'API

La documentation interactive est servie par l'API elle-même :

- **Swagger UI** : `http://localhost:5000/api/docs`
- **Spécification OpenAPI 3 (JSON)** : `http://localhost:5000/api/docs.json`. Elle peut être importée dans Postman ou Insomnia.

La spécification (`backend/src/swagger/openapi.js`) a été écrite à partir du code des contrôleurs : chaque corps de requête, paramètre, code de retour et message d'erreur correspond au comportement réel.

**Organisation** : sept sections numérotées dans l'ordre logique d'un test.

1. Système
2. Authentification
3. Profil
4. Projets (CRUD), avec les opérations préfixées **C**, **R**, **U**, **D**
5. Membres de projet
6. Tâches (CRUD)
7. Espace de travail

**Procédure de test** :

1. Ouvrir `POST /api/auth/login`, cliquer sur **Try it out** puis **Execute**. Le compte de démonstration est pré-rempli.
2. Copier le `token` de la réponse.
3. Cliquer sur **Authorize** en haut de la page et coller le jeton.
4. Toutes les routes protégées (cadenas) sont alors utilisables. Le jeton reste enregistré même si la page est rechargée.

Chaque opération propose un exemple de corps prêt à envoyer. Un scénario CRUD complet : `POST /api/projects` → `GET /api/projects/{id}` → `PUT /api/projects/{id}` → `POST /api/tasks` avec ce `project_id` → `PATCH /api/tasks/{id}/move` → `DELETE /api/tasks/{id}` → `DELETE /api/projects/{id}`.

---

## 12. Sécurité

| Risque | Mesure |
|---|---|
| Mots de passe en clair | Hachage **bcrypt** (10 tours) ; le hash n'est jamais renvoyé par l'API |
| Accès non authentifié | JWT signé (`JWT_SECRET`), expiration (`JWT_EXPIRES_IN`, 1 jour par défaut), middleware sur toutes les routes privées |
| Accès aux données d'autrui | Toutes les requêtes filtrent par appartenance (`project_members`) ; 404 plutôt que 403 pour ne pas révéler un projet privé |
| Injection SQL | Requêtes préparées partout ; tri par liste blanche |
| Entrées invalides | Validation systématique (types, longueurs, ENUM, dates) avant tout accès à la base |
| Fichiers malveillants | Contrôle des *magic bytes*, liste blanche de formats, 2 Mo maximum |
| Corps de requête trop lourd | Limite de 100 ko (3 Mo pour la photo), réponse `413` |
| Fuite d'informations | Erreurs serveur journalisées, message générique côté client |
| Session expirée côté front | L'intercepteur déconnecte et renvoie vers la connexion sur un `401` |

---

## 13. Tests et qualité

- **Tests unitaires front** (Vitest, via `ng test`) : 11 tests passent. Ils couvrent :
  - l'application ;
  - la connexion (validation et compte de démonstration) ;
  - l'inscription (mots de passe différents) ;
  - l'avatar (repli sur les initiales) ;
  - les pipes de dates ;
  - le service de thème.
- **Build de production** (`ng build`) : sans erreur ni avertissement, avec pré-rendu de 3 routes.
- **API** : chaque route a été testée manuellement (curl et Swagger), y compris les cas d'erreur : faux fichier image, mauvais mot de passe, accès non membre.
- **Accessibilité** :
  - libellés sur tous les champs, `aria-label` sur les boutons icônes ;
  - lien d'évitement et focus visible ;
  - glisser-déposer utilisable au clavier ;
  - contrastes AA en clair et en sombre.

---

## 14. Installation et lancement

### Avec Docker

```bash
cp .env.example .env      # puis renseigner JWT_SECRET et les mots de passe
docker compose up --build
```

### En local

```bash
# API (port 5000)
cd backend
npm install
npm run dev               # crée le schéma et les données de démonstration

# Front-end (port 4200)
cd frontend
npm install
npm start
```

| Adresse | Contenu |
|---|---|
| `http://localhost:4200` | Application |
| `http://localhost:5000/api/docs` | Documentation Swagger |
| `npm run db:reset` (dans `backend/`) | Remet la base de démonstration à zéro |

---

## 15. Limites et pistes d'amélioration

- **Tests back-end automatisés** : l'API est testée à la main et via Swagger ; des tests d'intégration (Jest + Supertest sur une base de test) seraient l'étape suivante.
- **Temps réel** : les notifications sont rechargées à l'ouverture du panneau ; des WebSockets (ou Server-Sent Events) les pousseraient en direct et rendraient le Kanban collaboratif.
- **Jeton JWT** : il est stocké dans le `localStorage`. Un cookie `HttpOnly` avec un jeton de rafraîchissement limiterait l'impact d'une faille XSS.
- **Suppression de projet** : les tâches sont conservées comme tâches personnelles (`SET NULL`). Une option « supprimer aussi les tâches » pourrait être proposée.
- **Photos** : elles sont stockées sur le disque du serveur ; un stockage objet (S3 ou équivalent) serait préférable en production.
