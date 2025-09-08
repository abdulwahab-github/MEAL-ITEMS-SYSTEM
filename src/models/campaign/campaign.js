const mongoose = require("mongoose");
const { status, campaignType, codeStatus } = require("../../utils/enums");

const campaignSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
    },
    discount: {
      type: Number,  // always come as a number from divided by 100
      required: true,
    },
    description: {
      type: String,
      required: true,
    },
    redemCode: String,
    startDate: {
      type: Date,
      required: true,
    },
    endDate: {
      type: Date,
      required: true,
    },
    status: {
      type: String,
      enum: [...codeStatus],
      default: codeStatus[1],
    },
    redemBy: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: "Auth",
      },
    ],
    type:{
      type:String,
      enums:[...campaignType],
      default:campaignType[0]
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Campaign", campaignSchema);
