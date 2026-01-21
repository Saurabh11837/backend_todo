import dotenv from "dotenv";
dotenv.config();    
import express from 'express'
import {  connection } from './dbconfig.js';
import cors from 'cors';
import { ObjectId } from 'mongodb';
import jwt from 'jsonwebtoken'
import cookieParser from 'cookie-parser';
import sendOTP, { generateOTP } from './sendOTP.js';
// import verifyToken from "./middleware/verifyToken.js";
// import { sendOTP, generateOTP } from './sendOTP.js';  
// Import OTP sending function (Nodemailer se)
const collectionName="todo";
const app=express();
console.log("CWD:", process.cwd());

console.log("EMAIL:", process.env.EMAIL_USER);
console.log("DB:", process.env.MONGO_URL);


app.use(cors({
  origin: "http://localhost:5173",
  credentials: true
}));

app.use(express.json());
app.use(cookieParser());
app.get("/",(req,resp)=>{
    resp.send({
        message:"Basic API done",
        success:true
    })
})
// Sign route create
// app.post("/signup",async(req,resp)=>{
//     const userData=req.body;

//     if(userData.email && userData.password){

//         const db= await connection();
//         const collection= db.collection('users');
//         const result= await collection.insertOne(userData);
//         if(result){
//             jwt.sign(userData,"Google",{expiresIn:'5d'},(error,token)=>{
//                 console.log(token);
//                 resp.send({
//                     success:true,
//                     message:"Sign Done",
//                     token
//                 })
//             })
//         }

//     }else{
//         resp.send({
//             success:false,
//             message:"Sign not Done",
//             token
//         })
//     }


// })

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

  await collection.insertOne({
    name,
    email,
    password,
    mobile,
  });

  res.json({
    success: true,
    message: "Signup successful, please login",
  });
});





// Login route create
app.post("/login", async (req, resp) => {
  const { email, password } = req.body;

  const db = await connection();
  const collection = db.collection("users");

  const user = await collection.findOne({ email, password });

  if (!user) {
    return resp.status(401).send({
      success: false,
      message: "Invalid email or password"
    });
  }

  const token = jwt.sign(
    { _id: user._id, email: user.email },
    "Google",
    { expiresIn: "1d" }
  );

  resp.cookie("token", token, {
    httpOnly: true,
    sameSite: "lax",
    secure: false
  });

  resp.send({
    success: true,
    message: "Login Successful"
  });
});

// Backend: Reset Password route

app.post("/forgot-password", async (req, res) => {
    const { email } = req.body;

    // DB connection and checking if the user exists
    const db = await connection();
    const collection = db.collection("users");
    const user = await collection.findOne({ email });

    if (!user) {
        return res.status(404).send({
            success: false,
            message: "User not found",
        });
    }

    // Generate OTP
    const otp = generateOTP();  // 4 digit OTP

    // Save OTP and expiration time in the database (for later validation)
    await collection.updateOne(
        { email },
        { $set: { otp, otpExpiry: Date.now() + 10 * 60 * 1000 } } // OTP expires in 10 minutes
    );

    // Send OTP to user's email
    try {
        await sendOTP(email, otp);  // Send OTP email using Nodemailer
        res.send({
            success: true,
            message: "OTP sent to your email",
        });
    } catch (error) {
        console.log(error);
        res.status(500).send({
            success: false,
            message: "Error sending OTP",
        });
    }
});


app.post("/send-otp", async (req, res) => {
  const { value } = req.body;   // 👈 FRONTEND MATCH
  const email = value;

  const db = await connection();
  const collection = db.collection("users");

  const user = await collection.findOne({ email });

  if (!user) {
    return res.status(404).json({
      success: false,
      message: "User not found",
    });
  }

  const otp = generateOTP();
  const otpExpiry = Date.now() + 5 * 60 * 1000;

  await collection.updateOne(
    { email },
    { $set: { otp, otpExpiry } }
  );

  await sendOTP(email, otp);

  res.json({
    success: true,
    message: "OTP sent to email",
  });
});


//======================================================================
//Sms otp code 
//======================================================================
app.post("/send-otp", async (req, res) => {
  const { email } = req.body;

  const db = await connection();
  const collection = db.collection("users");

  const user = await collection.findOne({ email });
  if (!user) {
    return res.status(404).json({
      success: false,
      message: "User not found",
    });
  }

  const otp = generateOTP();
  const otpExpiry = Date.now() + 5 * 60 * 1000;

  await collection.updateOne(
    { email },
    { $set: { otp, otpExpiry } }
  );

  await sendOTP(email, otp); // ✅ EMAIL OTP

  res.json({
    success: true,
    message: "OTP sent to email",
  });
});


// app.post("/verify-mobile-otp", async (req, res) => {
//   const { mobile, otp } = req.body;

//   const user = await collection.findOne({ mobile });

//   if (!user) {
//     return res.status(404).json({ message: "User not found" });
//   }

//   // 🔥 STRING comparison
//   if (user.otp !== otp) {
//     return res.status(400).json({ message: "Invalid OTP" });
//   }

//   if (Date.now() > user.otpExpiry) {
//     return res.status(400).json({ message: "OTP expired" });
//   }

//   // ✅ OTP verified → remove OTP
//   await collection.updateOne(
//     { mobile },
//     { $unset: { otp: "", otpExpiry: "" } }
//   );

//   res.json({
//     success: true,
//     message: "OTP verified successfully",
//   });
// });



app.post("/add-task",async(req,resp)=>{
    const db=await connection();
    const collection=db.collection(collectionName);
    const result=await collection.insertOne(req.body);
    if(result){
        resp.send({
            message:"new task added",
            success:true,
            result
        })
    }else{
        resp.send({
            message:"Task not added",
            success:false
        })
    }

})
app.get("/tasks",verifyJWTToken,async(req,resp)=>{
    const db=await connection();
    console.log("cookies test : -> ", req.cookies['token']);
    const collection=db.collection(collectionName);
    const result=await collection.find().toArray();
    if(result){
        resp.send({
            message:"Task list fetched",
            success:true,
            result
        })
    }else{
        resp.send({
            message:"Error try after some time",
            success:false
        })
    }

})



app.get("/task/:id",verifyJWTToken, async(req,resp)=>{
    const db=await connection();
    const id=req.params.id;
    const collection=db.collection(collectionName);
    const result=await collection.findOne({_id: new ObjectId(id)});
    if(result){
        resp.send({
            message:"Task list fetched",
            success:true,
            result
        })
    }else{
        resp.send({
            message:"Error try after some time",
            success:false
        })
    }

})


app.put("/update-task/:id",verifyJWTToken, async (req, resp) => {
    try {
        const db = await connection();
        const id = req.params.id;
        const collection = db.collection(collectionName);
        const { _id, ...updateData } = req.body;  
        // Iska matlab:
        // _id alag variable me
        // baaki saari properties ek naya object ban jaayengi → updateData
        
        const result = await collection.updateOne(
        { _id: new ObjectId(id) },
        { $set: updateData },

        );

        if (result.matchedCount > 0) {
        resp.send({
            message: "Task updated successfully",
            success: true,
            result
        });
        } else {
        resp.status(404).send({
            message: "Task not found",
            success: false
        });
        }
    } catch (error) {
        resp.status(500).send({
        message: "Internal server error",
        error: error.message
        });
    }
});


app.delete("/delete/:id",verifyJWTToken, async(req,resp)=>{
    const db=await connection();
    const id=req.params.id;
    const collection = await db.collection(collectionName);
    const result = await collection.deleteOne({_id:new ObjectId(id)})
    if(result){
        resp.send({message:'Task deleted',success:true,result});
    }else{
        resp.send({message:"Error try after sometime",success:false})
    }
})
app.delete("/delete-multiple",verifyJWTToken, async(req,resp)=>{
    const db=await connection();
    const Ids=req.body;
    console.log(Ids);
    //Arrange Object
    const deleteTaskIds=Ids.map((item)=>new ObjectId(item));
    const collection = db.collection(collectionName);
    const result = await collection.deleteMany({_id:{$in:deleteTaskIds}});
    if(result){
        resp.send({message:'Multipal task deleted',success:true, result});
    }else{
        resp.send({message:"Error try after sometime",success:false})
    }
})


//Middleware 
function verifyJWTToken(req, resp, next) {
  const token = req.cookies?.token;

  console.log("TOKEN FROM COOKIE:", token); // ⭐ DEBUG

  if (!token) {
    return resp.status(401).send({
      success: false,
      msg: "token missing"
    });
  }

  jwt.verify(token, "Google", (error, decoded) => {
    if (error) {
      return resp.status(401).send({
        success: false,
        msg: "invalid token"
      });
    }

    req.user = decoded;
    next();
  });
}
app.listen(3200)