import test from "node:test";
import assert from "node:assert/strict";
import { MongoMemoryServer } from "mongodb-memory-server-core";
import { MongoClient } from "mongodb";
import { createApp, today } from "../server/app.js";

test("inventory lifecycle with a real temporary MongoDB", async (t) => {
  const db = await MongoMemoryServer.create();
  t.after(() => db.stop());
  const client = new MongoClient(db.getUri());
  const items = client.db("test").collection("items");
  const server = createApp(items).listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  t.after(async () => {
    server.close();
    await client.close();
  });
  const url = "http://127.0.0.1:" + server.address().port + "/api/items";
  const post = (path, body) =>
    fetch(url + path, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  const kit = { name: " Camera ", tag: "a-1" };
  assert.equal((await post("", { ...kit, name: "  " })).status, 400);
  assert.equal((await post("", kit)).status, 201);
  assert.equal((await post("", { ...kit, tag: "A-1" })).status, 409);
  const loan = { borrower: "Dev", due: today() };
  const checkout = (data = loan) => post("/A-1/checkout", data);
  for (const due of ["2000-01-01", "2099-02-30", null]) {
    assert.equal((await checkout({ ...loan, due })).status, 400);
  }
  assert.equal((await post("/missing/checkout", loan)).status, 404);
  const responses = await Promise.all([checkout(), checkout()]);
  assert.deepEqual(responses.map((r) => r.status).sort(), [200, 409]);
  const read = async () => (await (await fetch(url)).json()).items[0];
  const item = await read();
  assert.equal(item.name, "Camera");
  assert.equal(item.loan.borrower, "Dev");
  const giveBack = () => post("/A-1/return", { id: item.loan.id });
  assert.equal((await giveBack()).status, 200);
  assert.equal((await read()).loan, null);
  assert.equal((await checkout()).status, 200);
  assert.equal((await giveBack()).status, 409);
  assert.notEqual((await items.findOne({ _id: "A-1" })).loan.id, item.loan.id);
});
