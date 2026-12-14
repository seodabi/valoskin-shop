// Sequelize model for the "users" table. We store only the bcrypt hash, never the password.
const { DataTypes } = require('sequelize');
const bcrypt = require('bcryptjs');
const sequelize = require('../db');

const User = sequelize.define('User', {
    id: { type: DataTypes.INTEGER, primaryKey: true, autoIncrement: true },
    username: { type: DataTypes.TEXT, allowNull: false, unique: true },
    passwordHash: { type: DataTypes.TEXT, allowNull: false, field: 'password_hash' }
}, {
    tableName: 'users',
    timestamps: false
});

// A fake hash, so a wrong username takes about as long to answer as a wrong password
const DUMMY_HASH = bcrypt.hashSync('not-a-real-password', 12);

// Returns { id, username } when the login is correct, otherwise null
User.verify = async function (username, password) {
    if (typeof username !== 'string' || typeof password !== 'string' || !username || !password) return null;
    const user = await User.findOne({ where: { username: username.trim() } });
    const ok = await bcrypt.compare(password, user ? user.passwordHash : DUMMY_HASH);
    return user && ok ? { id: user.id, username: user.username } : null;
};

module.exports = User;
