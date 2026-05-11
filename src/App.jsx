import { useState, useRef } from "react";
import { Analytics } from "@vercel/analytics/react";

/* ─── CONSTANTS ─────────────────────────────────────────── */
const RATINGS = ["Any", "G", "PG", "PG-13", "R", "TV-G", "TV-14", "TV-MA"];
const TYPES   = ["Any", "TV Show", "Movie", "Podcast", "Documentary", "Book"];
const MOODS   = ["Any", "Dark", "Cozy", "Uplifting", "Mind-bending", "Heartwarming", "Intense", "Funny", "Inspiring"];

const MOOD_PALETTE = {
  Dark:            { bg: "#1a0a2e", border: "#7c3aed", text: "#c084fc" },
  Cozy:            { bg: "#1c1100", border: "#92400e", text: "#fcd34d" },
  Uplifting:       { bg: "#071a0f", border: "#166534", text: "#86efac" },
  "Mind-bending":  { bg: "#07070f", border: "#1d4ed8", text: "#93c5fd" },
  Heartwarming:    { bg: "#1a0808", border: "#9f1239", text: "#fda4af" },
  Intense:         { bg: "#1a0800", border: "#c2410c", text: "#fb923c" },
  Funny:           { bg: "#1a1600", border: "#a16207", text: "#fde68a" },
  Inspiring:       { bg: "#00131a", border: "#0f766e", text: "#5eead4" },
};

const RT_COLOR = (s) => s >= 75 ? "#fa3000" : s >= 60 ? "#f59e0b" : "#6b7280";
const RT_EMOJI = (s) => s >= 75 ? "🍅" : s >= 60 ? "🟡" : "💀";

const STREAM_COLORS = {
  Netflix: "#e50914", Hulu: "#1ce783", "Amazon Prime": "#00a8e0",
  "Disney+": "#113ccf", "Apple TV+": "#aaaaaa", Max: "#6200ee",
  "HBO Max": "#6200ee", Peacock: "#0077b6", "Paramount+": "#0064ff",
  Spotify: "#1db954", Audible: "#f8991d", YouTube: "#ff0000",
  "Kindle Unlimited": "#ff9900",
};

const TYPE_ICON = { "TV Show": "📺", Movie: "🎬", Podcast: "🎙️", Documentary: "🎞️", Book: "📚" };

const SYSTEM_PROMPT = `You are an elite media curator with encyclopedic knowledge of TV shows, movies, podcasts, documentaries, and books worldwide.

Given examples of what a user loves, recommend exactly 3 titles they will likely enjoy. Apply any filters they specify (type, max duration, content rating, mood).

Respond ONLY with a valid JSON array — no markdown fences, no extra text, just the raw JSON.

Schema (all fields required):
[
  {
    "title": "string",
    "type": "TV Show | Movie | Podcast | Documentary | Book",
    "year": number,
    "rating": "G | PG | PG-13 | R | TV-G | TV-14 | TV-MA | Not Rated",
    "rtScore": number (0-100, realistic Rotten Tomatoes critic score),
    "duration": "string (e.g. '45 min/ep', '1h 52min', 'Avg 38 min/ep', '~9 hrs read')",
    "genre": "string (comma-separated genres)",
    "synopsis": "string (2-3 sentences, zero spoilers)",
    "streamingOn": ["platform1", "platform2"],
    "trailerUrl": "https://www.youtube.com/results?search_query=TITLE+YEAR+official+trailer",
    "rtUrl": "https://www.rottentomatoes.com/search?search=TITLE",
    "whyYoullLoveIt": "string (one sentence directly referencing their examples by name)",
    "mood": "Dark | Cozy | Uplifting | Mind-bending | Heartwarming | Intense | Funny | Inspiring"
  }
]

Rules:
- Titles must be real, well-known works — never invent titles
- rtScore must be accurate and realistic
- streamingOn: list real current platforms; use [] if unavailable digitally
- For books, streamingOn can include Audible, Kindle Unlimited, or []
- Always respect the user's filters strictly
- whyYoullLoveIt must mention their specific input examples by name`;

/* ─── STYLES ────────────────────────────────────────────── */
const CSS = `
  @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:ital,wght@0,700;0,900;1,700&family=DM+Sans:wght@300;400;500;600&family=DM+Mono:wght@400;500&display=swap');

  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  body { background: #09090c; color: #e8e6df; font-family: 'DM Sans', sans-serif; }

  @keyframes fadeUp {
    from { opacity: 0; transform: translateY(20px); }
    to   { opacity: 1; transform: translateY(0); }
  }
  @keyframes cardIn {
    from { opacity: 0; transform: translateY(28px) scale(0.97); }
    to   { opacity: 1; transform: translateY(0) scale(1); }
  }
  @keyframes shimmer {
    0%   { background-position: -500px 0; }
    100% { background-position: 500px 0; }
  }
  @keyframes spin {
    to { transform: rotate(360deg); }
  }
  @keyframes pulse-dot {
    0%, 100% { opacity: 1; transform: scale(1); }
    50%       { opacity: 0.4; transform: scale(0.8); }
  }

  .tag-wrap {
    display: flex; flex-wrap: wrap; gap: 8px; align-items: center;
    background: #111118; border: 1px solid #252530;
    border-radius: 12px; padding: 10px 14px;
    cursor: text; transition: border-color 0.2s; min-height: 54px;
  }
  .tag-wrap:focus-within { border-color: #d4a853; box-shadow: 0 0 0 3px rgba(212,168,83,0.08); }
  .tag-wrap input {
    background: transparent; border: none; outline: none;
    color: #e8e6df; font-family: 'DM Sans', sans-serif;
    font-size: 15px; flex: 1; min-width: 120px;
  }
  .tag-wrap input::placeholder { color: #3a3a48; }

  .chip-row { display: flex; flex-wrap: wrap; gap: 7px; }
  .chip {
    background: transparent; border: 1px solid #252530;
    color: #666; border-radius: 100px; padding: 5px 13px;
    font-family: 'DM Sans', sans-serif; font-size: 12.5px;
    cursor: pointer; transition: all 0.15s; white-space: nowrap;
  }
  .chip:hover { border-color: #d4a853; color: #d4a853; }
  .chip.on { background: #d4a853; border-color: #d4a853; color: #09090c; font-weight: 600; }

  .rec-card {
    background: linear-gradient(150deg, #111118 0%, #0e0e13 100%);
    border: 1px solid #1c1c28; border-radius: 20px; overflow: hidden;
    transition: transform 0.22s cubic-bezier(.34,1.4,.64,1), box-shadow 0.22s;
    animation: cardIn 0.5s cubic-bezier(.34,1.2,.64,1) both;
  }
  .rec-card:hover {
    transform: translateY(-5px);
    box-shadow: 0 24px 64px rgba(0,0,0,0.55), 0 0 0 1px rgba(212,168,83,0.18);
  }

  .btn-gold {
    background: linear-gradient(135deg, #d4a853, #c07d30);
    color: #09090c; border: none; border-radius: 12px;
    padding: 14px 32px; font-family: 'DM Sans', sans-serif;
    font-size: 15px; font-weight: 600; cursor: pointer;
    transition: all 0.2s; letter-spacing: 0.02em; width: 100%;
  }
  .btn-gold:hover:not(:disabled) {
    transform: translateY(-2px);
    box-shadow: 0 14px 36px rgba(212,168,83,0.3);
  }
  .btn-gold:disabled { opacity: 0.45; cursor: not-allowed; }

  .btn-ghost {
    background: transparent; border: 1px solid #252530;
    color: #666; border-radius: 10px; padding: 10px 20px;
    font-family: 'DM Sans', sans-serif; font-size: 13px;
    cursor: pointer; transition: all 0.18s;
  }
  .btn-ghost:hover { border-color: #d4a853; color: #d4a853; }

  .filter-box {
    background: #0d0d12; border: 1px solid #1c1c28;
    border-radius: 14px; padding: 22px; margin-top: 14px;
    animation: fadeUp 0.28s ease;
  }

  .skel {
    background: linear-gradient(90deg, #14141c 25%, #1c1c28 50%, #14141c 75%);
    background-size: 500px 100%; animation: shimmer 1.5s infinite; border-radius: 8px;
  }

  .range-track {
    -webkit-appearance: none; width: 100%; height: 4px;
    border-radius: 2px; outline: none; cursor: pointer;
    background: linear-gradient(90deg, #d4a853 var(--p,50%), #252530 var(--p,50%));
  }
  .range-track::-webkit-slider-thumb {
    -webkit-appearance: none; width: 18px; height: 18px;
    border-radius: 50%; background: #d4a853;
    border: 3px solid #09090c; box-shadow: 0 0 0 1px #d4a85388; cursor: pointer;
  }

  .mono { font-family: 'DM Mono', monospace; }
  .label { font-family: 'DM Mono', monospace; font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: #d4a853; margin-bottom: 10px; }
`;

/* ─── SMALL COMPONENTS ──────────────────────────────────── */

function Tag({ text, onRemove }) {
  return (
    <span style={{
      display: "inline-flex", alignItems: "center", gap: 5,
      background: "#1c1c28", border: "1px solid #2e2e3e",
      borderRadius: 8, padding: "4px 10px",
      fontSize: 13, color: "#d4a853", fontWeight: 500,
    }}>
      {text}
      <button onClick={onRemove} style={{
        background: "none", border: "none", color: "#555",
        cursor: "pointer", fontSize: 16, lineHeight: 1,
        padding: 0, display: "flex", alignItems: "center", transition: "color 0.15s",
      }}
        onMouseEnter={e => e.currentTarget.style.color = "#ff6b6b"}
        onMouseLeave={e => e.currentTarget.style.color = "#555"}
      >×</button>
    </span>
  );
}

function Chips({ options, value, onChange }) {
  return (
    <div className="chip-row">
      {options.map(o => (
        <button key={o} className={`chip ${value === o ? "on" : ""}`} onClick={() => onChange(o)}>{o}</button>
      ))}
    </div>
  );
}

function RTBadge({ score }) {
  const c = RT_COLOR(score);
  return (
    <span className="mono" style={{
      background: c + "1a", border: `1px solid ${c}44`,
      color: c, borderRadius: 6, padding: "3px 9px",
      fontSize: 12, fontWeight: 700,
      display: "inline-flex", alignItems: "center", gap: 5,
    }}>
      {RT_EMOJI(score)} {score}%
    </span>
  );
}

function StreamBadge({ p }) {
  const c = STREAM_COLORS[p] || "#555";
  return (
    <span style={{
      background: c + "18", border: `1px solid ${c}44`,
      color: c, borderRadius: 5, padding: "2px 8px", fontSize: 11, fontWeight: 600,
    }}>{p}</span>
  );
}

function MoodPill({ mood }) {
  const pal = MOOD_PALETTE[mood] || { bg: "#111", border: "#333", text: "#888" };
  return (
    <span style={{
      background: pal.bg, border: `1px solid ${pal.border}`, color: pal.text,
      borderRadius: 20, padding: "3px 11px", fontSize: 11, fontWeight: 600,
      letterSpacing: "0.06em", textTransform: "uppercase",
    }}>{mood}</span>
  );
}

function SkeletonCard() {
  return (
    <div className="rec-card" style={{ padding: 26 }}>
      <div style={{ display: "flex", gap: 14, marginBottom: 18, alignItems: "flex-start" }}>
        <div className="skel" style={{ width: 52, height: 52, borderRadius: 12, flexShrink: 0 }} />
        <div style={{ flex: 1 }}>
          <div className="skel" style={{ width: "58%", height: 22, marginBottom: 10 }} />
          <div className="skel" style={{ width: "38%", height: 13 }} />
        </div>
      </div>
      <div className="skel" style={{ width: "100%", height: 13, marginBottom: 8 }} />
      <div className="skel" style={{ width: "88%", height: 13, marginBottom: 8 }} />
      <div className="skel" style={{ width: "70%", height: 13, marginBottom: 22 }} />
      <div style={{ display: "flex", gap: 8 }}>
        <div className="skel" style={{ width: 68, height: 28, borderRadius: 6 }} />
        <div className="skel" style={{ width: 82, height: 28, borderRadius: 6 }} />
      </div>
    </div>
  );
}

function RecCard({ rec, idx }) {
  const accents = ["#d4a853", "#7c9ef5", "#e87d6b"];
  const ac = accents[idx % 3];

  return (
    <div className="rec-card" style={{ animationDelay: `${idx * 0.13}s` }}>
      <div style={{ height: 3, background: `linear-gradient(90deg, ${ac} 0%, transparent 100%)` }} />
      <div style={{ padding: "24px 26px" }}>

        {/* Header row */}
        <div style={{ display: "flex", gap: 14, alignItems: "flex-start", marginBottom: 14 }}>
          <div style={{
            width: 52, height: 52, borderRadius: 12, flexShrink: 0,
            background: ac + "15", border: `1px solid ${ac}30`,
            display: "flex", alignItems: "center", justifyContent: "center", fontSize: 24,
          }}>
            {TYPE_ICON[rec.type] || "🎯"}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h3 style={{
              fontFamily: "'Playfair Display', serif",
              fontSize: 21, fontWeight: 700, color: "#f0ede6",
              lineHeight: 1.2, marginBottom: 6,
            }}>{rec.title}</h3>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
              <span className="mono" style={{
                fontSize: 10.5, color: ac, background: ac + "14",
                padding: "2px 7px", borderRadius: 4, fontWeight: 500,
              }}>{rec.type}</span>
              <span style={{ color: "#555", fontSize: 12 }}>{rec.year}</span>
              <span style={{ color: "#333", fontSize: 12 }}>·</span>
              <span style={{ color: "#666", fontSize: 12 }}>{rec.duration}</span>
              <span style={{ color: "#333", fontSize: 12 }}>·</span>
              <span style={{
                fontSize: 11, color: "#777", border: "1px solid #252530",
                borderRadius: 4, padding: "1px 6px",
              }}>{rec.rating}</span>
            </div>
          </div>
        </div>

        {/* Mood + genre */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", marginBottom: 14 }}>
          <MoodPill mood={rec.mood} />
          <span style={{ color: "#484848", fontSize: 12 }}>{rec.genre}</span>
        </div>

        {/* Synopsis */}
        <p style={{ fontSize: 14, lineHeight: 1.75, color: "#8a8780", marginBottom: 16 }}>
          {rec.synopsis}
        </p>

        {/* Why you'll love it */}
        <div style={{
          background: ac + "0a", border: `1px solid ${ac}1e`,
          borderRadius: 10, padding: "10px 14px", marginBottom: 16,
        }}>
          <span className="mono" style={{
            fontSize: 10, color: ac, letterSpacing: "0.12em",
            textTransform: "uppercase", display: "block", marginBottom: 5,
          }}>Why you'll love it</span>
          <p style={{ fontSize: 13.5, color: "#ccc", lineHeight: 1.65, fontStyle: "italic" }}>
            {rec.whyYoullLoveIt}
          </p>
        </div>

        {/* RT + streaming */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 7, alignItems: "center", marginBottom: 18 }}>
          <RTBadge score={rec.rtScore} />
          {rec.streamingOn && rec.streamingOn.length > 0
            ? rec.streamingOn.slice(0, 4).map(p => <StreamBadge key={p} p={p} />)
            : <span style={{ fontSize: 12, color: "#444" }}>Not currently streaming</span>
          }
        </div>

        {/* Links */}
        <div style={{ display: "flex", gap: 9, flexWrap: "wrap" }}>
          {[
            { href: rec.trailerUrl, label: "▶ Trailer", hoverC: "#d4a853" },
            { href: rec.rtUrl, label: "🍅 Rotten Tomatoes", hoverC: "#fa3000" },
          ].map(({ href, label, hoverC }) => (
            <a key={label} href={href} target="_blank" rel="noopener noreferrer"
              style={{
                display: "inline-flex", alignItems: "center", gap: 6,
                background: "#141420", border: "1px solid #252530",
                color: "#999", borderRadius: 8, padding: "8px 14px",
                fontSize: 13, textDecoration: "none", fontWeight: 500,
                transition: "all 0.18s",
              }}
              onMouseEnter={e => { e.currentTarget.style.borderColor = hoverC; e.currentTarget.style.color = hoverC; }}
              onMouseLeave={e => { e.currentTarget.style.borderColor = "#252530"; e.currentTarget.style.color = "#999"; }}
            >{label}</a>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ─── MAIN ──────────────────────────────────────────────── */
export default function App() {
  const [examples, setExamples]       = useState([]);
  const [inputVal, setInputVal]       = useState("");
  const [loading, setLoading]         = useState(false);
  const [results, setResults]         = useState(null);
  const [error, setError]             = useState("");
  const [showFilters, setShowFilters] = useState(false);
  const inputRef = useRef(null);

  // filters
  const [fType,   setFType]   = useState("Any");
  const [fRating, setFRating] = useState("Any");
  const [fMood,   setFMood]   = useState("Any");
  const [maxMins, setMaxMins] = useState(180);

  const addExample = () => {
    const v = inputVal.trim().replace(/,$/, "");
    if (v && !examples.includes(v) && examples.length < 6) setExamples(ex => [...ex, v]);
    setInputVal("");
  };

  const handleKey = (e) => {
    if (e.key === "Enter" || e.key === ",") { e.preventDefault(); addExample(); }
    if (e.key === "Backspace" && !inputVal && examples.length) setExamples(ex => ex.slice(0, -1));
  };

  const hasFilter = fType !== "Any" || fRating !== "Any" || fMood !== "Any" || maxMins < 180;

  const buildPrompt = () => {
    let p = `I love: ${examples.join(", ")}. Recommend 3 titles I'll enjoy.`;
    const fs = [];
    if (fType   !== "Any") fs.push(`Type: ${fType} only`);
    if (fRating !== "Any") fs.push(`Max content rating: ${fRating}`);
    if (fMood   !== "Any") fs.push(`Mood: ${fMood}`);
    if (maxMins < 180)     fs.push(`Max runtime: ${maxMins} minutes per episode/film`);
    if (fs.length) p += `\n\nFilters:\n${fs.map(f => "- " + f).join("\n")}`;
    return p;
  };

  const fetchRecs = async () => {
    if (!examples.length) return;
    setLoading(true); setError(""); setResults(null);
    try {
      const res = await fetch("/api/claude", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1000,
          system: SYSTEM_PROMPT,
          messages: [{ role: "user", content: buildPrompt() }],
        }),
      });
      const data = await res.json();
      const text = (data.content || []).map(b => b.text || "").join("");
      const clean = text.replace(/```json|```/gi, "").trim();
      const parsed = JSON.parse(clean);
      if (!Array.isArray(parsed) || !parsed.length) throw new Error("Empty response");
      setResults(parsed.slice(0, 3));
    } catch (e) {
      setError("Couldn't get recommendations — please try again.");
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const pct = `${((maxMins - 10) / 170) * 100}%`;

  return (
    <>
      <style>{CSS}</style>

      {/* ambient glow */}
      <div style={{
        position: "fixed", top: -220, left: "50%", transform: "translateX(-50%)",
        width: 900, height: 440, pointerEvents: "none", zIndex: 0,
        background: "radial-gradient(ellipse, rgba(212,168,83,0.055) 0%, transparent 68%)",
      }} />

      <div style={{
        minHeight: "100vh", position: "relative", zIndex: 1,
        maxWidth: 860, margin: "0 auto", padding: "60px 20px 100px",
      }}>

        {/* ── HEADER ── */}
        <div style={{ textAlign: "center", marginBottom: 52, animation: "fadeUp 0.55s ease" }}>
          <div style={{
            display: "inline-flex", alignItems: "center", gap: 8,
            background: "rgba(212,168,83,0.1)", border: "1px solid rgba(212,168,83,0.22)",
            borderRadius: 100, padding: "5px 15px", marginBottom: 22,
          }}>
            <span style={{
              width: 7, height: 7, borderRadius: "50%", background: "#d4a853",
              animation: "pulse-dot 2.2s ease-in-out infinite",
            }} />
            <span className="mono" style={{ fontSize: 11, color: "#d4a853", letterSpacing: "0.13em" }}>
              AI-POWERED CURATION
            </span>
          </div>

          <h1 style={{
            fontFamily: "'Playfair Display', serif",
            fontSize: "clamp(36px, 7vw, 66px)", fontWeight: 900,
            lineHeight: 1.06, letterSpacing: "-0.02em",
            color: "#f0ede6", marginBottom: 16,
          }}>
            Find Your Next<br />
            <em style={{ color: "#d4a853" }}>Obsession</em>
          </h1>
          <p style={{ fontSize: 16, color: "#666", lineHeight: 1.75, maxWidth: 460, margin: "0 auto" }}>
            Tell us what you love — shows, films, podcasts, books — and we'll surface three titles perfectly matched to your taste.
          </p>
        </div>

        {/* ── INPUT ── */}
        <div style={{ animation: "fadeUp 0.55s ease 0.1s both" }}>
          <div className="label">What do you love?</div>
          <div className="tag-wrap" onClick={() => inputRef.current?.focus()}>
            {examples.map(ex => (
              <Tag key={ex} text={ex} onRemove={() => setExamples(e => e.filter(x => x !== ex))} />
            ))}
            <input
              ref={inputRef}
              value={inputVal}
              onChange={e => setInputVal(e.target.value)}
              onKeyDown={handleKey}
              onBlur={() => { if (inputVal.trim()) addExample(); }}
              placeholder={!examples.length ? "e.g. Breaking Bad, Sapiens, Serial… press Enter to add" : "Add another…"}
              disabled={examples.length >= 6}
            />
          </div>
          <p style={{ fontSize: 12, color: "#333", marginTop: 7 }}>
            Press Enter or comma after each title · Max 6 examples
          </p>
        </div>

        {/* ── FILTER TOGGLE ── */}
        <div style={{ marginTop: 18, animation: "fadeUp 0.55s ease 0.15s both" }}>
          <button className="btn-ghost" onClick={() => setShowFilters(v => !v)}
            style={{ display: "inline-flex", alignItems: "center", gap: 8,
              borderColor: showFilters || hasFilter ? "rgba(212,168,83,0.4)" : undefined,
              color: showFilters || hasFilter ? "#d4a853" : undefined,
            }}>
            <span style={{ fontSize: 11 }}>{showFilters ? "▲" : "▼"}</span>
            Filters
            {hasFilter && (
              <span style={{
                background: "#d4a853", color: "#09090c", borderRadius: "50%",
                width: 17, height: 17, display: "inline-flex", alignItems: "center",
                justifyContent: "center", fontSize: 10, fontWeight: 700,
              }}>✓</span>
            )}
          </button>
        </div>

        {showFilters && (
          <div className="filter-box">
            <div style={{ display: "grid", gap: 22 }}>

              <div>
                <div className="label">Content type</div>
                <Chips options={TYPES} value={fType} onChange={setFType} />
              </div>

              <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 22 }}>
                <div>
                  <div className="label">Max content rating</div>
                  <Chips options={RATINGS} value={fRating} onChange={setFRating} />
                </div>
                <div>
                  <div className="label">Mood</div>
                  <Chips options={MOODS} value={fMood} onChange={setFMood} />
                </div>
              </div>

              <div>
                <div className="label" style={{ display: "flex", justifyContent: "space-between" }}>
                  <span>Max runtime (per film / episode)</span>
                  <span style={{ color: "#d4a853" }}>{maxMins < 180 ? `${maxMins} min` : "Any length"}</span>
                </div>
                <input
                  type="range" min={10} max={180} step={5}
                  value={maxMins}
                  className="range-track"
                  style={{ "--p": pct }}
                  onChange={e => setMaxMins(Number(e.target.value))}
                />
                <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "#333", marginTop: 5 }}>
                  <span>10 min</span><span>No limit</span>
                </div>
              </div>
            </div>
          </div>
        )}

        {/* ── CTA ── */}
        <div style={{ marginTop: 26, animation: "fadeUp 0.55s ease 0.2s both" }}>
          <button className="btn-gold" onClick={fetchRecs} disabled={!examples.length || loading}>
            {loading ? (
              <span style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
                <span style={{
                  width: 16, height: 16, border: "2.5px solid rgba(9,9,12,0.4)",
                  borderTopColor: "#09090c", borderRadius: "50%",
                  display: "inline-block", animation: "spin 0.75s linear infinite",
                }} />
                Finding your next obsession…
              </span>
            ) : "✦ Get Recommendations"}
          </button>
        </div>

        {/* ── ERROR ── */}
        {error && (
          <div style={{
            marginTop: 18, background: "#1f0808", border: "1px solid #7f1d1d",
            borderRadius: 10, padding: "12px 16px", color: "#fca5a5", fontSize: 14,
          }}>{error}</div>
        )}

        {/* ── RESULTS ── */}
        {(loading || results) && (
          <div style={{ marginTop: 52 }}>
            <div style={{ display: "flex", alignItems: "center", gap: 16, marginBottom: 28 }}>
              <div style={{ flex: 1, height: 1, background: "#1c1c28" }} />
              <span className="mono" style={{ fontSize: 11, color: "#d4a853", letterSpacing: "0.15em", textTransform: "uppercase" }}>
                {loading ? "Curating…" : "3 picks for you"}
              </span>
              <div style={{ flex: 1, height: 1, background: "#1c1c28" }} />
            </div>

            <div style={{ display: "grid", gap: 20 }}>
              {loading
                ? [0, 1, 2].map(i => <SkeletonCard key={i} />)
                : results.map((rec, i) => <RecCard key={i} rec={rec} idx={i} />)
              }
            </div>

            {results && (
              <div style={{ textAlign: "center", marginTop: 30 }}>
                <button className="btn-ghost" onClick={fetchRecs}>
                  ↻ Refresh recommendations
                </button>
              </div>
            )}
          </div>
        )}

        {/* ── EMPTY HINT ── */}
        {!loading && !results && !examples.length && (
          <div style={{ marginTop: 64, textAlign: "center", animation: "fadeUp 0.55s ease 0.3s both" }}>
            <div style={{ fontSize: 38, marginBottom: 14, letterSpacing: 6 }}>🎬 📚 🎙️</div>
            <p style={{ color: "#333", fontSize: 13.5, lineHeight: 1.9 }}>
              Try adding: <span style={{ color: "#555" }}>Succession · Pachinko · Radiolab · Planet Earth · The Power of Habit</span>
            </p>
          </div>
        )}

        {/* ── FOOTER ── */}
        <div style={{
          marginTop: 80, textAlign: "center",
          fontFamily: "'DM Mono', monospace", fontSize: 10.5,
          color: "#2a2a35", letterSpacing: "0.1em",
        }}>
          POWERED BY CLAUDE AI · ROTTEN TOMATOES LINKS OPEN IN NEW TAB
        </div>

      </div>
      <Analytics />
    </>
  );
}
