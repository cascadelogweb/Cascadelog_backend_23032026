const express = require("express");
const router = express.Router();
const multer = require("multer");
const {
  submitChallenge,
  checkTodaySubmission,
  getMonthlySubmissions,
  getConsistencyStats,
} = require("../controllers/submissionController");
const authenticateSession = require("../middleware/authMiddleware");

const storage = multer.memoryStorage();
const upload = multer({
  storage: storage,
  limits: { fileSize: 2 * 1024 * 1024 },
});

// 1. Submit or Update Route (Handles both via existingId check)
router.post(
  "/submit",
  authenticateSession,
  upload.fields([{ name: "html" }, { name: "css" }, { name: "js" }]),
  submitChallenge,
);

// 2. Status & Stats Routes
router.get("/check-today", authenticateSession, checkTodaySubmission);
router.get("/gallery", authenticateSession, getMonthlySubmissions);
router.get("/consistency", authenticateSession, getConsistencyStats);

module.exports = router;
