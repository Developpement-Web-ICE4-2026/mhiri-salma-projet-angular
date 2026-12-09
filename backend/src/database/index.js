const { ensureDatabase } = require('../config/db');
const { migrate } = require('./schema');
const { seed } = require('./seed');

/*
 * Prépare la base au démarrage : création, migrations, puis seed
 * (désactivable avec SEED_ON_START=false).
 */
const initDatabase = async () => {
    await ensureDatabase();
    await migrate();

    if (process.env.SEED_ON_START !== 'false') {
        await seed();
    }
};

module.exports = { initDatabase };
