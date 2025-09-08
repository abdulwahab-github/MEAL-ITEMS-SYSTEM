const express = require("express");
const {
  register,
  CodeSend,
  validateCode,
  resendCode,
  login,
  forgotPassword,
  resetPassword,
} = require("../../controllers/auth/auth");
const { validate } = require("../../middlewares/validate");
const { registerValidation } = require("../../utils/validationSchema");
const router = express.Router();

router.post("/register", validate(registerValidation), register);
// router.post("/code-send", CodeSend);
router.post("/validate-code", validateCode);
router.post("/resend-code", resendCode);
router.post("/login", login);
router.post("/forgot-password", forgotPassword);
router.post("/reset-password", resetPassword);

module.exports = router;
