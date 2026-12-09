const Project = require('../models/Project');
const User = require('../models/User');
const Activity = require('../models/Activity');
const {
    HttpError, handle, parseId, parseDate, requireText, optionalText, oneOf
} = require('../utils/http');

const COLORS = ['sage', 'sand', 'slate', 'clay', 'plum', 'ink'];

// Vérifie l'appartenance au projet ; renvoie le rôle de l'utilisateur.
const requireMembership = async (projectId, userId, { ownerOnly = false } = {}) => {
    const role = await Project.getRole(projectId, userId);

    if (!role) {
        throw new HttpError(404, 'Projet introuvable');
    }

    if (ownerOnly && role !== 'owner') {
        throw new HttpError(403, 'Seul le propriétaire du projet peut effectuer cette action');
    }

    return role;
};

const readProjectBody = (body) => ({
    name: requireText(body.name, 'Nom du projet', 150),
    description: optionalText(body.description, 2000),
    color: body.color ? oneOf(body.color, COLORS, 'Couleur') : 'sage',
    dueDate: parseDate(body.due_date, 'échéance')
});

const ProjectController = {

    // GET /api/projects
    getAllProjects: handle(async (req, res) => {
        const projects = await Project.findAllForUser(req.user.id);

        res.status(200).json({ success: true, count: projects.length, data: projects });
    }, 'Impossible de récupérer les projets'),

    // GET /api/projects/:id
    getProjectById: handle(async (req, res) => {
        const projectId = parseId(req.params.id, 'identifiant de projet');
        const project = await Project.findByIdForUser(projectId, req.user.id);

        if (!project) {
            throw new HttpError(404, 'Projet introuvable');
        }

        res.status(200).json({ success: true, data: project });
    }, 'Impossible de récupérer le projet'),

    // POST /api/projects
    createProject: handle(async (req, res) => {
        const data = readProjectBody(req.body);
        const project = await Project.create({ ...data, userId: req.user.id });

        await Activity.log({
            userId: req.user.id,
            projectId: project.id,
            type: 'project_created',
            message: `a créé le projet « ${project.name} »`
        });

        res.status(201).json({
            success: true,
            message: 'Projet créé',
            data: project
        });
    }, 'Impossible de créer le projet'),

    // PUT /api/projects/:id (propriétaire uniquement)
    updateProject: handle(async (req, res) => {
        const projectId = parseId(req.params.id, 'identifiant de projet');
        await requireMembership(projectId, req.user.id, { ownerOnly: true });

        const project = await Project.update(projectId, req.user.id, readProjectBody(req.body));

        res.status(200).json({
            success: true,
            message: 'Projet modifié',
            data: project
        });
    }, 'Impossible de modifier le projet'),

    // DELETE /api/projects/:id (propriétaire uniquement)
    deleteProject: handle(async (req, res) => {
        const projectId = parseId(req.params.id, 'identifiant de projet');
        await requireMembership(projectId, req.user.id, { ownerOnly: true });

        await Project.delete(projectId);

        res.status(200).json({ success: true, message: 'Projet supprimé' });
    }, 'Impossible de supprimer le projet'),

    // GET /api/projects/:id/members
    getMembers: handle(async (req, res) => {
        const projectId = parseId(req.params.id, 'identifiant de projet');
        await requireMembership(projectId, req.user.id);

        res.status(200).json({ success: true, data: await Project.membersOf([projectId]) });
    }, 'Impossible de récupérer les membres'),

    // POST /api/projects/:id/members  { user_id } ou { email }
    addMember: handle(async (req, res) => {
        const projectId = parseId(req.params.id, 'identifiant de projet');
        await requireMembership(projectId, req.user.id, { ownerOnly: true });

        const user = req.body.user_id
            ? await User.findById(parseId(req.body.user_id, 'identifiant utilisateur'))
            : await User.findByEmail(String(req.body.email || '').trim().toLowerCase());

        if (!user) {
            throw new HttpError(404, 'Aucun utilisateur ne correspond à cet e-mail');
        }

        const added = await Project.addMember(projectId, user.id);

        if (!added) {
            throw new HttpError(409, 'Cette personne est déjà membre du projet');
        }

        const project = await Project.findByIdForUser(projectId, req.user.id);

        await Activity.log({
            userId: req.user.id,
            projectId,
            type: 'member_added',
            message: `a ajouté ${user.name} au projet « ${project.name} »`,
            notify: [user.id]
        });

        res.status(201).json({
            success: true,
            message: 'Membre ajouté',
            data: project.members
        });
    }, 'Impossible d’ajouter le membre'),

    // DELETE /api/projects/:id/members/:userId
    removeMember: handle(async (req, res) => {
        const projectId = parseId(req.params.id, 'identifiant de projet');
        const memberId = parseId(req.params.userId, 'identifiant utilisateur');

        // Le propriétaire retire n'importe quel membre ; un membre peut se retirer lui-même.
        await requireMembership(projectId, req.user.id, {
            ownerOnly: memberId !== req.user.id
        });

        const removed = await Project.removeMember(projectId, memberId);

        if (!removed) {
            throw new HttpError(400, 'Ce membre ne peut pas être retiré');
        }

        res.status(200).json({
            success: true,
            message: 'Membre retiré',
            data: await Project.membersOf([projectId])
        });
    }, 'Impossible de retirer le membre')
};

ProjectController.requireMembership = requireMembership;
ProjectController.COLORS = COLORS;

module.exports = ProjectController;
