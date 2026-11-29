const { pool } = require('../config/db');

const Task = {
    // Créer une tâche
    async create({
        title,
        description,
        priority,
        status,
        dueDate,
        projectId,
        userId
    }) {
        const sql = `
            INSERT INTO tasks (
                title,
                description,
                priority,
                status,
                due_date,
                project_id,
                user_id
            )
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `;

        const [result] = await pool.execute(sql, [
            title,
            description || null,
            priority || 'Medium',
            status || 'To Do',
            dueDate || null,
            projectId || null,
            userId
        ]);

        return this.findById(result.insertId, userId);
    },

    // Récupérer toutes les tâches d'un utilisateur
    async findAllByUser(userId) {
        const sql = `
            SELECT
                tasks.*,
                projects.name AS project_name
            FROM tasks
            LEFT JOIN projects
                ON tasks.project_id = projects.id
            WHERE tasks.user_id = ?
            ORDER BY tasks.created_at DESC
        `;

        const [rows] = await pool.execute(sql, [userId]);
        return rows;
    },

    // Récupérer une tâche par son ID
    async findById(id, userId) {
        const sql = `
            SELECT
                tasks.*,
                projects.name AS project_name
            FROM tasks
            LEFT JOIN projects
                ON tasks.project_id = projects.id
            WHERE tasks.id = ? AND tasks.user_id = ?
        `;

        const [rows] = await pool.execute(sql, [id, userId]);
        return rows[0] || null;
    },

    // Modifier une tâche
    async update(id, userId, {
        title,
        description,
        priority,
        status,
        dueDate,
        projectId
    }) {
        const sql = `
            UPDATE tasks
            SET
                title = ?,
                description = ?,
                priority = ?,
                status = ?,
                due_date = ?,
                project_id = ?
            WHERE id = ? AND user_id = ?
        `;

        const [result] = await pool.execute(sql, [
            title,
            description || null,
            priority,
            status,
            dueDate || null,
            projectId || null,
            id,
            userId
        ]);

        if (result.affectedRows === 0) {
            return null;
        }

        return this.findById(id, userId);
    },

    // Supprimer une tâche
    async delete(id, userId) {
        const sql = `
            DELETE FROM tasks
            WHERE id = ? AND user_id = ?
        `;

        const [result] = await pool.execute(sql, [id, userId]);
        return result.affectedRows > 0;
    }
};

module.exports = Task;