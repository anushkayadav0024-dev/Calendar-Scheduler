const prisma = require("../utils/prisma");
const AppError = require("../utils/appError");

// Converts a title like "30 Min Intro Call!" into "30-min-intro-call"
function generateSlugFromTitle(title) {
  return title
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");
}

// Helper: fetch an event type only if it belongs to this host.
// Returning 404 (not 403) avoids revealing whether someone else's ID exists.
async function findOwnedEventType(userId, eventTypeId) {
  const eventType = await prisma.eventType.findFirst({
    where: {
      id: eventTypeId,
      userId,
    },
  });

  if (!eventType) {
    throw new AppError(404, "Event type not found");
  }

  return eventType;
}

async function listEventTypes(userId) {
  return prisma.eventType.findMany({
    where: { userId },
    orderBy: { title: "asc" },
  });
}

async function getEventTypeById(userId, eventTypeId) {
  return findOwnedEventType(userId, eventTypeId);
}

async function createEventType(userId, data) {
  const slug = data.slug || generateSlugFromTitle(data.title);

  if (!slug) {
    throw new AppError(
      400,
      "Could not generate a valid slug from title. Please provide a slug explicitly."
    );
  }

  // Ensure slug is unique for this user (other users may still reuse the same slug)
  const existing = await prisma.eventType.findUnique({
    where: {
      userId_slug: {
        userId,
        slug,
      },
    },
  });

  if (existing) {
    throw new AppError(409, `You already have an event type with slug "${slug}"`);
  }

  return prisma.eventType.create({
    data: {
      userId,
      title: data.title,
      slug,
      description: data.description ?? null,
      durationMin: data.durationMin,
      bufferBeforeMin: data.bufferBeforeMin,
      bufferAfterMin: data.bufferAfterMin,
      minNoticeHours: data.minNoticeHours,
      maxDaysAhead: data.maxDaysAhead,
      isActive: data.isActive,
    },
  });
}

async function updateEventType(userId, eventTypeId, data) {
  const existing = await findOwnedEventType(userId, eventTypeId);

  // Only check uniqueness if the slug is actually being changed
  if (data.slug && data.slug !== existing.slug) {
    const conflict = await prisma.eventType.findUnique({
      where: {
        userId_slug: {
          userId,
          slug: data.slug,
        },
      },
    });

    if (conflict) {
      throw new AppError(
        409,
        `You already have an event type with slug "${data.slug}"`
      );
    }
  }

  return prisma.eventType.update({
    where: { id: existing.id },
    data,
  });
}

async function deleteEventType(userId, eventTypeId) {
  const existing = await findOwnedEventType(userId, eventTypeId);

  await prisma.eventType.delete({
    where: { id: existing.id },
  });
}

module.exports = {
  listEventTypes,
  getEventTypeById,
  createEventType,
  updateEventType,
  deleteEventType,
};
