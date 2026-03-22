const express = require("express");
const router = express.Router();
const authenticateSession = require("../middleware/authMiddleware");
const { getAllUsers, deleteUser, getGlobalActivity, updateActivity, deleteActivity, toggleUserBlock, toggleActivityVisibility } = require("../controllers/adminController");

const isAdmin = (req, res, next) => {
    try {
        const adminEmail = "CascadeAdmin@gmail.com".toLowerCase().trim();
        if (!req.user || !req.user.email) {
            return res.status(401).json({ error: "Session authentication failed." });
        }
        const userEmail = req.user.email.toLowerCase().trim();
        console.log(`[ADMIN-AUTH] Verifying ${userEmail} against ${adminEmail}`);
        if (userEmail !== adminEmail) {
            console.warn(`[ADMIN-AUTH] REJECTED: ${userEmail}`);
            return res.status(403).json({ error: "Access denied. Admin only." });
        }
        console.log(`[ADMIN-AUTH] GRANTED: ${userEmail}`);
        next();
    } catch (e) {
        console.error("[ADMIN-AUTH] Middleware Crash:", e.message);
        res.status(500).json({ error: "Internal Auth Error" });
    }
};

const multer = require("multer");
const storage = multer.memoryStorage();
const upload = multer({
    storage: storage,
    limits: { fileSize: 2 * 1024 * 1024 },
});

router.get("/users", authenticateSession, isAdmin, getAllUsers);
router.get("/activity", authenticateSession, isAdmin, getGlobalActivity);
router.put("/activity/:id", authenticateSession, isAdmin, upload.fields([{ name: "html" }, { name: "css" }, { name: "js" }]), updateActivity);
router.put("/activity-visibility/:id", authenticateSession, isAdmin, toggleActivityVisibility);
router.put("/user-block/:id", authenticateSession, isAdmin, toggleUserBlock);
router.delete("/activity/:id", authenticateSession, isAdmin, deleteActivity);
router.delete("/user/:id", authenticateSession, isAdmin, deleteUser);

module.exports = router;
