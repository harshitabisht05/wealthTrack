const {registerUser, loginUser} = require("../services/auth.service");

const register = async (req, res, next) => {
    try {
        const user = await registerUser(req.body);
        return res.status(201).json({
            message: "User Registered!",
            user
        });
    } catch (error) {
        next(error);
    }
};


const login = async (req, res, next) => {
    try {
        const { email, password } = req.body;
        const {user, token, expiresIn} = await loginUser(email,password);
        
        return res.status(200).json({
            message: "Logged IN!",
            user,
            token,
            expiresIn
        });
    } catch (error) {
        next(error);
    }
};

module.exports = {
    register,
    login
};