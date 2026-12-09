const express = require('express');
const router = express.Router();

const ProfileController = require('../controllers/ProfileController');
const auth = require('../middlewares/authMiddleware');

router.use(auth);

router.get('/', ProfileController.getProfile);
router.patch('/', ProfileController.updateProfile);
router.put('/avatar', ProfileController.updateAvatar);
router.delete('/avatar', ProfileController.removeAvatar);
router.put('/password', ProfileController.changePassword);

module.exports = router;
