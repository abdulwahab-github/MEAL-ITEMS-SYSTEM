const mongoose = require("mongoose");

const aboutUsSchema = new mongoose.Schema(
  {
    firstname: String,
    lastname: String,
    email: String,
    phonenumber: String,
    message: String,
  },
  { timestamps: true }
);

module.exports = mongoose.model("aboutUs", aboutUsSchema);
