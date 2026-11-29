const { pool } = require('../config/db');

const Project = {
    // Créer un projet
    async create({ name, description, userId }) {
        const sql = `
            INSERT INTO projects (name, description, user_id)
            VALUES (?, ?, ?)
        `;

        const [result] = await pool.execute(sql, [
            name,
            description || null,
            userId
        ]);

        return this.findById(result.insertId, userId);
    },

    // Récupérer tous les projets d'un utilisateur
    async findAllByUser(userId) {
        const sql = `
            SELECT *
            FROM projects
            WHERE user_id = ?
            ORDER BY created_at DESC
        `;

        const [rows] = await pool.execute(sql, [userId]);
        return rows;
    },

    // Récupérer un projet précis
    async findById(id, userId) {
        const sql = `
            SELECT *
            FROM projects
            WHERE id = ? AND user_id = ?
        `;

        const [rows] = await pool.execute(sql, [id, userId]);
        return rows[0] || null;
    },

    // Modifier un projet
    async update(id, userId, { name, description }) {
        const sql = `
            UPDATE projects
            SET name = ?, description = ?
            WHERE id = ? AND user_id = ?
        `;

        const [result] = await pool.execute(sql, [
            name,
            description || null,
            id,
            userId
        ]);

        if (result.affectedRows === 0) {
            return null;
        }

        return this.findById(id, userId);
    },

    // Supprimer un projet
    async delete(id, userId) {
        const sql = `
            DELETE FROM projects
            WHERE id = ? AND user_id = ?
        `;

        const [result] = await pool.execute(sql, [id, userId]);
        return result.affectedRows > 0;
    }
};

module.exports = Project;