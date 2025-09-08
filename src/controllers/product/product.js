const product = require("../../models/product/product");
const { sendResponse, paginateData } = require("../../utils/helper");

module.exports.addProduct = async (req, res) => {
  const userId = req.user._id;
  try {
    const createProduct = new product(req.body);
    await createProduct.save();
    res.send(sendResponse(true, createProduct, "Added Successfully!"));
  } catch (error) {
    console.log(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};

module.exports.getProduct = async (req, res) => {
  const { page = 1, limit = 10, filter } = req.query;
  try {
    let query = { qty: { $gt: 0 }, addOnProducts: false };
    if (filter && filter !== "") {
      const splitFilter = filter.split(",");

      if (Array.isArray(splitFilter) && splitFilter?.length > 0) {
        const regexArray = splitFilter?.map((item) => new RegExp(item, "i")); // case-insensitive
        query["features"] = { $in: regexArray };
      }
    }
    const data = await paginateData(product, page, limit, query);

    res.send(data);
  } catch (error) {
    console.log(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};
module.exports.getProductById = async (req, res) => {
  const { id } = req.params;
  try {
    const findPro = await product.findById(id);
    if (!findPro)
      return res
        .status(400)
        .send(sendResponse(false, null, "Product not found!"));
    res.send(findPro);
  } catch (error) {
    console.log(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};

module.exports.getAddOnProduct = async (req, res) => {
  const { page = 1, limit = 10  } = req.query;
  try {
    let query = { qty: { $gt: 0 }, addOnProducts: true };

    const data = await paginateData(product, page, limit, query);

    res.send(data);
  } catch (error) {
    console.log(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};

module.exports.getAddOnProductRandom = async (req, res) => {
  const { limit = 3 } = req.query;
  try {
    const size = parseInt(limit, 10); // Convert to number
    const data = await product.aggregate([
      {
        $match: { qty: { $gt: 0 }, addOnProducts: true },
      },
      {
        $sample: { size: size },
      },
    ]);
    res.send({
      data,
    });
  } catch (error) {
    console.log(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};


