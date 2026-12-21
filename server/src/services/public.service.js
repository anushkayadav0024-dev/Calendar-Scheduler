const prisma = require("../utils/prisma");
const AppError = require("../utils/appError");

// Safe public fields only — never expose email, passwordHash, or private metadata
const PUBLIC_EVENT_TYPE_SELECT = {
  id: true,
  title: true,
  slug: true,
  description: true,
  durationMin: true,
  bufferBeforeMin: true,
  bufferAfterMin: true,
  minNoticeHours: true,
  maxDaysAhead: true,
};

async function getPublicProfile(username) {
  const user = await prisma.user.findUnique({
    where: { username: username.toLowerCase() },
    select: {
      name: true,
      username: true,
      timezone: true,
      eventTypes: {
        where: { isActive: true },
        orderBy: { title: "asc" },
        select: PUBLIC_EVENT_TYPE_SELECT,
      },
    },
  });

  if (!user) {
    throw new AppError(404, "User not found");
  }

  return {
    host: {
      name: user.name,
      username: user.username,
      timezone: user.timezone,
    },
    eventTypes: user.eventTypes,
  };
}

async function getPublicEventType(username, slug) {
  const user = await prisma.user.findUnique({
    where: { username: username.toLowerCase() },
    select: {
      id: true,
      name: true,
      username: true,
      timezone: true,
    },
  });

  if (!user) {
    throw new AppError(404, "Event type not found");
  }

  const eventType = await prisma.eventType.findFirst({
    where: {
      userId: user.id,
      slug: slug.toLowerCase(),
      isActive: true,
    },
    select: PUBLIC_EVENT_TYPE_SELECT,
  });

  if (!eventType) {
    throw new AppError(404, "Event type not found");
  }

  return {
    host: {
      name: user.name,
      username: user.username,
      timezone: user.timezone,
    },
    eventType,
  };
}

module.exports = {
  getPublicProfile,
  getPublicEventType,
};
