import dotenv from "dotenv";
dotenv.config();

import express from 'express';
import { connection } from './dbconfig.js';
import cors from 'cors';
import { ObjectId } from 'mongodb';
import jwt from 'jsonwebtoken';
import cookieParser from 'cookie-parser';
import sendOTP, { generateOTP } from './sendOTP.js';
import sendSMSOTP from './sendSMSOTP.js'; // ⬅️ SMS function

const collectionName = "todo";
const app = express();

app.use(express.json());
app.use(cors({
  origin: "http://localhost:5173",
  credentials: true
}));
app.use(cookieParser());

/* ================= BASIC ================= */

app.get("/", (req, res) => {
  res.json({ success: true, message: "API running" });
});

/* ================= SIGNUP ================= */

app.post("/signup", async (req, res) => {
  const { name, email, password, mobile } = req.body;

  if (!email || !password || !mobile) {
    return res.json({ success: false, message: "All fields required" });
  }

  const db = await connection();
  const users = db.collection("users");

  const exists = await users.findOne({
    $or: [{ email }, { mobile }],
  });

  if (exists) {
    return res.json({ success: false, message: "User already exists" });
  }

  await users.insertOne({ name, email, password, mobile });

  res.json({ success: true, message: "Signup successful" });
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
      message: "Invalid credentials",
    });
  }

  const token = jwt.sign(
    { _id: user._id, email: user.email },
    process.env.JWT_SECRET,
    { expiresIn: "1d" }
  );

  res.cookie("token", token, { httpOnly: true });

  res.json({ success: true, message: "Login successful" });
});

/* ================= SEND OTP (EMAIL + MOBILE) ================= */

app.post("/send-otp", async (req, res) => {
  const { type, value } = req.body; // type=email | mobile

  const db = await connection();
  const users = db.collection("users");

  const user =
    type === "email"
      ? await users.findOne({ email: value })
      : await users.findOne({ mobile: value });

  if (!user) {
    return res.json({ success: false, message: "User not found" });
  }

  const otp = String(generateOTP());
  const otpExpiry = Date.now() + 5 * 60 * 1000;

  await users.updateOne(
    { _id: user._id },
    { $set: { otp, otpExpiry } }
  );

  if (type === "email") {
    await sendOTP(user.email, otp);
  } else {
    await sendSMSOTP(user.mobile, otp);
  }

  res.json({ success: true, message: "OTP sent" });
});

/* ================= VERIFY OTP + RESET PASSWORD ================= */

app.post("/verify-otp", async (req, res) => {
  const { type, value, otp, newPassword } = req.body;

  const db = await connection();
  const users = db.collection("users");

  const user =
    type === "email"
      ? await users.findOne({ email: value })
      : await users.findOne({ mobile: value });

  if (!user) {
    return res.json({ success: false, message: "User not found" });
  }

  if (String(user.otp) !== String(otp)) {
    return res.json({ success: false, message: "Invalid OTP" });
  }

  if (Date.now() > user.otpExpiry) {
    return res.json({ success: false, message: "OTP expired" });
  }

  await users.updateOne(
    { _id: user._id },
    {
      $set: { password: newPassword },
      $unset: { otp: "", otpExpiry: "" },
    }
  );

  res.json({ success: true, message: "Password reset successful" });
});

/* ================= TASK ROUTES ================= */

function verifyJWTToken(req, res, next) {
  const token = req.cookies?.token;
  if (!token) return res.status(401).json({ success: false });

  jwt.verify(token, process.env.JWT_SECRET, (err, decoded) => {
    if (err) return res.status(401).json({ success: false });
    req.user = decoded;
    next();
  });
}

app.post("/add-task", async (req, res) => {
  const db = await connection();
  const tasks = db.collection(collectionName);
  await tasks.insertOne(req.body);
  res.json({ success: true });
});

app.get("/tasks", verifyJWTToken, async (req, res) => {
  const db = await connection();
  const collection = db.collection("todo");
  const tasks = await collection.find().toArray();

  res.json({
    success: true,
    data: tasks
  });
});

/* ================= DELETE, UPDATE, AND MULTIPLE DELETE ================= */

// Delete task by ID
app.delete("/delete/:id", verifyJWTToken, async (req, res) => {
  const db = await connection();
  const { id } = req.params;
  const collection = db.collection(collectionName);

  const result = await collection.deleteOne({ _id: new ObjectId(id) });

  if (result.deletedCount === 1) {
    res.json({ success: true, message: "Task deleted" });
  } else {
    res.status(404).json({ success: false, message: "Task not found" });
  }
});

// Update task by ID
app.put("/update-task/:id", verifyJWTToken, async (req, res) => {
  const db = await connection();
  const { id } = req.params;
  const collection = db.collection(collectionName);
  const { _id, ...updateData } = req.body;

  const result = await collection.updateOne(
    { _id: new ObjectId(id) },
    { $set: updateData }
  );

  if (result.matchedCount > 0) {
    res.json({ success: true, message: "Task updated" });
  } else {
    res.status(404).json({ success: false, message: "Task not found" });
  }
});

// Delete multiple tasks
app.delete("/delete-multiple", verifyJWTToken, async (req, res) => {
  const db = await connection();
  const { ids } = req.body;
  const collection = db.collection(collectionName);

  const result = await collection.deleteMany({
    _id: { $in: ids.map(id => new ObjectId(id)) }
  });

  if (result.deletedCount > 0) {
    res.json({ success: true, message: "Multiple tasks deleted" });
  } else {
    res.status(404).json({ success: false, message: "No tasks found" });
  }
});

/* ================= SERVER ================= */

app.listen(3200, () => {
  console.log("🚀 Server running on port 3200");
});
