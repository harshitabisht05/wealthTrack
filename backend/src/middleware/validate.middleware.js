const validate = (schema, source = "body") => (req, res, next) => {
    const { error, value } = schema.validate(req[source], { abortEarly: false });

    if (error) {
        return res.status(400).json({
            message: "Validation failed",
            errors: error.details.map((detail) => detail.message),
        });
    }

    if (source === "query") {
        req.validatedQuery = value;
    } else if (source === "params") {
        req.validatedParams = value;
    } else if (source === "body") {
        req.validatedBody = value;
    }

    next();
};

module.exports = validate;
