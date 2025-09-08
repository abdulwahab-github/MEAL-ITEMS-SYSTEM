const mongoose = require("mongoose");
const { authRoles } = require("../../utils/enums");

const authSchema = new mongoose.Schema(
  {
    email: String,
    firstName: String,
    lastName: String,
    password: String,
    role: { type: String, default: authRoles[0], enums: [...authRoles] },
    isVerify: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Auth", authSchema);
