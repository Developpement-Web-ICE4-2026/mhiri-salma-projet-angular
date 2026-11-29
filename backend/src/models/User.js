const { pool } = require('../config/db');

const User = {
    // Créer un utilisateur
    async create({ name, email, passwordHash }) {
        const sql = `
            INSERT INTO users (name, email, password_hash)
            VALUES (?, ?, ?)
        `;

        const [result] = await pool.execute(sql, [
            name,
            email,
            passwordHash
        ]);

        return this.findById(result.insertId);
    },

    // Rechercher un utilisateur par son email
    async findByEmail(email) {
        const sql = `
            SELECT *
            FROM users
            WHERE email = ?
        `;

        const [rows] = await pool.execute(sql, [email]);
        return rows[0] || null;
    },

    // Rechercher un utilisateur par son ID
    async findById(id) {
        const sql = `
            SELECT id, name, email, created_at
            FROM users
            WHERE id = ?
        `;

        const [rows] = await pool.execute(sql, [id]);
        return rows[0] || null;
    }
};

module.exports = User;