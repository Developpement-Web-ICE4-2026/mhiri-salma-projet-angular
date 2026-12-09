const { pool } = require('../config/db');

const PUBLIC_FIELDS = 'id, name, email, avatar_url, job_title, created_at';

const User = {
    // Créer un utilisateur
    async create({ name, email, passwordHash, avatarUrl = null, jobTitle = null }) {
        const sql = `
            INSERT INTO users (name, email, password_hash, avatar_url, job_title)
            VALUES (?, ?, ?, ?, ?)
        `;

        const [result] = await pool.execute(sql, [
            name,
            email,
            passwordHash,
            avatarUrl,
            jobTitle
        ]);

        return this.findById(result.insertId);
    },

    // Rechercher un utilisateur par son email (inclut le hash : usage interne)
    async findByEmail(email) {
        const [rows] = await pool.execute(
            'SELECT * FROM users WHERE email = ?',
            [email]
        );
        return rows[0] || null;
    },

    // Rechercher un utilisateur par son ID (champs publics uniquement)
    async findById(id) {
        const [rows] = await pool.execute(
            `SELECT ${PUBLIC_FIELDS} FROM users WHERE id = ?`,
            [id]
        );
        return rows[0] || null;
    },

    // Mise à jour partielle : seules les colonnes autorisées sont modifiables
    async update(id, changes) {
        const allowed = ['name', 'email', 'job_title', 'avatar_url'];
        const keys = Object.keys(changes).filter((key) => allowed.includes(key));

        if (keys.length) {
            await pool.execute(
                `UPDATE users SET ${keys.map((key) => `${key} = ?`).join(', ')} WHERE id = ?`,
                [...keys.map((key) => changes[key]), id]
            );
        }

        return this.findById(id);
    },

    // Annuaire : utilisé pour inviter des membres dans un projet
    async search(term = '') {
        const like = `%${term}%`;
        const [rows] = await pool.execute(
            `SELECT ${PUBLIC_FIELDS} FROM users
             WHERE name LIKE ? OR email LIKE ?
             ORDER BY name
             LIMIT 50`,
            [like, like]
        );
        return rows;
    }
};

module.exports = User;
