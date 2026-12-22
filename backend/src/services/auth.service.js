const bcrypt = require("bcryptjs");
const { Op } = require("sequelize");
const User = require("../models/users");
const jwt = require('jsonwebtoken');
require('dotenv').config();

const registerUser = async (userData) => {
    const { name, email, mobile, password } = userData;

    const user = await User.findOne({
        where: { email: email }
    });
    if (user) {
        console.log("Email Id already exists!");
        const error = new Error("Email already exists!");
        error.statusCode = 409;
        throw error;
    }
    const hashed_password = await bcrypt.hash(password, 10);

    const newUser = await User.create({ name: name, email: email, mobile: mobile, password: hashed_password });

    return {
        id: newUser.id,
        name: newUser.name,
        email: newUser.email,
        mobile: newUser.mobile,
        createdAt: newUser.createdAt,
        updatedAt: newUser.updatedAt
    };
};

const loginUser = async (email, password) => {
    const expiresIn = '1h';
    const user = await User.findOne({ where: { email } });
    if (!user) {
        const error = new Error("Invalid email or password");
        error.statusCode = 401;
        throw error;
    }

    const isPassword = await bcrypt.compare(password, user.password);
    if (!isPassword) {
        const error = new Error("Invalid email or password");
        error.statusCode = 401;
        throw error;
    }

    const token = jwt.sign({
        id: user.id, email: user.email
    }, process.env.JWT_SECRET, { expiresIn }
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

const getUserProfile = async (userId) => {
    const user = await User.findByPk(userId, {
        attributes: ["id", "name", "email", "mobile", "pan_no", "createdAt", "updatedAt"]
    });
    if (!user) {
        const error = new Error("User not found");
        error.statusCode = 404;
        throw error;
    }
    return user;
};

// Only these columns can ever be changed through PUT /api/profile.
const EDITABLE_PROFILE_FIELDS = ["name", "mobile", "pan_no"];

// The message never echoes the PAN itself.
const panAlreadyRegisteredError = () => {
    const error = new Error("This PAN number is already registered with another account.");
    error.statusCode = 409;
    return error;
};

const updateUserProfile = async (userId, updates) => {
    const user = await User.findByPk(userId);
    if (!user) {
        const error = new Error("User not found");
        error.statusCode = 404;
        throw error;
    }

    const changes = {};
    for (const field of EDITABLE_PROFILE_FIELDS) {
        if (updates[field] !== undefined) changes[field] = updates[field];
    }

    // A PAN belongs to one person, so it can be registered to one account only
    // (users.pan_no also has a UNIQUE index). Re-saving your own PAN is fine.
    if (changes.pan_no) {
        const panOwner = await User.findOne({
            where: { pan_no: changes.pan_no, id: { [Op.ne]: userId } },
            attributes: ["id"],
        });
        if (panOwner) throw panAlreadyRegisteredError();
    }

    // `fields` is a second guard: Sequelize writes only these columns, even if
    // something else ever ended up in `changes`.
    try {
        await user.update(changes, { fields: EDITABLE_PROFILE_FIELDS });
    } catch (err) {
        // Two accounts saving the same PAN at the same moment: the UNIQUE index
        // catches the one the check above could not see.
        if (err.name === "SequelizeUniqueConstraintError") throw panAlreadyRegisteredError();
        throw err;
    }

    // Same safe attribute list as GET /profile — never the password hash.
    return getUserProfile(userId);
};

module.exports = {
    registerUser,
    loginUser,
    getUserProfile,
    updateUserProfile
};