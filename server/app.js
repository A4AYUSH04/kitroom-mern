import express from "express";
import { randomUUID } from "node:crypto";

export const today = () => new Date().toISOString().slice(0, 10);
function requireField(valid, message) {
  if (!valid) throw Object.assign(new Error(message), { status: 400 });
}
function field(value, max, label) {
  const text = typeof value === "string" ? value.trim() : "";
  requireField(
    text && text.length <= max,
    label + " must contain 1–" + max + " characters.",
  );
  return text;
}

export function createApp(items) {
  const app = express();
  app.use(express.json({ limit: "8kb" }));
  app.get("/api/items", async (req, res) => {
    res.json({
      today: today(),
      items: await items.find().sort({ _id: 1 }).toArray(),
    });
  });
  app.post("/api/items", async (req, res) => {
    const name = field(req.body?.name, 60, "Equipment name");
    const tag = field(req.body?.tag, 16, "Tag").toUpperCase();
    requireField(
      /^[A-Z0-9][A-Z0-9-]*$/.test(tag),
      "Use letters, digits and internal hyphens for the tag.",
    );
    const item = { _id: tag, name, loan: null };
    await items.insertOne(item);
    res.status(201).json(item);
  });
  async function change(tag, condition, loan, res) {
    const updated = await items.findOneAndUpdate(
      { _id: tag, ...condition },
      { $set: { loan } },
      { returnDocument: "after" },
    );
    if (updated) return res.json(updated);
    if (!(await items.findOne({ _id: tag })))
      return res.status(404).json({ error: "Unknown equipment tag." });
    res
      .status(409)
      .json({
        error: "Loan changed. Close this form and refresh the inventory.",
      });
  }
  app.post("/api/items/:tag/checkout", async (req, res) => {
    const borrower = field(req.body?.borrower, 60, "Borrower");
    const due = req.body?.due;
    requireField(
      typeof due === "string" &&
        /^\d{4}-\d{2}-\d{2}$/.test(due) &&
        Number.isFinite(Date.parse(due)) &&
        new Date(due).toISOString().startsWith(due) &&
        due >= today(),
      "Choose a valid date today or later (UTC).",
    );
    await change(
      req.params.tag,
      { loan: null },
      { id: randomUUID(), borrower, due },
      res,
    );
  });
  app.post("/api/items/:tag/return", async (req, res) => {
    const id = field(req.body?.id, 36, "Loan ID");
    await change(req.params.tag, { "loan.id": id }, null, res);
  });
  app.use("/api", (req, res) =>
    res.status(404).json({ error: "Unknown endpoint." }),
  );
  app.use(express.static("dist"));
  app.use((err, req, res, next) => {
    if (err.code === 11000)
      return res.status(409).json({ error: "That tag is already registered." });
    if (err.type === "entity.parse.failed")
      return res.status(400).json({ error: "Invalid JSON." });
    if (err.status === 400) return res.status(400).json({ error: err.message });
    if (err.status === 413)
      return res.status(413).json({ error: "Request too large." });
    console.error(err.name);
    res.status(500).json({ error: "Inventory unavailable. Please retry." });
  });
  return app;
}
