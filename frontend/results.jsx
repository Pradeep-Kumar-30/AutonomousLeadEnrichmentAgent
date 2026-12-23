import React, { useState } from "react";
import {
  Building2,
  BookOpen,
  Mail,
  ChartNoAxesCombined,
  ChevronRight,
  Download,
  Search,
  ExternalLink,
  ArrowLeft,
} from "lucide-react";
import { Mark } from "./visuals";
const percent = (n) => Math.round(n * 100) + "%";
const title = (d) =>
  ({ "postman.com": "Postman", "vapi.ai": "Vapi", "supabase.com": "Supabase" })[
    d
  ] || d.split(".")[0];
const emails = (r) => r.data?.emails ?? Object.keys(r.contacts || {});
export function download(rows, format = "json") {
  const cell = (x) =>
    '"' +
    String(x ?? "")
      .replace(/^[=+@-]/, "'$&")
      .replaceAll('"', '""') +
    '"';
  const content =
    format === "json"
      ? JSON.stringify(rows, null, 2)
      : [
          [
            "domain",
            "status",
            "overview",
            "target_audience",
            "emails",
            "leadership",
            "confidence",
            "sources",
            "warnings",
          ],
          ...rows.map((r) => [
            r.domain,
            r.status,
            r.data?.overview,
            r.data?.target_audience,
            emails(r).join("; "),
            JSON.stringify(r.data?.leadership || []),
            r.data?.confidence,
            r.sources.join("; "),
            r.warnings.join("; "),
          ]),
        ]
          .map((row) => row.map(cell).join(","))
          .join("\r\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(
    new Blob([content], {
      type: format === "json" ? "application/json" : "text/csv",
    }),
  );
  a.download = "output." + format;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
export function Stats({ rows }) {
  const profiles = rows.filter((r) => r.data);
  const metrics = [
    [Building2, "Companies", rows.length],
    [Mail, "Public emails", rows.reduce((n, r) => n + emails(r).length, 0)],
    [
      ChartNoAxesCombined,
      "Avg. confidence",
      profiles.length
        ? percent(
            profiles.reduce((n, r) => n + r.data.confidence, 0) /
              profiles.length,
          )
        : "—",
    ],
    [
      BookOpen,
      "Completion rate",
      rows.length ? percent(profiles.length / rows.length) : "—",
    ],
  ];
  return (
    <div className="grid grid-cols-2 xl:grid-cols-4 gap-4 my-5">
      {metrics.map(([Icon, label, value], i) => (
        <div className="panel metric" key={label}>
          <span className={["blue", "mint", "purple", "amber"][i]}>
            <Icon size={21} />
          </span>
          <div>
            <div className="sub">{label}</div>
            <strong>{value}</strong>
          </div>
        </div>
      ))}
    </div>
  );
}
export function Table({ rows, open, format }) {
  const [query, search] = useState("");
  const [filter, set] = useState("");
  const selected = rows.filter(
    (r) =>
      (!filter || r.status === filter) &&
      [
        r.domain,
        r.data?.overview,
        ...emails(r),
        ...(r.data?.leadership.map((m) => m.name) || []),
      ]
        .join(" ")
        .toLowerCase()
        .includes(query.toLowerCase()),
  );
  return (
    <section className="panel overflow-hidden">
      <div className="toolbar">
        <h2>Company intelligence</h2>
        <span className="counter">{selected.length}</span>
        <div className="grow" />
        <label className="search">
          <Search />
          <input
            aria-label="Search companies"
            placeholder="Search companies"
            value={query}
            onChange={(e) => search(e.target.value)}
          />
        </label>
        <select
          aria-label="Filter status"
          value={filter}
          onChange={(e) => set(e.target.value)}
        >
          <option value="">All statuses</option>
          {["complete", "collected", "failed"].map((x) => (
            <option key={x} value={x}>
              {x}
            </option>
          ))}
        </select>
        <button
          disabled={!selected.length}
          onClick={() => download(selected, format)}
        >
          <Download />
          Export {format.toUpperCase()}
        </button>
      </div>
      <div className="overflow-x-auto">
        <table>
          <thead>
            <tr>
              {[
                "Company",
                "Status",
                "Emails",
                "Leadership",
                "Confidence",
                "Sources",
                "",
              ].map((t) => (
                <th key={t}>{t}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {selected.map((r) => (
              <tr key={r.domain} onClick={() => open(r.domain)}>
                <td>
                  <button className="bare text-left">
                    <Mark name={r.domain} />
                    <div>
                      <b className="capitalize">{title(r.domain)}</b>
                      <small>{r.domain}</small>
                    </div>
                  </button>
                </td>
                <td>
                  <span className={"pill " + r.status}>{r.status}</span>
                </td>
                <td>{emails(r).length}</td>
                <td>{r.data?.leadership.length ?? "—"}</td>
                <td>
                  {r.data ? (
                    <div className="flex items-center gap-2">
                      <div className="track">
                        <div style={{ width: percent(r.data.confidence) }} />
                      </div>
                      {percent(r.data.confidence)}
                    </div>
                  ) : (
                    "—"
                  )}
                </td>
                <td>{r.sources.length} pages</td>
                <td>
                  <ChevronRight size={16} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {!selected.length && <p className="p-6">No matching companies.</p>}
    </section>
  );
}
export function Profile({ r, back, format }) {
  const d = r.data;
  const cite = (urls) =>
    urls?.map((url) => (
      <a
        className="cite"
        key={url}
        href={url}
        target="_blank"
        rel="noreferrer"
        title={url}
      >
        [{r.sources.indexOf(url) + 1}]
      </a>
    ));
  return (
    <article className="panel p-6 space-y-5">
      <button onClick={back}>
        <ArrowLeft />
        All companies
      </button>
      <div className="flex items-center gap-3 flex-wrap">
        <Mark name={r.domain} />
        <h2>{r.domain}</h2>
        <span className={"pill " + r.status}>{r.status}</span>
        <div className="grow" />
        <button onClick={() => download([r], format)}>
          <Download />
          Export profile
        </button>
      </div>
      {d && (
        <>
          <section>
            <h3>Company overview {cite(r.evidence?.overview)}</h3>
            <p>{d.overview}</p>
          </section>
          <section>
            <h3>Target audience {cite(r.evidence?.target_audience)}</h3>
            <p>{d.target_audience}</p>
          </section>
        </>
      )}
      <div className="grid sm:grid-cols-2 gap-4">
        <section>
          <h3>Public emails</h3>
          {emails(r).length
            ? emails(r).map((e) => (
                <div key={e}>
                  <a href={"mailto:" + e}>{e}</a> {cite(r.contacts[e])}
                </div>
              ))
            : "None found"}
        </section>
        <section>
          <h3>Leadership</h3>
          {d?.leadership.length
            ? d.leadership.map((m) => (
                <div key={m.name}>
                  <b>{m.name}</b> · {m.role} {cite(r.evidence[m.name])}{" "}
                  {m.linkedin && <a href={m.linkedin}>LinkedIn ↗</a>}
                </div>
              ))
            : "No confirmed leaders"}
        </section>
      </div>
      {d && (
        <p>
          <b>{percent(d.confidence)} confidence</b> · Model estimate capped by
          contact, leadership and LinkedIn coverage.
        </p>
      )}
      <section>
        <h3>Source pages</h3>
        {r.sources.map((s, i) => (
          <div key={i}>
            <a href={s} target="_blank" rel="noreferrer">
              [{i + 1}] {s} <ExternalLink size={13} className="inline" />
            </a>
          </div>
        ))}
      </section>
      {r.usage && (
        <p>
          {r.usage.model}{" "}
          {r.usage.replayed
            ? "· Saved response"
            : "· " +
              r.usage.input_tokens +
              " input / " +
              r.usage.output_tokens +
              " output tokens · " +
              (r.usage.estimated_usd == null
                ? "Rates unset"
                : "$" + r.usage.estimated_usd)}
        </p>
      )}
      {r.warnings.map((x, i) => (
        <p className="text-amber-800" key={i}>
          {x}
        </p>
      ))}
    </article>
  );
}
