
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');

// Générer un token JWT
const generateToken = (user) => {
    if (!process.env.JWT_SECRET) {
        throw new Error('JWT_SECRET is not configured');
    }

    return jwt.sign(
        {
            id: user.id,
            name: user.name,
            email: user.email
        },
        process.env.JWT_SECRET,
        { expiresIn: process.env.JWT_EXPIRES_IN || '1d' }
    );
};

const AuthController = {

    // INSCRIPTION
    async register(req, res) {
        try {
            const { name, email, password } = req.body;

            // Vérifier les champs obligatoires
            if (!name || !email || !password) {
                return res.status(400).json({
                    success: false,
                    message: 'Nom, e-mail et mot de passe obligatoires'
                });
            }

            const cleanName = String(name).trim();
            const cleanEmail = String(email).trim().toLowerCase();

            if (!cleanName || !cleanEmail) {
                return res.status(400).json({
                    success: false,
                    message: 'Le nom et l’e-mail ne peuvent pas être vides'
                });
            }

            if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
                return res.status(400).json({
                    success: false,
                    message: 'Veuillez saisir une adresse e-mail valide'
                });
            }

            if (String(password).length < 8) {
                return res.status(400).json({
                    success: false,
                    message: 'Le mot de passe doit contenir au moins 8 caractères'
                });
            }

            // Vérifier si l'email existe déjà
            const existingUser = await User.findByEmail(cleanEmail);

            if (existingUser) {
                return res.status(409).json({
                    success: false,
                    message: 'Cette adresse e-mail est déjà utilisée'
                });
            }

            // Hacher le mot de passe
            const passwordHash = await bcrypt.hash(password, 10);

            // Créer l'utilisateur
            const user = await User.create({
                name: cleanName,
                email: cleanEmail,
                passwordHash
            });

            // Générer le token
            const token = generateToken(user);

            return res.status(201).json({
                success: true,
                message: 'Compte créé avec succès',
                token,
                user
            });

        } catch (error) {
            console.error('Register error:', error);

            if (error.code === 'ER_DUP_ENTRY') {
                return res.status(409).json({
                    success: false,
                    message: 'Cette adresse e-mail est déjà utilisée'
                });
            }

            return res.status(500).json({
                success: false,
                message: 'Impossible de créer le compte'
            });
        }
    },

    // CONNEXION
    async login(req, res) {
        try {
            const { email, password } = req.body;

            // Vérifier les champs
            if (!email || !password) {
                return res.status(400).json({
                    success: false,
                    message: 'E-mail et mot de passe obligatoires'
                });
            }

            const cleanEmail = String(email).trim().toLowerCase();

            // Rechercher l'utilisateur
            const user = await User.findByEmail(cleanEmail);

            if (!user) {
                return res.status(401).json({
                    success: false,
                    message: 'E-mail ou mot de passe incorrect'
                });
            }

            // Comparer le mot de passe avec le hash
            const passwordMatch = await bcrypt.compare(
                String(password),
                user.password_hash
            );

            if (!passwordMatch) {
                return res.status(401).json({
                    success: false,
                    message: 'E-mail ou mot de passe incorrect'
                });
            }

            // Générer le token
            const token = generateToken(user);

            // Ne jamais retourner le hash du mot de passe
            const safeUser = {
                id: user.id,
                name: user.name,
                email: user.email,
                avatar_url: user.avatar_url,
                job_title: user.job_title
            };

            return res.status(200).json({
                success: true,
                message: 'Connexion réussie',
                token,
                user: safeUser
            });

        } catch (error) {
            console.error('Login error:', error);

            return res.status(500).json({
                success: false,
                message: 'Connexion impossible'
            });
        }
    },

    // PROFIL DE L'UTILISATEUR CONNECTÉ
    async getProfile(req, res) {
        try {
            const user = await User.findById(req.user.id);

            if (!user) {
                return res.status(404).json({
                    success: false,
                    message: 'Utilisateur introuvable'
                });
            }

            return res.status(200).json({
                success: true,
                user
            });

        } catch (error) {
            console.error('Profile error:', error);

            return res.status(500).json({
                success: false,
                message: 'Impossible de récupérer le profil'
            });
        }
    }
};

module.exports = AuthController;
