const fs = require("fs").promises;
const path = require("path");

/**
 * Read and parse a JSON file strictly.
 * Missing files (ENOENT) return fallbackOnMissing; corrupt JSON or I/O errors throw.
 */
async function readJsonStrict(filePath, fallbackOnMissing) {
  let raw;
  try {
    raw = await fs.readFile(filePath, "utf8");
  } catch (err) {
    if (err && err.code === "ENOENT") {
      return fallbackOnMissing;
    }
    throw err;
  }
  return JSON.parse(raw);
}

/**
 * Write JSON atomically using a temporary file in the target directory followed by rename.
 */
async function writeJsonAtomic(filePath, data) {
  const dir = path.dirname(filePath);
  await fs.mkdir(dir, { recursive: true });
  const tmpPath = `${filePath}.${process.pid}.${Date.now()}.tmp`;
  try {
    await fs.writeFile(tmpPath, JSON.stringify(data, null, 2), "utf8");
    await fs.rename(tmpPath, filePath);
  } catch (err) {
    await fs.unlink(tmpPath).catch(() => {});
    throw err;
  }
}

module.exports = {
  readJsonStrict,
  writeJsonAtomic,
};
