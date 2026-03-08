const express = require("express");
const { MongoClient, ObjectId } = require("mongodb");
const cors = require("cors");
const rateLimit = require("express-rate-limit");
const sanitizeHtml = require("sanitize-html");

const app = express();

app.use(cors());
app.use(express.json());

const PORT = 3001;

// ----------------------------
// ADMIN TOKEN (ndryshoje)
// ----------------------------

const ADMIN_TOKEN = "change_this_super_secret_token";

function checkAdmin(req, res, next) {

  const token = req.headers["admin-token"];

  if (token !== ADMIN_TOKEN) {
    return res.status(403).json({ error: "Unauthorized" });
  }

  next();

}

// ----------------------------
// RATE LIMIT (anti spam)
// ----------------------------

const commentLimiter = rateLimit({

  windowMs: 60 * 1000,
  max: 5,
  message: {
    error: "Too many comments. Try again later."
  }

});

// ----------------------------
// MongoDB
// ----------------------------

const uri = "mongodb://127.0.0.1:27017";

const client = new MongoClient(uri);

let commentsCollection;

async function startServer() {

  try {

    await client.connect();

    console.log("Connected to MongoDB");

    const db = client.db("zero777db");

    commentsCollection = db.collection("comments");

  } catch (error) {

    console.error("MongoDB connection error:", error);

    process.exit();

  }

}

startServer();

// ----------------------------
// POST COMMENT
// ----------------------------

app.post("/comments", commentLimiter, async (req, res) => {

  try {

    let { user, text } = req.body;

    if (!user || !text) {
      return res.status(400).json({ error: "Missing user or text" });
    }

    // sanitize
    user = sanitizeHtml(user);
    text = sanitizeHtml(text);

    // length check
    if (user.length > 50) {
      return res.status(400).json({ error: "Username too long" });
    }

    if (text.length > 1000) {
      return res.status(400).json({ error: "Comment too long" });
    }

    const comment = {

      user,
      text,
      approved: false,
      reports: 0,
      createdAt: new Date(),
      ip: req.ip

    };

    await commentsCollection.insertOne(comment);

    res.json({
      status: "Comment submitted and waiting for approval"
    });

  } catch (err) {

    console.error(err);

    res.status(500).json({ error: "Server error" });

  }

});

// ----------------------------
// GET APPROVED COMMENTS
// ----------------------------

app.get("/comments", async (req, res) => {

  try {

    const approvedComments = await commentsCollection
      .find({ approved: true })
      .sort({ createdAt: -1 })
      .limit(100)
      .toArray();

    res.json(approvedComments);

  } catch (err) {

    res.status(500).json({ error: "Server error" });

  }

});

// ----------------------------
// REPORT COMMENT
// ----------------------------

app.post("/comments/report/:id", async (req, res) => {

  try {

    const id = req.params.id;

    await commentsCollection.updateOne(
      { _id: new ObjectId(id) },
      { $inc: { reports: 1 } }
    );

    res.json({ status: "Comment reported" });

  } catch (err) {

    res.status(500).json({ error: "Server error" });

  }

});

// ----------------------------
// ADMIN: GET PENDING COMMENTS
// ----------------------------

app.get("/admin/pending", checkAdmin, async (req, res) => {

  try {

    const pendingComments = await commentsCollection
      .find({ approved: false })
      .sort({ createdAt: -1 })
      .toArray();

    res.json(pendingComments);

  } catch (err) {

    res.status(500).json({ error: "Server error" });

  }

});

// ----------------------------
// ADMIN: GET REPORTED COMMENTS
// ----------------------------

app.get("/admin/reported", checkAdmin, async (req, res) => {

  try {

    const reported = await commentsCollection
      .find({ reports: { $gt: 0 } })
      .sort({ reports: -1 })
      .toArray();

    res.json(reported);

  } catch (err) {

    res.status(500).json({ error: "Server error" });

  }

});

// ----------------------------
// ADMIN: APPROVE COMMENT
// ----------------------------

app.post("/admin/approve/:id", checkAdmin, async (req, res) => {

  try {

    const id = req.params.id;

    await commentsCollection.updateOne(

      { _id: new ObjectId(id) },

      { $set: { approved: true } }

    );

    res.json({ status: "Comment approved" });

  } catch (err) {

    res.status(500).json({ error: "Server error" });

  }

});

// ----------------------------
// ADMIN: DELETE COMMENT
// ----------------------------

app.delete("/admin/delete/:id", checkAdmin, async (req, res) => {

  try {

    const id = req.params.id;

    await commentsCollection.deleteOne({
      _id: new ObjectId(id)
    });

    res.json({ status: "Comment deleted" });

  } catch (err) {

    res.status(500).json({ error: "Server error" });

  }

});

// ----------------------------
// ADMIN: RESET REPORTS
// ----------------------------

app.post("/admin/resetReports/:id", checkAdmin, async (req, res) => {

  try {

    const id = req.params.id;

    await commentsCollection.updateOne(

      { _id: new ObjectId(id) },

      { $set: { reports: 0 } }

    );

    res.json({ status: "Reports reset" });

  } catch (err) {

    res.status(500).json({ error: "Server error" });

  }

});

// ----------------------------
// SERVER START
// ----------------------------

app.listen(PORT, () => {

  console.log(`Comments server running on port ${PORT}`);

});

// ----------------------------
// CLEAN SHUTDOWN
// ----------------------------

process.on("SIGINT", async () => {

  console.log("Closing MongoDB connection...");

  await client.close();

  process.exit();

});