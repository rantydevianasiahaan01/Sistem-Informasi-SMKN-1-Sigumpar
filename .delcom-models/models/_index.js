import { readdir } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const entries = await readdir(__dirname, {
  recursive: true,
  withFileTypes: true,
});

const modelFiles = entries
  .filter(
    (entry) =>
      entry.isFile() &&
      entry.name.endsWith("Model.js") &&
      entry.name !== path.basename(__filename)
  )
  .sort((a, b) => a.name.localeCompare(b.name));

const models = [];

for (const entry of modelFiles) {
  const filePath = path.join(entry.parentPath, entry.name);
  const module = await import(pathToFileURL(filePath).href);

  if (module.default) {
    models.push(module.default);
  }
}

export default models;
