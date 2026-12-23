const bcrypt = require("bcryptjs");
const jwt = require("jsonwebtoken");
const prisma = require("../utils/prisma");
const AppError = require("../utils/appError");
const { DEFAULT_CATEGORIES } = require("./category.service");

const SALT_ROUNDS = 10;

// Fields safe to return to clients — passwordHash is intentionally excluded.
const PUBLIC_USER_SELECT = {
  id: true,
  name: true,
  email: true,
  username: true,
  timezone: true,
  defaultRemindBeforeMin: true,
  emailReminders: true,
  createdAt: true,
};

function getJwtSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("JWT_SECRET is not set in environment variables");
  }
  return secret;
}

function signToken(userId) {
  return jwt.sign({ sub: userId }, getJwtSecret(), {
    expiresIn: process.env.JWT_EXPIRES_IN || "7d",
  });
}

async function registerUser({ name, email, password, username, timezone }) {
  // Check email and username uniqueness so we can return clear 409 messages
  const existingEmail = await prisma.user.findUnique({ where: { email } });
  if (existingEmail) {
    throw new AppError(409, "Email is already registered");
  }

  const existingUsername = await prisma.user.findUnique({
    where: { username },
  });
  if (existingUsername) {
    throw new AppError(409, "Username is already taken");
  }

  // Hash password with bcrypt before saving (never store plain-text passwords)
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  const user = await prisma.user.create({
    data: {
      name,
      email,
      passwordHash,
      username,
      timezone: timezone || "UTC",
      // Seed default student planner categories atomically with the new user
      categories: {
        create: DEFAULT_CATEGORIES,
      },
    },
    select: PUBLIC_USER_SELECT,
  });

  const token = signToken(user.id);
  return { token, user };
}

async function loginUser({ email, password }) {
  const userWithHash = await prisma.user.findUnique({
    where: { email },
  });

  // Always return the same generic error whether the email doesn't exist
  // or the password is wrong, so attackers can't enumerate accounts.
  if (!userWithHash) {
    throw new AppError(401, "Invalid email or password");
  }

  const isValid = await bcrypt.compare(password, userWithHash.passwordHash);
  if (!isValid) {
    throw new AppError(401, "Invalid email or password");
  }

  const token = signToken(userWithHash.id);

  // Exclude passwordHash from the returned user object
  const { passwordHash, ...user } = userWithHash;
  return { token, user };
}

async function getCurrentUser(userId) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: PUBLIC_USER_SELECT,
  });

  if (!user) {
    throw new AppError(401, "User account no longer exists");
  }

  return user;
}

async function updateCurrentUser(userId, data) {
  return prisma.user.update({
    where: { id: userId },
    data,
    select: PUBLIC_USER_SELECT,
  });
}

module.exports = {
  PUBLIC_USER_SELECT,
  getJwtSecret,
  registerUser,
  loginUser,
  getCurrentUser,
  updateCurrentUser,
};
