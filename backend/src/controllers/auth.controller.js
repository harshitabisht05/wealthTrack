const {registerUser, loginUser, getUserProfile, updateUserProfile, requestPasswordReset, resetPassword: resetUserPassword} = require("../services/auth.service");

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

const getProfile = async (req, res, next) => {
    try {
        const user = await getUserProfile(req.user.id);
        return res.status(200).json({
            message: "Profile fetched successfully",
            user
        });
    } catch (error) {
        next(error);
    }
};

const updateProfile = async (req, res, next) => {
    try {
        // The user id comes only from the verified JWT, never from the body or URL.
        const user = await updateUserProfile(req.user.id, req.validatedBody);
        return res.status(200).json({
            success: true,
            message: "Profile updated successfully",
            data: { user }
        });
    } catch (error) {
        next(error);
    }
};

const forgotPassword = async (req, res, next) => {
    try {
        const result = await requestPasswordReset(req.validatedBody.email);
        return res.status(200).json(result);
    } catch (error) {
        next(error);
    }
};

const resetPassword = async (req, res, next) => {
    try {
        const result = await resetUserPassword(req.validatedBody);
        return res.status(200).json(result);
    } catch (error) {
        next(error);
    }
};

module.exports = {
    register,
    login,
    getProfile,
    updateProfile
    ,forgotPassword,
    resetPassword
};
