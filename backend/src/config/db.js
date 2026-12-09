const mysql = require('mysql2/promise');
require('dotenv').config();

const DB_NAME = process.env.DB_NAME || 'taskflow_db';

const connectionOptions = {
    host: process.env.DB_HOST || 'localhost',
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || ''
};

// Le pool ne se connecte qu'à la première requête : la base peut donc
// être créée par ensureDatabase() avant toute utilisation.
const pool = mysql.createPool({
    ...connectionOptions,
    database: DB_NAME,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0,
    dateStrings: ['DATE'],
    charset: 'utf8mb4'
});

// Crée la base si elle n'existe pas encore (premier lancement après un clone).
const ensureDatabase = async () => {
    const connection = await mysql.createConnection(connectionOptions);

    try {
        await connection.query(
            `CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\`
             CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
        );
    } finally {
        await connection.end();
    }
};

const testConnection = async () => {
    let connection;

    try {
        connection = await pool.getConnection();
        console.log('MySQL database connected successfully!');
    } catch (error) {
        console.error('MySQL connection failed:', error.message);
        throw error;
    } finally {
        if (connection) connection.release();
    }
};

module.exports = {
    pool,
    ensureDatabase,
    testConnection
};
