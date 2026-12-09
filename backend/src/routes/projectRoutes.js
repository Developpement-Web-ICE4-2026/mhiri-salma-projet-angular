const express = require('express');
const router = express.Router();

const ProjectController = require('../controllers/ProjectController');
const authMiddleware = require('../middlewares/authMiddleware');

// Toutes les routes suivantes nécessitent un JWT valide
router.use(authMiddleware);

router.get('/', ProjectController.getAllProjects);
router.get('/:id', ProjectController.getProjectById);
router.post('/', ProjectController.createProject);
router.put('/:id', ProjectController.updateProject);
router.delete('/:id', ProjectController.deleteProject);

// Membres du projet
router.get('/:id/members', ProjectController.getMembers);
router.post('/:id/members', ProjectController.addMember);
router.delete('/:id/members/:userId', ProjectController.removeMember);

module.exports = router;
