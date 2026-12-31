// Safety guard: ensure Jest ALWAYS runs against a dedicated TEST_DATABASE_URL
// and never touches the production DATABASE_URL.
require("dotenv").config();

const testUrl = process.env.TEST_DATABASE_URL;
const prodUrl = process.env.DATABASE_URL;

if (!testUrl) {
  throw new Error(
    "Refusing to run tests: TEST_DATABASE_URL is not set. Set it to a separate test PostgreSQL database (never production)."
  );
}

if (prodUrl && testUrl === prodUrl) {
  throw new Error(
    "Refusing to run tests: TEST_DATABASE_URL matches DATABASE_URL. Tests must use a separate database from production."
  );
}

// Point Prisma exclusively at the test database for this Jest run
process.env.DATABASE_URL = testUrl;
