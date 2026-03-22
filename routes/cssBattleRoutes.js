const express = require("express");
const router = express.Router();
const multer = require("multer");
const { submitBattle, getAllBattles, deleteBattle, updateBattle } = require("../controllers/cssBattleController");
const authenticateSession = require("../middleware/authMiddleware");

const storage = multer.memoryStorage();
const upload = multer({
  storage: storage,
  limits: { fileSize: 5 * 1024 * 1024 }, // 5 MB limits
});

// Submit Battle Route
router.post(
  "/submit",
  authenticateSession,
  upload.fields([{ name: "html" }, { name: "css" }, { name: "js" }]),
  submitBattle
);

// Get All Battles Route
router.get("/all", authenticateSession, getAllBattles);

// Delete Battle
router.delete("/:id", authenticateSession, deleteBattle);

// Update Battle Title
router.put("/:id", authenticateSession, updateBattle);

module.exports = router;
