
const express = require('express');

const router = express.Router();

const AuthController = require('../controllers/AuthController');
const authMiddleware = require('../middlewares/authMiddleware');

// Inscription
router.post('/register', AuthController.register);

// Connexion
router.post('/login', AuthController.login);

// Profil de l'utilisateur connecté
router.get('/profile', authMiddleware, AuthController.getProfile);

module.exports = router;
