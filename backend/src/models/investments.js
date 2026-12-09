const { DataTypes } = require("sequelize");
const sequelize = require("../config/db");

const investments = sequelize.define('investments',{
    id:{
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    investment_name:{
        type: DataTypes.STRING,
        allowNull:false
    },
    invested_amount:{
        type:DataTypes.DECIMAL(15,2),
        allowNull:false,
        validate:{
            min:0
        }
   },
   current_value:{
        type:DataTypes.DECIMAL(15,2),
        allowNull:false,
        validate:{
            min:0
        },
   },
   investment_date:{
        type :DataTypes.DATEONLY,
        allowNull: false
   },
   maturity_date:{
        type:DataTypes.DATEONLY,
        allowNull:false
   },
   details: {
        type: DataTypes.JSONB,
        allowNull: true
    },
    notes: {
        type: DataTypes.STRING(500),
        allowNull: true
    }
},
{
    timestamps:true,
    paranoid:true
});

module.exports = investments;