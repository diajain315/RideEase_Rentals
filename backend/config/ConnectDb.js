import mongoose from "mongoose";
import colors from "colors";

const ConnectDb = async () => {
  try {
    const uri = process.env.MONGO_URL || "mongodb://127.0.0.1:27017/test";
    const connect = await mongoose.connect(uri);
    console.log(
      `Connected to Mongodb database ${connect.connection.host}`.bgMagenta.white
    );
  } catch (error) {
    console.log(`Error in Mongodb ${error}`.bgRed.white);
  }
};

export default ConnectDb;
