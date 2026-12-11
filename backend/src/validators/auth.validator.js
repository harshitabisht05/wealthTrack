const Joi = require("joi");

const registerSchema = Joi.object({
    name: Joi.string().alphanum().min(3).max(30).required().message({'any.required' : 'name is required!'}),
    email: Joi.string().email({ tlds : {allow : false}}).required().message({'any.required' : 'email is required!'}),
    mobile: Joi.string().pattern(/^[0-9]{10}$/).required().messages({'string.pattern.base': 'Mobile number must be between 10 digits.','any.required' : 'mobile number is required!'}),
    password: Joi.string().string().min(8).required().message({'any.required' : 'password is required!'}),
});

const loginSchema = Joi.object({
    email: Joi.string().email({ tlds : {allow : false}}).required().message({'any.required' : 'email is required!'}),
    password: Joi.string().string().min(8).required().message({'any.required' : 'password is required!', 'string.min' :'password must be at least 6 charcters' }),
});

module.exports = {registerSchema,loginSchema};