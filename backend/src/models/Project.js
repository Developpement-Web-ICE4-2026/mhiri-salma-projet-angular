const { pool } = require('../config/db');

// Statistiques calculées pour chaque projet (sous-requêtes corrélées : un
// seul aller-retour, quel que soit le nombre de projets).
const PROJECT_SELECT = `
    SELECT
        p.id, p.name, p.description, p.color, p.due_date,
        p.user_id, p.created_at, p.updated_at,
        pm.role AS my_role,
        owner.name AS owner_name,
        (SELECT COUNT(*) FROM tasks t WHERE t.project_id = p.id) AS task_count,
        (SELECT COUNT(*) FROM tasks t
            WHERE t.project_id = p.id AND t.status = 'Completed') AS completed_count,
        (SELECT COUNT(*) FROM tasks t
            WHERE t.project_id = p.id AND t.status <> 'Completed'
              AND t.due_date < CURDATE()) AS overdue_count,
        (SELECT COUNT(*) FROM project_members m WHERE m.project_id = p.id) AS member_count
    FROM projects p
    JOIN project_members pm ON pm.project_id = p.id AND pm.user_id = ?
    JOIN users owner ON owner.id = p.user_id
`;

const withProgress = (project) => ({
    ...project,
    progress: project.task_count
        ? Math.round((project.completed_count / project.task_count) * 100)
        : 0
});

const Project = {
    // Projets dont l'utilisateur est membre, avec leurs membres
    async findAllForUser(userId) {
        const [rows] = await pool.execute(
            `${PROJECT_SELECT} ORDER BY p.updated_at DESC, p.id DESC`,
            [userId]
        );

        const members = await this.membersOf(rows.map(row => row.id));

        return rows.map(row => withProgress({
            ...row,
            members: members.filter(member => member.project_id === row.id)
        }));
    },

    async findByIdForUser(id, userId) {
        const [rows] = await pool.execute(
            `${PROJECT_SELECT} WHERE p.id = ?`,
            [userId, id]
        );

        if (!rows[0]) {
            return null;
        }

        return withProgress({
            ...rows[0],
            members: await this.membersOf([id])
        });
    },

    async membersOf(projectIds) {
        if (!projectIds.length) {
            return [];
        }

        const [rows] = await pool.query(
            `SELECT m.project_id, m.role, m.joined_at,
                    u.id, u.name, u.email, u.avatar_url, u.job_title
             FROM project_members m
             JOIN users u ON u.id = m.user_id
             WHERE m.project_id IN (?)
             ORDER BY m.role = 'owner' DESC, u.name`,
            [projectIds]
        );
        return rows;
    },

    async getRole(projectId, userId) {
        const [rows] = await pool.execute(
            'SELECT role FROM project_members WHERE project_id = ? AND user_id = ?',
            [projectId, userId]
        );
        return rows[0]?.role || null;
    },

    // Création du projet + inscription du propriétaire comme membre
    async create({ name, description, color, dueDate, userId }) {
        const connection = await pool.getConnection();

        try {
            await connection.beginTransaction();

            const [result] = await connection.execute(
                `INSERT INTO projects (name, description, color, due_date, user_id)
                 VALUES (?, ?, ?, ?, ?)`,
                [name, description, color, dueDate, userId]
            );

            await connection.execute(
                `INSERT INTO project_members (project_id, user_id, role)
                 VALUES (?, ?, 'owner')`,
                [result.insertId, userId]
            );

            await connection.commit();
            return this.findByIdForUser(result.insertId, userId);
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    },

    async update(id, userId, { name, description, color, dueDate }) {
        await pool.execute(
            `UPDATE projects
             SET name = ?, description = ?, color = ?, due_date = ?
             WHERE id = ?`,
            [name, description, color, dueDate, id]
        );

        return this.findByIdForUser(id, userId);
    },

    async delete(id) {
        const [result] = await pool.execute('DELETE FROM projects WHERE id = ?', [id]);
        return result.affectedRows > 0;
    },

    async addMember(projectId, userId) {
        const [result] = await pool.execute(
            `INSERT IGNORE INTO project_members (project_id, user_id, role)
             VALUES (?, ?, 'member')`,
            [projectId, userId]
        );
        return result.affectedRows > 0;
    },

    // Retirer un membre libère aussi ses tâches assignées dans ce projet
    async removeMember(projectId, userId) {
        const connection = await pool.getConnection();

        try {
            await connection.beginTransaction();

            await connection.execute(
                'UPDATE tasks SET assignee_id = NULL WHERE project_id = ? AND assignee_id = ?',
                [projectId, userId]
            );

            const [result] = await connection.execute(
                `DELETE FROM project_members
                 WHERE project_id = ? AND user_id = ? AND role <> 'owner'`,
                [projectId, userId]
            );

            await connection.commit();
            return result.affectedRows > 0;
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }
    }
};

module.exports = Project;
