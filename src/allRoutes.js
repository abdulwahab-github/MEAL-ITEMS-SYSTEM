const express = require("express");
const router = express.Router();
const authRoutes = require("./routes/auth/auth");
const productRoutes = require("./routes/product/product")
const orderRoutes = require("./routes/order/order")
const aboutRoutes = require("./routes/aboutus/aboutus")
const cartRoutes = require("./routes/cart/cart")
const campaignRoutes = require("./routes/campaign/campaign")
const paymentRoutes = require("./routes/payment/payment")
const chatRoutes = require("./routes/chat/chat");
const uploadRoutes = require("./routes/upload/upload");

router.use("/auth", authRoutes);
router.use("/product", productRoutes);
router.use("/order", orderRoutes);
router.use("/about", aboutRoutes);
router.use("/cart", cartRoutes);
router.use("/campaign", campaignRoutes);
router.use("/payment", paymentRoutes);
router.use("/upload", uploadRoutes);

module.exports = router;
