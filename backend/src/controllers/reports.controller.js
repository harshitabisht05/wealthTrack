const { getProductReport } = require("../services/reports.service");

const getProductReportHandler = async (req, res, next) => {
    try {
        const result = await getProductReport(req.user.id, req.validatedQuery);
        return res.status(200).json({
            success: true,
            message: "Product report generated successfully",
            data: result,
        });
    } catch (err) {
        next(err);
    }
};

module.exports = {
    getProductReport: getProductReportHandler,
};
