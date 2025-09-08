const express = require("express");
const { verifyToken } = require("../../middlewares/jwtToken");
const { aboutUs } = require("../../controllers/aboutus/aboutus");
const { aboutUsValidation } = require("../../utils/validationSchema");
const { validate } = require("../../middlewares/validate");
const router = express.Router();

router.post("/",  validate(aboutUsValidation), aboutUs);

module.exports = router;
