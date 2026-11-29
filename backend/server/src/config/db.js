import mongoose from "mongoose";
const cached = global._mongoose || (global._mongoose = { conn: null, promise: null });

export async function connectDB() {
  if (cached.conn) return cached.conn;
  cached.promise ||= mongoose.connect(process.env.MONGO_URI, { bufferCommands: false });
  cached.conn = await cached.promise;
  return cached.conn;
}