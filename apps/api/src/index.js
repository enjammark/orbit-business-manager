import app from "./app.js";
import { config } from "./config.js";
import { pool } from "./db.js";

const server = app.listen(config.port, "0.0.0.0", () => {
  console.log("Orbit API listening on " + config.port);
});

let stopping = false;
async function shutdown(signal) {
  if (stopping) return;
  stopping = true;
  console.log("Received " + signal + "; shutting down Orbit API");
  server.close(async error => {
    if (error) console.error("HTTP server shutdown failed", error);
    try {
      await pool.end();
      process.exitCode = error ? 1 : 0;
    } catch (poolError) {
      console.error("Database pool shutdown failed", poolError);
      process.exitCode = 1;
    }
  });
}

process.on("SIGTERM", () => shutdown("SIGTERM"));
process.on("SIGINT", () => shutdown("SIGINT"));
