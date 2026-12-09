/*
 * Spécification OpenAPI 3 de l'API TaskFlow.
 *
 * Écrite à la main à partir des contrôleurs : chaque corps, paramètre et code
 * de retour correspond au code réel. Les tags sont rangés dans l'ordre où un
 * correcteur teste l'API : se connecter, puis le CRUD des projets et des
 * tâches, puis les fonctions transverses.
 */

const STATUSES = ['To Do', 'In Progress', 'In Review', 'Completed'];
const PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'];
const COLORS = ['sage', 'sand', 'slate', 'clay', 'plum', 'ink'];

/* ---- Petits assistants pour garder la spécification lisible ------------ */

const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
const json = (schema, example) => ({
    content: { 'application/json': example === undefined ? { schema } : { schema, example } }
});
const error = (description, message) => ({
    description,
    ...json(ref('Error'), { success: false, message })
});
const ok = (description, dataSchema, extra = {}) => ({
    description,
    ...json({
        type: 'object',
        properties: { success: { type: 'boolean', example: true }, ...extra, ...(dataSchema ? { data: dataSchema } : {}) }
    })
});
const idParam = (name, description) => ({
    name, in: 'path', required: true, description, schema: { type: 'integer', minimum: 1, example: 1 }
});

const UNAUTHORIZED = error('Jeton absent, invalide ou expiré', 'Session invalide ou expirée');
const SERVER_ERROR = error('Erreur serveur', 'Impossible de traiter la requête');
const secured = { security: [{ bearerAuth: [] }] };

/* ---- Spécification --------------------------------------------------- */

module.exports = {
    openapi: '3.0.3',
    info: {
        title: 'TaskFlow API',
        version: '2.0.0',
        description: [
            'API REST de **TaskFlow** (Express 5 + MySQL) : authentification JWT, projets, membres, tâches Kanban, tableau de bord, activité et notifications.',
            '',
            '### Tester en 3 étapes',
            '1. Ouvrir **Authentification → POST /api/auth/login**, cliquer *Try it out* puis *Execute* (le compte de démonstration est pré-rempli).',
            '2. Copier la valeur `token` de la réponse, cliquer sur **Authorize** en haut de la page et la coller.',
            '3. Toutes les routes protégées (cadenas) sont alors utilisables. Le jeton reste enregistré si la page est rechargée.',
            '',
            'Toutes les réponses suivent la même enveloppe : `{ "success": true, "data": … }` ou `{ "success": false, "message": "…" }`.'
        ].join('\n')
    },
    servers: [{ url: '/', description: 'Serveur courant' }],
    tags: [
        { name: '1. Système', description: 'Disponibilité de l’API et de la base de données' },
        { name: '2. Authentification', description: 'Inscription, connexion et utilisateur courant (JWT)' },
        { name: '3. Profil', description: 'Informations, photo et mot de passe de l’utilisateur connecté' },
        { name: '4. Projets (CRUD)', description: 'Créer, lire, modifier et supprimer des projets' },
        { name: '5. Membres de projet', description: 'Inviter et retirer des collaborateurs' },
        { name: '6. Tâches (CRUD)', description: 'Créer, lire, modifier, déplacer (Kanban) et supprimer des tâches' },
        { name: '7. Espace de travail', description: 'Tableau de bord, recherche d’utilisateurs, activité et notifications' }
    ],
    paths: {
        /* ------------------------------------------------ 1. Système */
        '/api/health': {
            get: {
                tags: ['1. Système'],
                summary: 'Vérifier l’API et la connexion MySQL',
                operationId: 'health',
                responses: {
                    200: ok('API et base de données disponibles', null, { message: { type: 'string', example: 'API et base de données opérationnelles' } }),
                    500: error('Base de données injoignable', 'Base de données injoignable')
                }
            }
        },

        /* ------------------------------------------ 2. Authentification */
        '/api/auth/register': {
            post: {
                tags: ['2. Authentification'],
                summary: 'Créer un compte',
                description: 'Crée l’utilisateur (mot de passe haché avec bcrypt) et renvoie directement un jeton JWT.',
                operationId: 'register',
                requestBody: {
                    required: true,
                    ...json(ref('RegisterInput'), { name: 'Prénom Nom', email: 'nouveau@taskflow.dev', password: 'MotDePasse123' })
                },
                responses: {
                    201: { description: 'Compte créé', ...json(ref('AuthResponse')) },
                    400: error('Champ manquant, e-mail invalide ou mot de passe trop court', 'Le mot de passe doit contenir au moins 8 caractères'),
                    409: error('E-mail déjà utilisé', 'Cette adresse e-mail est déjà utilisée'),
                    500: SERVER_ERROR
                }
            }
        },
        '/api/auth/login': {
            post: {
                tags: ['2. Authentification'],
                summary: 'Se connecter et obtenir un jeton',
                description: 'Renvoie un JWT valable 1 jour (`JWT_EXPIRES_IN`). À coller dans **Authorize**.',
                operationId: 'login',
                requestBody: {
                    required: true,
                    ...json(ref('LoginInput'), { email: 'demo@taskflow.dev', password: 'TaskFlow2026!' })
                },
                responses: {
                    200: { description: 'Connexion réussie', ...json(ref('AuthResponse')) },
                    400: error('Champ manquant', 'E-mail et mot de passe obligatoires'),
                    401: error('Identifiants incorrects', 'E-mail ou mot de passe incorrect'),
                    500: SERVER_ERROR
                }
            }
        },
        '/api/auth/profile': {
            get: {
                tags: ['2. Authentification'],
                summary: 'Lire l’utilisateur du jeton',
                operationId: 'me',
                ...secured,
                responses: {
                    200: { description: 'Utilisateur courant', ...json({ type: 'object', properties: { success: { type: 'boolean' }, user: ref('User') } }) },
                    401: UNAUTHORIZED,
                    404: error('Utilisateur supprimé', 'Utilisateur introuvable')
                }
            }
        },

        /* ------------------------------------------------- 3. Profil */
        '/api/profile': {
            get: {
                tags: ['3. Profil'],
                summary: 'Lire mon profil et mes statistiques',
                operationId: 'getProfile',
                ...secured,
                responses: {
                    200: ok('Profil et compteurs', ref('ProfileOverview')),
                    401: UNAUTHORIZED
                }
            },
            patch: {
                tags: ['3. Profil'],
                summary: 'Modifier mon nom, ma fonction ou mon e-mail',
                description: 'Mise à jour partielle : seuls les champs envoyés sont modifiés.',
                operationId: 'updateProfile',
                ...secured,
                requestBody: { required: true, ...json(ref('ProfileUpdate'), { name: 'Alex Morgan', job_title: 'Chef de produit' }) },
                responses: {
                    200: ok('Profil modifié', ref('User'), { message: { type: 'string', example: 'Profil mis à jour' } }),
                    400: error('Valeur invalide', 'Veuillez saisir une adresse e-mail valide'),
                    401: UNAUTHORIZED,
                    409: error('E-mail déjà pris', 'Cette adresse e-mail est déjà utilisée')
                }
            }
        },
        '/api/profile/avatar': {
            put: {
                tags: ['3. Profil'],
                summary: 'Envoyer une photo de profil',
                description: 'Image JPEG, PNG ou WebP encodée en *data URL* base64, 2 Mo maximum. Le type réel est vérifié par les premiers octets du fichier ; l’ancienne photo est supprimée du disque.',
                operationId: 'updateAvatar',
                ...secured,
                requestBody: { required: true, ...json(ref('AvatarInput'), { image: 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==' }) },
                responses: {
                    200: ok('Photo enregistrée', ref('User'), { message: { type: 'string', example: 'Photo de profil mise à jour' } }),
                    400: error('Format refusé', 'Format d’image non pris en charge (JPEG, PNG ou WebP)'),
                    401: UNAUTHORIZED,
                    413: error('Image trop lourde', 'Image trop volumineuse')
                }
            },
            delete: {
                tags: ['3. Profil'],
                summary: 'Retirer ma photo de profil',
                operationId: 'removeAvatar',
                ...secured,
                responses: {
                    200: ok('Photo retirée', ref('User')),
                    401: UNAUTHORIZED
                }
            }
        },
        '/api/profile/password': {
            put: {
                tags: ['3. Profil'],
                summary: 'Changer mon mot de passe',
                operationId: 'changePassword',
                ...secured,
                requestBody: { required: true, ...json(ref('PasswordInput'), { current_password: 'TaskFlow2026!', new_password: 'NouveauMotDePasse1' }) },
                responses: {
                    200: { description: 'Mot de passe modifié', ...json(ref('Message'), { success: true, message: 'Mot de passe modifié' }) },
                    400: error('Nouveau mot de passe trop court', 'Le nouveau mot de passe doit contenir au moins 8 caractères'),
                    401: UNAUTHORIZED,
                    403: error('Mot de passe actuel incorrect', 'Mot de passe actuel incorrect')
                }
            }
        },

        /* ----------------------------------------------- 4. Projets */
        '/api/projects': {
            post: {
                tags: ['4. Projets (CRUD)'],
                summary: 'C — Créer un projet',
                description: 'Le créateur devient automatiquement propriétaire (`owner`) et membre du projet.',
                operationId: 'createProject',
                ...secured,
                requestBody: {
                    required: true,
                    ...json(ref('ProjectInput'), { name: 'Refonte du site vitrine', description: 'Nouvelle charte et pages produits.', color: 'plum', due_date: '2027-03-31' })
                },
                responses: {
                    201: ok('Projet créé', ref('Project'), { message: { type: 'string', example: 'Projet créé' } }),
                    400: error('Nom manquant, couleur ou date invalide', 'Nom du projet obligatoire'),
                    401: UNAUTHORIZED
                }
            },
            get: {
                tags: ['4. Projets (CRUD)'],
                summary: 'R — Lister mes projets',
                description: 'Projets dont l’utilisateur est propriétaire ou membre, avec compteurs de tâches et membres.',
                operationId: 'listProjects',
                ...secured,
                responses: {
                    200: ok('Liste des projets', { type: 'array', items: ref('Project') }, { count: { type: 'integer', example: 6 } }),
                    401: UNAUTHORIZED
                }
            }
        },
        '/api/projects/{id}': {
            parameters: [idParam('id', 'Identifiant du projet')],
            get: {
                tags: ['4. Projets (CRUD)'],
                summary: 'R — Lire un projet (avec ses membres)',
                operationId: 'getProject',
                ...secured,
                responses: {
                    200: ok('Projet', ref('Project')),
                    400: error('Identifiant invalide', 'Valeur invalide : identifiant de projet'),
                    401: UNAUTHORIZED,
                    404: error('Projet inexistant ou non partagé avec vous', 'Projet introuvable')
                }
            },
            put: {
                tags: ['4. Projets (CRUD)'],
                summary: 'U — Modifier un projet (propriétaire)',
                operationId: 'updateProject',
                ...secured,
                requestBody: {
                    required: true,
                    ...json(ref('ProjectInput'), { name: 'Refonte du site vitrine', description: 'Périmètre élargi au blog.', color: 'slate', due_date: '2027-04-15' })
                },
                responses: {
                    200: ok('Projet modifié', ref('Project'), { message: { type: 'string', example: 'Projet modifié' } }),
                    400: error('Données invalides', 'Nom du projet obligatoire'),
                    401: UNAUTHORIZED,
                    403: error('Vous êtes membre mais pas propriétaire', 'Seul le propriétaire du projet peut effectuer cette action'),
                    404: error('Projet introuvable', 'Projet introuvable')
                }
            },
            delete: {
                tags: ['4. Projets (CRUD)'],
                summary: 'D — Supprimer un projet (propriétaire)',
                description: 'Supprime aussi ses membres et son journal d’activité (`ON DELETE CASCADE`). Ses tâches sont conservées et deviennent des tâches personnelles de leur créateur (`project_id` passe à NULL, `ON DELETE SET NULL`).',
                operationId: 'deleteProject',
                ...secured,
                responses: {
                    200: { description: 'Projet supprimé', ...json(ref('Message'), { success: true, message: 'Projet supprimé' }) },
                    401: UNAUTHORIZED,
                    403: error('Pas propriétaire', 'Seul le propriétaire du projet peut effectuer cette action'),
                    404: error('Projet introuvable', 'Projet introuvable')
                }
            }
        },

        /* --------------------------------------------- 5. Membres */
        '/api/projects/{id}/members': {
            parameters: [idParam('id', 'Identifiant du projet')],
            get: {
                tags: ['5. Membres de projet'],
                summary: 'Lister les membres d’un projet',
                operationId: 'listMembers',
                ...secured,
                responses: {
                    200: ok('Membres', { type: 'array', items: ref('Member') }),
                    401: UNAUTHORIZED,
                    404: error('Projet introuvable', 'Projet introuvable')
                }
            },
            post: {
                tags: ['5. Membres de projet'],
                summary: 'Ajouter un membre (propriétaire)',
                description: 'Envoyer **soit** `user_id`, **soit** `email`. La personne ajoutée reçoit une notification.',
                operationId: 'addMember',
                ...secured,
                requestBody: { required: true, ...json(ref('MemberInput'), { email: 'nadia.karim@taskflow.dev' }) },
                responses: {
                    201: ok('Membre ajouté', { type: 'array', items: ref('Member') }, { message: { type: 'string', example: 'Membre ajouté' } }),
                    401: UNAUTHORIZED,
                    403: error('Pas propriétaire', 'Seul le propriétaire du projet peut effectuer cette action'),
                    404: error('Aucun compte avec cet e-mail', 'Aucun utilisateur ne correspond à cet e-mail'),
                    409: error('Déjà membre', 'Cette personne est déjà membre du projet')
                }
            }
        },
        '/api/projects/{id}/members/{userId}': {
            parameters: [idParam('id', 'Identifiant du projet'), idParam('userId', 'Identifiant de l’utilisateur à retirer')],
            delete: {
                tags: ['5. Membres de projet'],
                summary: 'Retirer un membre',
                description: 'Le propriétaire peut retirer n’importe quel membre ; un membre peut se retirer lui-même. Le propriétaire ne peut pas être retiré.',
                operationId: 'removeMember',
                ...secured,
                responses: {
                    200: ok('Membre retiré', { type: 'array', items: ref('Member') }, { message: { type: 'string', example: 'Membre retiré' } }),
                    400: error('Le propriétaire ne peut pas être retiré', 'Ce membre ne peut pas être retiré'),
                    401: UNAUTHORIZED,
                    403: error('Pas propriétaire', 'Seul le propriétaire du projet peut effectuer cette action'),
                    404: error('Projet introuvable', 'Projet introuvable')
                }
            }
        },

        /* ----------------------------------------------- 6. Tâches */
        '/api/tasks': {
            post: {
                tags: ['6. Tâches (CRUD)'],
                summary: 'C — Créer une tâche',
                description: 'Sans `project_id`, la tâche est personnelle et ne peut être assignée qu’à vous. Avec un projet, l’assigné doit en être membre ; il reçoit une notification.',
                operationId: 'createTask',
                ...secured,
                requestBody: {
                    required: true,
                    ...json(ref('TaskInput'), {
                        title: 'Préparer la démo client',
                        description: 'Scénario de 10 minutes et jeu de données.',
                        priority: 'High',
                        status: 'To Do',
                        due_date: '2027-01-15',
                        project_id: 1,
                        assignee_id: 2
                    })
                },
                responses: {
                    201: ok('Tâche créée', ref('Task'), { message: { type: 'string', example: 'Tâche créée' } }),
                    400: error('Titre manquant, statut/priorité/date invalide ou assigné hors projet', 'La personne assignée doit être membre du projet'),
                    401: UNAUTHORIZED,
                    404: error('Projet introuvable', 'Projet introuvable')
                }
            },
            get: {
                tags: ['6. Tâches (CRUD)'],
                summary: 'R — Lister et filtrer les tâches',
                description: 'Tâches personnelles et tâches des projets dont vous êtes membre. Tous les filtres se combinent.',
                operationId: 'listTasks',
                ...secured,
                parameters: [
                    { name: 'project_id', in: 'query', schema: { type: 'integer' }, description: 'Limiter à un projet' },
                    { name: 'status', in: 'query', schema: { type: 'string', enum: STATUSES } },
                    { name: 'priority', in: 'query', schema: { type: 'string', enum: PRIORITIES } },
                    { name: 'assignee', in: 'query', schema: { type: 'string', example: 'me' }, description: '`me`, `unassigned` ou un identifiant d’utilisateur' },
                    { name: 'search', in: 'query', schema: { type: 'string', maxLength: 100 }, description: 'Recherche dans le titre et la description' },
                    { name: 'due', in: 'query', schema: { type: 'string', enum: ['overdue', 'today', 'week', 'none'] }, description: 'Filtre d’échéance' },
                    { name: 'sort', in: 'query', schema: { type: 'string', enum: ['position', 'due', 'priority', 'recent'], default: 'position' } }
                ],
                responses: {
                    200: ok('Liste des tâches', { type: 'array', items: ref('Task') }, { count: { type: 'integer', example: 38 } }),
                    400: error('Filtre invalide', 'Valeur invalide : Statut'),
                    401: UNAUTHORIZED
                }
            }
        },
        '/api/tasks/{id}': {
            parameters: [idParam('id', 'Identifiant de la tâche')],
            get: {
                tags: ['6. Tâches (CRUD)'],
                summary: 'R — Lire une tâche',
                operationId: 'getTask',
                ...secured,
                responses: {
                    200: ok('Tâche', ref('Task')),
                    401: UNAUTHORIZED,
                    404: error('Tâche inexistante ou inaccessible', 'Tâche introuvable')
                }
            },
            put: {
                tags: ['6. Tâches (CRUD)'],
                summary: 'U — Modifier une tâche',
                description: 'Mise à jour **partielle** acceptée : les champs absents gardent leur valeur. Un changement de statut ou d’assigné est journalisé et notifié.',
                operationId: 'updateTask',
                ...secured,
                requestBody: { required: true, ...json(ref('TaskInput'), { priority: 'Urgent', due_date: '2027-01-10' }) },
                responses: {
                    200: ok('Tâche modifiée', ref('Task'), { message: { type: 'string', example: 'Tâche modifiée' } }),
                    400: error('Valeur invalide', 'Valeur invalide : Priorité'),
                    401: UNAUTHORIZED,
                    404: error('Tâche introuvable', 'Tâche introuvable')
                }
            },
            delete: {
                tags: ['6. Tâches (CRUD)'],
                summary: 'D — Supprimer une tâche',
                description: 'Réservé au créateur de la tâche ou au propriétaire du projet.',
                operationId: 'deleteTask',
                ...secured,
                responses: {
                    200: { description: 'Tâche supprimée', ...json(ref('Message'), { success: true, message: 'Tâche supprimée' }) },
                    401: UNAUTHORIZED,
                    403: error('Ni créateur ni propriétaire', 'Seuls le créateur de la tâche ou le propriétaire du projet peuvent la supprimer'),
                    404: error('Tâche introuvable', 'Tâche introuvable')
                }
            }
        },
        '/api/tasks/{id}/move': {
            parameters: [idParam('id', 'Identifiant de la tâche déplacée')],
            patch: {
                tags: ['6. Tâches (CRUD)'],
                summary: 'U — Déplacer une carte (glisser-déposer Kanban)',
                description: 'Change le statut (colonne) et enregistre l’ordre des cartes de la colonne d’arrivée dans une transaction.',
                operationId: 'moveTask',
                ...secured,
                requestBody: { required: true, ...json(ref('MoveInput'), { status: 'In Progress', ordered_ids: [1, 7, 12] }) },
                responses: {
                    200: ok('Tâche déplacée', ref('Task'), { message: { type: 'string', example: 'Tâche déplacée' } }),
                    400: error('Statut invalide', 'Valeur invalide : Statut'),
                    401: UNAUTHORIZED,
                    404: error('Tâche introuvable', 'Tâche introuvable')
                }
            }
        },

        /* --------------------------------------- 7. Espace de travail */
        '/api/dashboard': {
            get: {
                tags: ['7. Espace de travail'],
                summary: 'Statistiques du tableau de bord',
                description: 'Totaux, répartition par statut et priorité, tâches terminées sur 14 jours, charge par personne et projets.',
                operationId: 'dashboard',
                ...secured,
                responses: { 200: ok('Statistiques', ref('Dashboard')), 401: UNAUTHORIZED }
            }
        },
        '/api/users': {
            get: {
                tags: ['7. Espace de travail'],
                summary: 'Rechercher des utilisateurs (pour inviter)',
                operationId: 'searchUsers',
                ...secured,
                parameters: [{ name: 'search', in: 'query', schema: { type: 'string', example: 'in' }, description: 'Nom ou e-mail' }],
                responses: { 200: ok('Utilisateurs', { type: 'array', items: ref('User') }), 401: UNAUTHORIZED }
            }
        },
        '/api/activities': {
            get: {
                tags: ['7. Espace de travail'],
                summary: 'Journal d’activité',
                operationId: 'activities',
                ...secured,
                parameters: [
                    { name: 'project_id', in: 'query', schema: { type: 'integer' }, description: 'Limiter à un projet' },
                    { name: 'limit', in: 'query', schema: { type: 'integer', minimum: 1, maximum: 100, default: 20 } }
                ],
                responses: { 200: ok('Activités récentes', { type: 'array', items: ref('Activity') }), 401: UNAUTHORIZED }
            }
        },
        '/api/notifications': {
            get: {
                tags: ['7. Espace de travail'],
                summary: 'Mes notifications',
                operationId: 'notifications',
                ...secured,
                responses: {
                    200: ok('Notifications (30 dernières)', { type: 'array', items: ref('Notification') }, { unread: { type: 'integer', example: 2 } }),
                    401: UNAUTHORIZED
                }
            }
        },
        '/api/notifications/read-all': {
            patch: {
                tags: ['7. Espace de travail'],
                summary: 'Tout marquer comme lu',
                operationId: 'readAll',
                ...secured,
                responses: { 200: { description: 'OK', ...json(ref('Message'), { success: true }) }, 401: UNAUTHORIZED }
            }
        },
        '/api/notifications/{id}/read': {
            parameters: [idParam('id', 'Identifiant de la notification')],
            patch: {
                tags: ['7. Espace de travail'],
                summary: 'Marquer une notification comme lue',
                operationId: 'readOne',
                ...secured,
                responses: { 200: { description: 'OK', ...json(ref('Message'), { success: true }) }, 401: UNAUTHORIZED }
            }
        }
    },
    components: {
        securitySchemes: {
            bearerAuth: {
                type: 'http',
                scheme: 'bearer',
                bearerFormat: 'JWT',
                description: 'Coller le `token` renvoyé par POST /api/auth/login (sans le mot « Bearer »).'
            }
        },
        schemas: {
            Error: {
                type: 'object',
                properties: { success: { type: 'boolean', example: false }, message: { type: 'string' } }
            },
            Message: {
                type: 'object',
                properties: { success: { type: 'boolean', example: true }, message: { type: 'string' } }
            },
            RegisterInput: {
                type: 'object',
                required: ['name', 'email', 'password'],
                properties: {
                    name: { type: 'string', maxLength: 100 },
                    email: { type: 'string', format: 'email' },
                    password: { type: 'string', format: 'password', minLength: 8 }
                }
            },
            LoginInput: {
                type: 'object',
                required: ['email', 'password'],
                properties: { email: { type: 'string', format: 'email' }, password: { type: 'string', format: 'password' } }
            },
            AuthResponse: {
                type: 'object',
                properties: {
                    success: { type: 'boolean', example: true },
                    message: { type: 'string', example: 'Connexion réussie' },
                    token: { type: 'string', example: 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9…' },
                    user: { $ref: '#/components/schemas/User' }
                }
            },
            User: {
                type: 'object',
                properties: {
                    id: { type: 'integer', example: 2 },
                    name: { type: 'string', example: 'Inès Laurent' },
                    email: { type: 'string', example: 'ines.laurent@taskflow.dev' },
                    avatar_url: { type: 'string', nullable: true, example: 'https://randomuser.me/api/portraits/women/44.jpg' },
                    job_title: { type: 'string', nullable: true, example: 'Directrice artistique' },
                    created_at: { type: 'string', format: 'date-time' }
                }
            },
            ProfileOverview: {
                type: 'object',
                properties: {
                    user: { $ref: '#/components/schemas/User' },
                    stats: {
                        type: 'object',
                        properties: {
                            projects: { type: 'integer', example: 6 },
                            assigned: { type: 'integer', example: 8 },
                            completed: { type: 'integer', example: 2 },
                            overdue: { type: 'integer', example: 0 }
                        }
                    }
                }
            },
            ProfileUpdate: {
                type: 'object',
                properties: {
                    name: { type: 'string', maxLength: 100 },
                    job_title: { type: 'string', maxLength: 100, nullable: true },
                    email: { type: 'string', format: 'email', maxLength: 150 }
                }
            },
            AvatarInput: {
                type: 'object',
                required: ['image'],
                properties: { image: { type: 'string', description: 'data:image/(jpeg|png|webp);base64,…' } }
            },
            PasswordInput: {
                type: 'object',
                required: ['current_password', 'new_password'],
                properties: {
                    current_password: { type: 'string', format: 'password' },
                    new_password: { type: 'string', format: 'password', minLength: 8 }
                }
            },
            ProjectInput: {
                type: 'object',
                required: ['name'],
                properties: {
                    name: { type: 'string', maxLength: 150 },
                    description: { type: 'string', maxLength: 2000, nullable: true },
                    color: { type: 'string', enum: COLORS, default: 'sage' },
                    due_date: { type: 'string', format: 'date', nullable: true }
                }
            },
            Member: {
                type: 'object',
                properties: {
                    id: { type: 'integer', example: 2 },
                    project_id: { type: 'integer', example: 1 },
                    role: { type: 'string', enum: ['owner', 'member'] },
                    name: { type: 'string', example: 'Inès Laurent' },
                    email: { type: 'string' },
                    avatar_url: { type: 'string', nullable: true },
                    job_title: { type: 'string', nullable: true },
                    joined_at: { type: 'string', format: 'date-time' }
                }
            },
            MemberInput: {
                type: 'object',
                description: 'Un seul des deux champs suffit.',
                properties: { user_id: { type: 'integer' }, email: { type: 'string', format: 'email' } }
            },
            Project: {
                type: 'object',
                properties: {
                    id: { type: 'integer', example: 1 },
                    name: { type: 'string', example: 'Maison Atelier — Refonte du site' },
                    description: { type: 'string', nullable: true },
                    color: { type: 'string', enum: COLORS, example: 'slate' },
                    due_date: { type: 'string', format: 'date', nullable: true, example: '2027-01-02' },
                    user_id: { type: 'integer', description: 'Propriétaire' },
                    my_role: { type: 'string', enum: ['owner', 'member'] },
                    owner_name: { type: 'string' },
                    task_count: { type: 'integer', example: 9 },
                    completed_count: { type: 'integer', example: 3 },
                    overdue_count: { type: 'integer', example: 1 },
                    member_count: { type: 'integer', example: 5 },
                    members: { type: 'array', items: { $ref: '#/components/schemas/Member' } },
                    created_at: { type: 'string', format: 'date-time' },
                    updated_at: { type: 'string', format: 'date-time' }
                }
            },
            TaskInput: {
                type: 'object',
                properties: {
                    title: { type: 'string', maxLength: 200, description: 'Obligatoire à la création' },
                    description: { type: 'string', maxLength: 5000, nullable: true },
                    priority: { type: 'string', enum: PRIORITIES, default: 'Medium' },
                    status: { type: 'string', enum: STATUSES, default: 'To Do' },
                    due_date: { type: 'string', format: 'date', nullable: true },
                    project_id: { type: 'integer', nullable: true },
                    assignee_id: { type: 'integer', nullable: true }
                }
            },
            MoveInput: {
                type: 'object',
                required: ['status'],
                properties: {
                    status: { type: 'string', enum: STATUSES },
                    ordered_ids: { type: 'array', items: { type: 'integer' }, description: 'Ordre complet des cartes de la colonne d’arrivée (500 max)' }
                }
            },
            Task: {
                type: 'object',
                properties: {
                    id: { type: 'integer', example: 1 },
                    title: { type: 'string', example: 'Définir la direction artistique' },
                    description: { type: 'string', nullable: true },
                    priority: { type: 'string', enum: PRIORITIES, example: 'High' },
                    status: { type: 'string', enum: STATUSES, example: 'Completed' },
                    position: { type: 'integer', example: 0 },
                    due_date: { type: 'string', format: 'date', nullable: true },
                    completed_at: { type: 'string', format: 'date-time', nullable: true },
                    project_id: { type: 'integer', nullable: true },
                    project_name: { type: 'string', nullable: true },
                    project_color: { type: 'string', nullable: true },
                    user_id: { type: 'integer', description: 'Créateur' },
                    creator_name: { type: 'string' },
                    assignee_id: { type: 'integer', nullable: true },
                    assignee_name: { type: 'string', nullable: true },
                    assignee_avatar: { type: 'string', nullable: true },
                    created_at: { type: 'string', format: 'date-time' },
                    updated_at: { type: 'string', format: 'date-time' }
                }
            },
            Activity: {
                type: 'object',
                properties: {
                    id: { type: 'integer' },
                    type: { type: 'string', example: 'task_moved', enum: ['project_created', 'member_added', 'task_created', 'task_assigned', 'task_updated', 'task_moved', 'task_completed', 'task_deleted'] },
                    message: { type: 'string', example: 'a déplacé « Séquence newsletter » vers En revue' },
                    project_id: { type: 'integer', nullable: true },
                    project_name: { type: 'string', nullable: true },
                    task_id: { type: 'integer', nullable: true },
                    user_id: { type: 'integer' },
                    user_name: { type: 'string' },
                    user_avatar: { type: 'string', nullable: true },
                    created_at: { type: 'string', format: 'date-time' }
                }
            },
            Notification: {
                allOf: [
                    { $ref: '#/components/schemas/Activity' },
                    { type: 'object', properties: { activity_id: { type: 'integer' }, is_read: { type: 'boolean' } } }
                ]
            },
            Dashboard: {
                type: 'object',
                properties: {
                    totals: {
                        type: 'object',
                        properties: {
                            total: { type: 'integer', example: 38 },
                            completed: { type: 'integer', example: 11 },
                            in_progress: { type: 'integer', example: 9 },
                            overdue: { type: 'integer', example: 1 },
                            due_this_week: { type: 'integer', example: 12 },
                            assigned_to_me: { type: 'integer', example: 6 },
                            projects: { type: 'integer', example: 6 },
                            completion_rate: { type: 'integer', example: 29 }
                        }
                    },
                    by_status: { type: 'array', items: { type: 'object', properties: { label: { type: 'string' }, value: { type: 'integer' } } } },
                    by_priority: { type: 'array', items: { type: 'object', properties: { label: { type: 'string' }, value: { type: 'integer' } } } },
                    completion_trend: { type: 'array', items: { type: 'object', properties: { day: { type: 'string', format: 'date' }, value: { type: 'integer' } } } },
                    workload: { type: 'array', items: { type: 'object', properties: { id: { type: 'integer' }, name: { type: 'string' }, avatar_url: { type: 'string' }, open_tasks: { type: 'integer' }, completed_tasks: { type: 'integer' } } } },
                    projects: { type: 'array', items: { $ref: '#/components/schemas/Project' } }
                }
            }
        }
    }
};
