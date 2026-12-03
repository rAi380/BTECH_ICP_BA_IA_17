"use strict";

/**
 * Tiny logger. The level comes from LOG_LEVEL (silent | error | warn | info | debug).
 * Default is "warn" so that normal runs and tests stay quiet.
 */
const LEVELS = { silent: 0, error: 1, warn: 2, info: 3, debug: 4 };

function currentLevel() {
  const name = String(process.env.LOG_LEVEL || "warn").toLowerCase();
  return LEVELS[name] !== undefined ? LEVELS[name] : LEVELS.warn;
}

function createLogger(scope = "core-generator") {
  const write = (level, method, args) => {
    if (LEVELS[level] <= currentLevel()) {
      // eslint-disable-next-line no-console
      console[method](`[${scope}] ${level.toUpperCase()}:`, ...args);
    }
  };
  return {
    error: (...args) => write("error", "error", args),
    warn: (...args) => write("warn", "warn", args),
    info: (...args) => write("info", "log", args),
    debug: (...args) => write("debug", "log", args),
  };
}

module.exports = { createLogger, LEVELS };
