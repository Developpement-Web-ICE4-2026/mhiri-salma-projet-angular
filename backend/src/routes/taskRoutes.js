const express = require('express');
const router = express.Router();

const TaskController = require('../controllers/TaskController');
const authMiddleware = require('../middlewares/authMiddleware');

router.use(authMiddleware);

router.get('/', TaskController.getTasks);
router.get('/:id', TaskController.getTaskById);
router.post('/', TaskController.createTask);
router.put('/:id', TaskController.updateTask);
router.patch('/:id/move', TaskController.moveTask);
router.delete('/:id', TaskController.deleteTask);

module.exports = router;
