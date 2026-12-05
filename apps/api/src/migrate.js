import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { pool } from "./db.js";

const migrations = [
  "../sql/001_initial_schema.sql",
  "../sql/002_completion_activity.sql"
];

try {
  for (const migration of migrations) {
    const path = new URL(migration, import.meta.url);
    const sql = await readFile(fileURLToPath(path), "utf8");
    await pool.query(sql);
    console.log("Applied " + migration);
  }
} catch (error) {
  console.error("Database migration failed:", error.message);
  process.exitCode = 1;
} finally {
  await pool.end();
}
