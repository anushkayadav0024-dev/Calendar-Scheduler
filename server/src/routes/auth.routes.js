const express = require("express");
const { rateLimit } = require("express-rate-limit");
const validate = require("../middleware/validate");
const requireAuth = require("../middleware/auth");
const authController = require("../controllers/auth.controller");
const {
  registerSchema,
  loginSchema,
  updateMeSchema,
} = require("../utils/authSchemas");

const router = express.Router();

// Limit auth requests per IP to slow down brute-force and spam signups
const authLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 20, // max 20 requests per window per IP
  standardHeaders: true,
  legacyHeaders: false,
  message: {
    error: "Too many authentication attempts. Please try again in 15 minutes.",
  },
});

router.use(authLimiter);

router.post("/register", validate(registerSchema), authController.register);
router.post("/login", validate(loginSchema), authController.login);
router.get("/me", requireAuth, authController.me);
router.patch(
  "/me",
  requireAuth,
  validate(updateMeSchema),
  authController.updateMe
);

module.exports = router;
