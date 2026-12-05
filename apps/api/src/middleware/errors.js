export function notFound(req, res) {
  res.status(404).json({ error: "Route not found", path: req.originalUrl });
}

export function errors(err, req, res, next) {
  if (res.headersSent) return next(err);
  if (err?.type === "entity.parse.failed") return res.status(400).json({ error: "Request body contains invalid JSON" });
  if (err?.type === "entity.too.large") return res.status(413).json({ error: "Request body is too large" });
  if (err?.code === "ORIGIN_NOT_ALLOWED") return res.status(403).json({ error: "Origin is not allowed" });
  if (err?.name === "ZodError") {
    return res.status(400).json({
      error: "Invalid input",
      details: err.issues.map(issue => ({ field: issue.path.join("."), message: issue.message }))
    });
  }
  if (err?.code === "23505") return res.status(409).json({ error: "That record already exists" });
  if (err?.code === "23503") return res.status(400).json({ error: "A related record does not exist" });
  if (err?.code === "23514") return res.status(400).json({ error: "A value violates a data rule" });

  console.error("API error", req.method, req.originalUrl, err?.message);
  return res.status(500).json({ error: "An unexpected server error occurred" });
}
