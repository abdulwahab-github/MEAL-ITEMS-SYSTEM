const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const { sendResponse, emailAuth, transporter } = require("../../utils/helper");
const auth = require("../../models/auth/auth");
const otp = require("../../models/otp");
const generateRandomNumber = () => Math.floor(100000 + Math.random() * 900000);

module.exports.register = async (req, res) => {
  const { password, email, role } = req.body;
  const randomCode = generateRandomNumber();

  try {
    // Check if user already exists based on the provided fields
    const alreadyExist = await auth.findOne({
      email: { $regex: new RegExp(email, "i") },
    });

    if (alreadyExist) {
      return res
        .status(400)
        .send(sendResponse(false, null, "A felhasználó már létezik"));
    };
    const hashPass = await bcrypt.hash(password, 10);
    //     const mailOptions = {
    //       from: process.env.SMTP_EMAIL,
    //       to: email,
    //       subject: "Your Verification Code",
    //       text: `Hello,

    // We received a request to verify your email address. Please use the following code to complete the verification:

    // ${randomCode}

    // If you did not request this, please ignore this email.

    // Thank you,
    // The Team`,
    //     };

    const createUser = await auth.create({
      ...req.body,
      password: hashPass,
      isVerify: true,
    });
    // const otpSave = new otp({ user: createUser?._id, code: randomCode });
    // // transporter.sendMail(mailOptions, async (error, info) => {
    // //   if (error) {
    // //     return res.status(500).send(sendResponse(false, null, error));
    // //   }
    // // });
    // await otpSave.save();

    return res.status(200).send(sendResponse(true, createUser, "Felhasználó sikeresen létrehozva"));
  } catch (error) {
    console.log(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};

module.exports.validateCode = async (req, res) => {
  const { code, email } = req.body;
  try {
    const findUser = await auth.findOne({
      email: { $regex: new RegExp(email, "i") },
    });
    const findOtp = await otp.findOne({ user: findUser?._id, code });
    if (!findOtp) {
      return res.status(400).send(sendResponse(false, null, "Invalid code"));
    }
    const currentTime = new Date();
    const otpTime = findOtp.expiresAt;
    if (currentTime > otpTime) {
      return res.status(400).send(sendResponse(false, null, "Code expired"));
    }
    const userData = await auth.findById(findUser?._id);
    userData.isVerify = true;
    await userData.save();
    setTimeout(async () => {
      await otp.deleteMany({ user: findUser?._id });
    }, 0);
    const token = jwt.sign(
      {
        _id: userData._id,
        role: userData.role,
      },
      process.env.JWT_SECRET
    );
    res
      .status(200)
      .send(
        sendResponse(true, { userData, token }, "Code verified successfully")
      );
  } catch (error) {
    console.log(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};

module.exports.resendCode = async (req, res) => {
  const { email } = req.body;
  const randomCode = generateRandomNumber();
  try {
    if (email) {
      const mailOptions = {
        from: process.env.SMTP_EMAIL,
        to: email,
        subject: "Your Verification Code",
        text: `Hello,
    
    We received a request to verify your email address. Please use the following code to complete the verification:
    
    ${randomCode}
    
    If you did not request this, please ignore this email.
    
    Thank you,
    The Team`,
      };
      const findUser = await auth.findOne({
        email: { $regex: new RegExp(email, "i") },
      });
      await otp.deleteMany({ user: findUser?._id });
      const otpSave = new otp({ user: findUser?._id, code: randomCode });
      transporter.sendMail(mailOptions, async (error, info) => {
        if (error) {
          return res.status(500).send(sendResponse(false, null, error));
        }
        await otpSave.save();
        return res
          .status(200)
          .send(sendResponse(true, null, "Code sent to your email"));
      });
    }
  } catch (error) {
    console.error(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};

module.exports.login = async (req, res) => {
  const { password, email, role } = req.body;
  try {
    const findUser = await auth.findOne({
      email: { $regex: new RegExp(email, "i") },
    });
    if (!findUser) {
      return res.status(400).send(sendResponse(false, null, "Felhasználó nem található"));
    }
    const checkPass = await bcrypt.compare(password, findUser.password);
    if (!checkPass) {
      return res
        .status(400)
        .send(sendResponse(false, null, "A jelszó nem egyezik"));
    }
    if (!findUser?.isVerify) {
      return res.status(400).send(sendResponse(false, null, "Először ellenőriznie kell a fiókját"));
    }
    const token = jwt.sign({ _id: findUser._id,role: findUser.role },process.env.JWT_SECRET);

    res.status(200).send(sendResponse(true, { findUser, token }, "Sikeres bejelentkezés"));
  } catch (error) {
    console.log(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};

module.exports.forgotPassword = async (req, res) => {
  const { email } = req.body;
  const randomCode = generateRandomNumber();

  try {
    const findUser = await auth.findOne({
      email: { $regex: new RegExp(email, "i") },
    });
    if (!findUser) {
      return res.status(400).send(sendResponse(false, null, "User not found"));
    }
    if (email) {
      const mailOptions = {
        from: process.env.SMTP_EMAIL,
        to: email,
        subject: "Your Verification Code",
        text: `Hello,
      
      We received a request to verify your email address. Please use the following code to complete the verification:
      
      ${randomCode}
      
      If you did not request this, please ignore this email.
      
      Thank you,
      The Team`,
      };
      transporter.sendMail(mailOptions, async (error, info) => {
        if (error) {
          return res.status(500).send(sendResponse(false, null, error));
        }
        await otp.deleteMany({ user: findUser?._id });
        const otpSave = new otp({ user: findUser?._id, code: randomCode });
        await otpSave.save();
        return res
          .status(200)
          .send(sendResponse(true, null, "Code sent successfully"));
      });
    }
  } catch (error) {
    console.error(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};

module.exports.resetPassword = async (req, res) => {
  const { code, password, email } = req.body;
  try {
    const userData = await auth.findOne({
      email: { $regex: new RegExp(email, "i") },
    });
    const findOtp = await otp.findOne({ user: userData?._id, code });
    if (!findOtp) {
      return res.status(400).send(sendResponse(false, null, "Invalid code"));
    }
    const currentTime = new Date();
    const otpTime = findOtp.expiresAt;
    if (currentTime > otpTime) {
      return res.status(400).send(sendResponse(false, null, "Code expired"));
    }
    const hashPass = await bcrypt.hash(password, 10);
    await auth.findByIdAndUpdate(userData?._id, { password: hashPass });
    await otp.deleteMany({ user: userData?._id });
    const token = jwt.sign(
      {
        _id: userData._id,
        role: userData.role,
      },
      process.env.JWT_SECRET
    );
    res
      .status(200)
      .send(
        sendResponse(true, { userData, token }, "Password reset successfully")
      );
  } catch (error) {
    console.log(error);
    res.status(500).send(sendResponse(false, null, error?.message));
  }
};
