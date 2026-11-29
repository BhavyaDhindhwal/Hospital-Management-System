
const express = require("express");
const router = express.Router();

const {
  getAllDepartments,
  getDepartmentById,
  createDepartment,
  updateDepartment,
  deleteDepartment
} = require("../controllers/departmentController");

const {
  authenticateToken,
  authorizeRoles
} = require("../middleware/authMiddleware");

// Public: View departments
router.get("/", getAllDepartments);
router.get("/:id", getDepartmentById);

// Admin only: Manage departments
router.post(
  "/",
  authenticateToken,
  authorizeRoles("admin"),
  createDepartment
);

router.put(
  "/:id",
  authenticateToken,
  authorizeRoles("admin"),
  updateDepartment
);

router.delete(
  "/:id",
  authenticateToken,
  authorizeRoles("admin"),
  deleteDepartment
);

module.exports = router;
