
const express = require("express");
const router = express.Router();

// ==========================================
// MEDICINE CONTROLLERS
// ==========================================

const {
  getAllMedicines,
  getMedicineById,
  addMedicine,
  updateMedicine,
  deleteMedicine,
  getLowStockMedicines
} = require("../controllers/medicineController");

// ==========================================
// AUTHENTICATION MIDDLEWARE
// ==========================================

const {
  authenticateToken,
  authorizeRoles
} = require("../middleware/authMiddleware");

// ==========================================
// GET ALL MEDICINES
// Admin + Doctor
// ==========================================

router.get(
  "/",
  authenticateToken,
  authorizeRoles("admin", "doctor"),
  getAllMedicines
);

// ==========================================
// GET LOW STOCK MEDICINES
// Admin Only
// IMPORTANT: Keep this before /:id
// ==========================================

router.get(
  "/low-stock",
  authenticateToken,
  authorizeRoles("admin"),
  getLowStockMedicines
);

// ==========================================
// GET MEDICINE BY ID
// Admin + Doctor
// ==========================================

router.get(
  "/:id",
  authenticateToken,
  authorizeRoles("admin", "doctor"),
  getMedicineById
);

// ==========================================
// ADD NEW MEDICINE
// Admin Only
// ==========================================

router.post(
  "/",
  authenticateToken,
  authorizeRoles("admin"),
  addMedicine
);

// ==========================================
// UPDATE MEDICINE
// Admin Only
// ==========================================

router.put(
  "/:id",
  authenticateToken,
  authorizeRoles("admin"),
  updateMedicine
);

// ==========================================
// DELETE MEDICINE
// Admin Only
// ==========================================

router.delete(
  "/:id",
  authenticateToken,
  authorizeRoles("admin"),
  deleteMedicine
);

// ==========================================
// EXPORT ROUTER
// ==========================================

module.exports = router;
