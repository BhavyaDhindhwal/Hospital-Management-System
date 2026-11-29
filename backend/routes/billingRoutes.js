
const express = require("express");
const router = express.Router();

const {
  getAllBills,
  getMyBills,
  getBillById,
  createBill,
  recordPayment,
  getBillPayments,
} = require("../controllers/billingController");

const {
  authenticateToken,
  authorizeRoles,
} = require("../middleware/authMiddleware");

// Admin: Get all bills
router.get(
  "/",
  authenticateToken,
  authorizeRoles("admin"),
  getAllBills
);

// Patient: Get own bills
router.get(
  "/my-bills",
  authenticateToken,
  authorizeRoles("patient"),
  getMyBills
);

// Admin: Create bill
router.post(
  "/",
  authenticateToken,
  authorizeRoles("admin"),
  createBill
);

// Admin or patient: Get bill details
router.get(
  "/:id",
  authenticateToken,
  authorizeRoles("admin", "patient"),
  getBillById
);

// Admin: Record payment
router.post(
  "/:id/payments",
  authenticateToken,
  authorizeRoles("admin"),
  recordPayment
);

// Admin or patient: Get payment history
router.get(
  "/:id/payments",
  authenticateToken,
  authorizeRoles("admin", "patient"),
  getBillPayments
);

module.exports = router;
