const jwt = require("jsonwebtoken");
const prisma = require("../utils/prisma");
const AppError = require("../utils/appError");
const { PUBLIC_USER_SELECT, getJwtSecret } = require("../services/auth.service");

// Protects routes by verifying "Authorization: Bearer <token>".
// If valid, attaches the public user object (without passwordHash) to req.user.
async function requireAuth(req, res, next) {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      throw new AppError(401, "Authorization token is required");
    }

    const token = authHeader.slice("Bearer ".length).trim();
    if (!token) {
      throw new AppError(401, "Authorization token is required");
    }

    const payload = jwt.verify(token, getJwtSecret());

    const user = await prisma.user.findUnique({
      where: { id: payload.sub },
      select: PUBLIC_USER_SELECT,
    });

    if (!user) {
      throw new AppError(401, "User associated with this token no longer exists");
    }

    req.user = user;
    return next();
  } catch (err) {
    return next(err);
  }
}

module.exports = requireAuth;
