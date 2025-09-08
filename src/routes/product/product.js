const express = require("express");
const { verifyToken } = require("../../middlewares/jwtToken");
const { addProduct, getProduct, getProductById, getProductByAgg, getAddOnProduct, getAddOnProductRandom } = require("../../controllers/product/product");
const router = express.Router();

router.post("/", verifyToken, addProduct);
router.get("/",  getProduct);
router.get("/add-on-products",  getAddOnProduct);
router.get("/add-on-products-random",  getAddOnProductRandom);
router.get("/:id",  getProductById);





module.exports = router;
