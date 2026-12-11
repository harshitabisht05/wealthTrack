const jwt = require("jsonwebtoken");
require("dotenv").config();

const authenticate = (req, res, next) => {
        const authHeader = req.headers.authorization;
        if(!authHeader){
            return res.status(401).json({
                message: "Header not found!"
            });
        }
        const token = authHeader.split(" ")[1];
    try{
        const decoded = jwt.verify(token,process.env.JWT_SECRET);
        req.user= decoded;

        return next();
    } catch (error) {
        return res.status(401).json({ message: "Invalid or expired token"});
    }
};

module.exports = authenticate;