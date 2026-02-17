import express from "express";
import fileUpload from "express-fileupload";
import cors from "cors";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { createServer } from "http";
import { Server as SocketIOServer } from "socket.io";
import { v4 as uuidv4 } from "uuid";
import createUploadRouter from "./routes/upload.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = 3001;

const waitingUsers = new Set();
const activeRooms = new Set();

const UPLOAD_DIR = path.join(__dirname, "images");
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

app.use(fileUpload());
app.use(
  cors({
    // allow all origins for development
    origin: "*",
    methods: ["GET", "POST"],
    credentials: true,
  }),
);

app.get("/", (req, res) => {
  res.json({ message: "Hello from Express!" });
});

// Mount upload router from separate file
// app.post("/upload", upload);
const uploadRouter = createUploadRouter(UPLOAD_DIR);
app.use(uploadRouter);

// Serve uploaded images statically at /images
app.use("/images", express.static(UPLOAD_DIR));

// Create HTTP server and initialize Socket.IO
const httpServer = createServer(app);
const io = new SocketIOServer(httpServer, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"],
  },
});

io.on("connection", (socket) => {
  console.log("Client connected:", socket.id);
  // Add the new client to the waiting set
  waitingUsers.add(socket.id);
  console.log("Waiting users:", waitingUsers);

  // if a user joined, check if there are at least 2 users waiting, if so, generate a random ID called roomId pair them and remove them from the waiting set the console log the roomId and the paired users
  if (waitingUsers.size >= 2) {
    const roomId = uuidv4();
    const users = Array.from(waitingUsers).slice(0, 2);
    users.forEach((userId) => {
      waitingUsers.delete(userId);
      io.to(userId).emit("paired", { roomId, users });
    });
    activeRooms.add({ roomId, users });
    console.log("Active rooms:", activeRooms);
  }

  socket.on("disconnect", () => {
    console.log("Client disconnected:", socket.id);

    // check if the disconnected client was in an active room, if so, delete the user in users , then check the length of users if it is 0, delete the room
    activeRooms.forEach((room) => {
      if (room.users.includes(socket.id)) {
        room.users = room.users.filter((userId) => userId !== socket.id);
        if (room.users.length === 0) {
          activeRooms.delete(room);
        }
        console.log("Active rooms after disconnect:", activeRooms);
      }
    });

    // Remove the client from the waiting set (default case)
    waitingUsers.delete(socket.id);
    console.log("Waiting users after disconnect:", waitingUsers);
  });
});

httpServer.listen(PORT, "0.0.0.0", () => {
  console.log(`Server listening on http://0.0.0.0:${PORT}`);
});
