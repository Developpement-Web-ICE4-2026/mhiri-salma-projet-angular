const { pool } = require('../config/db');

const ACTIVITY_SELECT = `
    SELECT a.id, a.type, a.message, a.created_at,
           a.project_id, a.task_id,
           p.name AS project_name, p.color AS project_color,
           u.id AS user_id, u.name AS user_name, u.avatar_url AS user_avatar
    FROM activities a
    JOIN users u ON u.id = a.user_id
    LEFT JOIN projects p ON p.id = a.project_id
`;

const Activity = {
    /*
     * Enregistre une action et notifie les destinataires concernés
     * (jamais l'auteur de l'action lui-même).
     */
    async log({ userId, projectId = null, taskId = null, type, message, notify = [] }) {
        const [result] = await pool.execute(
            `INSERT INTO activities (user_id, project_id, task_id, type, message)
             VALUES (?, ?, ?, ?, ?)`,
            [userId, projectId, taskId, type, message]
        );

        const recipients = [...new Set(notify.filter(id => id && id !== userId))];

        if (recipients.length) {
            await pool.query(
                'INSERT IGNORE INTO notifications (user_id, activity_id) VALUES ?',
                [recipients.map(recipientId => [recipientId, result.insertId])]
            );
        }

        return result.insertId;
    },

    // Fil d'activité des projets dont l'utilisateur est membre
    async findForUser(userId, { projectId = null, limit = 20 } = {}) {
        const params = [userId];
        let projectFilter = '';

        if (projectId) {
            projectFilter = 'AND a.project_id = ?';
            params.push(projectId);
        }

        const [rows] = await pool.execute(
            `${ACTIVITY_SELECT}
             WHERE a.project_id IN (
                SELECT project_id FROM project_members WHERE user_id = ?
             ) ${projectFilter}
             ORDER BY a.created_at DESC, a.id DESC
             LIMIT ${Math.min(Math.max(Number(limit) || 20, 1), 100)}`,
            params
        );
        return rows;
    },

    async notificationsFor(userId, limit = 30) {
        const [rows] = await pool.execute(
            `SELECT n.id, n.is_read, n.created_at,
                    a.id AS activity_id, a.type, a.message, a.project_id, a.task_id,
                    p.name AS project_name, p.color AS project_color,
                    u.id AS user_id, u.name AS user_name, u.avatar_url AS user_avatar
             FROM notifications n
             JOIN activities a ON a.id = n.activity_id
             JOIN users u ON u.id = a.user_id
             LEFT JOIN projects p ON p.id = a.project_id
             WHERE n.user_id = ?
             ORDER BY n.created_at DESC, n.id DESC
             LIMIT ${Math.min(Math.max(Number(limit) || 30, 1), 100)}`,
            [userId]
        );

        const [[{ unread }]] = await pool.execute(
            'SELECT COUNT(*) AS unread FROM notifications WHERE user_id = ? AND is_read = 0',
            [userId]
        );

        return { items: rows.map(row => ({ ...row, is_read: !!row.is_read })), unread: Number(unread) };
    },

    async markRead(userId, notificationId = null) {
        if (notificationId) {
            await pool.execute(
                'UPDATE notifications SET is_read = 1 WHERE user_id = ? AND id = ?',
                [userId, notificationId]
            );
        } else {
            await pool.execute(
                'UPDATE notifications SET is_read = 1 WHERE user_id = ?',
                [userId]
            );
        }
    }
};

module.exports = Activity;
