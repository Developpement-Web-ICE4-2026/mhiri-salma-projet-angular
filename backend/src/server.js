require('dotenv').config();

const path = require('path');
const express = require('express');
const cors = require('cors');

const authRoutes = require('./routes/authRoutes');
const projectRoutes = require('./routes/projectRoutes');
const taskRoutes = require('./routes/taskRoutes');
const workspaceRoutes = require('./routes/workspaceRoutes');
const profileRoutes = require('./routes/profileRoutes');

const { testConnection, pool } = require('./config/db');
const { initDatabase } = require('./database');

const app = express();

// Middlewares globaux
app.disable('x-powered-by');
app.use(cors({ origin: process.env.CLIENT_URL || true }));
// Seul l'envoi de photo de profil accepte un corps plus lourd (image en base64)
app.use('/api/profile/avatar', express.json({ limit: '3mb' }));
app.use(express.json({ limit: '100kb' }));

// Photos de profil envoyées par les utilisateurs
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads'), {
    maxAge: '30d',
    immutable: true,
    fallthrough: false
}));

// Documentation interactive de l'API (Swagger UI) : /api/docs
const swaggerUi = require('swagger-ui-express');
const openapi = require('./swagger/openapi');
app.get('/api/docs.json', (req, res) => res.json(openapi));
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openapi, {
    customSiteTitle: 'TaskFlow API · Documentation',
    customCss: [
        '.swagger-ui .topbar { background: linear-gradient(135deg, #6d6fff, #9747ff 55%, #c86bff); }',
        '.swagger-ui .topbar .download-url-wrapper { display: none; }',
        '.swagger-ui .info .title { color: #201d47; }',
        '.swagger-ui .opblock-tag { color: #201d47; border-bottom-color: #e9e3f7; }',
        '.swagger-ui .btn.authorize { color: #8b3dff; border-color: #8b3dff; }',
        '.swagger-ui .btn.authorize svg { fill: #8b3dff; }',
        '.swagger-ui .btn.execute { background: #8b3dff; border-color: #8b3dff; }'
    ].join(' '),
    swaggerOptions: {
        persistAuthorization: true,
        docExpansion: 'list',
        displayRequestDuration: true,
        tryItOutEnabled: true,
        filter: true
    }
}));

// Routes API
app.use('/api/auth', authRoutes);
app.use('/api/projects', projectRoutes);
app.use('/api/tasks', taskRoutes);
app.use('/api/profile', profileRoutes);
app.use('/api', workspaceRoutes);

// Route principale
app.get('/', (req, res) => {
    res.json({
        success: true,
        message: 'Bienvenue sur l’API TaskFlow !',
        version: '2.0.0'
    });
});

// Vérifier la connexion MySQL
app.get('/api/health', async (req, res) => {
    try {
        await pool.query('SELECT 1');

        res.status(200).json({
            success: true,
            message: 'L’API TaskFlow et MySQL fonctionnent'
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Connexion à la base de données impossible'
        });
    }
});

// Route inexistante
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: 'Route introuvable'
    });
});

// Gestion globale des erreurs (JSON invalide inclus)
app.use((err, req, res, next) => {
    if (err.type === 'entity.too.large') {
        return res.status(413).json({ success: false, message: 'Contenu trop volumineux' });
    }

    if (err.status === 404 && req.path.startsWith('/uploads')) {
        return res.status(404).json({ success: false, message: 'Fichier introuvable' });
    }

    if (err.type === 'entity.parse.failed') {
        return res.status(400).json({ success: false, message: 'Corps JSON invalide' });
    }

    console.error(err);

    res.status(500).json({
        success: false,
        message: 'Erreur interne du serveur'
    });
});

// Démarrage du serveur
const PORT = process.env.PORT || 5000;

const startServer = async () => {
    try {
        await initDatabase();
        await testConnection();

        app.listen(PORT, () => {
            console.log(`TaskFlow API running on http://localhost:${PORT}`);
        });
    } catch (error) {
        console.error('Server startup failed:', error.message);
        process.exit(1);
    }
};

startServer();
