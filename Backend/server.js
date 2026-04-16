const express = require("express");
const mysql = require("mysql2");
const multer = require("multer");
const AWS = require("aws-sdk");
const cors = require("cors");

const app = express();
app.use(cors());
app.use(express.json());

// ================= DB CONNECTION =================
const db = mysql.createConnection({
  host: "uts-final-val.cipgq4aeydx4.us-east-1.rds.amazonaws.com",
  user: "admin",
  password: "Password123."
});

// ================= S3 CONFIG (FIXED) =================
require("dotenv").config();

const s3 = new AWS.S3({
  accessKeyId: process.env.AWS_ACCESS_KEY,
  secretAccessKey: process.env.AWS_SECRET_KEY,
  region: "us-east-1"
});

const upload = multer({ storage: multer.memoryStorage() });

// ================= INIT DB =================
db.connect(err => {
  if (err) {
    console.error("DB ERROR:", err);
  } else {
    console.log("DB CONNECTED");

    db.query("CREATE DATABASE IF NOT EXISTS uts_val", (err) => {
      if (err) return console.error("DB CREATE ERROR:", err);

      console.log("Database ready");

      db.changeUser({ database: "uts_val" }, (err) => {
        if (err) return console.error("USE DB ERROR:", err);

        console.log("Using uts_val");

        db.query(`
          CREATE TABLE IF NOT EXISTS schedules (
            id INT AUTO_INCREMENT PRIMARY KEY,
            wilayah VARCHAR(255),
            jenis VARCHAR(100),
            tanggal DATE,
            foto_url TEXT
          )
        `, (err) => {
          if (err) console.error("TABLE ERROR:", err);
          else console.log("Table ready");
        });
      });
    });
  }
});

// ================= GET =================
app.get("/api/schedule", (req, res) => {
  db.query("SELECT * FROM schedules", (err, result) => {
    if (err) return res.status(500).json(err);
    res.json(result);
  });
});

// ================= POST =================
app.post("/api/schedule", upload.single("foto"), async (req, res) => {
  const { wilayah, jenis, tanggal } = req.body;

  let foto_url = null;

  try {
    if (req.file) {
      const params = {
        Bucket: "uts-val-bucket",
        Key: Date.now() + "_" + req.file.originalname,
        Body: req.file.buffer,
        ContentType: req.file.mimetype
      };

      const uploadResult = await s3.upload(params).promise();
      foto_url = uploadResult.Location;
    }

    db.query(
      "INSERT INTO schedules (wilayah, jenis, tanggal, foto_url) VALUES (?, ?, ?, ?)",
      [wilayah, jenis, tanggal, foto_url],
      (err) => {
        if (err) return res.status(500).json(err);
        res.json({ message: "Data berhasil ditambah" });
      }
    );

  } catch (error) {
    console.error("UPLOAD ERROR:", error);
    res.status(500).json({ error: "Upload gagal" });
  }
});

// ================= DELETE =================
app.delete("/api/schedule/:id", (req, res) => {
  db.query("DELETE FROM schedules WHERE id=?", [req.params.id], (err) => {
    if (err) return res.status(500).json(err);
    res.json({ message: "Deleted" });
  });
});

app.listen(3000, () => console.log("Server jalan di port 3000"));