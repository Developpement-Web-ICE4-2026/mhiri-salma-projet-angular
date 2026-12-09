/*
 * Données de démonstration TaskFlow.
 *
 * Les dates sont exprimées en jours relatifs au moment du seed
 * (négatif = passé, positif = futur) pour que le jeu de données reste
 * crédible quel que soit le jour où le projet est cloné.
 *
 * Mot de passe commun à tous les comptes : voir DEMO_PASSWORD (README).
 */

const DEMO_PASSWORD = 'TaskFlow2026!';

// Portraits photographiques libres de droits (randomuser.me), servis par URL
// stable : aucun fichier binaire dans le dépôt. Les utilisateurs peuvent
// ensuite envoyer leur propre photo depuis la page Profil.
const photo = (id) => `https://randomuser.me/api/portraits/${id}.jpg`;

const USERS = [
    { key: 'alex', name: 'Alex Morgan', email: 'demo@taskflow.dev', job: 'Chef de produit', avatar: photo('men/32') },
    { key: 'ines', name: 'Inès Laurent', email: 'ines.laurent@taskflow.dev', job: 'Directrice artistique', avatar: photo('women/44') },
    { key: 'yassine', name: 'Yassine Ben Ali', email: 'yassine.benali@taskflow.dev', job: 'Ingénieur back-end', avatar: photo('men/75') },
    { key: 'camille', name: 'Camille Moreau', email: 'camille.moreau@taskflow.dev', job: 'Développeuse front-end', avatar: photo('women/68') },
    { key: 'omar', name: 'Omar Haddad', email: 'omar.haddad@taskflow.dev', job: 'Ingénieur qualité', avatar: photo('men/46') },
    { key: 'lea', name: 'Léa Dubois', email: 'lea.dubois@taskflow.dev', job: 'Responsable marketing', avatar: photo('women/65') },
    { key: 'nadia', name: 'Nadia Karim', email: 'nadia.karim@taskflow.dev', job: 'Analyste de données', avatar: photo('women/79') }
];

/*
 * Tâches : [titre, statut, priorité, assigné, échéance (j), créée (j), terminée (j) | null, description]
 * Statuts et priorités utilisent les valeurs ENUM de la base.
 */
const PROJECTS = [
    {
        key: 'website',
        name: 'Maison Atelier — Refonte du site',
        description: 'Refonte complète du site e-commerce de Maison Atelier : nouvelle identité visuelle, tunnel de commande accéléré et journal éditorial.',
        color: 'slate',
        owner: 'alex',
        due: 24,
        created: -38,
        members: ['ines', 'camille', 'omar', 'lea'],
        tasks: [
            ['Définir la direction artistique', 'Completed', 'High', 'ines', -20, -36, -22, 'Planches de tendances, associations typographiques et palette restreinte validées avec le client.'],
            ['Auditer le tunnel de commande actuel', 'Completed', 'Medium', 'alex', -25, -35, -27, 'Identifier les points d’abandon à partir des 90 derniers jours d’analytics.'],
            ['Design system : boutons, champs et cartes', 'Completed', 'High', 'ines', -8, -24, -9, 'Documenter les états (survol, focus, désactivé) et les tokens d’espacement.'],
            ['Intégrer la page catalogue', 'In Review', 'High', 'camille', 2, -14, null, 'Grille responsive, images chargées à la demande et filtres par collection.'],
            ['Passe accessibilité sur la navigation', 'In Progress', 'Medium', 'omar', 5, -10, null, 'Navigation clavier, ordre du focus et contrastes (WCAG AA).'],
            ['Rédiger l’article de lancement du journal', 'In Progress', 'Low', 'lea', 9, -6, null, 'Récit long format sur le savoir-faire de l’atelier, 1 200 mots.'],
            ['Développer la commande en une page', 'To Do', 'Urgent', 'camille', -2, -12, null, 'Fusionner livraison et paiement ; garder le récapitulatif visible.'],
            ['Mettre en place les redirections 301', 'To Do', 'Medium', null, 14, -4, null, 'Associer les 180 anciennes URL produits à leurs nouveaux slugs.'],
            ['Recette multi-navigateurs Safari et Firefox', 'To Do', 'High', 'omar', 18, -3, null, 'Inclure Safari iOS sur iPhone SE et iPad.']
        ]
    },
    {
        key: 'mobile',
        name: 'Application mobile 2.0',
        description: 'Deuxième version majeure de l’application compagnon TaskFlow, avec mode hors ligne et notifications push.',
        color: 'plum',
        owner: 'alex',
        due: 45,
        created: -30,
        members: ['yassine', 'camille', 'omar', 'nadia'],
        tasks: [
            ['Rédiger la spécification technique', 'Completed', 'High', 'yassine', -18, -29, -19, 'Architecture, stratégie de synchronisation et contrats d’API.'],
            ['Stockage hors ligne et résolution des conflits', 'In Progress', 'Urgent', 'yassine', 6, -16, null, 'Dernière écriture gagnante par champ, écran de fusion manuelle en cas de conflit.'],
            ['Service de notifications push', 'In Progress', 'High', 'yassine', 11, -12, null, 'Passerelle unique APNs / FCM avec politique de nouvelle tentative.'],
            ['Écrans d’accueil', 'In Review', 'Medium', 'camille', 3, -11, null, 'Trois étapes illustrées et apaisées, que l’on peut passer.'],
            ['Prise en charge du mode sombre', 'To Do', 'Low', 'camille', 28, -7, null, 'Respecter la préférence système et mémoriser le choix de l’utilisateur.'],
            ['Tableau de suivi des plantages', 'Completed', 'Medium', 'nadia', -6, -20, -7, 'Taux hebdomadaire de sessions sans plantage par plateforme.'],
            ['Tests de non-régression de la synchronisation', 'To Do', 'High', 'omar', 20, -5, null, 'Couvrir le mode avion, les réseaux instables et les modifications simultanées.'],
            ['Captures et textes pour les stores', 'To Do', 'Medium', null, 35, -2, null, 'Six captures par format d’écran, en français et en anglais.']
        ]
    },
    {
        key: 'payments',
        name: 'Migration de la plateforme de paiement',
        description: 'Migrer la facturation récurrente vers le nouveau prestataire sans interruption et avec un rapprochement complet.',
        color: 'clay',
        owner: 'yassine',
        due: 12,
        created: -26,
        members: ['alex', 'omar', 'nadia'],
        tasks: [
            ['Cartographier les états d’abonnement', 'Completed', 'High', 'yassine', -15, -25, -16, 'Essai, actif, impayé, suspendu et résilié.'],
            ['Double écriture des événements de facturation', 'Completed', 'Urgent', 'yassine', -5, -20, -4, 'Écrire chez les deux prestataires derrière un feature flag.'],
            ['Rapport de rapprochement', 'In Progress', 'High', 'nadia', 4, -9, null, 'Écart quotidien entre prestataires ; alerte au-delà de 0,1 %.'],
            ['Plan de communication clients', 'In Review', 'Medium', 'alex', 1, -8, null, 'Séquence d’e-mails annonçant les nouvelles factures.'],
            ['Test de charge du webhook', 'To Do', 'High', 'omar', 7, -3, null, 'Viser 300 requêtes par seconde avec un p95 sous 200 ms.'],
            ['Retirer les anciennes tâches planifiées', 'To Do', 'Low', null, 16, -1, null, 'Uniquement après deux cycles de rapprochement sans écart.']
        ]
    },
    {
        key: 'campaign',
        name: 'Campagne de marque printemps',
        description: 'Campagne intégrée de printemps : shooting photo, contenus sociaux, newsletter et soirée de lancement.',
        color: 'sand',
        owner: 'lea',
        due: 30,
        created: -21,
        members: ['alex', 'ines', 'nadia'],
        tasks: [
            ['Brief de campagne et message clé', 'Completed', 'High', 'lea', -14, -20, -15, 'Une promesse en une phrase, trois preuves.'],
            ['Direction artistique du shooting', 'Completed', 'Medium', 'ines', -4, -17, -3, 'Lumière naturelle, textures de lin, palette douce.'],
            ['Sélectionner les 24 photographies finales', 'In Progress', 'Medium', 'ines', 3, -6, null, 'Présélection parmi 640 images avec l’équipe créative.'],
            ['Séquence newsletter (3 e-mails)', 'To Do', 'Medium', 'lea', 12, -5, null, 'Teasing, lancement et dernière chance.'],
            ['Segmentation de l’audience', 'In Review', 'Low', 'nadia', 0, -7, null, 'Segments selon la récence d’achat et la catégorie préférée.'],
            ['Logistique de la soirée de lancement', 'To Do', 'High', 'alex', 22, -2, null, 'Lieu, liste de 80 invités et traiteur.']
        ]
    },
    {
        key: 'warehouse',
        name: 'Entrepôt de données analytiques',
        description: 'Une source unique de vérité pour les indicateurs produit et revenus, avec des tableaux de bord en libre-service.',
        color: 'sage',
        owner: 'nadia',
        due: 60,
        created: -18,
        members: ['yassine', 'alex'],
        tasks: [
            ['Choisir la technologie d’entrepôt', 'Completed', 'High', 'nadia', -10, -17, -11, 'Comparatif de trois solutions sur le coût et la latence des requêtes.'],
            ['Modéliser les tables de faits', 'In Progress', 'High', 'nadia', 8, -9, null, 'Commandes, sessions et abonnements à la maille journalière.'],
            ['Pipeline d’ingestion depuis l’API', 'To Do', 'Medium', 'yassine', 19, -4, null, 'Chargements incrémentaux toutes les 15 minutes.'],
            ['Définir l’indicateur clé (north star)', 'In Review', 'Medium', 'alex', 2, -8, null, 'Équipes actives par semaine ayant terminé au moins cinq tâches.'],
            ['Contrôles de qualité des données', 'To Do', 'Low', null, 30, -1, null, 'Fraîcheur, unicité et taux de valeurs nulles.']
        ]
    },
    {
        key: 'personal',
        name: 'Planification T1',
        description: 'Espace personnel : objectifs, revues et entretiens individuels du prochain trimestre.',
        color: 'ink',
        owner: 'alex',
        due: 10,
        created: -12,
        members: [],
        tasks: [
            ['Rédiger les OKR du T1', 'In Progress', 'High', 'alex', 3, -10, null, 'Trois objectifs, quatre résultats clés au maximum pour chacun.'],
            ['Préparer les notes d’entretiens individuels', 'To Do', 'Medium', 'alex', 1, -3, null, 'Objectifs de carrière et retours pour chaque membre de l’équipe.'],
            ['Présentation de la revue trimestrielle', 'To Do', 'High', 'alex', 8, -2, null, 'Dix diapositives : réussites, échecs, leçons et prochains paris.'],
            ['Réserver le séminaire d’équipe', 'Completed', 'Low', 'alex', -3, -11, -5, 'Deux jours à la campagne, en fin de trimestre.']
        ]
    }
];

module.exports = { DEMO_PASSWORD, USERS, PROJECTS };
