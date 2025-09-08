const aboutus = require("../../models/aboutus/aboutus");
const { sendResponse, transporter } = require("../../utils/helper");

module.exports.aboutUs = async (req, res) => {
  try {
    const { firstname, lastname, email, phonenumber, message } = req.body;

    // Save the form data
    const create = new aboutus({
      firstname,
      lastname,
      email,
      phonenumber,
      message,
    });
    await create.save();

    const adminMailOptions = {
      from: process.env.SMTP_EMAIL,
      to: "prepitcontact@gmail.com",
      subject: `New Contact Form Submission from ${firstname} ${lastname}`,
      text: `You have received a new message:\n\nName: ${firstname} ${lastname}\nEmail: ${email}\nPhone: ${phonenumber}\nMessage:\n${message}`,
    };

    // Send the email
    try {
      await transporter.sendMail(adminMailOptions);
      console.log("Confirmation email sent to client.");
    } catch (error) {
      console.error("Error sending email:", error);
    }

    res.status(200).send(sendResponse(true, create));
  } catch (error) {
    console.error("Server error:", error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};
