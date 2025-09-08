const mongoose = require("mongoose");

const cartSchema = new mongoose.Schema(
  {
    user: { type: mongoose.Schema.ObjectId, ref: "Auth" },
    product: { type: mongoose.Schema.ObjectId, ref: "Product" },
    qty: Number,
    price: Number,
    discount:Number
  },
  { timestamps: true }
);

module.exports = mongoose.model("Cart", cartSchema);
