const mongoose = require("mongoose");

const geoSchema = new mongoose.Schema(
  {
    data: {
      type: Object,
      required: true,
    },
  },
  { timestamps: true }
);

const geoModel = mongoose.model("geo", geoSchema);

module.exports = geoModel;
