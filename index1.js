import dotenv from "dotenv";
dotenv.config();    

import express from "express";
import { connection } from "./dbconfig.js";
import cors from "cors";
import { ObjectId } from "mongodb";
import jwt from "jsonwebtoken";
import cookieParser from "cookie-parser";

import sendOTP, { generateOTP } from "./sendOTP.js";
import sendSMSOTP from "./sendSMSOTP.js"; // ✅ REQUIRED FIX (YE LINE MISSING THI)

const collectionName = "todo";
const app = express();

app.use(express.json());
app.use(
  cors({
    origin: "http://localhost:5173",
    credentials: true,
  })
);
app.use(cookieParser());

app.get("/", (req, res) => {
  res.send({
    message: "Basic API done",
    success: true,
  });
});

/* ================= SIGNUP ================= */

app.post("/signup", async (req, res) => {
  const { name, email, password, mobile } = req.body;

  if (!email || !password || !mobile) {
    return res.json({
      success: false,
      message: "Email, password and mobile required",
    });
  }

  const db = await connection();
  const collection = db.collection("users");

  const existingUser = await collection.findOne({
    $or: [{ email }, { mobile }],
  });

  if (existingUser) {
    return res.json({
      success: false,
      message: "User already exists",
    });
  }

  await collection.insertOne({ name, email, password, mobile });

  res.json({
    success: true,
    message: "Signup successful, please login",
  });
});

/* ================= LOGIN ================= */

app.post("/login", async (req, res) => {
  const { email, password } = req.body;

  const db = await connection();
  const users = db.collection("users");

  const user = await users.findOne({ email, password });

  if (!user) {
    return res.status(401).json({
      success: false,
      message: "Invalid email or password",
    });
  }

  const token = jwt.sign(
    { _id: user._id, email: user.email },
    "Google",
    { expiresIn: "1d" }
  );

  res.cookie("token", token, {
    httpOnly: true,
    sameSite: "lax",
    secure: false,
  });

  res.json({
    success: true,
    message: "Login Successful",
  });
});

/* ================= SEND OTP ================= */


app.post("/send-otp", async (req, res) => {
  try {
    const { mobile } = req.body;

    if (!mobile) {
      return res.json({ success: false, message: "Mobile required" });
    }

    const db = await connection();
    const users = db.collection("users");

    const user = await users.findOne({ mobile });

    if (!user) {
      return res.json({ success: false, message: "User not found" });
    }

    const otp = generateOTP();
    const otpExpiry = Date.now() + 5 * 60 * 1000; // 5 min

    await users.updateOne(
      { _id: user._id },
      { $set: { otp, otpExpiry } }
    );

    // 🔥 Console OTP (FREE)
    await sendOTP(mobile, otp);

    res.json({
      success: true,
      message: "OTP sent"
    });

  } catch (error) {
    console.error("Send OTP Error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
});


/* ================= VERIFY OTP ================= */

app.post("/verify-otp", async (req, res) => {
  try {
    const { mobile, otp, newPassword } = req.body;

    const db = await connection();
    const users = db.collection("users");

    const user = await users.findOne({ mobile });

    if (!user) {
      return res.json({ success: false, message: "User not found" });
    }

    if (Date.now() > user.otpExpiry) {
      return res.json({ success: false, message: "OTP expired" });
    }

    if (String(user.otp) !== String(otp)) {
      return res.json({ success: false, message: "Invalid OTP" });
    }

    await users.updateOne(
      { _id: user._id },
      {
        $set: { password: newPassword },
        $unset: { otp: "", otpExpiry: "" }
      }
    );

    res.json({
      success: true,
      message: "Password reset successful"
    });

  } catch (error) {
    console.error("Verify OTP Error:", error);
    res.status(500).json({ success: false, message: "Server error" });
  }
});

/* ================= JWT MIDDLEWARE ================= */

function verifyJWTToken(req, res, next) {
  const token = req.cookies?.token;

  if (!token) {
    return res.status(401).json({ success: false, msg: "token missing" });
  }

  jwt.verify(token, "Google", (err, decoded) => {
    if (err) {
      return res.status(401).json({ success: false, msg: "invalid token" });
    }
    req.user = decoded;
    next();
  });
}

app.listen(3200, () => {
  console.log("🚀 Server running on port 3200");
});
