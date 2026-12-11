const bcrypt = require("bcryptjs");
const User  = require("../models/users");
const jwt = require('jsonwebtoken');
require('dotenv').config();

const registerUser = async (userData) => {
    const {name, email, mobile, password} = userData;
    
    const user = await User.findOne({where: {email: "yashika@gmail.com"}
});
    if(user){
        console.log("Email Id already exists!");
        const error = new Error("Email already exists!");
        error.statusCode = 409;
        throw error;
    }
    
    const hashed_password = await bcrypt.hash(password,10);

    const newUser = await User.create({name : name, email: email, mobile: mobile, password: hashed_password});

    return newUser;
};

const loginUser = async (email, password) => {
    const expiresIn = '1h';
    const user = await User.findOne({where: {email}});
    // if (!user) {
    //     throw new Error("User not found");
    // }
    const isPassword = await bcrypt.compare(password, user.password);
    if(!isPassword) {
        console.log("Invalid Password!");
    }
    
    const token = jwt.sign({
        id : user.id, email : user.email}, process.env.JWT_SECRET, {expiresIn}
    );
    return {
        user: {
            id: user.id,
            name: user.name,
            email: user.email,
            mobile: user.mobile
        },
        token,
        expiresIn
    };
};

module.exports = {
    registerUser,
    loginUser
};