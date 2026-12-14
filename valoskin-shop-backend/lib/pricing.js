// Shop price for each weapon category, in VP (Valorant Points).
// These are our own store values - change the numbers here if the team wants others.
const PRICES = {
    Sidearm: 875,
    SMG: 1275,
    Shotgun: 1275,
    Heavy: 1275,
    Rifle: 1775,
    Sniper: 1775,
    Melee: 3550
};

const CATEGORIES = Object.keys(PRICES);

module.exports = { PRICES, CATEGORIES };
