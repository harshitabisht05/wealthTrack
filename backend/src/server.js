require("dotenv").config();
const sequelize = require('./config/db');
require('./models/users');
require('./models/investments');
require('./models/investment_products');
require('./models/transactions');
const associations = require('./models/index');

const app = require("./app");

const PORT = process.env.PORT || 5000;

async function startSever(){
    try{
        associations();
        await sequelize.sync({ alter: true });
        console.log("Database is Synced!!");

        app.listen(PORT, () =>{
        console.log(`Server running at Port: ${PORT}`);
    });
    }catch(err){
        console.error("ERROR: " ,err);
    }
}

startSever(); 