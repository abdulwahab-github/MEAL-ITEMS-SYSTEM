const mongoose = require("mongoose");
const {
  deliveryHours,
  days,
  payMethodTypes,
  mealboxes,
  status,
} = require("../../utils/enums");

const orderSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.ObjectId, ref: "Auth" },
    name: String,

    email: String,
    phonenumber: String,
    home: String,
    floorNo: String,
    postalCode: Number,
    items: [
      {
        product: { type: mongoose.Schema.ObjectId, ref: "Product" },
        mealType: { type: String, enums: [...mealboxes] },
        qty: Number,
        price: Number,
      },
    ],
    deliveryDay: { type: String },
    deliveryDate: { type: Date },
    note: String,
    instructions: String,
    payMethod: { type: String, enums: [...payMethodTypes] },
    deliveryHours: {
      type: String,
      enums: [...deliveryHours],
    },
    totalDiscount: Number,
    total: Number,
    isReTaken: { type: Boolean, default: false },
    transactionId: String,
    campaignId: { type: mongoose.Schema.ObjectId, ref: "Campaign" },
    cardToken: String,
    
    recurringTransactionId: [
      {
        transactionId: String,
        date: Date,
        amount: Number,
      },
    ],
    invoice: String,

    status: {
      type: String,
      enums: [...status],
      default: status[0],
    },
    emailSent: { type: Boolean, default: false },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Order", orderSchema);
