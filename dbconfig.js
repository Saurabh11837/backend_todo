// import dotenv from 'dotenv'
// dotenv.config()
// import { MongoClient } from "mongodb";

// console.log("DB FILE ENV:", process.env.MONGO_URL);

// const url = process.env.MONGO_URL;
// const dbName = process.env.DB_NAME;

// if (!url) {
//   throw new Error("❌ MONGO_URL is undefined. ENV not loaded");
// }

// const client = new MongoClient(url);

// export const connection = async () => {
//   await client.connect();
//   console.log("✅ MongoDB connected");
//   return client.db(dbName);
// };


//--------------------------------------------------------------------------------------



// import { MongoClient } from "mongodb";

// const url="mongodb+srv://patelsaurabhroa_db_user:sk799671@todo-project.llzqimz.mongodb.net/";
// const dbName="node-project";
//  export const collectionName="todo";
// const client= new MongoClient(url)
// export const connection= async()=>{
//     const connect=await client.connect(); //This is a method to connecting database.
//     return await connect.db(dbName);


// }
//---------niche wala use kar rhae hai ----------------------------------------

import { MongoClient } from "mongodb";

const url = "mongodb+srv://patelsaurabhroa_db_user:sk799671@todo-project.llzqimz.mongodb.net/";
const dbName = "node-project";

export const collectionName = "todo";

const client = new MongoClient(url);
let db;

export const connection = async () => {
  if (!db) {
    await client.connect();       // ✅ sirf ek baar
    db = client.db(dbName);
    console.log("MongoDB connected");
  }
  return db;
};
