const express = require("express");
const { register, login, getProfile, updateProfile } = require("../controllers/auth.controller");
const authMiddleware = require("../middleware/auth.middleware");
const products = require("../controllers/product.controller");
const { getPortfolio } = require("../controllers/portfolio.controller");
const { getDashboard } = require("../controllers/dashboard.controller");
const validate = require("../middleware/validate.middleware");
const { registerSchema, loginSchema, updateProfileSchema, forgotPasswordSchema, resetPasswordSchema } = require("../validators/auth.validator");
const { getProductReport } = require("../controllers/reports.controller");
const { productReportQuerySchema } = require("../validators/reports.validator");
const {
    addInvestment,
    getInvestments,
    getInvestmentById,
    updateInvestment,
    deleteInvestment,
} = require("../controllers/investments.controller");
const {
    investmentsSchema,
    getInvestmentsQuerySchema,
    investmentIdParamSchema,
    updateInvestmentSchema,
} = require("../validators/investments.validator");
const { addTransaction, getTransactions } = require("../controllers/transactions.controller");
const {
    createTransactionSchema,
    getTransactionsQuerySchema,
} = require("../validators/transaction.validator");

const router = express.Router();

router.post("/register", validate(registerSchema), register);
router.post("/login", validate(loginSchema), login);
router.post("/forgot-password", validate(forgotPasswordSchema), require("../controllers/auth.controller").forgotPassword);
router.post("/reset-password", validate(resetPasswordSchema), require("../controllers/auth.controller").resetPassword);

router.get("/profile", authMiddleware, getProfile);
router.put("/profile", authMiddleware, validate(updateProfileSchema), updateProfile);

router.get("/products", products);
router.get("/portfolio", authMiddleware, getPortfolio);
router.get("/dashboard", authMiddleware, getDashboard);

router.post("/investments", authMiddleware, validate(investmentsSchema), addInvestment);
router.get("/investments", authMiddleware, validate(getInvestmentsQuerySchema, "query"), getInvestments);
router.get("/investments/:id", authMiddleware, validate(investmentIdParamSchema, "params"), getInvestmentById);
router.put("/investments/:id", authMiddleware, validate(investmentIdParamSchema, "params"), validate(updateInvestmentSchema), updateInvestment);
router.delete("/investments/:id", authMiddleware, validate(investmentIdParamSchema, "params"), deleteInvestment);

router.post("/transactions", authMiddleware, validate(createTransactionSchema), addTransaction);
router.get("/transactions", authMiddleware, validate(getTransactionsQuerySchema, "query"), getTransactions);

// Product-wise report. /reports/product-summary is the path named in the project guide.
router.get(["/reports/products", "/reports/product-summary"], authMiddleware, validate(productReportQuerySchema, "query"), getProductReport);

module.exports = router;
