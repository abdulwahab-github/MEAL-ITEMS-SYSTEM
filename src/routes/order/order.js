const express = require("express");
const { verifyToken } = require("../../middlewares/jwtToken");
const { placeOrder, blockDate, getBlockDate, deleteBlockDate, adminBlockDate } = require("../../controllers/order/order");
const { validate } = require("../../middlewares/validate");
const { orderValidation } = require("../../utils/validationSchema");
const router = express.Router();

router.post("/",  validate(orderValidation), placeOrder );
router.post("/block-date",  blockDate );
router.get("/admin-block-date",  adminBlockDate );
router.get("/block-date",  getBlockDate );
router.delete("/block-date/:id",  deleteBlockDate );

module.exports = router;

