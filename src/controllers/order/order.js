const mongoose = require("mongoose");
const {
  sendResponse,
  sucessEmailSender,
  paginateData,
} = require("../../utils/helper");
const order = require("../../models/order/order");
const product = require("../../models/product/product");
const cart = require("../../models/cart/cart");
const { payMethodTypes, status } = require("../../utils/enums");
const dateBlock = require("../../models/dateBlock");

module.exports.placeOrder = async (req, res) => {
  const { items, cartIds, payMethod } = req.body;
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const itemsArr = Array.isArray(items) ? items : [items];
    let confirmStatus = status[0];
    if (payMethod == payMethodTypes[1]) {
      confirmStatus = status[1];
    }

    const newOrder = new order({ ...req.body, status: confirmStatus });
    const savedOrder = await newOrder.save({ session });

    const stockUpdatePromises = itemsArr.map((itemPro) =>
      product.findByIdAndUpdate(
        itemPro.product,
        { $inc: { qty: -itemPro.qty } },
        { session }
      )
    );

    const cartCleanupPromises = cartIds.map((cartId) =>
      cart.findByIdAndDelete(cartId, { session })
    );

    await Promise.all([...stockUpdatePromises, ...cartCleanupPromises]);

    await session.commitTransaction();

    const findOrder = await order
      .findById(savedOrder._id)
      .populate("items.product");
    if (payMethod == payMethodTypes[1]) {
      await sucessEmailSender(findOrder);
    }

    res.send(
      sendResponse(
        true,
        savedOrder,
        "Order Placed & Invoice Created Successfully!"
      )
    );
  } catch (error) {
    await session.abortTransaction();
    console.error("Order Placement Error:", {
      message: error?.message || "No error.message",
      responseData: error?.response?.data || "No response.data",
      status: error?.response?.status || "No status",
      fullError: error,
    });
    res
      .status(500)
      .send(sendResponse(false, null, "Order Failed: " + error?.message));
  } finally {
    session.endSession();
  }
};


module.exports.blockDate = async (req, res) => {
  const { date, block } = req.body;

  try {
    const blockDate = new Date(date);

    const existingDate = await dateBlock.findOne({ date: blockDate });

    let result;

    if (existingDate) {
      // Update if date already exists
      existingDate.block = block;
      await existingDate.save();
      result = existingDate;
    } else {
      // Create if date does not exist
      const newDate = new dateBlock({ date: blockDate, block });
      await newDate.save();
      result = newDate;
    }

    res.send(sendResponse(true, result, "Date saved successfully"));
  } catch (error) {
    console.log(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};


module.exports.getBlockDate = async (req, res) => {
  try {
    const blockDates = await dateBlock.find();
    res.send(sendResponse(true, blockDates));
  } catch (error) {
    console.log(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};  
module.exports.adminBlockDate = async (req, res) => {
  const {page,limit} = req.query;
  try {
    const blockDates = await paginateData(dateBlock, page, limit, {}, "", [], true);

    res.send(sendResponse(true, blockDates));
  } catch (error) {
    console.log(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};  

module.exports.deleteBlockDate = async (req, res) => {
  const  _id  = req.params.id;
  try {
    const findDate = await dateBlock.findById(_id);
    if (!findDate) {
      return res
        .status(400)
        .send(sendResponse(false, null, "Date not blocked"));
    }
    await findDate.deleteOne();
    res.send(sendResponse(true, findDate, "Date unblocked successfully"));
  } catch (error) {
    console.log(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};

