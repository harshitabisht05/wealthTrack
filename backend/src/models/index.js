//relationships
const users = require('./users');
const investments = require('./investments');
const investment_products = require('./investment_products');
const transactions = require('./transactions');

function associations(){
    users.hasMany(investments);
    investments.belongsTo(users);

    users.hasMany(transactions);
    transactions.belongsTo(users);

    investments.hasMany(transactions);
    transactions.belongsTo(investments);

    investment_products.hasMany(investments);
    investments.belongsTo(investment_products);
}

module.exports = associations;