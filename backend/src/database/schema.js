const { pool } = require('../config/db');

/*
 * Schéma de la base TaskFlow.
 *
 * Chaque instruction est idempotente : le script peut être rejoué à chaque
 * démarrage. Les bases créées avec l'ancien script (docs/database/tables.sql)
 * sont mises à niveau par ensureColumn / ensureIndex sans perte de données.
 */

const TABLES = [
    `CREATE TABLE IF NOT EXISTS users (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(100) NOT NULL,
        email VARCHAR(150) NOT NULL UNIQUE,
        password_hash VARCHAR(255) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS projects (
        id INT AUTO_INCREMENT PRIMARY KEY,
        name VARCHAR(150) NOT NULL,
        description TEXT,
        user_id INT NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_projects_user
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS project_members (
        project_id INT NOT NULL,
        user_id INT NOT NULL,
        role ENUM('owner', 'member') NOT NULL DEFAULT 'member',
        joined_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        PRIMARY KEY (project_id, user_id),
        CONSTRAINT fk_members_project
            FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
        CONSTRAINT fk_members_user
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS tasks (
        id INT AUTO_INCREMENT PRIMARY KEY,
        title VARCHAR(200) NOT NULL,
        description TEXT,
        priority ENUM('Low', 'Medium', 'High') DEFAULT 'Medium',
        status ENUM('To Do', 'In Progress', 'Completed') DEFAULT 'To Do',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        due_date DATE NULL,
        project_id INT NULL,
        user_id INT NOT NULL,
        CONSTRAINT fk_tasks_user
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        CONSTRAINT fk_tasks_project
            FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS activities (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        project_id INT NULL,
        task_id INT NULL,
        type VARCHAR(40) NOT NULL,
        message VARCHAR(255) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        CONSTRAINT fk_activities_user
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        CONSTRAINT fk_activities_project
            FOREIGN KEY (project_id) REFERENCES projects(id) ON DELETE CASCADE,
        CONSTRAINT fk_activities_task
            FOREIGN KEY (task_id) REFERENCES tasks(id) ON DELETE SET NULL
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`,

    `CREATE TABLE IF NOT EXISTS notifications (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id INT NOT NULL,
        activity_id INT NOT NULL,
        is_read TINYINT(1) NOT NULL DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        UNIQUE KEY uq_notification (user_id, activity_id),
        CONSTRAINT fk_notifications_user
            FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
        CONSTRAINT fk_notifications_activity
            FOREIGN KEY (activity_id) REFERENCES activities(id) ON DELETE CASCADE
    ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci`
];

// Colonnes ajoutées après la première version du schéma.
const COLUMNS = [
    ['users', 'avatar_url', 'VARCHAR(255) NULL AFTER password_hash'],
    ['users', 'job_title', 'VARCHAR(100) NULL AFTER avatar_url'],

    ['projects', 'color', "VARCHAR(20) NOT NULL DEFAULT 'sage' AFTER description"],
    ['projects', 'due_date', 'DATE NULL AFTER color'],
    ['projects', 'updated_at',
        'TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP'],

    ['tasks', 'assignee_id', 'INT NULL AFTER user_id'],
    ['tasks', 'position', 'INT NOT NULL DEFAULT 0 AFTER status'],
    ['tasks', 'completed_at', 'TIMESTAMP NULL AFTER due_date'],
    ['tasks', 'updated_at',
        'TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP']
];

const INDEXES = [
    ['projects', 'idx_projects_user', '(user_id)'],
    ['project_members', 'idx_members_user', '(user_id)'],
    ['tasks', 'idx_tasks_user', '(user_id)'],
    ['tasks', 'idx_tasks_project', '(project_id)'],
    ['tasks', 'idx_tasks_status', '(status, position)'],
    ['tasks', 'idx_tasks_assignee', '(assignee_id)'],
    ['activities', 'idx_activities_project', '(project_id, created_at)'],
    ['notifications', 'idx_notifications_user', '(user_id, is_read)']
];

const columnExists = async (table, column) => {
    const [rows] = await pool.query(
        `SELECT 1 FROM information_schema.COLUMNS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND COLUMN_NAME = ?`,
        [table, column]
    );
    return rows.length > 0;
};

const indexExists = async (table, index) => {
    const [rows] = await pool.query(
        `SELECT 1 FROM information_schema.STATISTICS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND INDEX_NAME = ?`,
        [table, index]
    );
    return rows.length > 0;
};

const constraintExists = async (table, constraint) => {
    const [rows] = await pool.query(
        `SELECT 1 FROM information_schema.TABLE_CONSTRAINTS
         WHERE TABLE_SCHEMA = DATABASE() AND TABLE_NAME = ? AND CONSTRAINT_NAME = ?`,
        [table, constraint]
    );
    return rows.length > 0;
};

const migrate = async () => {
    for (const sql of TABLES) {
        await pool.query(sql);
    }

    for (const [table, column, definition] of COLUMNS) {
        if (!(await columnExists(table, column))) {
            await pool.query(`ALTER TABLE \`${table}\` ADD COLUMN \`${column}\` ${definition}`);
        }
    }

    // Les ENUM sont élargis (sur-ensembles) : les valeurs existantes restent valides.
    await pool.query(
        `ALTER TABLE tasks
            MODIFY status ENUM('To Do', 'In Progress', 'In Review', 'Completed')
                NOT NULL DEFAULT 'To Do',
            MODIFY priority ENUM('Low', 'Medium', 'High', 'Urgent')
                NOT NULL DEFAULT 'Medium'`
    );

    if (!(await constraintExists('tasks', 'fk_tasks_assignee'))) {
        await pool.query(
            `ALTER TABLE tasks ADD CONSTRAINT fk_tasks_assignee
             FOREIGN KEY (assignee_id) REFERENCES users(id) ON DELETE SET NULL`
        );
    }

    for (const [table, index, columns] of INDEXES) {
        if (!(await indexExists(table, index))) {
            await pool.query(`CREATE INDEX \`${index}\` ON \`${table}\` ${columns}`);
        }
    }

    // Tout propriétaire de projet est aussi membre (projets créés avant
    // l'introduction de la table project_members).
    await pool.query(
        `INSERT IGNORE INTO project_members (project_id, user_id, role)
         SELECT id, user_id, 'owner' FROM projects`
    );
};

module.exports = { migrate };
