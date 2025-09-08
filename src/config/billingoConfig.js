const { default: axios } = require("axios");

module.exports.billingo = axios.create({
  baseURL: "https://api.billingo.hu/v3/",
  headers: {
    "X-API-KEY": process.env.BILLINGO_API_KEY, // ✅ correct header
    "Content-Type": "application/json",
  },
});