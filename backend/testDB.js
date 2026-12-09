const pool = require("./src/config/db");

async function testConnection() {
    try {
        const result = await pool.query("SELECT NOW()");

        console.log("PostgreSQL Connected Successfully!");
        console.log("Database configuration check:");
        console.log("User:", process.env.DB_USER);
        console.log("Host:", process.env.DB_HOST);
        console.log("Database:", process.env.DB_NAME);
        console.log("Password exists:", typeof process.env.DB_PASSWORD === "string");
        console.log("Database Time:", result.rows[0].now);

    } catch (error) {
        console.error("Database Connection Failed!");
        console.error(error.message);

    } finally {
        await pool.end();
    }
}

testConnection();