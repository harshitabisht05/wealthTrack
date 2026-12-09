const { DataTypes } = require("sequelize");
const sequelize = require("../config/db");

const investment_products = sequelize.define('investment_products',{
    id:{
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    code:{
        type:DataTypes.STRING,
        allowNull:false,
        unique:true,
        validate:{
            isIn: [['MF', 'STOCK', 'FD', 'GOLD', 'NPS', 'INSURANCE']]
        }
    },
    name:{
        type:DataTypes.STRING,
        allowNull:false,
    },
    description:{
        type:DataTypes.STRING,
        allowNull:true
    },
    is_active:{
        type:DataTypes.BOOLEAN,
        default:true
    }
});

module.exports = investment_products;