import React, { useState, useEffect, useRef } from "react";
import { createRoot } from "react-dom/client";
import {
  Boxes,
  Plus,
  Search,
  RefreshCw,
  Package,
  ArrowUpRight,
  CornerDownLeft,
  Clock3,
  CheckCircle2,
  Layers,
} from "lucide-react";
import "./style.css";

async function api(path = "", body) {
  const response = await fetch(
    "/api/items" + path,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {},
  );
  const data = await response.json();
  if (!response.ok) throw Error(data.error || "Request failed");
  return data;
}
const labels = ["All equipment", "Available", "On loan", "Overdue"];
const icons = [Layers, CheckCircle2, ArrowUpRight, Clock3];
function Editor({ item, today, close, refresh }) {
  const dialog = useRef();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    dialog.current.showModal();
  }, []);
  const action = !item._id
    ? "Add equipment"
    : item.loan
      ? "Return item"
      : "Check out";
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    const data = Object.fromEntries(new FormData(event.target));
    const path = item._id
      ? "/" + item._id + (item.loan ? "/return" : "/checkout")
      : "";
    try {
      await api(path, item.loan ? { id: item.loan.id } : data);
      close();
      refresh();
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  }
  return (
    <dialog
      ref={dialog}
      onCancel={(e) => (busy ? e.preventDefault() : close())}
    >
      <form onSubmit={submit}>
        <h2>{action}</h2>
        {item._id && (
          <p>
            {item.name} · {item._id}
          </p>
        )}
        {!item._id ? (
          <>
            <label>
              Equipment name
              <input
                required
                maxLength={60}
                name="name"
                placeholder="e.g. Sony A7 IV"
              />
            </label>
            <label>
              Asset tag
              <input
                required
                maxLength={16}
                name="tag"
                placeholder="e.g. KR-101"
              />
            </label>
          </>
        ) : item.loan ? (
          <p>Confirm that {item.loan.borrower} has returned this item.</p>
        ) : (
          <>
            <label>
              Borrower
              <input required maxLength={60} name="borrower" />
            </label>
            <label>
              Due date (UTC)
              <input required type="date" name="due" min={today} />
            </label>
          </>
        )}
        {error && <p role="alert">{error}</p>}
        <footer>
          <button type="button" disabled={busy} onClick={close}>
            Cancel
          </button>
          <button className="primary" disabled={busy}>
            {busy ? "Saving…" : action}
          </button>
        </footer>
      </form>
    </dialog>
  );
}

function App() {
  const [{ items, today }, setData] = useState({ items: [], today: "" });
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState(0);
  const [query, setQuery] = useState("");
  const [editor, setEditor] = useState(null);
  async function refresh() {
    setBusy(true);
    try {
      setData(await api());
      setError("");
    } catch {
      setError("Could not load inventory. Check the server and refresh.");
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    refresh();
  }, []);
  const status = (i) => (!i.loan ? 1 : i.loan.due < today ? 3 : 2);
  const rows = items.filter(
    (i) =>
      (!filter || filter === status(i)) &&
      [i.name, i._id, i.loan?.borrower]
        .join(" ")
        .toLowerCase()
        .includes(query.trim().toLowerCase()),
  );
  return (
    <>
      <header>
        <div>
          <Boxes size={28} />
          Kitroom<span>Equipment desk</span>
        </div>
      </header>
      <main>
        <section>
          <h1>Inventory</h1>
          <button
            className="primary"
            disabled={busy || !!error}
            onClick={() => setEditor({})}
          >
            <Plus />
            Add equipment
          </button>
        </section>
        {error && <p role="alert">{error}</p>}
        <nav>
          {labels.map((name, k) => {
            const Icon = icons[k];
            return (
              <button
                key={name}
                aria-pressed={filter === k}
                onClick={() => setFilter(k)}
              >
                <Icon className={"s" + k} />
                {name}
                <strong>
                  {k
                    ? items.filter((i) => status(i) === k).length
                    : items.length}
                </strong>
              </button>
            );
          })}
        </nav>
        <article>
          <section>
            <label className="search">
              <Search />
              <input
                aria-label="Search inventory"
                type="search"
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                placeholder="Search equipment, tag or borrower"
              />
            </label>
            <button
              disabled={busy}
              aria-label="Refresh inventory"
              onClick={refresh}
            >
              <RefreshCw />
            </button>
          </section>
          <div className="row heading">
            <span>Equipment</span>
            <span>Status</span>
            <span>Borrower</span>
            <span>Due (UTC)</span>
            <span>Action</span>
          </div>
          {rows.map((i) => (
            <div className="row" key={i._id}>
              <div className="name">
                <Package />
                <div>
                  {i.name}
                  <small>{i._id}</small>
                </div>
              </div>
              <span className={"pill s" + status(i)}>{labels[status(i)]}</span>
              <span>{i.loan?.borrower || "—"}</span>
              <span>
                {i.loan
                  ? new Date(i.loan.due).toLocaleDateString("en-GB", {
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                      timeZone: "UTC",
                    })
                  : "—"}
              </span>
              <button disabled={busy || !!error} onClick={() => setEditor(i)}>
                {i.loan ? (
                  <>
                    Return <CornerDownLeft />
                  </>
                ) : (
                  <>
                    Check out <ArrowUpRight />
                  </>
                )}
              </button>
            </div>
          ))}
          {!rows.length && (
            <p className="empty">
              {busy
                ? "Loading…"
                : error
                  ? "Inventory unavailable"
                  : items.length
                    ? "No matches. Try another search or filter."
                    : "Add your first piece of equipment to get started."}
            </p>
          )}
        </article>
        <small>
          On loan excludes overdue items. Refresh to see changes from other
          desks.
        </small>
      </main>
      {editor && (
        <Editor
          item={editor}
          today={today}
          close={() => setEditor(null)}
          refresh={() => {
            setQuery("");
            setFilter(0);
            refresh();
          }}
        />
      )}
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
