//connecting using seqeulize
const { Sequelize } = require("sequelize");
require("dotenv").config();

const sequelize = new Sequelize(
  process.env.DB_NAME,
  process.env.DB_USER,
  process.env.DB_PASSWORD,
  {
    host: process.env.DB_HOST,
    port: process.env.DB_PORT,
    dialect: "postgres",
    logging: false,
  }
);
//for test connection
sequelize.authenticate()
  .then(() => {
    console.log("Database is Up and Running!!");
  })
  .catch((err) => {
    console.error("Database is not running ", err);
  });

module.exports = sequelize;