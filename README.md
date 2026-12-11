# TaskFlow — Gestion de Projets & Tableau Kanban

**TaskFlow** est une application web full-stack de gestion de projets et de tâches personnelles/collaboratives avec tableau Kanban, développée avec **Angular 22**, **Express.js** et **MySQL 8**.

---

## Fonctionnalités principales

- **Tableau Kanban interactif :** glisser-déposer (`@angular/cdk/drag-drop`) et déplacement au clavier (`Alt` + `←` / `→`), vue Kanban et vue Liste triable, filtres combinés synchronisés dans l’URL.
- **Gestion de projets & équipes :** création/modification/suppression de projets, invitations de membres avec autocomplétion, rôles (`Propriétaire` / `Membre`), suivi d’avancement et journal d’activité.
- **Tableau de bord analytique :** KPIs globaux, tendance des tâches terminées sur 14 jours, répartition par statut, charge par membre et tâches prioritaires.
- **Authentification & Profil :** inscription, connexion JWT, compte démo en un clic, modification du profil, photo de profil (recadrage client + upload), changement de mot de passe.
- **Interface moderne :** thème clair/sombre mémorisé, notifications en temps réel, accessibilité clavier/ARIA et pages publiques pré-rendues.
- **API documentée :** documentation interactive **Swagger UI** prête à tester.

---

## Technologies utilisées

- **Frontend :** Angular `22.3.0` (Standalone Components, Signals, `OnPush`, SSR / Prerender), TypeScript `~6.0`, Angular CDK, RxJS, SCSS, Bootstrap Icons, Vitest.
- **Backend :** Node.js 22, Express `5`, MySQL `8.0` (`mysql2`), JWT (`jsonwebtoken`), `bcryptjs`, `swagger-ui-express`.
- **Conteneurisation & Production :** Docker, Docker Compose, Nginx (`nginx:1.27-alpine`) avec builds multi-stage.

---

## Structure du projet

```text
├── backend/                # API REST Express + MySQL + Swagger UI
│   ├── src/
│   │   ├── config/         # Connexion MySQL & création auto de la base
│   │   ├── controllers/    # Auth, Profile, Project, Task, Workspace
│   │   ├── database/       # Migrations idempotentes et seed de démonstration
│   │   ├── middlewares/    # Authentification JWT
│   │   ├── models/         # Accès aux données SQL
│   │   ├── routes/         # Routes REST /api/*
│   │   └── swagger/        # Spécification OpenAPI 3
│   ├── Dockerfile
│   └── .dockerignore
├── frontend/               # Application Angular 22
│   ├── src/app/
│   │   ├── core/           # Config API, guards, intercepteur JWT, services (Signals)
│   │   ├── features/       # Landing, Auth, Dashboard, Projects, Tasks, Profile
│   │   ├── models/         # Interfaces TypeScript
│   │   └── shared/         # Navbar, Sidebar, MainLayout, UI, Pipes, Directives
│   ├── Dockerfile
│   ├── nginx.conf          # Configuration Nginx (gzip, cache, fallback SPA)
│   └── .dockerignore
├── docs/                   # Documentation technique et scripts SQL
├── rapport/                # Rapport du projet
├── presentation/           # Support de présentation
├── docker-compose.yml      # Orchestration MySQL + Backend + Frontend
└── README.md
```

---

## Lancement rapide avec Docker (recommandé)

Cette méthode permet à toute personne (notamment pour l’évaluation) de lancer l’ensemble de la plateforme **sans installer Node.js, Angular CLI ni MySQL**.

### 1. Prérequis
1. **Installer Docker Desktop** (Windows, macOS ou Linux) :  
   [https://www.docker.com/products/docker-desktop/](https://www.docker.com/products/docker-desktop/)
2. **Démarrer Docker Desktop** et attendre qu’il soit prêt (*Engine running*).

### 2. Lancement
Ouvrez un terminal dans le dossier racine du projet (celui contenant `docker-compose.yml`) et exécutez :

```bash
docker compose up --build -d
```

> Le premier lancement télécharge les images et compile l’application (1 à 3 minutes). La base de données `taskflow_db`, les tables et les données de démonstration sont créées automatiquement au démarrage du backend.

### 3. Accès à la plateforme
- **Application TaskFlow :** [http://localhost:4200](http://localhost:4200)
- **Documentation API (Swagger UI) :** [http://localhost:5000/api/docs](http://localhost:5000/api/docs)
- **Santé de l’API & MySQL :** [http://localhost:5000/api/health](http://localhost:5000/api/health)

#### Compte de démonstration
Cliquez sur **« Découvrir avec le compte démo »** sur la page de connexion, ou utilisez :
- **E-mail :** `demo@taskflow.dev`
- **Mot de passe :** `TaskFlow2026!`

*(Le seed crée au total 7 utilisateurs, 6 projets, 16 membres, 38 tâches et 107 activités.)*

### 4. Arrêt, redémarrage et logs
```bash
# Arrêter les conteneurs (conserve les données MySQL et les avatars)
docker compose down

# Redémarrer sans reconstruire
docker compose up -d

# Réinitialiser complètement la base de données (supprime les volumes)
docker compose down -v
docker compose up -d

# Vérifier l'état des conteneurs (doivent être Up / healthy)
docker compose ps

# Consulter les logs en direct (Ctrl + C pour quitter)
docker compose logs -f
docker compose logs -f backend
docker compose logs -f frontend
docker compose logs -f mysql
```

### Diagnostic rapide Docker
- **Erreur `cannot connect to the Docker daemon` :** vérifiez que Docker Desktop est bien ouvert et démarré.
- **Port `4200` ou `5000` déjà occupé :** arrêtez le processus local qui utilise le port (ou AirPlay Receiver sur macOS pour le port `5000`), puis relancez `docker compose up -d`.

---

## Installation et lancement en local (sans Docker)

### Prérequis
- **Node.js** 22+ et **npm** 10+
- **MySQL Server** 8.0+ démarré localement

### 1. Backend
```bash
cd backend
npm install
```
Créez un fichier `backend/.env` à partir de `backend/.env.example` :
```env
PORT=5000
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=votre_mot_de_passe_mysql
DB_NAME=taskflow_db
JWT_SECRET=votre_cle_secrete
JWT_EXPIRES_IN=1d
```
Puis démarrez le serveur :
```bash
npm start          # Démarrage standard (http://localhost:5000)
npm run dev        # Mode développement avec nodemon
npm run db:seed    # Ré-exécuter le seed manuellement
npm run db:reset   # Réinitialiser et re-seeder la base
```

### 2. Frontend
Dans un second terminal :
```bash
cd frontend
npm install
npm start          # Serveur de développement (http://localhost:4200)
```
Autres commandes frontend :
```bash
npm run build                  # Build production + SSR (dist/frontend)
npm test -- --watch=false      # Exécuter les tests unitaires Vitest
```

---

## Tester les APIs avec Swagger UI

1. Ouvrez [http://localhost:5000/api/docs](http://localhost:5000/api/docs).
2. Dépliez **`POST /api/auth/login`** → **Try it out** → **Execute** (identifiants démo pré-remplis).
3. Copiez la valeur `token` retournée.
4. Cliquez sur **Authorize** en haut à droite, collez le jeton et validez.
5. Toutes les routes protégées (`/api/projects`, `/api/tasks`, `/api/profile`, `/api/dashboard`, `/api/activities`, `/api/notifications`, `/api/users`) sont alors exécutables directement depuis Swagger UI.

---

## Architecture Angular Signals (Frontend)

Le frontend adopte les primitives réactives d’Angular 22 de manière progressive et ciblée :
- **Services encapsulés (`.asReadonly()`) :** `AuthService`, `ProjectService`, `WorkspaceService`, `ThemeService`, `ToastService`, `ConfirmService` exposent leurs signaux en lecture seule et centralisent les mutations.
- **`signal()` & `computed()` :** source unique de vérité dans `TaskWorkspace` (`columns = computed(() => this.group(this.tasks()))`), métriques du `Dashboard`, filtrage dans `ProjectList`, suggestions filtrées dans `ProjectDetails`.
- **`input()` / `output()` / `viewChild()` :** API moderne sans décorateurs sur tous les composants.
- **`effect()` ciblé :** effets secondaires DOM/`localStorage` (`ThemeService`, `Dialog`) et initialisation de formulaires (`TaskForm`, `ProjectForm`).
- **Interopérabilité RxJS (`toSignal` / `toObservable`) :** utilisée avec RxJS pour les requêtes annulables (`switchMap`), les saisies temporisées (`debounceTime`) et l’écoute des paramètres de route (`TaskList`, `ProjectDetails`, `TaskWorkspace`, `Register`).

---

## Auteur

**Salma Mhiri**
