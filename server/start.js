import { MongoClient } from "mongodb";
import { randomUUID } from "node:crypto";
import { createApp } from "./app.js";

const demo = process.argv.includes("--demo");
const temporary = demo
  ? await (
      await import("mongodb-memory-server-core")
    ).MongoMemoryServer.create()
  : null;
const client = new MongoClient(
  temporary?.getUri() ||
    process.env.MONGODB_URI ||
    "mongodb://127.0.0.1:27017/kitroom",
  { serverSelectionTimeoutMS: 5000 },
);
try {
  await client.connect();
  const items = client.db().collection("items");
  if (demo) {
    const due = (days) =>
      new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);
    await items.insertMany(
      [
        "Sony A7 IV",
        "RØDE Wireless GO",
        "Manfrotto Tripod",
        "Aputure Light Panel",
        "Canon EOS R6",
        "Zoom H6 Recorder",
      ].map((name, i) => ({
        name,
        _id: "KR-10" + (i + 1),
        loan:
          i % 2
            ? {
                id: randomUUID(),
                borrower: ["Maya Rao", "Arjun Das", "Sam Lee"][
                  Math.floor(i / 2)
                ],
                due: due(i - 2),
              }
            : null,
      })),
    );
  }
  const port = Number(process.env.PORT || 3000);
  createApp(items).listen(port, "127.0.0.1", () =>
    console.log("Kitroom at http://127.0.0.1:" + port),
  );
} catch (error) {
  console.error(
    "Could not start Kitroom. Check MongoDB and MONGODB_URI.",
    error.name,
  );
  await client.close();
  await temporary?.stop();
  process.exitCode = 1;
}
