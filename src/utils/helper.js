const nodemailer = require("nodemailer");
const crypto = require("crypto");
const { billingo } = require("../config/billingoConfig");
const campaign = require("../models/campaign/campaign");
const { status, payMethodTypes } = require("./enums");

const ResponseObj = {
  status: null,
  data: null,
  message: "",
  error: "",
};
module.exports.sendResponse = (status, data, message, error) => {
  ResponseObj.status = status;
  ResponseObj.data = data;
  ResponseObj.message = message;
  ResponseObj.error = error;
  return ResponseObj;
};

module.exports.transporter = nodemailer.createTransport({
  host: "smtp.gmail.com",
  port: 587,
  secure: false, // true for port 587, false for other ports
  auth: {
    user: process.env.SMTP_EMAIL,
    pass: process.env.SMTP_PASS,
  },
});

module.exports.generateRandomPassword = (length = 8) => {
  const chars =
    "abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%^&*()_+[]{}<>?";
  let password = "";
  for (let i = 0; i < length; i++) {
    password += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return password;
};

module.exports.paginateData = async (
  model,
  page = 1,
  limit = 10,
  query = {},
  fields = null,
  populateOptions = [],
  noSort = false
) => {
  try {
    const skip = (page - 1) * limit;
    let sortquery = { order: 1 }; // Default sort by createdAt and _id in descending order, and order in ascending order
    if (noSort) sortquery = {};

    // Start the query with the provided model and query
    let queryBuilder = model
      .find(query)
      .select(fields)
      .sort(sortquery)
      .skip(skip)
      .limit(limit);
    // populateOptions should look like this:
    // const populateOptions = [
    //   {
    //     path: 'category',  // Reference field
    //     select: 'name description' // Only select the mentioned feilds from path model
    //   }
    // ];

    // Apply population if populateOptions are provided
    if (populateOptions?.length > 0) {
      populateOptions?.forEach((option) => {
        queryBuilder = queryBuilder?.populate(option);
      });
    }
    const data = await queryBuilder;
    const totalCount = await model.countDocuments(query);
    const result = {
      status: true,
      data,
      currentPage: parseInt(page),
      totalPages: Math.ceil(totalCount / limit) || 1,
      totalItems: totalCount,
    };
    return result;
  } catch (error) {
    throw new Error("Pagination error: " + error.message);
  }
};

module.exports.generateSalt = (length = 32) => {
  return crypto.randomBytes(length).toString("hex").slice(0, length);
};

async function createClient(order) {
  const clientData = {
    name: order.name,
    email: order.email,
    address: {
      country_code: "HU",
      post_code: order.postalCode,
      city: "Budapest",
      address: `${order.home} utca ${order.floorNo}`, // full address in 1 string
    },
  };

  const response = await billingo.post("/partners", clientData);
  return response.data.id; // client ID
}

// Step 2: Create invoice
async function createInvoice(order) {
  if (order.payMethod === payMethodTypes[1]) return;
  const clientId = await createClient(order);

  const invoiceItems = order?.items?.map((item) => ({
    name: item.product.fullName + " " + (item?.product?.description || ""),
    unit_price: item.price / item.qty,
    unit_price_type: "gross",
    quantity: item.qty,
    unit: "db",
    vat: "27%",
  }));

  if (order?.totalDiscount && order?.totalDiscount > 0) {
    invoiceItems.push({
      name: "Discount",
      unit_price: -Math.abs(order.totalDiscount), // Ensure it's negative
      unit_price_type: "gross",
      quantity: 1,
      unit: "db",
      vat: "27%",
    });
  }

  const invoiceData = {
    type: "invoice",
    partner_id: clientId,
    block_id: 281190,
    items: invoiceItems,
    payment_method: "bankcard",
    fulfillment_date: new Date(order.deliveryDate).toISOString().split("T")[0],
    due_date: new Date().toISOString().split("T")[0],
    currency: "HUF",
    language: "en",
  };

  try {
    const response = await billingo.post("/documents", invoiceData);
    return response.data;
  } catch (error) {
    console.error("Order Placement Error:", {
      message: error.message,
      responseData: error.response?.data,
      status: error.response?.status,
      fullError: error,
    });

    // 🔍 Add this to inspect specific validation issues:
    if (error.response?.data?.errors) {
      console.error("Validation errors:");
      for (const err of error.response.data.errors) {
        console.error(`- ${err.field}: ${err.message}`);
      }
    }

    throw error;
  }
}

module.exports.sucessEmailSender = async (order) => {
  if (order.emailSent) return;

  if (order.campaignId && order?.user) {
    const findCampaign = await campaign.findById(order.campaignId, "redemBy");
    findCampaign.redemBy.push(order?.user);
    await findCampaign.save();
  }

  // === Billingo Invoice Creation (only if payMethod is Online) ===
  let invoiceResponse = null;
  let invoicePdfBuffer = null;

  if (order.payMethod === payMethodTypes[0]) {
    invoiceResponse = await createInvoice(order);

    if (!invoiceResponse || !invoiceResponse.id) {
      throw new Error("Failed to create invoice");
    }

    await new Promise((resolve) => setTimeout(resolve, 1500));

    const pdfResponse = await billingo.get(
      `/documents/${invoiceResponse.id}/download`,
      {
        responseType: "arraybuffer",
      }
    );

    invoicePdfBuffer = Buffer.from(pdfResponse.data);
  }

  const createdAt = new Date(order.createdAt);
  createdAt.setHours(createdAt.getHours() + 2);

  const formattedTime = createdAt.toLocaleString("hu-HU");

  const userMailOptions = {
    from: process.env.SMTP_EMAIL,
    to: order?.email,
    subject: "Rendelésed megerősítése - Prepit",
    text: `Köszönjük, hogy a Prepit-et választottad! Máris egy lépéssel közelebb vagy a célodhoz! 

✅ A fizetésed rendben megérkezett.
📦 Rendelésed feldolgozás alatt van, és a kiválasztott időpontban szállításra kerül.

🔹 Telefonszám: ${order.phonenumber}
🔹 Cím: ${order.home}, Emelet és ajtó: ${order.floorNo}, Irányítószám: ${
      order.postalCode
    }

Szállítási nap: ${order.deliveryDay}
Szállítási dátum: ${new Date(order.deliveryDate).toLocaleDateString("hu-HU")}
Szállítási idő: ${order.deliveryHours}

Fizetés módja: ${order.payMethod}
Megjegyzés a rendeléshez: ${order.note || "Nincs megadva"}
Instrukció a futárnak: ${order.instructions || "Nincs megadva"}

Termékek:
${order.items
  .map(
    (item) =>
      `- ${item.product.fullName} x ${item.qty} (${item.product.description}) - ${item.price} Ft`
  )
  .join("\n")}

Kedvezmény: ${order.totalDiscount?.toFixed(2) || 0} Ft
Végösszeg: ${order.total?.toFixed(2)} Ft

Rendelés leadva: ${formattedTime}

Ha bármilyen kérdésed van, keress minket bátran a prepitcontact@gmail.com címen.

Köszönjük a bizalmad – jó étvágyat kívánunk!

Üdvözlettel,  
a Prepit csapat
`,
    ...(invoicePdfBuffer && {
      attachments: [
        {
          filename: `invoice-${invoiceResponse.id}.pdf`,
          content: invoicePdfBuffer,
          contentType: "application/pdf",
        },
      ],
    }),
  };

  const companyMailOptions = {
    from: process.env.SMTP_EMAIL,
    to: process.env.SMTP_EMAIL,
    subject: "New Order Received",
    text: `Új rendelés érkezett: ${order.name} (${order.email})

Telefonszám: ${order.phonenumber}
Cím: ${order.home}, Emelet: ${order.floorNo}, Irányítószám: ${order.postalCode}

Kiszállítás napja: ${order.deliveryDay}
Kiszállítás dátuma: ${new Date(order.deliveryDate).toLocaleDateString()}
Kiszállítás időpontja: ${order.deliveryHours}

Fizetési mód: ${order.payMethod}
Megjegyzés: ${order.note || "Nincs megadva"}
Instrukciók: ${order.instructions || "Nincs megadva"}

Tételek:
${order.items
  .map(
    (item) =>
      `- ${item.product.fullName} x ${item.qty} (${item.product.description}) - ${item.price} Ft - (${item?.mealType||""})`
  )
  .join("\n")}

Teljes kedvezmény: ${order.totalDiscount?.toFixed(2) || 0} Ft
Végösszeg: ${order.total?.toFixed(2)} Ft

Rendelés leadva: ${new Date(order.createdAt).toLocaleString()}
`,
    ...(invoicePdfBuffer && {
      attachments: [
        {
          filename: `invoice-${invoiceResponse.id}.pdf`,
          content: invoicePdfBuffer,
          contentType: "application/pdf",
        },
      ],
    }),
  };

  order.emailSent = true;
  order.status = status[1];
  await order.save();

  try {
    await this.transporter.sendMail(userMailOptions);
    await this.transporter.sendMail(companyMailOptions);
    console.log(`Emails sent successfully to ${order.email}`);
    console.log(`Emails sent successfully to ${process.env.SMTP_EMAIL}`);

  } catch (error) {
    console.error("Error sending emails:", error);
  }
};

module.exports.failedEmailSender = async (order) => {
  const userMailOptions = {
    from: process.env.SMTP_EMAIL,
    to: order?.email,
    subject: "Fizetés nem teljesült – Prepit rendelés",
    text: `Kedves ${order.name}!

A rendelésed fizetése nem történt meg, vagy sikertelen volt.

Kérjük, hogy mihamarabb fejezd be a fizetést, hogy biztosítani tudjuk a rendelésed feldolgozását és kiszállítását.

Fizetés befejezéséhez látogass el a weboldalunkra:
${process.env.FRONT_BASE_URL}

Ha bármilyen kérdésed van, keress minket a következő címen: prepitcontact@gmail.com

Köszönjük a megértést!

Üdvözlettel,  
a Prepit csapat
`,
  };
  order.status = status[3];
  await order.save();

  try {
    await this.transporter.sendMail(userMailOptions);
    console.log("Emails sent successfully");
  } catch (error) {
    console.error("Error sending emails:", error);
  }
};
