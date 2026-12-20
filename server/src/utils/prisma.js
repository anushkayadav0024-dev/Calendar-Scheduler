const { PrismaClient } = require("@prisma/client");

// Single shared PrismaClient instance across the entire backend.
// Creating a new client per request would exhaust database connections.
const prisma = new PrismaClient();

module.exports = prisma;
