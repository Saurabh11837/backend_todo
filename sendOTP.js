import dotenv from "dotenv";
dotenv.config(); 
import nodemailer from "nodemailer";

// Nodemailer setup
const transporter = nodemailer.createTransport({
  service: "gmail", // Tumhare email provider ka naam
  auth: {
    user: process.env.EMAIL_USER, // Tumhara email
    pass: process.env.EMAIL_PASS,  // Tumhara email password
  },
});

const sendOTP = async (email, otp) => {
  const mailOptions = {
    from: "patelsaurabhroa@gmail.com", // Sender email
    to: email, // Receiver email
    subject: "Password Reset OTP",
    text: `Your OTP for password reset is: ${otp}`,  // OTP text
  };

  try {
    await transporter.sendMail(mailOptions);
    console.log("OTP sent to: " + email);
  } catch (error) {
    console.log("Error sending OTP:", error);
    throw error;
  }
};

// 4 digit OTP generator
export const generateOTP = () => {
  return Math.floor(1000 + Math.random() * 9000); // Generates a 4 digit OTP
};

export default sendOTP;
