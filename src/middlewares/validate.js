const { sendResponse } = require("../utils/helper");

module.exports.validate = (schema) => {
  return (req, res, next) => {
    const { error } = schema.validate(req.body, { abortEarly: true });
    if (error) {
       return   res.status(500).send(sendResponse(false, null,error.details[0].message));
      
       
    }
    next();
  };
};
