import { useState, useRef } from "react";
import { Analytics } from "@vercel/analytics/react";

/* ─── CONSTANTS ─────────────────────────────────────────── */
const RATINGS = ["Any", "G", "PG", "PG-13", "R", "TV-G", "TV-14", "TV-MA"];
const TYPES   = ["Any", "TV Show", "Movie", "Podcast", "Documentary", "Book"];
const MOODS   = ["Any", "Dark", "Cozy", "Uplifting", "Mind-bending", "Heartwarming", "Intense", "Funny", "Inspiring"];
const MAX_ROUNDS = 5;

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

const SIGNAL_CONFIG = {
  loved:    { emoji: "❤️",  label: "Loved it",    color: "#f43f5e", bg: "#1f0814" },
  liked:    { emoji: "👍",  label: "Looks great", color: "#22c55e", bg: "#071a0f" },
  seen:     { emoji: "👁️",  label: "Already seen", color: "#6b7280", bg: "#111118" },
  disliked: { emoji: "👎",  label: "Not for me",  color: "#f59e0b", bg: "#1a1000" },
};

const SYSTEM_PROMPT = `You are an elite media curator with encyclopedic knowledge of TV shows, movies, podcasts, documentaries, and books worldwide.

Given examples of what a user loves, recommend exactly 3 titles they will likely enjoy. Apply any filters they specify.

IMPORTANT: You will sometimes be given feedback signals about previous recommendations:
- "loved" / "liked" = user enjoyed or wants something similar → lean harder into that style/genre
- "disliked" = not their taste → avoid similar titles, tones, styles
- "seen" = already seen/read → just exclude it, don't penalise the style

NEVER recommend any title that appears in the "already shown or rated" list.

Respond ONLY with a valid JSON array — no markdown fences, no extra text.

Schema (all fields required):
[
  {
    "title": "string",
    "type": "TV Show | Movie | Podcast | Documentary | Book",
    "year": number,
    "rating": "G | PG | PG-13 | R | TV-G | TV-14 | TV-MA | Not Rated",
    "rtScore": number,
    "duration": "string",
    "genre": "string",
    "synopsis": "string (2-3 sentences, zero spoilers)",
    "streamingOn": ["platform"],
    "trailerUrl": "https://www.youtube.com/results?search_query=TITLE+YEAR+official+trailer",
    "rtUrl": "https://www.rottentomatoes.com/search?search=TITLE",
    "whyYoullLoveIt": "string (reference the user's examples or their positive signals by name)",
    "mood": "Dark | Cozy | Uplifting | Mind-bending | Heartwarming | Intense | Funny | Inspiring"
  }
]

Rules:
- Titles must be real — never invent them
- rtScore must be realistic
- streamingOn: real current platforms; [] if unavailable
- Always respect filters strictly`;

/* ─── CSS ───────────────────────────────────────────────── */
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
  @keyframes spin { to { transform: rotate(360deg); } }
  @keyframes pulse-dot {
    0%, 100% { opacity: 1; transform: scale(1); }
    50%       { opacity: 0.4; transform: scale(0.8); }
  }
  @keyframes slideDown {
    from { opacity: 0; max-height: 0; transform: translateY(-8px); }
    to   { opacity: 1; max-height: 300px; transform: translateY(0); }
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
    transition: transform 0.22s cubic-bezier(.34,1.4,.64,1), box-shadow 0.22s, opacity 0.3s;
    animation: cardIn 0.5s cubic-bezier(.34,1.2,.64,1) both;
  }
  .rec-card:hover {
    transform: translateY(-4px);
    box-shadow: 0 24px 64px rgba(0,0,0,0.55), 0 0 0 1px rgba(212,168,83,0.18);
  }
  .rec-card.rated {
    opacity: 0.65;
  }

  .signal-btn {
    display: inline-flex; align-items: center; gap: 6px;
    border-radius: 8px; padding: 7px 13px;
    font-family: 'DM Sans', sans-serif; font-size: 12.5px; font-weight: 500;
    cursor: pointer; transition: all 0.18s; border: 1px solid #252530;
    background: transparent; color: #666; white-space: nowrap;
  }
  .signal-btn:hover { border-color: #444; color: #ccc; transform: translateY(-1px); }
  .signal-btn.active-loved    { background: #1f081422; border-color: #f43f5e88; color: #f43f5e; }
  .signal-btn.active-liked    { background: #071a0f22; border-color: #22c55e88; color: #22c55e; }
  .signal-btn.active-seen     { background: #11111822; border-color: #6b728088; color: #6b7280; }
  .signal-btn.active-disliked { background: #1a100022; border-color: #f59e0b88; color: #f59e0b; }

  .btn-gold {
    background: linear-gradient(135deg, #d4a853, #c07d30);
    color: #09090c; border: none; border-radius: 12px;
    padding: 14px 32px; font-family: 'DM Sans', sans-serif;
    font-size: 15px; font-weight: 600; cursor: pointer;
    transition: all 0.2s; letter-spacing: 0.02em; width: 100%;
  }
  .btn-gold:hover:not(:disabled) { transform: translateY(-2px); box-shadow: 0 14px 36px rgba(212,168,83,0.3); }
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

  .round-divider {
    display: flex; align-items: center; gap: 14px; margin: 40px 0 24px;
  }
  .round-divider hr { flex: 1; border: none; border-top: 1px solid #1c1c28; }

  .feedback-bar {
    background: #0d0d14; border: 1px solid #1c1c28;
    border-radius: 14px; padding: 16px 18px; margin-top: 28px;
    display: flex; flex-direction: column; gap: 12px;
    animation: fadeUp 0.35s ease;
  }

  .progress-dots { display: flex; gap: 6px; align-items: center; }
  .progress-dot {
    width: 8px; height: 8px; border-radius: 50%;
    transition: background 0.3s, transform 0.3s;
  }

  .mono { font-family: 'DM Mono', monospace; }
  .label { font-family: 'DM Mono', monospace; font-size: 11px; letter-spacing: 0.14em; text-transform: uppercase; color: #d4a853; margin-bottom: 10px; }
`;

/* ─── SMALL COMPONENTS ───────────────────────────────────── */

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
        cursor: "pointer", fontSize: 16, lineHeight: 1, padding: 0,
        display: "flex", alignItems: "center", transition: "color 0.15s",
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
        <div className="skel" style={{ width: 90, height: 28, borderRadius: 6 }} />
        <div className="skel" style={{ width: 78, height: 28, borderRadius: 6 }} />
      </div>
    </div>
  );
}

function RecCard({ rec, idx, signal, onSignal, accent }) {
  const isRated = !!signal;
  const sig = signal ? SIGNAL_CONFIG[signal] : null;

  return (
    <div className={`rec-card${isRated ? " rated" : ""}`} style={{ animationDelay: `${idx * 0.12}s` }}>
      {/* accent bar */}
      <div style={{ height: 3, background: `linear-gradient(90deg, ${accent} 0%, transparent 100%)` }} />

      {/* rated overlay badge */}
      {sig && (
        <div style={{
          background: sig.bg, borderBottom: `1px solid ${sig.color}33`,
          padding: "8px 24px", display: "flex", alignItems: "center", gap: 8,
        }}>
          <span style={{ fontSize: 14 }}>{sig.emoji}</span>
          <span style={{ fontSize: 12, color: sig.color, fontWeight: 600 }}>{sig.label}</span>
          <button onClick={() => onSignal(null)} style={{
            marginLeft: "auto", background: "none", border: "none",
            color: "#444", cursor: "pointer", fontSize: 12, padding: 0,
          }}>undo</button>
        </div>
      )}

      <div style={{ padding: "22px 24px" }}>
        {/* Header */}
        <div style={{ display: "flex", gap: 14, alignItems: "flex-start", marginBottom: 14 }}>
          <div style={{
            width: 50, height: 50, borderRadius: 12, flexShrink: 0,
            background: accent + "15", border: `1px solid ${accent}30`,
            display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22,
          }}>
            {TYPE_ICON[rec.type] || "🎯"}
          </div>
          <div style={{ flex: 1, minWidth: 0 }}>
            <h3 style={{
              fontFamily: "'Playfair Display', serif",
              fontSize: 20, fontWeight: 700, color: "#f0ede6",
              lineHeight: 1.2, marginBottom: 5,
            }}>{rec.title}</h3>
            <div style={{ display: "flex", flexWrap: "wrap", gap: 6, alignItems: "center" }}>
              <span className="mono" style={{
                fontSize: 10.5, color: accent, background: accent + "14",
                padding: "2px 7px", borderRadius: 4, fontWeight: 500,
              }}>{rec.type}</span>
              <span style={{ color: "#555", fontSize: 12 }}>{rec.year}</span>
              <span style={{ color: "#333" }}>·</span>
              <span style={{ color: "#666", fontSize: 12 }}>{rec.duration}</span>
              <span style={{ color: "#333" }}>·</span>
              <span style={{ fontSize: 11, color: "#777", border: "1px solid #252530", borderRadius: 4, padding: "1px 6px" }}>{rec.rating}</span>
            </div>
          </div>
        </div>

        {/* Mood + genre */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center", marginBottom: 13 }}>
          <MoodPill mood={rec.mood} />
          <span style={{ color: "#484848", fontSize: 12 }}>{rec.genre}</span>
        </div>

        {/* Synopsis */}
        <p style={{ fontSize: 14, lineHeight: 1.75, color: "#8a8780", marginBottom: 15 }}>
          {rec.synopsis}
        </p>

        {/* Why you'll love it */}
        <div style={{
          background: accent + "0a", border: `1px solid ${accent}1e`,
          borderRadius: 10, padding: "10px 14px", marginBottom: 15,
        }}>
          <span className="mono" style={{
            fontSize: 10, color: accent, letterSpacing: "0.12em",
            textTransform: "uppercase", display: "block", marginBottom: 4,
          }}>Why you'll love it</span>
          <p style={{ fontSize: 13.5, color: "#ccc", lineHeight: 1.65, fontStyle: "italic" }}>
            {rec.whyYoullLoveIt}
          </p>
        </div>

        {/* RT + streaming */}
        <div style={{ display: "flex", flexWrap: "wrap", gap: 7, alignItems: "center", marginBottom: 16 }}>
          <RTBadge score={rec.rtScore} />
          {rec.streamingOn?.length > 0
            ? rec.streamingOn.slice(0, 4).map(p => <StreamBadge key={p} p={p} />)
            : <span style={{ fontSize: 12, color: "#444" }}>Not currently streaming</span>
          }
        </div>

        {/* External links */}
        <div style={{ display: "flex", gap: 8, flexWrap: "wrap", marginBottom: 18 }}>
          {[
            { href: rec.trailerUrl, label: "▶ Trailer", hc: "#d4a853" },
            { href: rec.rtUrl, label: "🍅 Rotten Tomatoes", hc: "#fa3000" },
          ].map(({ href, label, hc }) => (
            <a key={label} href={href} target="_blank" rel="noopener noreferrer"
              style={{
                display: "inline-flex", alignItems: "center", gap: 6,
                background: "#141420", border: "1px solid #252530",
                color: "#999", borderRadius: 8, padding: "7px 13px",
                fontSize: 12.5, textDecoration: "none", fontWeight: 500,
                transition: "all 0.18s",
              }}
              onMouseEnter={e => { e.currentTarget.style.borderColor = hc; e.currentTarget.style.color = hc; }}
              onMouseLeave={e => { e.currentTarget.style.borderColor = "#252530"; e.currentTarget.style.color = "#999"; }}
            >{label}</a>
          ))}
        </div>

        {/* Signal buttons */}
        <div style={{ borderTop: "1px solid #1c1c28", paddingTop: 14 }}>
          <p style={{ fontSize: 11, color: "#3a3a48", marginBottom: 10, fontFamily: "'DM Mono', monospace", letterSpacing: "0.1em", textTransform: "uppercase" }}>
            Rate this pick
          </p>
          <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
            {Object.entries(SIGNAL_CONFIG).map(([key, cfg]) => (
              <button
                key={key}
                className={`signal-btn${signal === key ? ` active-${key}` : ""}`}
                onClick={() => onSignal(signal === key ? null : key)}
              >
                <span>{cfg.emoji}</span> {cfg.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

function ProgressDots({ current, max }) {
  return (
    <div className="progress-dots">
      {Array.from({ length: max }).map((_, i) => (
        <div key={i} className="progress-dot" style={{
          background: i < current ? "#d4a853" : i === current ? "#d4a85366" : "#1c1c28",
          transform: i === current ? "scale(1.3)" : "scale(1)",
        }} />
      ))}
      <span className="mono" style={{ fontSize: 10, color: "#555", marginLeft: 4 }}>
        Round {current + 1} of {max}
      </span>
    </div>
  );
}

/* ─── MAIN ──────────────────────────────────────────────── */
export default function App() {
  const [examples, setExamples]         = useState([]);
  const [inputVal, setInputVal]         = useState("");
  const [loading, setLoading]           = useState(false);
  const [error, setError]               = useState("");
  const [showFilters, setShowFilters]   = useState(false);
  const inputRef = useRef(null);

  // Filters
  const [fType,   setFType]   = useState("Any");
  const [fRating, setFRating] = useState("Any");
  const [fMood,   setFMood]   = useState("Any");
  const [maxMins, setMaxMins] = useState(180);

  // Rounds: array of { recs: [...], signals: { title: signal } }
  const [rounds, setRounds] = useState([]);

  const currentRound = rounds.length - 1;
  const hasResults = rounds.length > 0;
  const canLoadMore = rounds.length < MAX_ROUNDS && !loading && hasResults;

  const setSignal = (roundIdx, title, signal) => {
    setRounds(prev => prev.map((r, i) => {
      if (i !== roundIdx) return r;
      const newSignals = { ...r.signals };
      if (signal === null) delete newSignals[title];
      else newSignals[title] = signal;
      return { ...r, signals: newSignals };
    }));
  };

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

  const buildPrompt = (isRefinement = false) => {
    // Collect all previously shown titles and signals
    const allShown = rounds.flatMap(r => r.recs.map(rec => rec.title));
    const liked    = [];
    const loved    = [];
    const disliked = [];
    const seen     = [];

    rounds.forEach(r => {
      Object.entries(r.signals).forEach(([title, sig]) => {
        if (sig === "liked")    liked.push(title);
        if (sig === "loved")    loved.push(title);
        if (sig === "disliked") disliked.push(title);
        if (sig === "seen")     seen.push(title);
      });
    });

    let prompt = `I love: ${examples.join(", ")}.\n\n`;

    if (isRefinement) {
      prompt += `You've already recommended these — DO NOT suggest any of them again:\n${allShown.map(t => `- ${t}`).join("\n")}\n\n`;

      if (loved.length)    prompt += `I LOVED these (give me more like this): ${loved.join(", ")}\n`;
      if (liked.length)    prompt += `I liked these: ${liked.join(", ")}\n`;
      if (disliked.length) prompt += `NOT for me (avoid this style): ${disliked.join(", ")}\n`;
      if (seen.length)     prompt += `Already seen/read (just exclude): ${seen.join(", ")}\n`;

      prompt += `\nBased on my feedback, recommend 3 new titles I haven't seen before.`;
    } else {
      prompt += `Recommend 3 titles I'll enjoy.`;
    }

    const filters = [];
    if (fType   !== "Any") filters.push(`Type: ${fType} only`);
    if (fRating !== "Any") filters.push(`Max content rating: ${fRating}`);
    if (fMood   !== "Any") filters.push(`Mood: ${fMood}`);
    if (maxMins < 180)     filters.push(`Max runtime: ${maxMins} minutes per episode/film`);
    if (filters.length) prompt += `\n\nFilters:\n${filters.map(f => "- " + f).join("\n")}`;

    return prompt;
  };

  const fetchRecs = async (isRefinement = false) => {
    if (!examples.length) return;
    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/claude", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          model: "claude-sonnet-4-20250514",
          max_tokens: 1000,
          system: SYSTEM_PROMPT,
          messages: [{ role: "user", content: buildPrompt(isRefinement) }],
        }),
      });
      const data = await res.json();
      const text = (data.content || []).map(b => b.text || "").join("");
      const clean = text.replace(/```json|```/gi, "").trim();
      const parsed = JSON.parse(clean);
      if (!Array.isArray(parsed) || !parsed.length) throw new Error("Empty");

      setRounds(prev => [...prev, { recs: parsed.slice(0, 3), signals: {} }]);
    } catch (e) {
      setError("Couldn't get recommendations — please try again.");
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  const startFresh = () => {
    setRounds([]);
    setExamples([]);
    setInputVal("");
    setFType("Any"); setFRating("Any"); setFMood("Any"); setMaxMins(180);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const pct = `${((maxMins - 10) / 170) * 100}%`;
  const accentColors = ["#d4a853", "#7c9ef5", "#e87d6b"];

  // Summarise current signals for the feedback bar
  const currentSignals = rounds.length > 0 ? rounds[currentRound].signals : {};
  const ratedCount = Object.keys(currentSignals).length;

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
            <span style={{ width: 7, height: 7, borderRadius: "50%", background: "#d4a853", animation: "pulse-dot 2.2s ease-in-out infinite" }} />
            <span className="mono" style={{ fontSize: 11, color: "#d4a853", letterSpacing: "0.13em" }}>AI-POWERED CURATION</span>
          </div>
          <h1 style={{
            fontFamily: "'Playfair Display', serif",
            fontSize: "clamp(36px, 7vw, 66px)", fontWeight: 900,
            lineHeight: 1.06, letterSpacing: "-0.02em", color: "#f0ede6", marginBottom: 16,
          }}>
            Find Your Next<br /><em style={{ color: "#d4a853" }}>Obsession</em>
          </h1>
          <p style={{ fontSize: 16, color: "#666", lineHeight: 1.75, maxWidth: 460, margin: "0 auto" }}>
            Tell us what you love, rate what we suggest, and we'll keep refining until we find your perfect match.
          </p>
        </div>

        {/* ── INPUT (hidden once results showing) ── */}
        {!hasResults && (
          <>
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

            {/* Filter toggle */}
            <div style={{ marginTop: 18, animation: "fadeUp 0.55s ease 0.15s both" }}>
              <button className="btn-ghost" onClick={() => setShowFilters(v => !v)}
                style={{
                  display: "inline-flex", alignItems: "center", gap: 8,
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
                    <input type="range" min={10} max={180} step={5} value={maxMins}
                      className="range-track" style={{ "--p": pct }}
                      onChange={e => setMaxMins(Number(e.target.value))} />
                    <div style={{ display: "flex", justifyContent: "space-between", fontSize: 11, color: "#333", marginTop: 5 }}>
                      <span>10 min</span><span>No limit</span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            <div style={{ marginTop: 26, animation: "fadeUp 0.55s ease 0.2s both" }}>
              <button className="btn-gold" onClick={() => fetchRecs(false)} disabled={!examples.length || loading}>
                {loading ? (
                  <span style={{ display: "inline-flex", alignItems: "center", gap: 10 }}>
                    <span style={{ width: 16, height: 16, border: "2.5px solid rgba(9,9,12,0.4)", borderTopColor: "#09090c", borderRadius: "50%", display: "inline-block", animation: "spin 0.75s linear infinite" }} />
                    Finding your next obsession…
                  </span>
                ) : "✦ Get Recommendations"}
              </button>
            </div>
          </>
        )}

        {/* ── ERROR ── */}
        {error && (
          <div style={{ marginTop: 18, background: "#1f0808", border: "1px solid #7f1d1d", borderRadius: 10, padding: "12px 16px", color: "#fca5a5", fontSize: 14 }}>
            {error}
          </div>
        )}

        {/* ── RESULTS ── */}
        {hasResults && (
          <div style={{ marginTop: 8 }}>

            {/* Inputs summary bar */}
            <div style={{
              background: "#0d0d12", border: "1px solid #1c1c28",
              borderRadius: 12, padding: "12px 16px", marginBottom: 32,
              display: "flex", alignItems: "center", gap: 12, flexWrap: "wrap",
            }}>
              <span className="mono" style={{ fontSize: 10, color: "#555", letterSpacing: "0.1em" }}>BASED ON</span>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6, flex: 1 }}>
                {examples.map(ex => (
                  <span key={ex} style={{
                    background: "#1c1c28", border: "1px solid #2e2e3e",
                    borderRadius: 6, padding: "2px 9px", fontSize: 12, color: "#d4a853",
                  }}>{ex}</span>
                ))}
              </div>
              <button onClick={startFresh} style={{
                background: "none", border: "none", color: "#444", fontSize: 12,
                cursor: "pointer", fontFamily: "'DM Sans', sans-serif",
                transition: "color 0.15s", padding: 0,
              }}
                onMouseEnter={e => e.currentTarget.style.color = "#d4a853"}
                onMouseLeave={e => e.currentTarget.style.color = "#444"}
              >Start over ↺</button>
            </div>

            {/* Render all rounds */}
            {rounds.map((round, rIdx) => (
              <div key={rIdx}>
                {/* Round divider */}
                <div className="round-divider">
                  <hr />
                  <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                    <ProgressDots current={rIdx} max={MAX_ROUNDS} />
                  </div>
                  <hr />
                </div>

                {/* Cards */}
                <div style={{ display: "grid", gap: 20 }}>
                  {round.recs.map((rec, cIdx) => (
                    <RecCard
                      key={rec.title}
                      rec={rec}
                      idx={cIdx}
                      accent={accentColors[cIdx % 3]}
                      signal={round.signals[rec.title] || null}
                      onSignal={(sig) => setSignal(rIdx, rec.title, sig)}
                    />
                  ))}
                </div>

                {/* Feedback bar — only show on the latest round */}
                {rIdx === currentRound && !loading && (
                  <div className="feedback-bar">
                    <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
                      <span style={{ fontSize: 14 }}>
                        {ratedCount === 0 ? "👆" : ratedCount === 1 ? "👍" : "✨"}
                      </span>
                      <div>
                        <p style={{ fontSize: 13.5, color: "#ccc", fontWeight: 500 }}>
                          {ratedCount === 0
                            ? "Rate the picks above to help us improve your next batch"
                            : ratedCount === 3
                            ? "All rated — ready for a smarter batch?"
                            : `${ratedCount} rated · rate the rest for better results`}
                        </p>
                        <p style={{ fontSize: 12, color: "#444", marginTop: 2 }}>
                          {rounds.length < MAX_ROUNDS
                            ? `${MAX_ROUNDS - rounds.length} more round${MAX_ROUNDS - rounds.length !== 1 ? "s" : ""} available`
                            : "You've reached the maximum rounds for this session"}
                        </p>
                      </div>
                    </div>

                    {canLoadMore && (
                      <button
                        className="btn-gold"
                        onClick={() => fetchRecs(true)}
                        style={{ marginTop: 4 }}
                      >
                        ✦ {ratedCount > 0 ? "Get smarter recommendations" : "Try 3 more"}
                      </button>
                    )}

                    {rounds.length >= MAX_ROUNDS && (
                      <div style={{
                        background: "#d4a85310", border: "1px solid #d4a85330",
                        borderRadius: 10, padding: "12px 14px", textAlign: "center",
                      }}>
                        <p style={{ color: "#d4a853", fontSize: 13, fontWeight: 500 }}>
                          You've explored {MAX_ROUNDS} rounds of recommendations — {MAX_ROUNDS * 3} titles in total.
                        </p>
                        <button className="btn-ghost" onClick={startFresh} style={{ marginTop: 10 }}>
                          Start a new session ↺
                        </button>
                      </div>
                    )}
                  </div>
                )}
              </div>
            ))}

            {/* Loading next round */}
            {loading && (
              <div style={{ marginTop: 40 }}>
                <div className="round-divider">
                  <hr />
                  <span className="mono" style={{ fontSize: 10, color: "#d4a853", letterSpacing: "0.12em", whiteSpace: "nowrap" }}>
                    FINDING BETTER MATCHES…
                  </span>
                  <hr />
                </div>
                <div style={{ display: "grid", gap: 20 }}>
                  {[0, 1, 2].map(i => <SkeletonCard key={i} />)}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ── EMPTY HINT ── */}
        {!loading && !hasResults && !examples.length && (
          <div style={{ marginTop: 64, textAlign: "center", animation: "fadeUp 0.55s ease 0.3s both" }}>
            <div style={{ fontSize: 38, marginBottom: 14, letterSpacing: 6 }}>🎬 📚 🎙️</div>
            <p style={{ color: "#333", fontSize: 13.5, lineHeight: 1.9 }}>
              Try: <span style={{ color: "#555" }}>Succession · Pachinko · Radiolab · Planet Earth · The Power of Habit</span>
            </p>
          </div>
        )}

        <div style={{ marginTop: 80, textAlign: "center", fontFamily: "'DM Mono', monospace", fontSize: 10.5, color: "#2a2a35", letterSpacing: "0.1em" }}>
          POWERED BY CLAUDE AI · UP TO {MAX_ROUNDS} ROUNDS PER SESSION
        </div>
      </div>
      <Analytics />
    </>
  );
}
