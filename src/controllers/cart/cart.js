const cart = require("../../models/cart/cart");
const { sendResponse } = require("../../utils/helper");

module.exports.addToCart = async (req, res) => {
  const user = req.user._id;
  try {
    const crateCreate = new cart({
      user,
      ...req.body,
    });
    await crateCreate.save();
    res.status(200).send(sendResponse(true, crateCreate));
  } catch (error) {
    console.log(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};
module.exports.getCart = async (req, res) => {
  const user = req.user._id;

  try {
    const myCart = await cart
      .find({ user })
      .populate("product", "name image description")
      .sort({ createdAt: -1 });

    res.status(200).send(sendResponse(true, myCart));
  } catch (error) {
    console.log(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};
module.exports.totalCarts = async (req, res) => {
  const user = req.user._id;

  try {
    const countCarts = await cart.countDocuments({ user });

    res.send(countCarts);
  } catch (error) {
    console.log(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};
module.exports.myCartItem = async(req,res)=>{
  const user = req.user._id;

    try {
    const myCartProd = await cart.find({ user },"product");
    res.send(myCartProd);
      
    } catch (error) {
      console.log(error);
      res.status(500).send(sendResponse(false, null, error?.message));
    }
}
