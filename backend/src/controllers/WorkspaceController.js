const User = require('../models/User');
const Activity = require('../models/Activity');
const Dashboard = require('../models/Dashboard');
const { handle, parseId, optionalId, optionalText } = require('../utils/http');

/*
 * Endpoints transverses : annuaire, tableau de bord, activité, notifications.
 */
const WorkspaceController = {

    // GET /api/users?search=
    searchUsers: handle(async (req, res) => {
        const users = await User.search(optionalText(req.query.search, 100) || '');
        res.status(200).json({ success: true, data: users });
    }, 'Impossible de récupérer les utilisateurs'),

    // GET /api/dashboard
    getDashboard: handle(async (req, res) => {
        res.status(200).json({
            success: true,
            data: await Dashboard.statsForUser(req.user.id)
        });
    }, 'Impossible de récupérer le tableau de bord'),

    // GET /api/activities?project_id&limit
    getActivities: handle(async (req, res) => {
        const activities = await Activity.findForUser(req.user.id, {
            projectId: optionalId(req.query.project_id, 'identifiant de projet'),
            limit: req.query.limit
        });

        res.status(200).json({ success: true, data: activities });
    }, 'Impossible de récupérer l’activité'),

    // GET /api/notifications
    getNotifications: handle(async (req, res) => {
        const { items, unread } = await Activity.notificationsFor(req.user.id);
        res.status(200).json({ success: true, unread, data: items });
    }, 'Impossible de récupérer les notifications'),

    // PATCH /api/notifications/:id/read
    markNotificationRead: handle(async (req, res) => {
        await Activity.markRead(req.user.id, parseId(req.params.id, 'identifiant de notification'));
        res.status(200).json({ success: true });
    }, 'Impossible de mettre à jour la notification'),

    // PATCH /api/notifications/read-all
    markAllNotificationsRead: handle(async (req, res) => {
        await Activity.markRead(req.user.id);
        res.status(200).json({ success: true });
    }, 'Impossible de mettre à jour les notifications')
};

module.exports = WorkspaceController;
