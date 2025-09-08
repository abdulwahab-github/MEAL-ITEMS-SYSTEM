const express = require("express");
const { verifyToken } = require("../../middlewares/jwtToken");
const { addToCart, getCart, totalCarts, myCartItem } = require("../../controllers/cart/cart");
const { addToCartValidation } = require("../../utils/validationSchema");
const { validate } = require("../../middlewares/validate");
const router = express.Router();



router.post("/", validate(addToCartValidation),  verifyToken,addToCart)
router.get("/",  verifyToken,getCart)
router.get("/total-carts",  verifyToken,totalCarts)
router.get("/my-cart-item",  verifyToken,myCartItem)




module.exports = router
