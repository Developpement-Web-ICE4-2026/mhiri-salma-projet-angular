const express = require('express');
const router = express.Router();

const WorkspaceController = require('../controllers/WorkspaceController');
const auth = require('../middlewares/authMiddleware');

// Authentification par route : ce routeur est monté sur /api et ne doit
// pas intercepter les autres chemins (santé, 404).
router.get('/users', auth, WorkspaceController.searchUsers);
router.get('/dashboard', auth, WorkspaceController.getDashboard);
router.get('/activities', auth, WorkspaceController.getActivities);
router.get('/notifications', auth, WorkspaceController.getNotifications);
router.patch('/notifications/read-all', auth, WorkspaceController.markAllNotificationsRead);
router.patch('/notifications/:id/read', auth, WorkspaceController.markNotificationRead);

module.exports = router;
