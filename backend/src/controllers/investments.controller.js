const {
    createInvestment,
    getUserInvestments,
    getUserInvestmentById,
    updateUserInvestment,
    deleteUserInvestment,
} = require("../services/investments.service");

const addInvestment = async (req, res, next) => {
    try {
        const result = await createInvestment(req.user.id, req.body);
        return res.status(201).json({
            success: true,
            message: "Investment created!!",
            data: result
        });
    } catch (err) {
        // Missing/invalid PAN: 422 in this endpoint's {success, message} format, with
        // a stable code the frontend uses to offer "Add PAN" instead of parsing text.
        if (err.code === "PAN_REQUIRED") {
            return res.status(err.statusCode).json({
                success: false,
                code: err.code,
                message: err.message
            });
        }
        next(err);
    }
};

const getInvestments = async (req, res, next) => {
    try {
        const result = await getUserInvestments(req.user.id, req.validatedQuery);
        return res.status(200).json({
            success: true,
            message: "Investments fetched successfully",
            data: result
        });
    } catch (err) {
        next(err);
    }
};

const getInvestmentById = async (req, res, next) => {
    try {
        const result = await getUserInvestmentById(req.user.id, req.validatedParams.id);
        return res.status(200).json({
            success: true,
            message: "Investment fetched successfully",
            data: result
        });
    } catch (err) {
        next(err);
    }
};

const updateInvestment = async (req, res, next) => {
    try {
        const result = await updateUserInvestment(req.user.id, req.validatedParams.id, req.body);
        return res.status(200).json({
            success: true,
            message: "Investment updated successfully",
            data: result
        });
    } catch (err) {
        next(err);
    }
};

const deleteInvestment = async (req, res, next) => {
    try {
        await deleteUserInvestment(req.user.id, req.validatedParams.id);
        return res.status(200).json({
            success: true,
            message: "Investment deleted successfully"
        });
    } catch (err) {
        next(err);
    }
};

module.exports = {
    addInvestment,
    getInvestments,
    getInvestmentById,
    updateInvestment,
    deleteInvestment,
};