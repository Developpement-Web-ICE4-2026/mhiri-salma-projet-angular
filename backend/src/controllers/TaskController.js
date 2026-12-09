const Task = require('../models/Task');
const Project = require('../models/Project');
const Activity = require('../models/Activity');
const {
    HttpError, handle, parseId, optionalId, parseDate, requireText, optionalText, oneOf, STATUS_FR
} = require('../utils/http');

const loadTask = async (req) => {
    const taskId = parseId(req.params.id, 'identifiant de tâche');
    const task = await Task.findById(taskId, req.user.id);

    if (!task) {
        throw new HttpError(404, 'Tâche introuvable');
    }

    return task;
};

/*
 * Valide le corps d'une requête de création / modification.
 * `current` contient la tâche existante : les champs absents la conservent.
 */
const readTaskBody = async (body, userId, current = {}) => {
    const pick = (key, fallback) => (body[key] !== undefined ? body[key] : fallback);

    const data = {
        title: requireText(pick('title', current.title), 'Titre', 200),
        description: optionalText(pick('description', current.description), 5000),
        priority: oneOf(pick('priority', current.priority || 'Medium'), Task.PRIORITIES, 'Priorité'),
        status: oneOf(pick('status', current.status || 'To Do'), Task.STATUSES, 'Statut'),
        dueDate: parseDate(pick('due_date', current.due_date), 'échéance'),
        projectId: optionalId(pick('project_id', current.project_id), 'identifiant de projet'),
        assigneeId: optionalId(pick('assignee_id', current.assignee_id), 'personne assignée')
    };

    if (data.projectId) {
        if (!(await Project.getRole(data.projectId, userId))) {
            throw new HttpError(404, 'Projet introuvable');
        }

        // L'assigné doit être membre du projet
        if (data.assigneeId && !(await Project.getRole(data.projectId, data.assigneeId))) {
            throw new HttpError(400, 'La personne assignée doit être membre du projet');
        }
    } else if (data.assigneeId && data.assigneeId !== userId) {
        throw new HttpError(400, 'Une tâche personnelle ne peut être assignée qu’à vous-même');
    }

    return data;
};

// Destinataires des notifications liées à une tâche : l'assigné et le créateur
const watchers = (task) => [task.assignee_id, task.user_id];

const TaskController = {

    // GET /api/tasks?project_id&status&priority&assignee&search&due&sort
    getTasks: handle(async (req, res) => {
        const { query } = req;
        const filters = {
            projectId: optionalId(query.project_id, 'identifiant de projet'),
            status: query.status ? oneOf(query.status, Task.STATUSES, 'Statut') : null,
            priority: query.priority ? oneOf(query.priority, Task.PRIORITIES, 'Priorité') : null,
            assignee: query.assignee === 'me'
                ? req.user.id
                : query.assignee === 'unassigned'
                    ? 'unassigned'
                    : optionalId(query.assignee, 'personne assignée'),
            search: optionalText(query.search, 100),
            due: ['overdue', 'today', 'week', 'none'].includes(query.due) ? query.due : null,
            sort: query.sort
        };

        const tasks = await Task.findAll(req.user.id, filters);

        res.status(200).json({ success: true, count: tasks.length, data: tasks });
    }, 'Impossible de récupérer les tâches'),

    // GET /api/tasks/:id
    getTaskById: handle(async (req, res) => {
        res.status(200).json({ success: true, data: await loadTask(req) });
    }, 'Impossible de récupérer la tâche'),

    // POST /api/tasks
    createTask: handle(async (req, res) => {
        const data = await readTaskBody(req.body, req.user.id);
        const task = await Task.create({ ...data, userId: req.user.id });

        await Activity.log({
            userId: req.user.id,
            projectId: task.project_id,
            taskId: task.id,
            type: 'task_created',
            message: `a créé « ${task.title} »`
        });

        if (task.assignee_id && task.assignee_id !== req.user.id) {
            await Activity.log({
                userId: req.user.id,
                projectId: task.project_id,
                taskId: task.id,
                type: 'task_assigned',
                message: `a assigné « ${task.title} » à ${task.assignee_name}`,
                notify: [task.assignee_id]
            });
        }

        res.status(201).json({ success: true, message: 'Tâche créée', data: task });
    }, 'Impossible de créer la tâche'),

    // PUT /api/tasks/:id (mise à jour partielle acceptée)
    updateTask: handle(async (req, res) => {
        const current = await loadTask(req);
        const data = await readTaskBody(req.body, req.user.id, current);
        const task = await Task.update(current.id, req.user.id, data);

        if (task.assignee_id && task.assignee_id !== current.assignee_id) {
            await Activity.log({
                userId: req.user.id,
                projectId: task.project_id,
                taskId: task.id,
                type: 'task_assigned',
                message: `a assigné « ${task.title} » à ${task.assignee_name}`,
                notify: [task.assignee_id]
            });
        }

        if (task.status !== current.status) {
            await Activity.log({
                userId: req.user.id,
                projectId: task.project_id,
                taskId: task.id,
                type: task.status === 'Completed' ? 'task_completed' : 'task_moved',
                message: task.status === 'Completed'
                    ? `a terminé « ${task.title} »`
                    : `a déplacé « ${task.title} » vers ${STATUS_FR[task.status]}`,
                notify: watchers(task)
            });
        } else if (!(task.assignee_id && task.assignee_id !== current.assignee_id)) {
            await Activity.log({
                userId: req.user.id,
                projectId: task.project_id,
                taskId: task.id,
                type: 'task_updated',
                message: `a modifié « ${task.title} »`
            });
        }

        res.status(200).json({ success: true, message: 'Tâche modifiée', data: task });
    }, 'Impossible de modifier la tâche'),

    // PATCH /api/tasks/:id/move  { status, ordered_ids }
    moveTask: handle(async (req, res) => {
        const current = await loadTask(req);
        const status = oneOf(req.body.status, Task.STATUSES, 'Statut');
        const orderedIds = Array.isArray(req.body.ordered_ids)
            ? req.body.ordered_ids.map(id => parseId(id, 'identifiant de tâche')).slice(0, 500)
            : [];

        const task = await Task.move(current.id, req.user.id, status, orderedIds);

        if (status !== current.status) {
            await Activity.log({
                userId: req.user.id,
                projectId: task.project_id,
                taskId: task.id,
                type: status === 'Completed' ? 'task_completed' : 'task_moved',
                message: status === 'Completed'
                    ? `a terminé « ${task.title} »`
                    : `a déplacé « ${task.title} » vers ${STATUS_FR[status]}`,
                notify: watchers(task)
            });
        }

        res.status(200).json({ success: true, message: 'Tâche déplacée', data: task });
    }, 'Impossible de déplacer la tâche'),

    // DELETE /api/tasks/:id (créateur ou propriétaire du projet)
    deleteTask: handle(async (req, res) => {
        const task = await loadTask(req);
        const role = task.project_id ? await Project.getRole(task.project_id, req.user.id) : null;

        if (task.user_id !== req.user.id && role !== 'owner') {
            throw new HttpError(403, 'Seuls le créateur de la tâche ou le propriétaire du projet peuvent la supprimer');
        }

        await Task.delete(task.id);

        if (task.project_id) {
            await Activity.log({
                userId: req.user.id,
                projectId: task.project_id,
                type: 'task_deleted',
                message: `a supprimé « ${task.title} »`
            });
        }

        res.status(200).json({ success: true, message: 'Tâche supprimée' });
    }, 'Impossible de supprimer la tâche')
};

module.exports = TaskController;
