# Kitroom

A checkout desk for small teams sharing cameras, microphones and other equipment. Each physical item gets one tag. Staff can see who has it, when it is due and whether it can be lent out again.

![Kitroom inventory showing available, borrowed and overdue equipment](desk.jpg)

## Run locally

Use Node.js 24 and npm. From a terminal run

```sh
git clone https://github.com/A4AYUSH04/kitroom-mern.git
cd kitroom-mern
npm ci
npm run build
npm run demo
```

Open http://127.0.0.1:3000. Demo mode starts a temporary MongoDB process with six sample items. The first demo or test downloads a MongoDB binary (about 600 MB on Windows). Allow time and internet access for this step. Demo changes disappear when you stop the process.

For persistent data, start MongoDB locally and run `npm start` after building. The default is `mongodb://127.0.0.1:27017/kitroom`. To use another database, set the MONGODB_URI environment variable with a database name before starting. Keep credentials out of Git. PORT defaults to 3000.

## One-minute walkthrough

1. Select Overdue to see which loans need follow-up. Select All equipment to reset.
2. Add a tripod with tag TR-42. Try adding tr-42 again to see duplicate protection.
3. Check out TR-42 to a borrower with today's UTC date. Reload and search by borrower.
4. Select Return and confirm receipt. Search for TR-42 and check that it is available again.

## How it works

React renders the searchable inventory and a shared dialog for adding, lending and returning items. Vite builds the client. Node.js runs Express, which serves both the build and the JSON API. The MongoDB driver connects in server/start.js and passes the items collection to createApp in server/app.js. This keeps database setup outside the handlers and lets tests supply an isolated collection.

| Request | Input | Result |
| --- | --- | --- |
| GET /api/items | None | Inventory sorted by tag and current UTC date |
| POST /api/items | name, tag | Created item (201) |
| POST /api/items/:tag/checkout | borrower, due (YYYY-MM-DD) | Updated item with a loan ID |
| POST /api/items/:tag/return | id of current loan | Updated item with loan cleared |

The normalized tag is MongoDB's unique _id. A loan is embedded in the item. Checkout updates only a document with a null loan, so two concurrent requests cannot both succeed. A return must match the current loan ID. This protects a new borrower if an older return is retried. Invalid input gets 400, unknown tags 404 and conflicts 409.

## Verification

Run `npm test` for the Node integration test. It uses an isolated MongoDB process and real HTTP requests. It checks invalid names and dates, duplicate tags, missing records, competing checkouts, returns and stale requests. A separate Chrome smoke test during development covered creation, search, checkout, reload and return at mobile width.

## AI development experience

OpenAI Codex assisted with implementation, testing and documentation. The Code0 VS Code extension (frigga.code0 2.3.4) was used through its bundled local indexer on commit 6029d33. The following reviews used its generated catalog directly. No Code0 chat session was used.

| Activity | Code0 contribution | Independent check and outcome |
| --- | --- | --- |
| Check API coverage | The route index identified four Express handlers. | Compared the methods and paths with test/api.test.js. All four were exercised successfully. |
| Trace the checkout UI | The symbol index located Editor, submit, api and refresh. The HTTP index exposed the base path only. | Inspected the dynamic URL construction and repeated checkout and return in Chrome. Reload confirmed the saved loan. |
| Review test isolation | The import graph showed that both startup and tests import server/app.js. | Checked that tests inject their own temporary collection and repeated the integration test. No persistent database was required. |
| Check concurrent writes | The index located change but reported zero database accesses. | Inspected findOneAndUpdate and tested competing writes directly. One checkout succeeded and one returned 409. A stale return left the newer loan intact. |

## Scope

Designed for a trusted local desk. No authentication, audit history or automatic cross-device refresh. Use Refresh after changes from another session or at UTC midnight. The On loan filter excludes overdue items. The client loads the entire collection, which suits a small inventory. Add access controls before exposing the service publicly.
