const prisma = require("../utils/prisma");
const AppError = require("../utils/appError");

// Default categories seeded for every newly registered student
const DEFAULT_CATEGORIES = [
  { name: "DSA", color: "#6366f1" }, // indigo
  { name: "Web Dev", color: "#0ea5e9" }, // sky
  { name: "College", color: "#f59e0b" }, // amber
  { name: "Revision", color: "#10b981" }, // emerald
  { name: "Rest", color: "#ec4899" }, // pink
];

// Fetch a category only if it belongs to this user (404 avoids leaking other users' IDs)
async function findOwnedCategory(userId, categoryId) {
  const category = await prisma.category.findFirst({
    where: {
      id: categoryId,
      userId,
    },
  });

  if (!category) {
    throw new AppError(404, "Category not found");
  }

  return category;
}

async function listCategories(userId) {
  return prisma.category.findMany({
    where: { userId },
    orderBy: { name: "asc" },
  });
}

async function getCategoryById(userId, categoryId) {
  return findOwnedCategory(userId, categoryId);
}

async function createCategory(userId, { name, color }) {
  const existing = await prisma.category.findUnique({
    where: {
      userId_name: {
        userId,
        name,
      },
    },
  });

  if (existing) {
    throw new AppError(409, `You already have a category named "${name}"`);
  }

  return prisma.category.create({
    data: {
      userId,
      name,
      color: color.toLowerCase(),
    },
  });
}

async function updateCategory(userId, categoryId, data) {
  const existing = await findOwnedCategory(userId, categoryId);

  if (data.name && data.name !== existing.name) {
    const conflict = await prisma.category.findUnique({
      where: {
        userId_name: {
          userId,
          name: data.name,
        },
      },
    });

    if (conflict) {
      throw new AppError(
        409,
        `You already have a category named "${data.name}"`
      );
    }
  }

  return prisma.category.update({
    where: { id: existing.id },
    data: {
      ...(data.name !== undefined ? { name: data.name } : {}),
      ...(data.color !== undefined ? { color: data.color.toLowerCase() } : {}),
    },
  });
}

async function deleteCategory(userId, categoryId) {
  const existing = await findOwnedCategory(userId, categoryId);

  await prisma.category.delete({
    where: { id: existing.id },
  });
}

module.exports = {
  DEFAULT_CATEGORIES,
  listCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory,
};
