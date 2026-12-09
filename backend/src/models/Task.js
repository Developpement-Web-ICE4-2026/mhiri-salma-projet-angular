const { pool } = require('../config/db');

const STATUSES = ['To Do', 'In Progress', 'In Review', 'Completed'];
const PRIORITIES = ['Low', 'Medium', 'High', 'Urgent'];

/*
 * Règle de visibilité : une tâche est accessible si
 *  - elle appartient à un projet dont l'utilisateur est membre, ou
 *  - elle est personnelle (sans projet) et l'utilisateur l'a créée ou en est assigné.
 */
const VISIBLE_TO_USER = `(
    (t.project_id IS NOT NULL AND EXISTS (
        SELECT 1 FROM project_members pm
        WHERE pm.project_id = t.project_id AND pm.user_id = ?
    ))
    OR (t.project_id IS NULL AND (t.user_id = ? OR t.assignee_id = ?))
)`;

const TASK_SELECT = `
    SELECT
        t.id, t.title, t.description, t.priority, t.status, t.position,
        t.due_date, t.completed_at, t.created_at, t.updated_at,
        t.project_id, t.user_id, t.assignee_id,
        p.name AS project_name,
        p.color AS project_color,
        creator.name AS creator_name,
        assignee.name AS assignee_name,
        assignee.avatar_url AS assignee_avatar
    FROM tasks t
    LEFT JOIN projects p ON p.id = t.project_id
    JOIN users creator ON creator.id = t.user_id
    LEFT JOIN users assignee ON assignee.id = t.assignee_id
`;

const SORTS = {
    position: 't.position ASC, t.updated_at DESC',
    due: 't.due_date IS NULL, t.due_date ASC, t.position ASC',
    priority: "FIELD(t.priority, 'Urgent', 'High', 'Medium', 'Low'), t.position ASC",
    recent: 't.created_at DESC'
};

const Task = {
    STATUSES,
    PRIORITIES,

    async findAll(userId, filters = {}) {
        const where = [VISIBLE_TO_USER];
        const params = [userId, userId, userId];

        if (filters.projectId) {
            where.push('t.project_id = ?');
            params.push(filters.projectId);
        }

        if (filters.status) {
            where.push('t.status = ?');
            params.push(filters.status);
        }

        if (filters.priority) {
            where.push('t.priority = ?');
            params.push(filters.priority);
        }

        if (filters.assignee === 'unassigned') {
            where.push('t.assignee_id IS NULL');
        } else if (filters.assignee) {
            where.push('t.assignee_id = ?');
            params.push(filters.assignee);
        }

        if (filters.search) {
            where.push('(t.title LIKE ? OR t.description LIKE ?)');
            params.push(`%${filters.search}%`, `%${filters.search}%`);
        }

        switch (filters.due) {
            case 'overdue':
                where.push("t.due_date < CURDATE() AND t.status <> 'Completed'");
                break;
            case 'today':
                where.push('t.due_date = CURDATE()');
                break;
            case 'week':
                where.push('t.due_date BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 7 DAY)');
                break;
            case 'none':
                where.push('t.due_date IS NULL');
                break;
        }

        const orderBy = SORTS[filters.sort] || SORTS.position;

        const [rows] = await pool.execute(
            `${TASK_SELECT} WHERE ${where.join(' AND ')} ORDER BY ${orderBy}`,
            params
        );
        return rows;
    },

    async findById(id, userId) {
        const [rows] = await pool.execute(
            `${TASK_SELECT} WHERE t.id = ? AND ${VISIBLE_TO_USER}`,
            [id, userId, userId, userId]
        );
        return rows[0] || null;
    },

    // Nouvelle tâche placée en fin de colonne
    async create({ title, description, priority, status, dueDate, projectId, assigneeId, userId }) {
        const [[{ next }]] = await pool.execute(
            'SELECT COALESCE(MAX(position), -1) + 1 AS next FROM tasks WHERE status = ?',
            [status]
        );

        const [result] = await pool.execute(
            `INSERT INTO tasks (
                title, description, priority, status, position, due_date,
                completed_at, project_id, user_id, assignee_id
             )
             VALUES (?, ?, ?, ?, ?, ?, ${status === 'Completed' ? 'NOW()' : 'NULL'}, ?, ?, ?)`,
            [title, description, priority, status, next, dueDate, projectId, userId, assigneeId]
        );

        return this.findById(result.insertId, userId);
    },

    async update(id, userId, { title, description, priority, status, dueDate, projectId, assigneeId }) {
        await pool.execute(
            `UPDATE tasks
             SET title = ?, description = ?, priority = ?, status = ?,
                 due_date = ?, project_id = ?, assignee_id = ?,
                 completed_at = CASE
                     WHEN ? = 'Completed' THEN COALESCE(completed_at, NOW())
                     ELSE NULL
                 END
             WHERE id = ?`,
            [title, description, priority, status, dueDate, projectId, assigneeId, status, id]
        );

        return this.findById(id, userId);
    },

    /*
     * Déplacement (drag & drop) : change le statut de la tâche puis
     * réécrit l'ordre de la colonne cible tel que l'utilisateur le voit.
     * Seules les tâches visibles par l'utilisateur sont réordonnées.
     */
    async move(id, userId, status, orderedIds) {
        const connection = await pool.getConnection();

        try {
            await connection.beginTransaction();

            await connection.execute(
                `UPDATE tasks
                 SET status = ?,
                     completed_at = CASE
                         WHEN ? = 'Completed' THEN COALESCE(completed_at, NOW())
                         ELSE NULL
                     END
                 WHERE id = ?`,
                [status, status, id]
            );

            const ids = orderedIds.includes(id) ? orderedIds : [...orderedIds, id];

            if (ids.length) {
                const [visible] = await connection.query(
                    `SELECT t.id FROM tasks t
                     WHERE t.id IN (?) AND t.status = ? AND ${VISIBLE_TO_USER}`,
                    [ids, status, userId, userId, userId]
                );
                const allowed = new Set(visible.map(row => row.id));
                const ordered = ids.filter(taskId => allowed.has(taskId));

                if (ordered.length) {
                    // Une seule requête : position = rang dans la liste
                    const cases = ordered.map(() => 'WHEN ? THEN ?').join(' ');
                    const params = ordered.flatMap((taskId, index) => [taskId, index]);

                    await connection.query(
                        `UPDATE tasks SET position = CASE id ${cases} END WHERE id IN (?)`,
                        [...params, ordered]
                    );
                }
            }

            await connection.commit();
        } catch (error) {
            await connection.rollback();
            throw error;
        } finally {
            connection.release();
        }

        return this.findById(id, userId);
    },

    async delete(id) {
        const [result] = await pool.execute('DELETE FROM tasks WHERE id = ?', [id]);
        return result.affectedRows > 0;
    }
};

module.exports = Task;
