const express = require("express");
const router = express.Router();
const axios = require("axios");
const crypto = require("crypto");
const {
  sendResponse,
  generateSalt,
  sucessEmailSender,
  failedEmailSender,
  transporter,
} = require("../../utils/helper");
const order = require("../../models/order/order");
const { status, payMethodTypes } = require("../../utils/enums");

const config = {
  merchant: process.env.OTP_MERCHANT_ID,
  secretKey: process.env.OTP_SECRET_KEY,
  sandboxUrl: "https://sandbox.simplepay.hu/payment/v2/start",
  liveUrl: "https://secure.simplepay.hu/payment/v2/start",
  hashAlgo: process.env.SIMPLEPAY_HASH_ALGO,
  useSandbox: process.env.SIMPLEPAY_SANDBOX,
};

function flatten(obj) {
  const result = [];
  function recurse(o) {
    if (typeof o !== "object" || o === null) {
      result.push(String(o));
    } else if (Array.isArray(o)) {
      o.forEach(recurse);
    } else {
      Object.keys(o).forEach((key) => recurse(o[key]));
    }
  }
  recurse(obj);
  return result;
}

function generateIpnSignature(data, ipnKey) {
  const cloned = { ...data };
  delete cloned.signature;

  const orderedKeys = [
    "salt",
    "orderRef",
    "method",
    "merchant",
    "finishDate",
    "paymentDate",
    "transactionId",
    "status",
  ];

  const values = orderedKeys.map((k) => cloned[k] ?? "");
  const toSign = values.join("|") + "|" + ipnKey;

  console.log("String to sign:", toSign);

  // Change to SHA384 and Base64 output to match SimplePay's IPN signature format
  return crypto
    .createHmac("sha384", ipnKey)
    .update(toSign, "utf8")
    .digest("base64");
}

router.post("/", async (req, res) => {
  const { orderId } = req.body;
  try {
    const findOrder = await order.findById(orderId);
    if (!findOrder) {
      return res.status(404).send(sendResponse(false, null, "Order not found"));
    }

    const salt = generateSalt();

    const paymentData = {
      merchant: config.merchant,
      orderRef: orderId,
      customerEmail: findOrder.email || "test@example.com",
      currency: "HUF",
      total: Math.round(findOrder.total), // ✅ Fixed amount format
      methods: ["CARD"],
      invoice: {
        name: findOrder.name,
        country: "HU",
        city: "Budapest",
        zip: findOrder.postalCode,
        address: findOrder.home,
      },
      twoStep: findOrder?.isReTaken, // Always true for tokenization / recurring
      salt,
      sdkVersion:
        "SimplePayV2.1_Payment_PHP_SDK_2.0.7_190701:dd236896400d7463677a82a47f53e36e",
      url: `${process.env.FRONT_BASE_URL}/status-redirect?orderId=${orderId}`,
    };

    // if (findOrder?.isReTaken) {
    //   paymentData.recurring = {
    //     times: 1, // total number of recurring payments expected
    //     until: "2050-12-31T23:59:59+02:00",
    //     maxAmount: Math.round(findOrder.total * 100), // ✅ Fixed amount format
    //   };
    // }
    const jsonString = JSON.stringify(paymentData);

    const signature = crypto
      .createHmac(config.hashAlgo, config.secretKey)
      .update(jsonString, "utf8")
      .digest("base64");
    const isSandbox =
      config.useSandbox === true || config.useSandbox === "true";
    console.log(isSandbox ? config.sandboxUrl : config.liveUrl);

    const response = await axios.post(
      isSandbox ? config.sandboxUrl : config.liveUrl,
      paymentData,
      {
        headers: {
          "Content-Type": "application/json",
          Signature: signature,
        },
      }
    );

    // Save transactionId and token if received
    if (response.data.transactionId)
      findOrder.transactionId = response.data.transactionId;
    if (response.data.tokens?.length > 0)
      findOrder.cardToken = response.data.tokens[0];

    await findOrder.save();

    res.status(200).send(sendResponse(true, response.data));
  } catch (error) {
    console.error(
      "Error in payment start:",
      error.response?.data || error.message
    );
    res.status(500).send(sendResponse(false, null, error?.message));
  }
});
router.post("/simplepay-ipn", express.json(), async (req, res) => {
  try {
    // 1. Get the raw body and signature from request
    const receivedSignature = req.headers["signature"];
    const ipnKey = process.env.OTP_SECRET_KEY;

    // 2. Create response object with all original fields plus receiveDate
    const responseData = {
      ...req.body, // Include all original fields
      receiveDate: new Date().toISOString(), // Add current timestamp
    };

    // 3. Stringify the response without any formatting
    const responseBody = JSON.stringify(responseData);

    // 4. Calculate signature for the response
    const responseSignature = crypto
      .createHmac("sha384", ipnKey)
      .update(responseBody)
      .digest("base64");

    // 5. Verify incoming signature (optional but recommended)
    const rawBody = JSON.stringify(req.body);
    const expectedSignature = crypto
      .createHmac("sha384", ipnKey)
      .update(rawBody)
      .digest("base64");

      const finalSuccessStatuses = ["FINISHED", "AUTHORISED"];

      const { orderRef, transactionId, status } = req.body;
      console.log(req.body,"reqbody");
      
      // Fire-and-forget DB update
     const findOrder = await order.findByIdAndUpdate(orderRef, {
          transactionId,
          status,
          updatedAt: new Date(),
        }).populate("items.product");
        if (finalSuccessStatuses.includes(status)) {
        await sucessEmailSender(findOrder);
      }  

    // 6. Send response with correct format
    res.writeHead(200, {
      "Content-Type": "application/json",
      Signature: responseSignature,
      Connection: "close",
    });
    res.end(responseBody);
  } catch (error) {
    console.error("IPN processing error:", error);
    res.status(500).end();
  }
});

router.post("/start-recurring", async (req, res) => {
  const { orderId, amount, startDate } = req.body;

  try {
    const findOrder = await order.findById(orderId);
    if (!findOrder) {
      return res.status(404).send(sendResponse(false, null, "Order not found"));
    }
    if (!findOrder.cardToken) {
      return res
        .status(400)
        .send(sendResponse(false, null, "No saved card token for recurring"));
    }

    const salt = generateSalt();

    const paymentData = {
      merchant: config.merchant,
      orderRef: orderId,
      currency: "HUF",
      total: findOrder.total,
      token: findOrder.cardToken,
      recurring: {
        frequency: "WEEKLY",
        interval: 1,
        start: findOrder?.deliveryDate?.split["T"][0],
      },
      salt,
      sdkVersion:
        "SimplePayV2.1_Payment_PHP_SDK_2.0.7_190701:dd236896400d7463677a82a47f53e36e",
      url: process.env.FRONT_BASE_URL,
    };

    const jsonString = JSON.stringify(paymentData);

    const signature = crypto
      .createHmac(config.hashAlgo, config.secretKey)
      .update(jsonString, "utf8")
      .digest("base64");

    const response = await axios.post(
      config.useSandbox === "true" || config.useSandbox === true
        ? config.sandboxUrl
        : config.liveUrl,
      paymentData,
      {
        headers: {
          "Content-Type": "application/json",
          Signature: signature,
        },
      }
    );

    if (response.data.transactionId) {
      findOrder.transactionId = response.data.transactionId;
      await findOrder.save();
    }

    res.status(200).send(sendResponse(true, response.data));
  } catch (error) {
    console.error(
      "Error in starting recurring payment:",
      error.response?.data || error.message
    );
    res.status(500).send(sendResponse(false, null, error?.message));
  }
});

router.get("/check-payment/:orderId", async (req, res) => {
  const { orderId } = req.params;
  const { maxRetry } = req.query;
  try {
    const findOrder = await order.findById(orderId).populate("items.product");
    if (findOrder?.transactionId) {
      const salt = generateSalt();

      const requestData = {
        merchant: config.merchant,
        transactionIds: [findOrder?.transactionId],
        salt,
        sdkVersion:
          "SimplePayV2.1_Payment_PHP_SDK_2.0.7_190701:dd236896400d7463677a82a47f53e36e",
      };

      const jsonString = JSON.stringify(requestData);
      const signature = crypto
        .createHmac(config.hashAlgo, config.secretKey)
        .update(jsonString, "utf8")
        .digest("base64");

      const isSandbox =
        config.useSandbox === true || config.useSandbox === "true";

      const url = isSandbox
        ? "https://sandbox.simplepay.hu/payment/v2/query"
        : "https://secure.simplepay.hu/payment/v2/query";

      const response = await axios.post(url, requestData, {
        headers: {
          "Content-Type": "application/json",
          Signature: signature,
        },
      });

      const result = response.data?.transactions?.[0] || null;

      if (!result) {
        return res
          .status(404)
          .send(sendResponse(false, null, "No transaction found"));
      }

      const finalSuccessStatuses = ["FINISHED", "AUTHORISED"];
      const finalFailureStatuses = [
        "FAILED",
        "CANCELLED",
        "NOTAUTHORISED",
        "FRAUD",
        "REVERSED",
        "TIMEOUT",
      ];
      const temporaryStatuses = ["INIT", "INPAYMENT", "INFRAUD"];

      if (finalSuccessStatuses.includes(result?.status)) {
         
        res.status(200).send({
          payment: true,
          paymentStatus: result.status,
          result,
          payMethod: findOrder?.payMethod,

          amount: findOrder?.total,
        });
      } else if (finalFailureStatuses.includes(result?.status)) {
        if (maxRetry == 5) {
          await failedEmailSender(findOrder);
          // await findOrder.deleteOne();
        }
        res.status(200).send({
          payment: false,
          paymentStatus: result.status,
          result,
        });
      } else if (temporaryStatuses.includes(result?.status)) {
        // Don't delete or send emails, just notify frontend to retry later
        res.status(200).send({
          payment: false,
          retryLater: true,
          paymentStatus: result.status,
          result,
        });
      } else {
        // Unknown or new status
        res.status(200).send({
          payment: false,
          unknownStatus: true,
          paymentStatus: result.status,
          result,
        });
      }
    } else {
      res.status(200).send({
        payment: true,
        payMethod: findOrder?.payMethod,
        paymentStatus: "FINISHED",
        amount: findOrder?.total,
      });
      
    }
  } catch (error) {
    console.error(
      "Error checking payment status:",
      error.response?.data || error.message
    );
    res.status(500).send(sendResponse(false, null, error.message));
  }
});

router.post("/email", async (req, res) => {
  try {
    const userMailOptions = {
      from: process.env.SMTP_EMAIL,
      to: "wahabbrandrevam@gmail.com",
      subject: "Rendelésed megerősítése - Prepit",
      text: "Hello",
    };
    try {
      await transporter.sendMail(userMailOptions);
      console.log("Emails sent successfully");
      res.send("ok");
    } catch (error) {
      console.error("Error sending emails:", error);
      res.send("fail");
    }
  } catch (error) {
    console.log(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
});

module.exports = router;
