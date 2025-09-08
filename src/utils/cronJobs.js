if (!globalThis.crypto) {
  globalThis.crypto = require("node:crypto").webcrypto;
}

const crypto = require("crypto");
const cron = require("node-cron");
const campaign = require("../models/campaign/campaign");
const { status, codeStatus } = require("./enums");
const order = require("../models/order/order");
const { default: axios } = require("axios");
const { generateSalt } = require("./helper");

// 0 = Sunday, 1 = Monday, ..., 6 = Saturday
const weekdayMap = {
  Sunday: 0,
  Monday: 1,
  Tuesday: 2,
  Wednesday: 3,
  Thursday: 4,
  Friday: 5,
  Saturday: 6,
};

// Cron jobs to auto-delete inactive campaign.
cron.schedule("0 0 * * *", async () => {
  try {
    const now = new Date();
    await campaign.deleteMany({
      endDate: { $lt: now },
    });
    await campaign.updateMany(
      { startDate: { $lte: now } },
      { $set: { status: codeStatus[0] } }
    );
    console.log("✅ Cron Job: Campaigns updated successfully");
  } catch (error) {
    console.error("❌ Cron Job Error:", error);
  }
});

// cron.schedule("0 5 * * *", async () => {
// cron.schedule("* * * * *", async () => {
//   try {
//     const today = new Date();
//     const todayDay = today.getDay(); // 0=Sunday, 1=Monday, etc.
//     const salt = generateSalt();
//     // Get all orders with isReTaken=true (recurring), with today's deliveryDay
//     const allRecurringOrders = await order.find({
//       isReTaken: true,
//       cardToken: { $exists: true, $ne: null },
//     });

//     const dueOrders = allRecurringOrders.filter((order) => {
//       return weekdayMap[order.deliveryDay] === todayDay;
//     });
//     console.log(dueOrders, "dueOrders");
//     console.log(allRecurringOrders, "allRecurringOrders");

//     for (const order of dueOrders) {
//       const orderRef = `RECUR-${order._id}-${Date.now()}`;
//       console.log(Math.round(order.total * 100), "order.total");

//       const payload = {
//         merchant: process.env.OTP_MERCHANT_ID,
//         orderRef,
//         customerEmail: order.email || "test@example.com",

//         currency: "HUF",
//         total: Math.round(order.total * 100), // ✅ Fixed amount format
//         token: order.cardToken,
//         salt,
//         sdkVersion: "SimplePayV2.1_Payment_PHP_SDK_2.0.7_190701",
//         url: "http://lahel.appssols.com/",
//       };

//       const jsonString = JSON.stringify(payload);
//       const signature = crypto
//         .createHmac(process.env.SIMPLEPAY_HASH_ALGO, process.env.OTP_SECRET_KEY)
//         .update(jsonString, "utf8")
//         .digest("base64");
//       const isSandbox =
//         process.env.SIMPLEPAY_SANDBOX === true ||
//         process.env.SIMPLEPAY_SANDBOX === "true";

//       const response = await axios.post(
//         isSandbox
//           ? "https://sandbox.simplepay.hu/payment/v2/dorecurring"
//           : "https://secure.simplepay.hu/payment/v2/dorecurring",
//         payload,
//         {
//           headers: {
//             "Content-Type": "application/json",
//             Signature: signature,
//           },
//         }
//       );

//       console.log(
//         `Recurring payment done for order ${order._id}:`,
//         response.data
//       );
//       // Optional: store in "RecurringPayments" collection for history
//       if (response.data.transactionId) {
//         order.recurringTransactionId.push({
//           transactionId: response.data.transactionId,
//           date: today,
//           amount: order.total,
//         });
//         await order.save();
//       }
//     }
//   } catch (err) {
//     console.error("Cron error in recurring charge:", err.message);
//   }
// });
