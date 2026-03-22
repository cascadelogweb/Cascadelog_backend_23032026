const nodemailer = require("nodemailer");
require("dotenv").config();

const transporter = nodemailer.createTransport({
  service: "gmail",
  auth: {
    user: "cascadelog.web@gmail.com",
    pass: process.env.GMAIL_APP_PASSWORD,
  },
});

module.exports = transporter;
