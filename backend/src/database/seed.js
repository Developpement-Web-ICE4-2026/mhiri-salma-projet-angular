const bcrypt = require('bcryptjs');
const { pool } = require('../config/db');
const { DEMO_PASSWORD, USERS, PROJECTS } = require('./seed-data');
const { STATUS_FR } = require('../utils/http');

/*
 * Seed idempotent.
 *
 * Chaque entité est identifiée par une clé naturelle :
 *   - utilisateur : email
 *   - projet      : (nom, propriétaire)
 *   - membre      : (projet, utilisateur)  — clé primaire
 *   - tâche       : (projet, titre)
 * Une entité existante n'est jamais dupliquée ni écrasée. L'historique
 * (activités, notifications) n'est généré que pour les éléments créés
 * pendant cette exécution : relancer le seed n'ajoute donc rien.
 */

const daysFromNow = (days, hour = 10) => {
    const date = new Date();
    date.setDate(date.getDate() + days);
    date.setHours(hour, (Math.abs(days) * 7) % 60, 0, 0);
    return date;
};

const toDate = (days) => {
    const date = daysFromNow(days);
    return [
        date.getFullYear(),
        String(date.getMonth() + 1).padStart(2, '0'),
        String(date.getDate()).padStart(2, '0')
    ].join('-');
};

const seed = async ({ log = console.log } = {}) => {
    const connection = await pool.getConnection();
    const created = { utilisateurs: 0, projets: 0, membres: 0, taches: 0, activites: 0 };

    try {
        await connection.beginTransaction();

        // ---- Utilisateurs --------------------------------------------------
        const userIds = {};
        const passwordHash = await bcrypt.hash(DEMO_PASSWORD, 10);

        for (const user of USERS) {
            const [rows] = await connection.execute(
                'SELECT id FROM users WHERE email = ?',
                [user.email]
            );

            if (rows[0]) {
                userIds[user.key] = rows[0].id;
                // Complète le profil sans toucher au mot de passe ni à une photo envoyée
                await connection.execute(
                    `UPDATE users
                     SET avatar_url = CASE
                             WHEN avatar_url IS NULL OR avatar_url LIKE '/avatars/%' THEN ?
                             ELSE avatar_url
                         END,
                         job_title = COALESCE(job_title, ?)
                     WHERE id = ?`,
                    [user.avatar, user.job, rows[0].id]
                );
                continue;
            }

            const [result] = await connection.execute(
                `INSERT INTO users (name, email, password_hash, avatar_url, job_title, created_at)
                 VALUES (?, ?, ?, ?, ?, ?)`,
                [user.name, user.email, passwordHash, user.avatar, user.job, daysFromNow(-45)]
            );
            userIds[user.key] = result.insertId;
            created.utilisateurs++;
        }

        const activities = [];
        const activity = (entry) => activities.push(entry);

        // ---- Projets, membres et tâches -----------------------------------
        for (const project of PROJECTS) {
            const ownerId = userIds[project.owner];
            let projectId;

            const [existing] = await connection.execute(
                'SELECT id FROM projects WHERE name = ? AND user_id = ?',
                [project.name, ownerId]
            );

            if (existing[0]) {
                projectId = existing[0].id;
            } else {
                const [result] = await connection.execute(
                    `INSERT INTO projects (name, description, color, due_date, user_id, created_at)
                     VALUES (?, ?, ?, ?, ?, ?)`,
                    [project.name, project.description, project.color, toDate(project.due),
                        ownerId, daysFromNow(project.created)]
                );
                projectId = result.insertId;
                created.projets++;

                activity({
                    userId: ownerId, projectId, type: 'project_created',
                    message: `a créé le projet « ${project.name} »`,
                    at: daysFromNow(project.created, 9)
                });
            }

            await connection.execute(
                `INSERT IGNORE INTO project_members (project_id, user_id, role, joined_at)
                 VALUES (?, ?, 'owner', ?)`,
                [projectId, ownerId, daysFromNow(project.created)]
            );

            for (const [index, memberKey] of project.members.entries()) {
                const joinedAt = daysFromNow(project.created + 1, 11 + index);
                const [result] = await connection.execute(
                    `INSERT IGNORE INTO project_members (project_id, user_id, role, joined_at)
                     VALUES (?, ?, 'member', ?)`,
                    [projectId, userIds[memberKey], joinedAt]
                );

                if (result.affectedRows) {
                    created.membres++;
                    const member = USERS.find(user => user.key === memberKey);
                    activity({
                        userId: ownerId, projectId, type: 'member_added',
                        message: `a ajouté ${member.name} au projet « ${project.name} »`,
                        notify: [userIds[memberKey]],
                        at: joinedAt
                    });
                }
            }

            const positions = {};

            for (const [title, status, priority, assigneeKey, due, createdDay, completedDay, description] of project.tasks) {
                positions[status] = (positions[status] ?? -1) + 1;

                const [found] = await connection.execute(
                    'SELECT id FROM tasks WHERE project_id = ? AND title = ?',
                    [projectId, title]
                );

                if (found[0]) {
                    continue;
                }

                const assigneeId = assigneeKey ? userIds[assigneeKey] : null;
                const createdAt = daysFromNow(createdDay, 9);
                const completedAt = completedDay === null ? null : daysFromNow(completedDay, 16);

                const [result] = await connection.execute(
                    `INSERT INTO tasks (
                        title, description, priority, status, position, due_date,
                        completed_at, created_at, project_id, user_id, assignee_id
                     ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
                    [title, description, priority, status, positions[status], toDate(due),
                        completedAt, createdAt, projectId, ownerId, assigneeId]
                );
                const taskId = result.insertId;
                created.taches++;

                activity({
                    userId: ownerId, projectId, taskId, type: 'task_created',
                    message: `a créé « ${title} »`, at: createdAt
                });

                if (assigneeId && assigneeId !== ownerId) {
                    const assignee = USERS.find(user => user.key === assigneeKey);
                    activity({
                        userId: ownerId, projectId, taskId, type: 'task_assigned',
                        message: `a assigné « ${title} » à ${assignee.name}`,
                        notify: [assigneeId],
                        at: daysFromNow(createdDay, 10)
                    });
                }

                const actor = assigneeId || ownerId;

                if (status === 'In Progress' || status === 'In Review') {
                    activity({
                        userId: actor, projectId, taskId, type: 'task_moved',
                        message: `a déplacé « ${title} » vers ${STATUS_FR[status]}`,
                        notify: [ownerId],
                        at: daysFromNow(Math.min(createdDay + 2, -1), 14)
                    });
                }

                if (completedAt) {
                    activity({
                        userId: actor, projectId, taskId, type: 'task_completed',
                        message: `a terminé « ${title} »`,
                        notify: [ownerId],
                        at: completedAt
                    });
                }
            }
        }

        // ---- Activités et notifications (uniquement les nouveautés) --------
        activities.sort((a, b) => a.at - b.at);

        for (const entry of activities) {
            const [result] = await connection.execute(
                `INSERT INTO activities (user_id, project_id, task_id, type, message, created_at)
                 VALUES (?, ?, ?, ?, ?, ?)`,
                [entry.userId, entry.projectId, entry.taskId || null, entry.type, entry.message, entry.at]
            );
            created.activites++;

            const recipients = [...new Set((entry.notify || []).filter(id => id && id !== entry.userId))];

            for (const recipientId of recipients) {
                // Les notifications de plus de 6 jours sont considérées comme lues
                const isRead = entry.at < daysFromNow(-6) ? 1 : 0;
                await connection.execute(
                    `INSERT IGNORE INTO notifications (user_id, activity_id, is_read, created_at)
                     VALUES (?, ?, ?, ?)`,
                    [recipientId, result.insertId, isRead, entry.at]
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

    const labels = {
        utilisateurs: 'utilisateurs', projets: 'projets', membres: 'membres', taches: 'tâches', activites: 'activités'
    };
    const summary = Object.entries(created).map(([key, value]) => `${value} ${labels[key]}`).join(', ');
    log(created.utilisateurs + created.projets + created.taches + created.membres === 0
        ? 'Seed : base déjà peuplée, rien à ajouter.'
        : `Seed : ${summary} insérés.`);

    return created;
};

module.exports = { seed };
