const { DataTypes } = require("sequelize");
const sequelize = require("../config/db");

const transactions = sequelize.define('transactions', {
    id:{
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    transaction_type:{
        type:DataTypes.ENUM('INVEST','WITHDRAW'),
        allowNull: false
    },
    amount:{
        type:DataTypes.DECIMAL(15,2),
        allowNull:false,
        validate:{
            min:1
        }
    },
    transaction_date:{
        type :DataTypes.DATEONLY,
        allowNull: false
    },
    remarks:{
        type: DataTypes.STRING(500),
        allowNull: true
    }},
{
    timestamp:true
});

module.exports = transactions;