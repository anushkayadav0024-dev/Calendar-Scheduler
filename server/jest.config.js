/** @type {import('jest').Config} */
module.exports = {
  testEnvironment: "node",
  testMatch: ["**/src/tests/**/*.test.js"],
  setupFiles: ["<rootDir>/src/tests/setupEnv.js"],
  testTimeout: 30000,
  clearMocks: true,
};
