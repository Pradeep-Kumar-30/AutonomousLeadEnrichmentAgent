import React, { useEffect, useState } from "react";
import { createRoot } from "react-dom/client";
import {
  Layers,
  ArrowRight,
  Download,
  Globe2,
  ChevronRight,
  LoaderCircle,
  ExternalLink,
  Mail,
  Users,
  Target,
  RotateCcw,
  Radio,
} from "lucide-react";
import "./style.css";

function Details({ row }) {
  const d = row.data;
  return (
    <article className="bg-white p-6 rounded-2xl border border-slate-200 min-w-0">
      <div className="flex justify-between items-center gap-2">
        <h2 className="font-bold text-xl">{row.domain}</h2>
        {d && (
          <span className="text-teal-800 bg-teal-50 rounded-full text-xs font-semibold px-3 py-1">
            {Math.round(d.confidence * 100)}% confidence
          </span>
        )}
      </div>
      {d && (
        <>
          <p className="mt-4 leading-6">{d.overview}</p>
          <h3>
            <Target />
            Target audience
          </h3>
          {d.target_audience}
          <h3>
            <Mail />
            Public emails
          </h3>
          {d.emails.length
            ? d.emails.map((e) => (
                <a className="block" key={e} href={"mailto:" + e}>
                  {e}
                </a>
              ))
            : "None found"}
          <h3>
            <Users />
            Leadership
          </h3>
          {d.leadership.length
            ? d.leadership.map((m) => (
                <div
                  key={m.name}
                  className="py-2 flex justify-between gap-3 border-b border-slate-100"
                >
                  <b>{m.name}</b>
                  <span>
                    {m.role}{" "}
                    {m.linkedin && (
                      <a
                        href={m.linkedin}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        LinkedIn ↗
                      </a>
                    )}
                  </span>
                </div>
              ))
            : "None found"}
        </>
      )}
      <h3>
        <Globe2 />
        Sources ({row.sources.length})
      </h3>
      {row.sources.map((s, i) => (
        <a
          className="flex gap-1 items-center my-1"
          key={i}
          href={s}
          target="_blank"
          rel="noopener noreferrer"
        >
          {s}
          <ExternalLink size={13} />
        </a>
      ))}
      {row.usage?.input_tokens && (
        <p className="mt-4">
          {row.usage.input_tokens} input · {row.usage.output_tokens} output
          tokens{" "}
          {row.usage.estimated_usd != null && " · $" + row.usage.estimated_usd}
        </p>
      )}
      {row.warnings.map((w, i) => (
        <p className="mt-3 text-amber-800" key={i}>
          {w}
        </p>
      ))}
    </article>
  );
}

function App() {
  const [input, setInput] = useState("postman.com, supabase.com, vapi.ai");
  const [rows, setRows] = useState([]),
    [index, select] = useState(0),
    [sample, setSample] = useState(true);
  const [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [configured, setConfigured] = useState(false);
  const domains = [
    ...new Set(
      input
        .trim()
        .toLowerCase()
        .split(/[\s,;]+/)
        .filter(Boolean),
    ),
  ];
  async function load(isSample) {
    setBusy(true);
    setError("");
    try {
      const res = await fetch(
        isSample ? "/api/sample" : "/api/enrich",
        isSample
          ? {}
          : {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ domains }),
            },
      );
      if (!res.ok) throw Error();
      const body = await res.json();
      if (isSample) setConfigured(body.configured);
      setRows(isSample ? body.rows : body);
      select(0);
      setSample(isSample);
    } catch {
      setError("Unable to load results. Check the local API and try again.");
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    load(true);
  }, []);
  return (
    <>
      <header className="bg-white border-b border-slate-200">
        <div className="wrap flex items-center gap-3 h-17">
          <div className="bg-indigo-600 text-white rounded-xl p-2">
            <Layers size={22} />
          </div>
          <b className="text-lg tracking-tight">Signal Desk</b>
          <span className="ml-auto text-xs flex gap-2 items-center">
            <Radio size={16} />
            {configured ? "LLM configured" : "Collection mode"}
          </span>
        </div>
      </header>
      <main className="wrap py-10">
        <h1 className="text-3xl font-bold tracking-tight">Lead enrichment</h1>
        <p className="mt-2 mb-6">
          Discover company profiles, contacts and leadership from public
          websites.
        </p>
        <section className="bg-white p-5 rounded-2xl border border-slate-200 shadow-sm">
          <label
            htmlFor="domains"
            className="flex justify-between font-semibold"
          >
            Company domains
            <span className="font-normal text-slate-500">
              {domains.length} / 10
            </span>
          </label>
          <div className="flex gap-3 my-3 max-sm:flex-col">
            <textarea
              rows="1"
              id="domains"
              className="rounded-xl resize-y border border-slate-300 p-3 grow min-w-0"
              value={input}
              onChange={(e) => setInput(e.target.value)}
            />
            <button
              className="primary"
              disabled={busy || !domains.length || domains.length > 10}
              onClick={() => load(false)}
            >
              {busy ? (
                <>
                  <LoaderCircle className="animate-spin" />
                  Working…
                </>
              ) : (
                <>
                  {configured ? "Enrich leads" : "Collect sources"}
                  <ArrowRight />
                </>
              )}
            </button>
          </div>
          <small>
            Separate domains with commas or new lines.{" "}
            {!configured &&
              "Set OPENAI_API_KEY in .env and restart for live AI profiles."}
          </small>
        </section>
        <div role="status" className="mt-4 text-indigo-700">
          {error || (busy ? "Processing your request…" : "")}
        </div>
        <div className="flex items-center flex-wrap gap-3 mt-8 mb-4">
          <h2 className="text-xl font-bold">
            {sample ? "Sample results" : "Run results"} · {rows.length}
          </h2>
          <div className="grow" />
          {!sample && (
            <button disabled={busy} onClick={() => load(true)}>
              <RotateCcw />
              Sample
            </button>
          )}
          {rows.length > 0 && (
            <a
              className="export"
              download="output.json"
              href={
                "data:application/json;charset=utf-8," +
                encodeURIComponent(JSON.stringify(rows, null, 2))
              }
            >
              <Download />
              Export JSON
            </a>
          )}
        </div>
        <div className="grid md:grid-cols-[34%_1fr] gap-5 items-start">
          <div className="grid gap-3">
            {rows.map((r, i) => (
              <button
                key={i}
                aria-pressed={i === index}
                className="company"
                onClick={() => select(i)}
              >
                <span className="rounded-xl p-3 bg-slate-100">
                  <Globe2 />
                </span>
                <span className="text-left grow">
                  <b>{r.domain}</b>
                  <small className="block mt-1 capitalize">
                    {r.status} · {r.sources.length} pages
                  </small>
                </span>
                <ChevronRight />
              </button>
            ))}
          </div>
          {rows[index] && <Details row={rows[index]} />}
        </div>
      </main>
    </>
  );
}
createRoot(document.getElementById("root")).render(<App />);
