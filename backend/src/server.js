
const express = require('express');
const cors = require('cors');
require('dotenv').config();

const { testConnection, pool } = require('./config/db');

const app = express();

app.use(cors());
app.use(express.json());

// Test de l'API
app.get('/', (req, res) => {
    res.json({
        success: true,
        message: 'Welcome to TaskFlow API!',
        version: '1.0.0'
    });
});

// Test de la base de données
app.get('/api/health', async (req, res) => {
    try {
        await pool.query('SELECT 1');

        res.status(200).json({
            success: true,
            message: 'TaskFlow API and MySQL are running'
        });
    } catch (error) {
        res.status(500).json({
            success: false,
            message: 'Database connection failed'
        });
    }
});

// Route inexistante
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: 'Route not found'
    });
});

// Gestion des erreurs
app.use((err, req, res, next) => {
    console.error(err);

    res.status(500).json({
        success: false,
        message: 'Internal server error'
    });
});

const PORT = process.env.PORT || 5000;

const startServer = async () => {
    try {
        await testConnection();

        app.listen(PORT, () => {
            console.log(`TaskFlow API running on http://localhost:${PORT}`);
        });
    } catch (error) {
        console.error('Server startup failed.');
        process.exit(1);
    }
};

startServer();
