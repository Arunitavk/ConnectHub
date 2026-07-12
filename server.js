require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const { createServer } = require("http");
const cors = require("cors");
const { Server } = require("socket.io");

const app = express();
const PORT = 3000;
const httpServer = createServer(app);
app.use(cors());
app.use(express.static("public"));

app.use(express.json());

const io = new Server(httpServer, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"],
  },
});

const userMap = new Map();
const MONGO_URI =
  process.env.MONGO_URI || "mongodb://127.0.0.1:27017/chatapp";

const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true },
  password: { type: String, required: true },
});

const messageSchema = new mongoose.Schema({
  sender: String,
  receiver: String,
  message: String,
  createdAt: { type: Date, default: Date.now },
});

const User = mongoose.model("User", userSchema);
const Message = mongoose.model("Message", messageSchema);

io.on("connection", (socket) => {
  console.log("A user connected:", socket.id);
  socket.emit("join");
  socket.on("join", (username) => {
    userMap.set(username, socket.id);
    console.log(`User ${username} joined with socket ID: ${socket.id}`);
  });
});

mongoose
  .connect(MONGO_URI, { serverSelectionTimeoutMS: 10000 })
  .then(() => {
    console.log("Connected to MongoDB");
  })
  .catch((err) => {
    console.error("MongoDB connection error:", err.message);
  });

function helloWorld(req, res) {
  res.sendFile(__dirname + "/public/index.html");
}

async function sendMessage(req, res) {
  const { sender, receiver, message } = req.body;
  console.log("Received message:", { sender, receiver, message });

  const newMessage = new Message({ sender, receiver, message });
  await newMessage.save();

  const receiverSocketId = userMap.get(receiver);
  if (receiverSocketId) {
    io.to(receiverSocketId).emit("message", newMessage);
  }

  return res.json(newMessage);
}

async function receiveMessage(req, res) {
  const { sender, receiver } = req.query;

  const data = await Message.find({
    $or: [
      { sender, receiver },
      { sender: receiver, receiver: sender },
    ],
  }).sort({ createdAt: 1 });

  return res.json(data);
}

async function login(req, res) {
  const { username, password } = req.body;
  const existingUser = await User.findOne({ username });

  if (existingUser == null) {
    return res.status(400).json({ error: "User not found. Please register first." });
  }

  if (existingUser.password === password) {
    return res.json({ message: "Login successful" });
  }

  return res.status(400).json({ error: "Invalid credentials" });
}

async function register(req, res) {
  const { username, password } = req.body;

  if (!username || !password) {
    return res.status(400).json({ error: "Username and password are required" });
  }

  const existingUser = await User.findOne({ username });
  if (existingUser) {
    return res.status(400).json({ error: "User already exists. Please login." });
  }

  const newUser = new User({ username, password });
  await newUser.save();
  return res.status(201).json({ message: "Registration successful. Please login." });
}

async function getUsers(req, res) {
  const userList = await User.find({}, { username: 1, _id: 0 });
  return res.json(userList);
}

app.post("/login", login);
app.post("/register", register);
app.get("/", helloWorld);

app.get("/user", getUsers);
app.post("/send", sendMessage);
app.get("/receive", receiveMessage);

httpServer.listen(PORT, () => {
  console.log(`Server is running on port ${PORT}`);
});
