require("dotenv").config();
const express = require("express");
const mongoose = require("mongoose");
const cors = require("cors");
const bcrypt = require("bcryptjs");
const path = require("path");

const app = express();

// 1. IMPROVED CORS: Allows requests from your local machine AND your deployed site
const allowedOrigins = [
  'http://localhost:5000',
  'http://127.0.0.1:5500', // Common for Live Server
  process.env.sksjeevan123.github.io/noobathon1/  // Add your deployed URL to your .env file
];

app.use(cors({
  origin: function (origin, callback) {
    // Allow requests with no origin (like mobile apps or curl)
    if (!origin) return callback(null, true);
    if (allowedOrigins.indexOf(origin) === -1) {
      // If you want to be very permissive during debugging, use: return callback(null, true);
      return callback(null, true); 
    }
    return callback(null, true);
  },
  credentials: true
}));

app.use(express.json());

// 2. BETTER STATIC SERVING: Ensures pathing is correct on cloud servers
const publicPath = path.resolve(__dirname);
app.use(express.static(publicPath));

// 🔗 Connect to MongoDB Atlas
mongoose.connect(process.env.MONGO_URI)
  .then(() => console.log("✅ MongoDB Connected Successfully"))
  .catch(err => {
    console.error("❌ MongoDB Connection Error Details:");
    console.error(err);
  });

// ===== SCHEMAS =====

const userSchema = new mongoose.Schema({
  username: { type: String, required: true, unique: true },
  password: { type: String, required: true },
  role: {
    type: String,
    enum: ["survivor", "firefly", "fedra"],
    required: true
  }
}, { timestamps: true });

const User = mongoose.model("User", userSchema);

const infectionHistorySchema = new mongoose.Schema({
  sector: { type: String, required: true, index: true },
  date: { type: Date, required: true, default: Date.now },
  infectionRate: { type: Number, min: 0, max: 100, required: true },
  sampleSize: { type: Number, default: 10 },
  trend: { type: String, enum: ['rising', 'falling', 'stable'] }
}, { timestamps: true });

const InfectionHistory = mongoose.model("InfectionHistory", infectionHistorySchema);

const resourceDataSchema = new mongoose.Schema({
  sector: { type: String, required: true, unique: true, index: true },
  ammo: { type: Number, min: 0, max: 100, default: 25 },
  food: { type: Number, min: 0, max: 100, default: 25 },
  medical: { type: Number, min: 0, max: 100, default: 20 },
  tools: { type: Number, min: 0, max: 100, default: 15 },
  other: { type: Number, min: 0, max: 100, default: 15 },
  lastUpdated: { type: Date, default: Date.now }
}, { timestamps: true });

const ResourceData = mongoose.model("ResourceData", resourceDataSchema);

const sectorActivitySchema = new mongoose.Schema({
  sector: { type: String, required: true, unique: true, index: true },
  activeUsers: { type: Number, default: 0 },
  totalVisits: { type: Number, default: 0 },
  lastScan: { type: Date, default: Date.now },
  dangerLevel: { 
    type: String, 
    enum: ['LOW', 'MODERATE', 'HIGH', 'CRITICAL'],
    default: 'MODERATE'
  }
}, { timestamps: true });

const SectorActivity = mongoose.model("SectorActivity", sectorActivitySchema);

// ===== ENDPOINTS =====

app.post("/register", async (req, res) => {
  try {
    const { username, password, role } = req.body;
    if (!username || !password || !role) {
      return res.status(400).json({ error: "All fields are required" });
    }
    const normalizedRole = role.toLowerCase().trim();
    const existing = await User.findOne({ username });
    if (existing) return res.status(400).json({ error: "Username already exists" });

    const hashedPassword = await bcrypt.hash(password, 10);
    const user = new User({ username, password: hashedPassword, role: normalizedRole });
    await user.save();

    res.json({ success: true, user: { id: user._id, username: user.username, role: user.role } });
  } catch (err) {
    console.error("Register error:", err);
    res.status(500).json({ error: "Server error during registration" });
  }
});

app.post("/login", async (req, res) => {
  try {
    const { username, password, role } = req.body;
    if (!username || !password || !role) {
      return res.status(400).json({ error: "Missing credentials" });
    }
    const user = await User.findOne({ username: username, role: role.toLowerCase().trim() });
    if (!user) return res.status(400).json({ error: "Invalid credentials or role" });

    const match = await bcrypt.compare(password, user.password);
    if (!match) return res.status(400).json({ error: "Invalid credentials" });

    res.json({ success: true, user: { id: user._id, username: user.username, role: user.role } });
  } catch (err) {
    console.error("Login error:", err);
    res.status(500).json({ error: "Server error during login" });
  }
});

// Helper for drop-downs
app.get("/api/sectors", (req, res) => {
  const sectors = ["NYC Ruins", "Pittsburgh QZ", "Boston QZ", "Jackson County", "Atlanta Ruins"];
  res.json(sectors);
});

// Health check for deployment platforms
app.get("/api/health", (req, res) => {
  res.json({ status: "OK", db: mongoose.connection.readyState === 1 ? "connected" : "error" });
});

// Serve the HTML file explicitly
app.get("/", (req, res) => {
  res.sendFile(path.join(publicPath, "index.html"));
});

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ error: "Internal server error" });
});

const PORT = process.env.PORT || 5000;
app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
});