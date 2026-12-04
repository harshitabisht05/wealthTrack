// Import Express and cors.
const express = require('express');
const cors = require('cors');

// Create an Express application.
const app = express();

// Configure JSON request parsing.
app.use(express.json());

// Configure CORS.
app.use(cors());

//app
app.get("/", (req,res)=>{
    return res.status(200).json({message: "Application is running"});
});

// Register routes (we'll do this later).
// post("/register", register);

// Export the application.
module.exports = app;