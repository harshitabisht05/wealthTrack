const Joi = require("joi");

const registerSchema = Joi.object({
    name: Joi.string().trim().pattern(/^[a-zA-Z0-9 ]+$/).min(3).max(30).required().messages({
        'string.pattern.base': 'name must contain only letters, numbers, and spaces!',
        'any.required': 'name is required!'
    }),
    email: Joi.string().email({ tlds : {allow : false}}).required().messages({'any.required' : 'email is required!'}),
    mobile: Joi.string().pattern(/^[0-9]{10}$/).required().messages({'string.pattern.base': 'Mobile number must be 10 digits.','any.required' : 'mobile number is required!'}),
    password: Joi.string().min(8).required().messages({'any.required' : 'password is required!', 'string.min': 'password must be at least 8 characters'}),
});

const loginSchema = Joi.object({
    email: Joi.string().email({ tlds : {allow : false}}).required().messages({'any.required' : 'email is required!'}),
    password: Joi.string().min(8).required().messages({'any.required' : 'password is required!', 'string.min' :'password must be at least 8 characters' }),
});

const forgotPasswordSchema = Joi.object({
    email: Joi.string().email({ tlds: { allow: false } }).required(),
});

const resetPasswordSchema = Joi.object({
    email: Joi.string().email({ tlds: { allow: false } }).required(),
    otp: Joi.string().pattern(/^[0-9]{6}$/).required(),
    newPassword: Joi.string().min(8).required().messages({
        'string.min': 'password must be at least 8 characters',
    }),
    confirmPassword: Joi.string().valid(Joi.ref('newPassword')).required().messages({
        'any.only': 'passwords must match',
    }),
});

// PUT /api/profile — only name and mobile are editable. Unknown keys (email,
// password, id, userId, createdAt, ...) are rejected by Joi's default object rules.
// Character rules match registerSchema; mobile uses the same 10-digit convention.
const updateProfileSchema = Joi.object({
    name: Joi.string().trim().pattern(/^[a-zA-Z0-9 ]+$/).min(2).max(100).messages({
        'string.base': 'name must be text',
        'string.empty': 'name cannot be empty',
        'string.pattern.base': 'name must contain only letters, numbers, and spaces!',
        'string.min': 'name must be at least 2 characters',
        'string.max': 'name cannot exceed 100 characters',
    }),
    mobile: Joi.string().trim().pattern(/^[0-9]{10}$/).messages({
        'string.base': 'Mobile number must be 10 digits.',
        'string.empty': 'mobile cannot be empty',
        'string.pattern.base': 'Mobile number must be 10 digits.',
    }),
}).min(1).messages({
    'object.min': 'Provide at least one of: name, mobile',
    'object.unknown': '{#label} cannot be updated',
});

module.exports = {registerSchema,loginSchema,updateProfileSchema,forgotPasswordSchema,resetPasswordSchema};
