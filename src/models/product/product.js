const mongoose = require("mongoose");
const { features } = require("../../utils/enums");

const productSchema = new mongoose.Schema(
  {
    order: Number,
    image: {
      type: String,
      default:
        "https://media.istockphoto.com/id/1136188210/photo/food-apple-fruit-banana-basket-fruit.jpg?s=1024x1024&w=is&k=20&c=wIczhANU68JGpf7Vqw3oxvhZNAxLltIf4pDEheuXNXA=",
    },
    name: String,
    fullName: String,
    price: Number,
    description: String,
    qty: Number,
    nutritionInfo: {
      kcal: Number,
      protein: Number,
      crabs: Number,
      fat: Number,
    },
    features: {
      type: Array,
      enums: [...features],
    },
    weigth: String,
    shelfLife: String,
    preParation: String,
    ingredients: String,
    nutritionValues: [
      {
        value: String,
        per100g: String,
        total: String,
      },
    ],
    addOnProducts:{
      type:Boolean,
      default:false
    }
  },
  { timestamps: true }
);

module.exports = mongoose.model("Product", productSchema);
