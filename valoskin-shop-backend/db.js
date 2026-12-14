// Sequelize connection to Neon PostgreSQL
require('dotenv').config();
const { Sequelize } = require('sequelize');
const pg = require('pg'); // required here so Vercel includes the driver in the deployment

if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL is missing. Add it to your .env file (local) or to the hosting Environment Variables.');
}

// Neon requires SSL. A database on your own computer (localhost) usually has none.
const isLocal = /@(localhost|127\.0\.0\.1)[:/]/.test(process.env.DATABASE_URL);
const ssl = isLocal ? false : { require: true, rejectUnauthorized: false };

const sequelize = new Sequelize(process.env.DATABASE_URL, {
    dialect: 'postgres',
    dialectModule: pg,
    logging: false,
    dialectOptions: isLocal ? {} : { ssl }
});

sequelize.sslOption = ssl; // the session store uses the same setting

module.exports = sequelize;
