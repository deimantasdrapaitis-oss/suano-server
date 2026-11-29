const express = require("express");
const cors = require("cors");
const http = require("http");

const app = express();
const server = http.createServer(app);

const io = require("socket.io")(server, {
  cors: { origin: "*" }
});

app.use(cors());
app.use(express.json());
app.use(express.static("public"));

const metadataRoutes = require("./routes/metadata");
const voteRoutes = require("./routes/vote");

app.use("/api/metadata", metadataRoutes);
app.use("/api/vote", voteRoutes);

// ============================================
// Statistika
// ============================================
let totalVisits = 0;
let todayVisits = 0;
let uniqueToday = new Set();
let lastDate = new Date().toDateString();

function getClientIp(socket) {
  return socket.handshake.headers["x-forwarded-for"]?.split(",")[0]?.trim() 
    || socket.handshake.address 
    || "unknown";
}

io.on("connection", socket => {
  const currentListeners = io.engine.clientsCount;
  io.emit("listeners", currentListeners);

  totalVisits++;

  const today = new Date().toDateString();
  if (today !== lastDate) {
    todayVisits = 0;
    uniqueToday.clear();
    lastDate = today;
  }
  todayVisits++;

  const ip = getClientIp(socket);
  uniqueToday.add(ip);

  io.emit("stats", {
    total: totalVisits,
    today: todayVisits,
    unique: uniqueToday.size
  });

  socket.on("disconnect", () => {
    const currentListeners = io.engine.clientsCount;
    io.emit("listeners", currentListeners);
  });
});

global.io = io;

server.listen(process.env.PORT || 3000, () => {
  console.log("Running on port 3000");
});
