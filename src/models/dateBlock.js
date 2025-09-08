const mongoose = require("mongoose");

const dateBlockSchema = new mongoose.Schema(
  {
    date: {
      type: Date,
      required: true,
    },
    block: {
      type: Boolean,
      default: true,
    },
  },
  { timestamps: true }
);

const dateBlock = mongoose.model("dateBlock", dateBlockSchema);

module.exports = dateBlock;
