const express = require('express');
const cors = require('cors');

const app = express();

const authRoutes = require("./routes/auth.routes");
// Configure JSON request parsing.
app.use(express.json());

// Configure CORS.
app.use(cors());
app.use("/api/auth", authRoutes);
//app
app.get("/", (req,res)=>{
    
    return res.status(200).json({message: "Application is running"});
});
// app.post("/register", authService.registerUser);

// Export the application.
module.exports = app;