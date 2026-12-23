import React, { useState, useEffect } from "react";
import { createRoot } from "react-dom/client";
import {
  LayoutDashboard,
  PanelsTopLeft,
  Sparkles,
  Building2,
  History,
  Settings,
  ChevronRight,
  Menu,
  ArrowRight,
  Globe2,
  ShieldCheck,
  Plus,
  Activity,
  Search,
  Play,
  RefreshCw,
} from "lucide-react";
import { Emblem, Network } from "./visuals";
import { Stats, Table, Profile } from "./results";
import "./style.css";

const nav = [
  ["dashboard", "Dashboard", LayoutDashboard],
  ["enrich", "Enrich leads", Sparkles],
  ["companies", "Company intelligence", Building2],
  ["history", "Run history", History],
  ["overview", "Overview", PanelsTopLeft],
  ["settings", "Settings", Settings],
];
const current = () =>
  nav.find(([id]) => id === location.hash.slice(1)) || nav[0];
const defaults = "postman.com, supabase.com, vapi.ai";
async function api(path, body) {
  const response = await fetch(
    "/api/" + path,
    body
      ? {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
        }
      : {},
  );
  if (!response.ok)
    throw Error(
      response.status === 422
        ? "Enter valid public company domains without paths or ports."
        : "Could not load this request. Check the local API and retry.",
    );
  return response.json();
}
function Hero({ overview = false }) {
  return (
    <section className="hero">
      <Network />
      <div className="relative">
        <div className="eyebrow">
          <Sparkles size={15} />
          LEAD ENRICHMENT AGENT
        </div>
        <h1>
          {overview ? "From domains to sales intelligence" : "Lead enrichment"}
        </h1>
        <p>
          Turn company websites into profiles with contacts, leadership and
          source links.
        </p>
        <a className="btn primary" href="#enrich">
          <Plus />
          New enrichment
        </a>
        {overview && (
          <a className="btn ml-2" href="#dashboard">
            Dashboard
            <ArrowRight />
          </a>
        )}
      </div>
    </section>
  );
}
function Feed({ job }) {
  return (
    <section className="panel p-5">
      <div className="flex items-center gap-2 flex-wrap">
        <Activity size={19} color="#1462ee" />
        <h2>Agent activity</h2>
        <span className="ml-auto sub">
          {job.state} · {job.rows.length}/{job.domains.length} processed
        </span>
      </div>
      <div className="max-h-80 overflow-auto mt-3">
        {[...job.events].reverse().map((e, i) => (
          <div className="event" key={job.events.length - i}>
            <time>{new Date(e.time).toLocaleTimeString()}</time>
            <b>{e.domain}</b>
            <span>{e.stage}</span>
            <span>{e.detail}</span>
          </div>
        ))}
      </div>
      {job.error && <p>{job.error}</p>}
    </section>
  );
}
function HistoryView({ select }) {
  const [q, set] = useState(""),
    [jobs, update] = useState([]),
    [error, fail] = useState("");
  useEffect(() => {
    let done = false;
    async function refresh() {
      try {
        const list = await api("runs");
        if (!done) {
          update(list);
          fail("");
        }
      } catch (e) {
        fail(e.message);
      }
    }
    refresh();
    const t = setInterval(refresh, 4000);
    return () => {
      done = true;
      clearInterval(t);
    };
  }, []);
  const list = jobs.filter((j) =>
    (
      j.domains.join(" ") +
      " " +
      j.mode +
      " " +
      new Date(j.created).toLocaleString()
    )
      .toLowerCase()
      .includes(q.toLowerCase()),
  );
  return (
    <section className="panel p-5">
      <label className="search mb-4">
        <Search />
        <input
          aria-label="Search history"
          placeholder="Search domains, mode or date"
          value={q}
          onChange={(e) => set(e.target.value)}
        />
      </label>
      {list.map((j) => (
        <button className="history" key={j.id} onClick={() => select(j.id)}>
          <div className="grow text-left">
            <b>{j.domains.join(", ")}</b>
            <small>
              {new Date(j.created).toLocaleString()} · {j.mode} · {j.state}
            </small>
          </div>
          {j.complete}/{j.domains.length} profiles
          <ChevronRight />
        </button>
      ))}
      {error || (!list.length ? "No matching runs." : "")}
    </section>
  );
}
function App() {
  const [[page, label], route] = useState(current),
    [menu, toggle] = useState(false),
    [error, fail] = useState("");
  const [sample, load] = useState(null),
    [job, setJob] = useState(null),
    [person, show] = useState(""),
    [pending, wait] = useState(false);
  const [input, type] = useState(defaults),
    [format, setFormat] = useState(localStorage.format || "json"),
    [depth, setDepth] = useState(Number(localStorage.depth) || 6);
  const rows = job?.rows ?? sample?.rows ?? [],
    chosen = rows.find((r) => r.domain === person);
  const domains = [
    ...new Set(
      input
        .toLowerCase()
        .split(/[,;\s]+/)
        .filter(Boolean),
    ),
  ];
  const running = ["queued", "running"].includes(job?.state);
  useEffect(() => {
    const change = () => {
      route(current());
      show("");
      toggle(false);
      window.scrollTo(0, 0);
    };
    window.addEventListener("hashchange", change);
    api("sample")
      .then(load)
      .catch((e) => fail(e.message));
    if (localStorage.selectedRun)
      api("runs/" + localStorage.selectedRun)
        .then(setJob)
        .catch(() => localStorage.removeItem("selectedRun"));
    return () => window.removeEventListener("hashchange", change);
  }, []);
  useEffect(() => {
    if (!running) return;
    let active = true;
    const timer = setInterval(async () => {
      try {
        const update = await api("runs/" + job.id);
        if (active) {
          setJob(update);
          fail("");
        }
      } catch (e) {
        if (active) fail(e.message);
      }
    }, 950);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [job?.id, running]);
  async function select(id, body) {
    wait(true);
    fail("");
    try {
      const result = id
        ? await api("runs/" + id)
        : body
          ? await api("runs", body)
          : null;
      setJob(result);
      show("");
      if (result) localStorage.selectedRun = result.id;
      else localStorage.removeItem("selectedRun");
      location.hash = "dashboard";
      window.scrollTo(0, 0);
    } catch (e) {
      fail(e.message);
    } finally {
      wait(false);
    }
  }
  const context = (
    <div className="context">
      <span>
        {job
          ? (job.mode === "live" ? "Live crawl" : "Sample replay") +
            " · " +
            new Date(job.created).toLocaleString()
          : "Sample data"}
      </span>
      {job ? (
        <button className="link" onClick={() => select()}>
          View sample
        </button>
      ) : (
        <a href="#history">
          Run history <ChevronRight size={14} />
        </a>
      )}
    </div>
  );
  return (
    <div className="shell">
      {menu && (
        <button
          aria-label="Close menu"
          className="overlay"
          onClick={() => toggle(false)}
        />
      )}
      <aside className={menu ? "open" : ""}>
        <a className="brand" href="#dashboard">
          <Emblem />
          Signal Desk
        </a>
        <div className="navhead">WORKSPACE</div>
        {nav.map(([id, text, Icon], i) => (
          <React.Fragment key={id}>
            {i === 4 && <div className="navhead">RESOURCES</div>}
            <a
              onClick={() => {
                toggle(false);
                show("");
              }}
              className={"nav " + (page === id ? "active" : "")}
              href={"#" + id}
            >
              <Icon size={18} />
              {text}
            </a>
          </React.Fragment>
        ))}
        <div className="mt-auto p-3 flex items-center gap-3">
          <span className="avatar">SD</span>
          <div>
            <b>Local workspace</b>
            <small>Personal account</small>
          </div>
        </div>
      </aside>
      <div className="content">
        <header>
          <button
            className="mobile"
            aria-label="Menu"
            onClick={() => toggle(true)}
          >
            <Menu />
          </button>
          <span className="crumb">
            Workspace <ChevronRight size={14} />
          </span>
          <b>{label}</b>
          <div className="grow" />
          <a className="status" href="#settings">
            <i className={sample?.configured ? "ready" : ""} />
            {sample
              ? sample.configured
                ? "AI configured"
                : "Collection mode"
              : "Connecting"}
          </a>
        </header>
        <main>
          {error && (
            <div role="alert" className="notice">
              {error}{" "}
              <button onClick={() => location.reload()}>
                <RefreshCw />
                Retry
              </button>
            </div>
          )}
          {page === "overview" && (
            <>
              <Hero overview />
              <h2 className="mt-8 mb-4">How it works</h2>
              <div className="grid md:grid-cols-3 gap-4">
                {[
                  [
                    Globe2,
                    "Discover pages",
                    "Enter up to ten domains. Chrome renders each homepage and follows relevant company links.",
                  ],
                  [
                    Sparkles,
                    "Extract intelligence",
                    "With a model key, the agent summarizes the business and its customers from cleaned page text.",
                  ],
                  [
                    ShieldCheck,
                    "Review evidence",
                    "Check contacts against the sources, review confidence and export a report for your sales team.",
                  ],
                ].map(([Icon, text, desc]) => (
                  <section key={text} className="panel p-6">
                    <Icon color="#1462ee" />
                    <h3 className="mt-5">{text}</h3>
                    <p>{desc}</p>
                  </section>
                ))}
              </div>
            </>
          )}
          {["dashboard", "companies"].includes(page) &&
            (chosen ? (
              <Profile r={chosen} back={() => show("")} format={format} />
            ) : (
              <>
                {page === "dashboard" && <Hero />}
                {context}
                {job && running && <Feed job={job} />}
                {page === "dashboard" && <Stats rows={rows} />}
                <Table
                  rows={rows}
                  open={(name) => {
                    show(name);
                    window.scrollTo(0, 0);
                  }}
                  format={format}
                />
                {job && !running && (
                  <div className="mt-5">
                    <Feed job={job} />
                  </div>
                )}
              </>
            ))}
          {page === "enrich" && (
            <>
              <h1>Enrich leads</h1>
              <section className="panel p-6 space-y-4 mt-5">
                <label htmlFor="domains">
                  <b>Company domains</b> · {domains.length}/10
                </label>
                <textarea
                  id="domains"
                  rows="4"
                  value={input}
                  onChange={(e) => type(e.target.value)}
                  placeholder="example.com"
                />
                <p>
                  Separate domains with commas or new lines. Up to {depth} pages
                  per company.
                </p>
                {!sample?.configured && (
                  <div className="notice">
                    Collection mode finds sources and public emails. Add an API
                    key in .env for live AI profiles.{" "}
                    <a href="#settings">Settings</a>
                  </div>
                )}
                <div className="flex flex-wrap gap-3">
                  <button
                    className="primary"
                    disabled={
                      !sample ||
                      pending ||
                      !domains.length ||
                      domains.length > 10
                    }
                    onClick={() => select(null, { domains, max_pages: depth })}
                  >
                    <Play />
                    {sample?.configured
                      ? "Start enrichment"
                      : "Collect sources"}
                  </button>
                  <button
                    disabled={pending}
                    onClick={() =>
                      select(null, {
                        domains: defaults.split(", "),
                        mode: "replay",
                      })
                    }
                  >
                    Replay 3 sample companies
                  </button>
                </div>
                <small>
                  Replay checks saved responses from Postman, Supabase and Vapi
                  offline. It ignores the input above.
                </small>
              </section>
            </>
          )}
          {page === "history" && (
            <>
              <h1 className="mb-5">Run history</h1>
              <HistoryView select={select} />
            </>
          )}
          {page === "settings" && (
            <>
              <h1 className="mb-5">Settings</h1>
              <section className="panel p-6 space-y-5">
                <h2>Workspace preferences</h2>
                <label className="setting">
                  Report format
                  <select
                    value={format}
                    onChange={(e) =>
                      setFormat((localStorage.format = e.target.value))
                    }
                  >
                    <option value="json">JSON</option>
                    <option value="csv">CSV</option>
                  </select>
                </label>
                <label className="setting">
                  Maximum pages per domain
                  <select
                    value={depth}
                    onChange={(e) =>
                      setDepth(Number((localStorage.depth = e.target.value)))
                    }
                  >
                    {[1, 2, 3, 4, 5, 6].map((n) => (
                      <option key={n}>{n}</option>
                    ))}
                  </select>
                </label>
                <small>Preferences save automatically in this browser.</small>
                <hr />
                <h2>AI extraction</h2>
                <p>
                  {sample?.model} ·{" "}
                  {sample?.configured ? "Key configured" : "Key missing"}
                </p>
                <p>
                  Set OPENAI_API_KEY and optionally OPENAI_MODEL in the project
                  .env file, then restart the API. Live AI runs send selected
                  public website text to OpenAI. Add INPUT_USD_PER_M and
                  OUTPUT_USD_PER_M for cost estimates.
                </p>
                <p>Run results are stored locally in runs/history.</p>
              </section>
            </>
          )}
        </main>
      </div>
    </div>
  );
}
createRoot(document.getElementById("root")).render(<App />);
