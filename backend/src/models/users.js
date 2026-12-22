const { DataTypes } = require("sequelize");
const sequelize = require("../config/db");
const { PAN_PATTERN } = require("../validators/common.validator");

const users = sequelize.define('users', {
    id: {
        type: DataTypes.INTEGER,
        primaryKey: true,
        autoIncrement: true
    },
    name: {
        type: DataTypes.STRING,
        allowNull: false
    },
    email: {
        type: DataTypes.STRING,
        unique: true,
        allowNull: false,
        validate: {
            isEmail: true
        }
    },
    mobile: {
        type: DataTypes.STRING(15),
        allowNull: false
    },
    pan_no: {
        type: DataTypes.STRING(10),
        allowNull: true,
        unique: true,
        set(value) {
            this.setDataValue(
                'pan_no',
                value ? value.trim().toUpperCase() : null
            );
        },
        validate: {
            isValidPAN(value) {
                if (value && !PAN_PATTERN.test(value)) {
                    throw new Error("Invalid PAN number format");
                }
            }
        }
    },
    password: {
        type: DataTypes.STRING,
        allowNull: false
    },
    reset_otp: {
        type: DataTypes.STRING,
        allowNull: true
    },
    reset_otp_expires: {
        type: DataTypes.DATE,
        allowNull: true
    },
    reset_otp_attempts: {
        type: DataTypes.INTEGER,
        allowNull: false,
        defaultValue: 0
    }},
    {
        timestamps: true
    });

module.exports = users;
