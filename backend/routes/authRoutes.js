
const express = require("express");
const { body } = require("express-validator");

const {
  register,
  login
} = require("../controllers/authController");

const validateRequest = require("../middleware/validateRequest");

const router = express.Router();

// Patient Registration
router.post(
  "/register",
  [
    body("full_name")
      .trim()
      .notEmpty()
      .withMessage("Full name is required"),

    body("email")
      .trim()
      .isEmail()
      .withMessage("Enter a valid email"),

    body("password")
      .isString()
      .isLength({ min: 8 })
      .withMessage("Password must contain at least 8 characters"),

    body("phone")
      .optional({ values: "falsy" })
      .isMobilePhone("any")
      .withMessage("Enter a valid phone number")
  ],
  validateRequest,
  register
);

// Login
router.post(
  "/login",
  [
    body("email")
      .trim()
      .isEmail()
      .withMessage("Enter a valid email"),

    body("password")
      .isString()
      .notEmpty()
      .withMessage("Password is required")
  ],
  validateRequest,
  login
);

module.exports = router;
