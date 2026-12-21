const { createTransaction, getUserTransactions } = require("../services/transactions.service");

const addTransaction = async (req, res, next) => {
    try {
        // user id comes only from the verified JWT; the body schema rejects user_id.
        const result = await createTransaction(req.user.id, req.validatedBody);
        return res.status(201).json({
            success: true,
            message: "Transaction recorded successfully",
            data: result,
        });
    } catch (err) {
        next(err);
    }
};

const getTransactions = async (req, res, next) => {
    try {
        const result = await getUserTransactions(req.user.id, req.validatedQuery);
        return res.status(200).json({
            success: true,
            message: "Transactions fetched successfully",
            data: result,
        });
    } catch (err) {
        next(err);
    }
};

module.exports = {
    addTransaction,
    getTransactions,
};
