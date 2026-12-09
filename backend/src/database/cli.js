/*
 * Commandes de base de données :
 *   npm run db:seed   -> crée / met à niveau le schéma puis insère les données de démo
 *   npm run db:reset  -> supprime toutes les tables puis relance le seed
 */
require('dotenv').config();

const { pool, ensureDatabase } = require('../config/db');
const { migrate } = require('./schema');
const { seed } = require('./seed');

const TABLES = ['notifications', 'activities', 'tasks', 'project_members', 'projects', 'users'];

const run = async (command) => {
    await ensureDatabase();

    if (command === 'reset') {
        await pool.query('SET FOREIGN_KEY_CHECKS = 0');
        for (const table of TABLES) {
            await pool.query(`DROP TABLE IF EXISTS \`${table}\``);
        }
        await pool.query('SET FOREIGN_KEY_CHECKS = 1');
        console.log('Reset : toutes les tables TaskFlow ont été supprimées.');
    }

    await migrate();
    await seed();
};

run(process.argv[2])
    .then(() => pool.end())
    .catch(async (error) => {
        console.error('Échec de la commande base de données :', error.message);
        await pool.end();
        process.exit(1);
    });
