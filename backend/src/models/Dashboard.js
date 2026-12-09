const { pool } = require('../config/db');

// Tâches visibles : celles des projets dont l'utilisateur est membre
// et ses tâches personnelles.
const SCOPE = `
    FROM tasks t
    WHERE (
        t.project_id IN (SELECT project_id FROM project_members WHERE user_id = ?)
        OR (t.project_id IS NULL AND (t.user_id = ? OR t.assignee_id = ?))
    )
`;

const toNumber = (row) =>
    Object.fromEntries(Object.entries(row).map(([key, value]) => [key, Number(value) || 0]));

const Dashboard = {
    async statsForUser(userId) {
        const scopeParams = [userId, userId, userId];

        const [[totals]] = await pool.execute(
            `SELECT
                COUNT(*) AS total,
                SUM(t.status = 'Completed') AS completed,
                SUM(t.status = 'In Progress') AS in_progress,
                SUM(t.status <> 'Completed' AND t.due_date < CURDATE()) AS overdue,
                SUM(t.status <> 'Completed'
                    AND t.due_date BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL 7 DAY)) AS due_this_week,
                SUM(t.assignee_id = ? AND t.status <> 'Completed') AS assigned_to_me
             ${SCOPE}`,
            [userId, ...scopeParams]
        );

        const [[{ projects }]] = await pool.execute(
            'SELECT COUNT(*) AS projects FROM project_members WHERE user_id = ?',
            [userId]
        );

        const [byStatus] = await pool.execute(
            `SELECT t.status AS label, COUNT(*) AS value ${SCOPE} GROUP BY t.status`,
            scopeParams
        );

        const [byPriority] = await pool.execute(
            `SELECT t.priority AS label, COUNT(*) AS value ${SCOPE}
             AND t.status <> 'Completed' GROUP BY t.priority`,
            scopeParams
        );

        // Tâches terminées par jour sur les 14 derniers jours
        const [trendRows] = await pool.execute(
            `SELECT DATE_FORMAT(t.completed_at, '%Y-%m-%d') AS day, COUNT(*) AS value
             ${SCOPE}
             AND t.completed_at >= DATE_SUB(CURDATE(), INTERVAL 13 DAY)
             GROUP BY day`,
            scopeParams
        );

        // Charge de travail ouverte par membre, sur les projets partagés
        const [workload] = await pool.execute(
            `SELECT u.id, u.name, u.avatar_url,
                    SUM(t.status <> 'Completed') AS open_tasks,
                    SUM(t.status = 'Completed') AS completed_tasks
             FROM tasks t
             JOIN users u ON u.id = t.assignee_id
             WHERE t.project_id IN (SELECT project_id FROM project_members WHERE user_id = ?)
             GROUP BY u.id, u.name, u.avatar_url
             ORDER BY open_tasks DESC, u.name
             LIMIT 6`,
            [userId]
        );

        const total = Number(totals.total) || 0;
        const completed = Number(totals.completed) || 0;

        return {
            totals: {
                ...toNumber(totals),
                projects: Number(projects),
                completion_rate: total ? Math.round((completed / total) * 100) : 0
            },
            by_status: byStatus.map(toStatusRow),
            by_priority: byPriority.map(toStatusRow),
            completion_trend: buildTrend(trendRows),
            workload: workload.map(row => ({
                ...row,
                open_tasks: Number(row.open_tasks) || 0,
                completed_tasks: Number(row.completed_tasks) || 0
            }))
        };
    }
};

function toStatusRow(row) {
    return { label: row.label, value: Number(row.value) };
}

// Complète les jours sans activité pour obtenir une série continue
function buildTrend(rows) {
    const byDay = new Map(rows.map(row => [row.day, Number(row.value)]));
    const series = [];

    for (let offset = 13; offset >= 0; offset--) {
        const date = new Date();
        date.setDate(date.getDate() - offset);
        const day = [
            date.getFullYear(),
            String(date.getMonth() + 1).padStart(2, '0'),
            String(date.getDate()).padStart(2, '0')
        ].join('-');
        series.push({ day, value: byDay.get(day) || 0 });
    }

    return series;
}

module.exports = Dashboard;
