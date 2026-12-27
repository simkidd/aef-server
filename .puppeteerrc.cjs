const { join } = require('path');

/**
 * @type {import("puppeteer").Configuration}
 */
module.exports = {
  // Store Chrome inside the project directory so Render preserves it between build and runtime.
  cacheDirectory: join(__dirname, '.cache', 'puppeteer'),
};
