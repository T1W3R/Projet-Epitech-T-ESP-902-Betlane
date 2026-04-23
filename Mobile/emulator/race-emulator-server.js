/**
 * Serveur d'émulation de course en direct avec panneau de contrôle drag-and-drop.
 * Lance (réseau local) : node emulator/race-emulator-server.js
 * Lance (tunnel public) : node emulator/race-emulator-server.js --tunnel
 * Panneau : http://localhost:3999/
 * API app : GET http://localhost:3999/api/live-race
 */

const http = require("http");
const url = require("url");
const fs = require("fs");
const path = require("path");
const os = require("os");

const PORT = process.env.EMULATOR_PORT || 3999;
/** Écoute sur toutes les interfaces (nécessaire pour un téléphone sur le Wi‑Fi / LAN) */
const BIND_HOST = process.env.EMULATOR_HOST || "0.0.0.0";

function getLanIPv4Addresses() {
  const nets = os.networkInterfaces();
  const out = [];
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] || []) {
      const isV4 =
        net.family === "IPv4" || net.family === 4 || String(net.family) === "4";
      if (isV4 && !net.internal) {
        out.push({ name, address: net.address });
      }
    }
  }
  return out;
}
const USE_TUNNEL = process.argv.includes("--tunnel");
const ENV_PATH = path.resolve(__dirname, "../.env");
const ONE_HOUR_MS = 60 * 60 * 1000;
/** Derniers dépassements renvoyés à l'app (liste « Derniers dépassements ») */
const MAX_RECENT_OVERTAKES = 30;
/** Pneu du pilote qui attaque (derrière) : soft = plus de réussite, hard = moins (medium = ref.) */
function tireAttackFactor(t) {
  if (t === "S") return 1.75;
  if (t === "H") return 0.4;
  return 1.0;
}
/** Pneu du pilote devant : légèrement plus dur à dépasser en soft, un peu plus facile en hard */
function tireDefendFactor(t) {
  if (t === "S") return 0.9;
  if (t === "H") return 1.12;
  return 1.0;
}
const OVERTAKE_BASE_P = 0.52;
/** Auto-pilote : espacement min. (en tours) entre deux épisodes drapeau / SC */
const AUTOPILOT_EVENT_MIN_LAP_GAP = 2;
/** 1 tick de la boucle = 3 s (durées en « remainingTicks ») */

function clearAutopilotFlagSequence() {
  state.autopilotEventRemaining = 0;
  state.autopilotFlagManaged = false;
}

/**
 * Tire un type d’épisode piste (ou null) — proba ajustable pour rester crédible en course longue.
 */
function rollAutopilotTrackEvent() {
  const u = Math.random();
  if (u < 0.07) return "yellow";
  if (u < 0.13) return "vsc";
  if (u < 0.175) return "sc";
  if (u < 0.185) return "red";
  return null;
}

function startAutopilotTrackEvent(type) {
  let ticks = 1;
  if (type === "yellow") {
    ticks = 1 + (Math.random() < 0.4 ? 1 : 0);
  } else if (type === "vsc") {
    ticks = 1 + Math.floor(Math.random() * 3);
  } else if (type === "sc") {
    ticks = 2 + Math.floor(Math.random() * 4);
  } else if (type === "red") {
    ticks = 2 + Math.floor(Math.random() * 3);
  }
  state.status = type;
  state.autopilotEventRemaining = Math.max(1, ticks);
  state.autopilotFlagManaged = true;
  state.lastAutopilotEventLap = state.currentLap;
}

function tryRandomOvertake() {
  const idx = Math.floor(Math.random() * (state.leaderboard.length - 1)) + 1;
  const d1 = state.leaderboard.find((d) => d.position === idx);
  const d2 = state.leaderboard.find((d) => d.position === idx + 1);
  if (!d1 || !d2 || d1.status !== "racing" || d2.status !== "racing") {
    return;
  }
  const t1 = d1.tireCompound || "M";
  const t2 = d2.tireCompound || "M";
  const p = Math.min(
    0.92,
    OVERTAKE_BASE_P * tireAttackFactor(t2) * tireDefendFactor(t1),
  );
  if (Math.random() >= p) {
    return;
  }
  d1.position = idx + 1;
  d2.position = idx;
  state.recentOvertakes = [
    ...state.recentOvertakes.slice(-(MAX_RECENT_OVERTAKES - 1)),
    {
      overtakingDriver: d2.name,
      overtakenDriver: d1.name,
      position: idx,
      lapNumber: state.currentLap,
    },
  ];
}

// ─── État partagé ────────────────────────────────────────────────────────────

// Grille F1 2026 (11 équipes, nouvelle réglementation)
const DRIVER_LIST = [
  { id: "ant", name: "ANT", team: "Mercedes" },
  { id: "rus", name: "RUS", team: "Mercedes" },
  { id: "pia", name: "PIA", team: "McLaren" },
  { id: "lec", name: "LEC", team: "Ferrari" },
  { id: "nor", name: "NOR", team: "McLaren" },
  { id: "ham", name: "HAM", team: "Ferrari" },
  { id: "gas", name: "GAS", team: "Alpine" },
  { id: "had", name: "HAD", team: "Red Bull" },
  { id: "bor", name: "BOR", team: "Audi" },
  { id: "lin", name: "LIN", team: "Racing Bulls" },
  { id: "ver", name: "VER", team: "Red Bull" },
  { id: "oco", name: "OCO", team: "Haas" },
  { id: "hul", name: "HUL", team: "Audi" },
  { id: "law", name: "LAW", team: "Racing Bulls" },
  { id: "col", name: "COL", team: "Alpine" },
  { id: "sai", name: "SAI", team: "Williams" },
  { id: "alb", name: "ALB", team: "Williams" },
  { id: "bea", name: "BEA", team: "Haas" },
  { id: "per", name: "PER", team: "Cadillac" },
  { id: "bot", name: "BOT", team: "Cadillac" },
  { id: "alo", name: "ALO", team: "Aston Martin" },
  { id: "str", name: "STR", team: "Aston Martin" },
];

const TEAM_COLORS = {
  "Red Bull": "#3671C6",
  McLaren: "#FF8000",
  Ferrari: "#E8002D",
  Mercedes: "#27F4D2",
  "Aston Martin": "#229971",
  Alpine: "#FF87BC",
  "Racing Bulls": "#6692FF",
  Haas: "#B6BABD",
  Audi: "#BB0A30",
  Williams: "#64C4FF",
  Cadillac: "#2D2D2D",
};

let state = {
  status: "green",
  currentLap: 1,
  totalLaps: 12,
  leaderboard: DRIVER_LIST.map((d, i) => ({
    ...d,
    position: i + 1,
    status: "racing",
    tireCompound: "M",
  })),
  recentOvertakes: [],
  autoPlay: false,
  scheduledStartAt: new Date(Date.now() + ONE_HOUR_MS).toISOString(),
  startedAt: null,
  /** Compte à rebours drapeau géré par l’auto-pilote (retour vert automatique) */
  autopilotEventRemaining: 0,
  /** True si l’auto-pilote a posé le drapeau (sinon c’est une action manuelle) */
  autopilotFlagManaged: false,
  /** Dernier tour où un épisode auto-pilote a commencé (espacement) */
  lastAutopilotEventLap: 0,
};

const STATUS_LABELS = {
  green: "🟢 Vert",
  yellow: "🟡 Jaune",
  red: "🔴 Rouge",
  vsc: "🟠 VSC",
  sc: "🚗 Safety Car",
  checkered: "🏁 Damier",
};

const STATUS_REASONS = {
  green: "Track Clear",
  yellow: "Incident en piste",
  red: "Course arrêtée",
  vsc: "Virtual Safety Car activé",
  sc: "Safety Car déployé",
  checkered: "Course terminée",
};

// ─── Helpers ─────────────────────────────────────────────────────────────────

function getLeaderboard() {
  return state.leaderboard
    .slice()
    .sort((a, b) => a.position - b.position)
    .map((d, i) => ({
      id: d.id,
      name: d.name,
      team: d.team,
      position: i + 1,
      points: 0,
      status: d.status,
      gapDisplay: i === 0 ? undefined : undefined,
      tireCompound: d.tireCompound || "M",
    }));
}

/** Pit stop : nouveau composé + perte de 3 places (ou moins en fin de peloton). */
function applyPitStop(driverId, newTire) {
  if (!["S", "M", "H"].includes(newTire)) {
    return { ok: false, error: "Invalid tire" };
  }
  const driver = state.leaderboard.find((d) => d.id === driverId);
  if (!driver) return { ok: false, error: "Driver not found" };
  if (driver.status !== "racing") {
    return { ok: false, error: "Driver not racing" };
  }
  driver.tireCompound = newTire;
  const p = driver.position;
  const n = state.leaderboard.length;
  const newPos = Math.min(p + 3, n);
  if (newPos === p) {
    return { ok: true, lost: 0, position: p };
  }
  for (const d of state.leaderboard) {
    if (d.id === driverId) continue;
    if (d.position > p && d.position <= newPos) {
      d.position -= 1;
    }
  }
  driver.position = newPos;
  return { ok: true, lost: newPos - p, position: newPos };
}

function getLiveRaceData() {
  const lb = getLeaderboard();
  const hasStarted = Boolean(state.startedAt);
  const raceDate = hasStarted ? state.startedAt : state.scheduledStartAt;
  const raceStatus =
    state.status === "checkered"
      ? "finished"
      : hasStarted
      ? "live"
      : "upcoming";
  return {
    race: {
      id: "emulator-test",
      name: "Test Direct (Émulateur)",
      circuit: "Circuit de test",
      country: "Test",
      date: raceDate,
      distance: 305.879,
      laps: state.totalLaps,
      status: raceStatus,
    },
    leaderboard: lb,
    status: state.status,
    currentLap: state.currentLap,
    totalLaps: state.totalLaps,
    sessionTime: new Date().toISOString(),
    flagReason: STATUS_REASONS[state.status] || "",
    hasStarted,
    scheduledStartAt: state.scheduledStartAt,
    startedAt: state.startedAt,
    circuitInfo: {
      circuitName: "Circuit de test",
      circuitKey: 0,
      location: "Test",
      countryCode: "TEST",
      meetingName: "Test Direct (Émulateur)",
    },
    recentOvertakes:
      state.recentOvertakes.length > 0 ? state.recentOvertakes : undefined,
  };
}

// ─── Body parser ─────────────────────────────────────────────────────────────

function parseBody(req) {
  return new Promise((resolve) => {
    let body = "";
    req.on("data", (c) => (body += c));
    req.on("end", () => {
      try {
        resolve(body ? JSON.parse(body) : {});
      } catch {
        resolve({});
      }
    });
  });
}

// ─── Auto-Pilote (Boucle) — tours, dépassements, drapeaux / VSC / SC aléatoires ─
setInterval(() => {
  if (!state.startedAt || !state.autoPlay) return;

  if (state.status === "checkered") {
    return;
  }

  // Compte à rebours : retour au vert (événements lancés par l’auto-pilote uniquement)
  if (state.status !== "green" && state.autopilotFlagManaged) {
    if (state.autopilotEventRemaining > 0) {
      state.autopilotEventRemaining -= 1;
    }
    if (state.autopilotEventRemaining === 0) {
      state.status = "green";
      state.autopilotFlagManaged = false;
    }
    return;
  }

  // Drapeau manuel (ou autre) : pas d’avance de tour tant que ce n’est pas vert
  if (state.status !== "green") {
    return;
  }

  if (state.currentLap >= state.totalLaps) {
    return;
  }

  state.currentLap += 1;

  if (state.currentLap >= state.totalLaps) {
    state.status = "checkered";
    state.autoPlay = false;
    clearAutopilotFlagSequence();
    return;
  }

  // Dépassements (pas sous SC / jaune : on est en vert ici)
  if (Math.random() < 0.82) tryRandomOvertake();
  if (Math.random() < 0.55) tryRandomOvertake();
  if (Math.random() < 0.25) tryRandomOvertake();

  const canStartEpisode =
    state.currentLap >= 2 &&
    state.currentLap < state.totalLaps - 1 &&
    state.currentLap - state.lastAutopilotEventLap >= AUTOPILOT_EVENT_MIN_LAP_GAP;

  if (canStartEpisode) {
    const ev = rollAutopilotTrackEvent();
    if (ev) {
      startAutopilotTrackEvent(ev);
    }
  }
}, 3000);

// ─── HTML du panneau ─────────────────────────────────────────────────────────

const CONTROL_HTML = `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>F1 Race Emulator — Control Panel</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&family=Outfit:wght@600;700;800&display=swap" rel="stylesheet">
<style>
/* ─── Design Tokens ───────────────────────────────────────────────────── */
:root {
  --bg: #08090e;
  --bg2: #0e1018;
  --card: rgba(18, 20, 32, 0.75);
  --card-solid: #121420;
  --surface: rgba(26, 28, 44, 0.6);
  --border: rgba(255,255,255,0.06);
  --border-hover: rgba(255,255,255,0.12);
  --gold: #e2b33e;
  --gold-dim: rgba(226,179,62,0.12);
  --red: #e8002d;
  --green: #00d26a;
  --text: #f0f0f2;
  --text-secondary: #8b8d9e;
  --text-muted: #4a4c5e;
  --radius: 14px;
  --radius-sm: 10px;
  --radius-xs: 6px;
  --shadow: 0 4px 24px rgba(0,0,0,0.4);
  --shadow-lg: 0 12px 48px rgba(0,0,0,0.6);
  --transition: 0.2s cubic-bezier(0.4, 0, 0.2, 1);
  --spring: 0.42s cubic-bezier(0.22, 1, 0.36, 1);
}

/* ─── Reset & Base ────────────────────────────────────────────────────── */
*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
body {
  font-family: 'Inter', system-ui, -apple-system, sans-serif;
  background: var(--bg);
  color: var(--text);
  min-height: 100vh;
  overflow: hidden;
  -webkit-font-smoothing: antialiased;
}
::selection { background: var(--gold); color: var(--bg); }
::-webkit-scrollbar { width: 6px; }
::-webkit-scrollbar-track { background: transparent; }
::-webkit-scrollbar-thumb { background: rgba(255,255,255,0.08); border-radius: 3px; }
::-webkit-scrollbar-thumb:hover { background: rgba(255,255,255,0.15); }

/* ─── Background Pattern ──────────────────────────────────────────────── */
body::before {
  content: '';
  position: fixed;
  inset: 0;
  background:
    radial-gradient(ellipse 120% 80% at 10% 0%, rgba(226,179,62,0.06) 0%, transparent 60%),
    radial-gradient(ellipse 80% 60% at 90% 100%, rgba(102,146,255,0.04) 0%, transparent 50%);
  pointer-events: none;
  z-index: 0;
}

/* ─── Header ──────────────────────────────────────────────────────────── */
header {
  position: relative;
  z-index: 10;
  padding: 16px 28px;
  display: flex;
  align-items: center;
  gap: 14px;
  border-bottom: 1px solid var(--border);
  background: rgba(8,9,14,0.85);
  backdrop-filter: blur(24px);
  -webkit-backdrop-filter: blur(24px);
}
.header-logo {
  width: 40px;
  height: 40px;
  background: linear-gradient(135deg, var(--gold), #c98c1a);
  border-radius: var(--radius-sm);
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 20px;
  box-shadow: 0 2px 12px rgba(226,179,62,0.25);
}
header h1 {
  font-family: 'Outfit', sans-serif;
  font-size: 22px;
  font-weight: 800;
  letter-spacing: -0.02em;
  background: linear-gradient(135deg, #fff 40%, var(--gold));
  -webkit-background-clip: text;
  -webkit-text-fill-color: transparent;
  background-clip: text;
}
.header-right {
  margin-left: auto;
  display: flex;
  align-items: center;
  gap: 12px;
}
.live-indicator {
  display: flex;
  align-items: center;
  gap: 8px;
  background: rgba(226,179,62,0.08);
  border: 1px solid rgba(226,179,62,0.2);
  padding: 6px 14px;
  border-radius: 20px;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.04em;
  text-transform: uppercase;
  color: var(--gold);
}
.live-dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--gold);
  animation: livePulse 1.8s ease-in-out infinite;
}
@keyframes livePulse {
  0%, 100% { opacity: 1; box-shadow: 0 0 0 0 rgba(226,179,62,0.5); }
  50% { opacity: 0.6; box-shadow: 0 0 0 6px rgba(226,179,62,0); }
}
.clock {
  font-size: 13px;
  font-weight: 500;
  color: var(--text-secondary);
  font-variant-numeric: tabular-nums;
}

/* ─── Layout ──────────────────────────────────────────────────────────── */
.layout {
  position: relative;
  z-index: 1;
  display: grid;
  grid-template-columns: 320px 1fr;
  height: calc(100vh - 73px);
  overflow: hidden;
}
.sidebar {
  border-right: 1px solid var(--border);
  overflow-y: auto;
  padding: 24px 20px;
  display: flex;
  flex-direction: column;
  gap: 24px;
  background: rgba(8,9,14,0.5);
}
.main {
  overflow-y: auto;
  padding: 24px 28px;
}

/* ─── Section Labels ──────────────────────────────────────────────────── */
.section-label {
  font-size: 10px;
  font-weight: 700;
  text-transform: uppercase;
  letter-spacing: 0.1em;
  color: var(--text-muted);
  margin-bottom: 12px;
  display: flex;
  align-items: center;
  gap: 8px;
}
.section-label::after {
  content: '';
  flex: 1;
  height: 1px;
  background: var(--border);
}

/* ─── Race Progress ───────────────────────────────────────────────────── */
.race-progress {
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 18px;
  backdrop-filter: blur(12px);
}
.progress-header {
  display: flex;
  justify-content: space-between;
  align-items: baseline;
  margin-bottom: 14px;
}
.progress-lap {
  font-family: 'Outfit', sans-serif;
  font-size: 28px;
  font-weight: 800;
  color: var(--text);
  letter-spacing: -0.02em;
}
.progress-lap span {
  color: var(--text-muted);
  font-size: 16px;
  font-weight: 600;
}
.progress-pct {
  font-size: 13px;
  font-weight: 600;
  color: var(--gold);
}
.progress-track {
  height: 6px;
  background: rgba(255,255,255,0.06);
  border-radius: 3px;
  overflow: hidden;
  position: relative;
}
.progress-fill {
  height: 100%;
  border-radius: 3px;
  background: linear-gradient(90deg, var(--gold), #f0d060);
  transition: width var(--spring);
  position: relative;
}
.progress-fill::after {
  content: '';
  position: absolute;
  right: 0;
  top: 50%;
  transform: translateY(-50%);
  width: 10px;
  height: 10px;
  border-radius: 50%;
  background: #fff;
  box-shadow: 0 0 8px var(--gold), 0 0 20px rgba(226,179,62,0.4);
}

/* ─── Flag Selector ───────────────────────────────────────────────────── */
.flag-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 8px;
}
.flag-btn {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 10px 12px;
  border-radius: var(--radius-sm);
  border: 1px solid var(--border);
  background: var(--card);
  color: var(--text-secondary);
  cursor: pointer;
  font-family: 'Inter', sans-serif;
  font-size: 12px;
  font-weight: 600;
  transition: all var(--transition);
  backdrop-filter: blur(8px);
}
.flag-btn:hover {
  background: var(--surface);
  border-color: var(--border-hover);
  color: var(--text);
  transform: translateY(-1px);
}
.flag-btn.active {
  border-color: var(--gold);
  background: var(--gold-dim);
  color: var(--gold);
  box-shadow: 0 0 20px rgba(226,179,62,0.1);
}
.flag-color {
  width: 14px;
  height: 14px;
  border-radius: 4px;
  flex-shrink: 0;
}
.flag-color.green { background: #00d26a; }
.flag-color.yellow { background: #f5c618; }
.flag-color.red { background: #e8002d; }
.flag-color.vsc { background: #ff8c00; }
.flag-color.sc { background: #ff8c00; border: 2px solid #fff; }
.flag-color.checkered {
  background: repeating-conic-gradient(#fff 0% 25%, #111 0% 50%) 50% / 8px 8px;
}

/* ─── Lap Controls ────────────────────────────────────────────────────── */
.lap-control {
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 16px;
  backdrop-filter: blur(12px);
}
.lap-control-title {
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--text-secondary);
  margin-bottom: 12px;
}
.lap-input-row {
  display: flex;
  gap: 8px;
  align-items: center;
}
.lap-input-row input {
  flex: 1;
  padding: 10px 14px;
  border-radius: var(--radius-xs);
  background: var(--bg2);
  border: 1px solid var(--border);
  color: var(--text);
  font-family: 'Inter', sans-serif;
  font-size: 14px;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
  transition: border-color var(--transition);
  outline: none;
}
.lap-input-row input:focus {
  border-color: var(--gold);
  box-shadow: 0 0 0 2px rgba(226,179,62,0.15);
}
.btn {
  padding: 10px 16px;
  border-radius: var(--radius-xs);
  border: 1px solid var(--border);
  background: var(--surface);
  color: var(--text);
  cursor: pointer;
  font-family: 'Inter', sans-serif;
  font-size: 13px;
  font-weight: 600;
  transition: all var(--transition);
}
.btn:hover {
  background: rgba(255,255,255,0.08);
  border-color: var(--border-hover);
  transform: translateY(-1px);
}
.btn-gold {
  background: linear-gradient(135deg, var(--gold), #c98c1a);
  border-color: transparent;
  color: #111;
}
.btn-gold:hover {
  box-shadow: 0 4px 16px rgba(226,179,62,0.3);
  transform: translateY(-1px);
}
.quick-btns {
  display: flex;
  gap: 6px;
  margin-top: 10px;
}
.quick-btn {
  flex: 1;
  padding: 7px 0;
  border-radius: var(--radius-xs);
  border: 1px solid var(--border);
  background: var(--bg2);
  color: var(--text-secondary);
  cursor: pointer;
  font-family: 'Inter', sans-serif;
  font-size: 12px;
  font-weight: 600;
  transition: all var(--transition);
}
.quick-btn:hover {
  background: var(--surface);
  color: var(--text);
  border-color: var(--border-hover);
}

/* ─── API Info ─────────────────────────────────────────────────────────── */
.api-info {
  background: var(--card);
  border: 1px solid var(--border);
  border-radius: var(--radius);
  padding: 14px;
  backdrop-filter: blur(12px);
}
.api-url {
  font-size: 11px;
  font-family: 'SF Mono', 'Fira Code', monospace;
  color: var(--text-muted);
  word-break: break-all;
  line-height: 1.6;
}
.api-url a {
  color: var(--gold);
  text-decoration: none;
  opacity: 0.7;
  transition: opacity var(--transition);
}
.api-url a:hover { opacity: 1; }

/* ─── Leaderboard ─────────────────────────────────────────────────────── */
.lb-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 18px;
}
.lb-header h2 {
  font-family: 'Outfit', sans-serif;
  font-size: 18px;
  font-weight: 700;
  color: var(--text);
  text-transform: none;
  letter-spacing: -0.01em;
}
.lb-meta {
  display: flex;
  align-items: center;
  gap: 12px;
}
.lb-meta span {
  font-size: 12px;
  color: var(--text-muted);
  font-variant-numeric: tabular-nums;
}
.lb-column-labels {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 0 16px 8px;
  font-size: 10px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.08em;
  color: var(--text-muted);
}
.lb-column-labels .col-pos { width: 32px; text-align: center; }
.lb-column-labels .col-team-dot { width: 12px; }
.lb-column-labels .col-name { flex: 1; }
.lb-column-labels .col-drag { width: 32px; }

#leaderboard {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 4px;
  max-width: 560px;
}

/* ─── Driver Card ─────────────────────────────────────────────────────── */
.driver-item {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 0;
  background: var(--card-solid);
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  cursor: grab;
  user-select: none;
  transition: all var(--transition);
  position: relative;
  will-change: transform;
  overflow: hidden;
}
.driver-item.status-pit { opacity: 0.8; background: rgba(10, 40, 80, 0.4); border-color: rgba(64, 150, 255, 0.3); }
.driver-item.status-pit .pos { color: #64C4FF; }
.driver-item.status-out { opacity: 0.4; filter: grayscale(1); }
.driver-item.status-out .pos { text-decoration: line-through; color: #e8002d; }
.driver-actions {
  display: flex; gap: 4px; opacity: 0; transition: opacity var(--transition);
}
.driver-item:hover .driver-actions { opacity: 1; }
.action-btn {
  background: var(--bg2); border: 1px solid var(--border); border-radius: 4px;
  color: var(--text-secondary); font-size: 9px; padding: 4px 6px; cursor: pointer;
  text-transform: uppercase; font-weight: 700;
}
.action-btn:hover { background: var(--surface); color: var(--text); border-color: var(--border-hover); }
.action-btn.active { background: var(--gold-dim); border-color: var(--gold); color: var(--gold); }
.pit-opts { display: flex; flex-direction: column; align-items: flex-end; gap: 3px; flex-shrink: 0; }
.pit-opts .tire-cur { font-size: 10px; font-weight: 800; letter-spacing: 0.02em; }
.pit-opts .tire-cur.t-S { color: #E8002D; }
.pit-opts .tire-cur.t-M { color: #e2b33e; }
.pit-opts .tire-cur.t-H { color: #8b8d9e; }
.pit-row { display: flex; gap: 3px; align-items: center; }
.pit-hint { font-size: 8px; color: var(--text-muted); font-weight: 500; }
.pit-tire-btn {
  background: var(--bg2); border: 1px solid var(--border); border-radius: 4px;
  color: var(--text-secondary); font-size: 9px; font-weight: 800; padding: 2px 6px; cursor: pointer;
  min-width: 22px; text-align: center;
}
.pit-tire-btn:hover { border-color: var(--gold); color: var(--gold); }
.pit-tire-btn.s { color: #E8002D; border-color: rgba(232,0,45,0.35); }
.pit-tire-btn.m { color: #e2b33e; border-color: rgba(226,179,62,0.35); }
.pit-tire-btn.h { color: #8b8d9e; border-color: rgba(139,141,158,0.35); }
.driver-item::before {
  content: '';
  position: absolute;
  left: 0;
  top: 0;
  bottom: 0;
  width: 3px;
  background: var(--team-color, #888);
  opacity: 0.7;
  transition: opacity var(--transition), width var(--transition);
}
.driver-item:hover {
  border-color: var(--border-hover);
  background: rgba(22, 24, 38, 0.9);
  transform: translateX(2px);
}
.driver-item:hover::before {
  opacity: 1;
  width: 4px;
}
.driver-item.dragging {
  opacity: 0.3;
  cursor: grabbing;
  transform: scale(0.98);
}
.driver-item.over {
  border-color: var(--gold);
  background: var(--gold-dim);
  box-shadow: 0 0 24px rgba(226,179,62,0.08);
}
.driver-inner {
  display: flex;
  align-items: center;
  gap: 12px;
  padding: 11px 14px 11px 18px;
  width: 100%;
}

/* Position styling */
.pos {
  width: 32px;
  text-align: center;
  font-family: 'Outfit', sans-serif;
  font-weight: 800;
  font-size: 16px;
  color: var(--text-muted);
  flex-shrink: 0;
}
.pos.p1 {
  color: #ffd700;
  text-shadow: 0 0 12px rgba(255,215,0,0.4);
}
.pos.p2 {
  color: #d0d0d0;
  text-shadow: 0 0 8px rgba(208,208,208,0.3);
}
.pos.p3 {
  color: #cd7f32;
  text-shadow: 0 0 8px rgba(205,127,50,0.3);
}

/* Team dot */
.team-dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  flex-shrink: 0;
  box-shadow: 0 0 6px currentColor;
  transition: transform var(--transition);
}
.driver-item:hover .team-dot {
  transform: scale(1.2);
}

/* Driver info */
.driver-info { flex: 1; min-width: 0; }
.name {
  font-weight: 700;
  font-size: 14px;
  letter-spacing: 0.06em;
  line-height: 1.2;
}
.team-name {
  font-size: 11px;
  color: var(--text-muted);
  margin-top: 2px;
  font-weight: 500;
}

/* Drag handle */
.drag-handle {
  margin-left: auto;
  color: var(--text-muted);
  font-size: 16px;
  flex-shrink: 0;
  opacity: 0.3;
  transition: opacity var(--transition), color var(--transition);
}
.driver-item:hover .drag-handle {
  opacity: 0.7;
  color: var(--text-secondary);
}

/* Podium glow for top 3 */
.driver-item.podium-1 {
  border-color: rgba(255,215,0,0.15);
  background: linear-gradient(90deg, rgba(255,215,0,0.04), var(--card-solid) 60%);
}
.driver-item.podium-2 {
  border-color: rgba(208,208,208,0.1);
  background: linear-gradient(90deg, rgba(208,208,208,0.03), var(--card-solid) 60%);
}
.driver-item.podium-3 {
  border-color: rgba(205,127,50,0.1);
  background: linear-gradient(90deg, rgba(205,127,50,0.03), var(--card-solid) 60%);
}

/* ─── JSON Debug Panel ────────────────────────────────────────────────── */
.debug-toggle {
  margin-top: 8px;
}
.debug-toggle summary {
  cursor: pointer;
  font-size: 11px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.06em;
  color: var(--text-muted);
  padding: 8px 0;
  list-style: none;
  display: flex;
  align-items: center;
  gap: 6px;
  transition: color var(--transition);
}
.debug-toggle summary:hover { color: var(--text-secondary); }
.debug-toggle summary::before {
  content: '▶';
  font-size: 8px;
  transition: transform var(--transition);
}
.debug-toggle[open] summary::before { transform: rotate(90deg); }
.debug-json {
  background: var(--bg2);
  border: 1px solid var(--border);
  border-radius: var(--radius-sm);
  padding: 14px;
  font-family: 'SF Mono', 'Fira Code', monospace;
  font-size: 11px;
  color: var(--text-secondary);
  max-height: 300px;
  overflow: auto;
  white-space: pre-wrap;
  word-break: break-all;
  line-height: 1.5;
  margin-top: 8px;
}

/* ─── Toast ────────────────────────────────────────────────────────────── */
#toast {
  position: fixed;
  bottom: 24px;
  right: 24px;
  background: rgba(18,20,32,0.92);
  border: 1px solid var(--border-hover);
  border-radius: var(--radius-sm);
  padding: 12px 20px;
  font-size: 13px;
  font-weight: 500;
  color: var(--text);
  opacity: 0;
  transform: translateY(12px) scale(0.96);
  transition: all 0.3s cubic-bezier(0.22, 1, 0.36, 1);
  pointer-events: none;
  backdrop-filter: blur(16px);
  -webkit-backdrop-filter: blur(16px);
  box-shadow: var(--shadow-lg);
  z-index: 100;
}
#toast.show {
  opacity: 1;
  transform: translateY(0) scale(1);
}

/* ─── Responsive ──────────────────────────────────────────────────────── */
@media (max-width: 900px) {
  .layout {
    grid-template-columns: 1fr;
    grid-template-rows: auto 1fr;
  }
  .sidebar {
    border-right: none;
    border-bottom: 1px solid var(--border);
    padding: 16px;
    gap: 16px;
    max-height: 40vh;
    overflow-y: auto;
  }
  .main { padding: 16px; }
  header h1 { font-size: 18px; }
  .live-indicator { display: none; }
}
@media (max-width: 480px) {
  header { padding: 12px 16px; gap: 10px; }
  .header-logo { width: 34px; height: 34px; font-size: 16px; }
  .flag-grid { grid-template-columns: 1fr; }
}
</style>
</head>
<body>

<header>
  <div class="header-logo">🏎️</div>
  <h1>F1 Race Emulator</h1>
  <div class="header-right">
    <div class="live-indicator">
      <div class="live-dot"></div>
      <span>Émulation active</span>
    </div>
    <div class="clock" id="clock"></div>
  </div>
</header>

<div class="layout">
  <aside class="sidebar">
    <!-- Race Progress -->
    <div class="race-progress">
      <div class="progress-header">
        <div class="progress-lap" id="progressLap">1 <span>/ 71</span></div>
        <div class="progress-pct" id="progressPct">1%</div>
      </div>
      <div class="progress-track">
        <div class="progress-fill" id="progressFill" style="width: 1%"></div>
      </div>
    </div>

    <!-- Flags -->
    <section>
      <div class="section-label">Drapeau de course</div>
      <div class="flag-grid" id="flags"></div>
    </section>

    <!-- Simulation Mode -->
    <div class="lap-control">
      <div class="lap-control-title">Mode Simulation</div>
      <button class="btn btn-gold" id="btnStartRace" onclick="startRaceNow()" style="width: 100%; margin-bottom: 8px;">
        Démarrer la course (maintenant)
      </button>
      <button class="btn" id="btnAutoPlay" onclick="toggleAutoPlay()" style="width: 100%; display: flex; align-items: center; justify-content: center; gap: 8px; margin-bottom: 8px;">
        <span class="live-dot" style="display: none" id="autoPlayDot"></span>
        Auto-Pilote (tours, dép., drapeaux)
      </button>
      <p style="font-size:11px;color:var(--text-muted);line-height:1.35;margin:0 0 8px 0;">
        Aléatoire : jaune, VSC, safety car, rouge — puis retour vert (espacés).
      </p>
      <button class="btn" id="btnFinishRace" onclick="finishRaceNow()" style="width: 100%;">
        🏁 Terminer la course
      </button>
    </div>

    <!-- Current Lap -->
    <div class="lap-control">
      <div class="lap-control-title">Tour actuel</div>
      <div class="lap-input-row">
        <input type="number" id="lapInput" min="1" max="71" value="1"/>
        <button class="btn btn-gold" onclick="setLap()">Appliquer</button>
      </div>
      <div class="quick-btns">
        <button class="quick-btn" onclick="adjustLap(-5)">−5</button>
        <button class="quick-btn" onclick="adjustLap(-1)">−1</button>
        <button class="quick-btn" onclick="adjustLap(+1)">+1</button>
        <button class="quick-btn" onclick="adjustLap(+5)">+5</button>
      </div>
    </div>

    <!-- Total Laps -->
    <div class="lap-control">
      <div class="lap-control-title">Total de tours</div>
      <div class="lap-input-row">
        <input type="number" id="totalInput" min="1" max="100" value="71"/>
        <button class="btn" onclick="setTotal()">Appliquer</button>
      </div>
    </div>

    <!-- API Info -->
    <div class="api-info">
      <div class="section-label">Endpoint API</div>
      <div class="api-url">
        <a href="/api/live-race" target="_blank">GET /api/live-race</a>
      </div>
    </div>
  </aside>

  <main class="main">
    <div class="lb-header">
      <h2>Classement en direct</h2>
      <div class="lb-meta">
        <span id="driverCount">22 pilotes</span>
        <span>·</span>
        <span id="lastUpdate">—</span>
      </div>
    </div>

    <div class="lb-column-labels">
      <span class="col-pos">POS</span>
      <span class="col-team-dot"></span>
      <span class="col-name">PILOTE</span>
      <span class="col-drag"></span>
    </div>

    <ul id="leaderboard"></ul>

    <details class="debug-toggle">
      <summary>Aperçu JSON API</summary>
      <pre class="debug-json" id="debugJson"></pre>
    </details>
  </main>
</div>

<div id="toast"></div>

<script>
const FLAGS = ['green','yellow','red','vsc','sc','checkered'];
const FLAG_LABELS = {
  green: 'Drapeau Vert',
  yellow: 'Drapeau Jaune',
  red: 'Drapeau Rouge',
  vsc: 'VSC',
  sc: 'Safety Car',
  checkered: 'Drapeau à Damier',
};
const FLAG_ICONS = {
  green: '🟢', yellow: '🟡', red: '🔴', vsc: '🟠', sc: '🚗', checkered: '🏁',
};
const TEAM_COLORS = {
  'Red Bull': '#3671C6',
  'McLaren': '#FF8000',
  'Ferrari': '#E8002D',
  'Mercedes': '#27F4D2',
  'Aston Martin': '#229971',
  'Alpine': '#FF87BC',
  'Racing Bulls': '#6692FF',
  'Haas': '#B6BABD',
  'Audi': '#BB0A30',
  'Williams': '#64C4FF',
  'Cadillac': '#2D2D2D',
};

let currentState = null;
let dragSrc = null;

/* ─── Clock ─────────────────────────────────────────────── */
function updateClock() {
  document.getElementById('clock').textContent =
    new Date().toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}
setInterval(updateClock, 1000);
updateClock();

/* ─── Toast ─────────────────────────────────────────────── */
function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove('show'), 2200);
}

/* ─── Fetch & Render ────────────────────────────────────── */
async function fetchState() {
  try {
    const r = await fetch('/api/state');
    currentState = await r.json();
    render();
  } catch(e) { /* silent */ }
}

function render() {
  if (!currentState) return;

  /* AutoPlay */
  const btnAutoPlay = document.getElementById('btnAutoPlay');
  const autoPlayDot = document.getElementById('autoPlayDot');
  const btnStartRace = document.getElementById('btnStartRace');
  if (btnStartRace) {
    btnStartRace.textContent = currentState.startedAt
      ? 'Course démarrée à ' + new Date(currentState.startedAt).toLocaleTimeString('fr-FR')
      : 'Démarrer la course (maintenant)';
  }
  if (currentState.autoPlay) {
    btnAutoPlay.classList.add('btn-gold');
    autoPlayDot.style.display = 'block';
  } else {
    btnAutoPlay.classList.remove('btn-gold');
    autoPlayDot.style.display = 'none';
  }

  /* Progress */
  const pct = Math.round((currentState.currentLap / currentState.totalLaps) * 100);
  document.getElementById('progressLap').innerHTML =
    currentState.currentLap + ' <span>/ ' + currentState.totalLaps + '</span>';
  document.getElementById('progressPct').textContent = pct + '%';
  document.getElementById('progressFill').style.width = pct + '%';

  /* Flags */
  const flagsEl = document.getElementById('flags');
  flagsEl.innerHTML = FLAGS.map(f =>
    '<button class="flag-btn' + (currentState.status === f ? ' active' : '') +
    '" onclick="setFlag(&quot;' + f + '&quot;)">' +
    '<span class="flag-color ' + f + '"></span>' +
    FLAG_LABELS[f] + '</button>'
  ).join('');

  /* Inputs */
  document.getElementById('lapInput').value = currentState.currentLap;
  document.getElementById('lapInput').max = currentState.totalLaps;
  document.getElementById('totalInput').value = currentState.totalLaps;
  document.getElementById('lastUpdate').textContent =
    'màj ' + new Date().toLocaleTimeString('fr-FR');
  document.getElementById('driverCount').textContent =
    currentState.leaderboard.length + ' pilotes';

  /* Leaderboard */
  const lb = currentState.leaderboard;
  const ul = document.getElementById('leaderboard');
  ul.innerHTML = '';
  lb.forEach((d, i) => {
    const li = document.createElement('li');
    const podiumClass = i === 0 ? ' podium-1' : i === 1 ? ' podium-2' : i === 2 ? ' podium-3' : '';
    const statusClass = d.status === 'pit' ? ' status-pit' : d.status === 'out' ? ' status-out' : '';
    li.className = 'driver-item' + podiumClass + statusClass;
    li.draggable = true;
    li.dataset.id = d.id;
    li.dataset.pos = i + 1;
    const color = TEAM_COLORS[d.team] || '#888';
    li.style.setProperty('--team-color', color);
    const posClass = i === 0 ? 'p1' : i === 1 ? 'p2' : i === 2 ? 'p3' : '';
    const tire = (d.tireCompound && ['S','M','H'].indexOf(d.tireCompound) >= 0) ? d.tireCompound : 'M';
    const tc = 't-' + tire;
    const pitBlock = d.status === 'racing'
      ? (
        '<div class="pit-opts" onclick="event.stopPropagation()">' +
          '<div class="pit-row"><span class="pit-hint" title="Arrêt = nouveau pneu, −3 places (max.)">Pneu</span>' +
          '<span class="tire-cur ' + tc + '" title="Pneu actuel">' + tire + '</span></div>' +
          '<div class="pit-row">' +
            '<button type="button" class="pit-tire-btn s" title="Soft + pit (−3 pl.)" onclick="pitWithTire(\\''+d.id+'\\',\\'S\\')">S</button>' +
            '<button type="button" class="pit-tire-btn m" title="Medium + pit" onclick="pitWithTire(\\''+d.id+'\\',\\'M\\')">M</button>' +
            '<button type="button" class="pit-tire-btn h" title="Hard + pit" onclick="pitWithTire(\\''+d.id+'\\',\\'H\\')">H</button>' +
          '</div>' +
        '</div>'
      )
      : (
        '<div class="pit-opts"><span class="tire-cur ' + tc + '">' + tire + '</span></div>'
      );
    li.innerHTML =
      '<div class="driver-inner">' +
        '<span class="pos ' + posClass + '">' + (i+1) + '</span>' +
        '<span class="team-dot" style="background:' + color + ';color:' + color + '"></span>' +
        '<div class="driver-info">' +
          '<div class="name">' + d.name + (d.status === 'pit' ? ' 🔵 IN PIT' : d.status === 'out' ? ' 🔴 OUT' : '') + '</div>' +
          '<div class="team-name">' + d.team + '</div>' +
        '</div>' +
        pitBlock +
        '<div class="driver-actions">' +
          '<button class="action-btn' + (d.status==='racing'?' active':'') + '" onclick="setStatus(\\''+d.id+'\\',\\'racing\\')">RCG</button>' +
          '<button class="action-btn' + (d.status==='pit'?' active':'') + '" onclick="setStatus(\\''+d.id+'\\',\\'pit\\')">PIT</button>' +
          '<button class="action-btn' + (d.status==='out'?' active':'') + '" onclick="setStatus(\\''+d.id+'\\',\\'out\\')">OUT</button>' +
        '</div>' +
        '<span class="drag-handle">⠿</span>' +
      '</div>';
    li.addEventListener('dragstart', onDragStart);
    li.addEventListener('dragover', onDragOver);
    li.addEventListener('drop', onDrop);
    li.addEventListener('dragend', onDragEnd);
    /* Touch support */
    li.addEventListener('touchstart', onTouchStart, {passive: false});
    li.addEventListener('touchmove', onTouchMove, {passive: false});
    li.addEventListener('touchend', onTouchEnd);
    ul.appendChild(li);
  });

  /* Debug JSON */
  const debugEl = document.getElementById('debugJson');
  if (debugEl) {
    debugEl.textContent = JSON.stringify(currentState, null, 2);
  }
}

/* ─── Drag & Drop (mouse) ───────────────────────────────── */
function onDragStart(e) {
  dragSrc = e.currentTarget;
  dragSrc.classList.add('dragging');
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('text/plain', dragSrc.dataset.id);
}
function onDragOver(e) {
  e.preventDefault();
  e.dataTransfer.dropEffect = 'move';
  document.querySelectorAll('.over').forEach(el => el.classList.remove('over'));
  e.currentTarget.classList.add('over');
}
function onDrop(e) {
  e.preventDefault();
  const target = e.currentTarget;
  if (!dragSrc || dragSrc === target) return;
  swapDrivers(dragSrc.dataset.id, target.dataset.id);
}
function onDragEnd(e) {
  e.currentTarget.classList.remove('dragging');
  document.querySelectorAll('.over').forEach(el => el.classList.remove('over'));
}

/* ─── Touch Drag Fallback ───────────────────────────────── */
let touchSrcEl = null;
function onTouchStart(e) {
  touchSrcEl = e.currentTarget;
  touchSrcEl.classList.add('dragging');
}
function onTouchMove(e) {
  e.preventDefault();
  const touch = e.touches[0];
  const el = document.elementFromPoint(touch.clientX, touch.clientY);
  document.querySelectorAll('.over').forEach(o => o.classList.remove('over'));
  if (el) {
    const item = el.closest('.driver-item');
    if (item && item !== touchSrcEl) item.classList.add('over');
  }
}
function onTouchEnd(e) {
  if (!touchSrcEl) return;
  touchSrcEl.classList.remove('dragging');
  const overEl = document.querySelector('.driver-item.over');
  if (overEl) {
    swapDrivers(touchSrcEl.dataset.id, overEl.dataset.id);
    overEl.classList.remove('over');
  }
  touchSrcEl = null;
}

/* ─── Swap with FLIP animation ──────────────────────────── */
async function swapDrivers(srcId, tgtId) {
  const oldTops = {};
  document.querySelectorAll('.driver-item').forEach(el => {
    oldTops[el.dataset.id] = el.getBoundingClientRect().top;
  });

  const r = await fetch('/api/control/swap', {
    method: 'POST',
    headers: {'Content-Type':'application/json'},
    body: JSON.stringify({ a: srcId, b: tgtId })
  });
  const d = await r.json();
  if (d.ok) {
    toast('✅  ' + d.a + '  ⇄  ' + d.b);
    await fetchState();

    /* FLIP animation */
    document.querySelectorAll('.driver-item').forEach(el => {
      const id = el.dataset.id;
      if (oldTops[id] === undefined) return;
      const deltaY = oldTops[id] - el.getBoundingClientRect().top;
      if (Math.abs(deltaY) < 1) return;

      const isActor = id === srcId || id === tgtId;
      el.style.transition = 'none';
      el.style.transform = 'translateY(' + deltaY + 'px) ' + (isActor ? 'scale(1.03)' : 'scale(1)');
      if (isActor) {
        el.style.boxShadow = '0 10px 40px rgba(0,0,0,0.7)';
        el.style.zIndex = '20';
        el.style.borderColor = 'var(--gold)';
      }

      requestAnimationFrame(() => requestAnimationFrame(() => {
        el.style.transition = 'transform var(--spring), box-shadow 0.4s ease, border-color 0.3s ease';
        el.style.transform = '';
        if (isActor) {
          el.style.boxShadow = '';
          el.style.zIndex = '';
          el.style.borderColor = '';
        }
      }));
    });
  } else {
    toast('❌  ' + (d.error || 'Erreur'));
  }
}

/* ─── Control Actions ───────────────────────────────────── */
async function setFlag(flag) {
  await fetch('/api/control/flag', {
    method: 'POST',
    headers: {'Content-Type':'application/json'},
    body: JSON.stringify({ status: flag })
  });
  toast(FLAG_ICONS[flag] + '  Drapeau : ' + FLAG_LABELS[flag]);
  fetchState();
}

async function setLap() {
  const lap = parseInt(document.getElementById('lapInput').value, 10);
  await fetch('/api/control/lap', {
    method: 'POST',
    headers: {'Content-Type':'application/json'},
    body: JSON.stringify({ lap })
  });
  toast('🏁  Tour →  ' + lap);
  fetchState();
}

async function adjustLap(delta) {
  if (!currentState) return;
  const newLap = Math.min(Math.max(1, currentState.currentLap + delta), currentState.totalLaps);
  document.getElementById('lapInput').value = newLap;
  await fetch('/api/control/lap', {
    method: 'POST',
    headers: {'Content-Type':'application/json'},
    body: JSON.stringify({ lap: newLap })
  });
  toast('🏁  Tour →  ' + newLap);
  fetchState();
}

async function setTotal() {
  const total = parseInt(document.getElementById('totalInput').value, 10);
  await fetch('/api/control/total', {
    method: 'POST',
    headers: {'Content-Type':'application/json'},
    body: JSON.stringify({ total })
  });
  toast('📊  Total tours →  ' + total);
  fetchState();
}

async function toggleAutoPlay() {
  if (!currentState) return;
  if (!currentState.startedAt) {
    toast("\u23F1\uFE0F  Demarre la course avant auto-pilote");
    return;
  }
  const newState = !currentState.autoPlay;
  await fetch('/api/control/autoplay', {
    method: 'POST',
    headers: {'Content-Type':'application/json'},
    body: JSON.stringify({ autoPlay: newState })
  });
  toast('🤖  Auto-Pilote : ' + (newState ? 'ON' : 'OFF'));
  fetchState();
}

async function startRaceNow() {
  await fetch('/api/control/start', {
    method: 'POST',
    headers: {'Content-Type':'application/json'},
  });
  toast('🏎️  Course démarrée : heure de départ = maintenant');
  fetchState();
}

async function finishRaceNow() {
  await fetch('/api/control/finish', {
    method: 'POST',
    headers: {'Content-Type':'application/json'},
  });
  toast('🏁  Course terminée : drapeau à damier');
  fetchState();
}

async function pitWithTire(driverId, tire) {
  try {
    const r = await fetch('/api/control/pit', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: driverId, tire })
    });
    const j = await r.json();
    if (j.ok) {
      const pl = j.lost != null && j.lost > 0 ? ' (−' + j.lost + ' pl.)' : '';
      toast('🔧  Pit ' + driverId.toUpperCase() + ' → pneu ' + tire + pl);
    } else {
      toast(j.error || 'Pit refusé');
    }
    fetchState();
  } catch (e) {
    toast('Erreur pit');
  }
}

async function setStatus(driverId, status) {
  event.stopPropagation(); // prevent drag
  await fetch('/api/control/driver-status', {
    method: 'POST',
    headers: {'Content-Type':'application/json'},
    body: JSON.stringify({ id: driverId, status })
  });
  toast('🚥  Statut ' + driverId.toUpperCase() + ' → ' + status.toUpperCase());
  fetchState();
}

fetchState();
setInterval(fetchState, 3000);
</script>
</body>
</html>`;

// ─── Serveur HTTP ─────────────────────────────────────────────────────────────

const server = http.createServer(async (req, res) => {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  if (req.method === "OPTIONS") {
    res.writeHead(204);
    res.end();
    return;
  }

  const parsed = url.parse(req.url, true);
  const pathname = parsed.pathname;

  // Panneau de contrôle
  if (pathname === "/" && req.method === "GET") {
    res.setHeader("Content-Type", "text/html; charset=utf-8");
    res.writeHead(200);
    res.end(CONTROL_HTML);
    return;
  }

  res.setHeader("Content-Type", "application/json");

  // État brut (pour le panneau)
  if (pathname === "/api/state" && req.method === "GET") {
    res.writeHead(200);
    res.end(
      JSON.stringify({
        status: state.status,
        currentLap: state.currentLap,
        totalLaps: state.totalLaps,
        autoPlay: state.autoPlay,
        autopilotEventRemaining: state.autopilotEventRemaining,
        autopilotFlagManaged: state.autopilotFlagManaged,
        startedAt: state.startedAt,
        scheduledStartAt: state.scheduledStartAt,
        leaderboard: state.leaderboard
          .slice()
          .sort((a, b) => a.position - b.position),
      }),
    );
    return;
  }

  // Données pour l'app mobile
  if (pathname === "/api/live-race" && req.method === "GET") {
    res.writeHead(200);
    res.end(JSON.stringify(getLiveRaceData()));
    return;
  }

  // Changer le drapeau
  if (pathname === "/api/control/flag" && req.method === "POST") {
    const body = await parseBody(req);
    const valid = Object.keys(STATUS_LABELS);
    if (valid.includes(body.status)) {
      state.status = body.status;
      clearAutopilotFlagSequence();
      res.writeHead(200);
      res.end(JSON.stringify({ ok: true }));
    } else {
      res.writeHead(400);
      res.end(JSON.stringify({ error: "Invalid status" }));
    }
    return;
  }

  // Démarrer la course maintenant (l'heure de départ devient l'heure du clic)
  if (pathname === "/api/control/start" && req.method === "POST") {
    const nowIso = new Date().toISOString();
    state.startedAt = nowIso;
    state.scheduledStartAt = nowIso;
    state.lastAutopilotEventLap = 0;
    clearAutopilotFlagSequence();
    if (state.status !== "checkered") {
      state.status = "green";
    }
    res.writeHead(200);
    res.end(JSON.stringify({ ok: true, startedAt: state.startedAt }));
    return;
  }

  // Terminer la course maintenant (drapeau à damier, dernier tour, arrêt auto-pilote)
  if (pathname === "/api/control/finish" && req.method === "POST") {
    state.status = "checkered";
    state.currentLap = state.totalLaps;
    state.autoPlay = false;
    clearAutopilotFlagSequence();
    if (!state.startedAt) {
      state.startedAt = new Date().toISOString();
    }
    res.writeHead(200);
    res.end(JSON.stringify({ ok: true, status: state.status }));
    return;
  }

  // Swap deux pilotes (drag-and-drop)
  if (pathname === "/api/control/swap" && req.method === "POST") {
    const body = await parseBody(req);
    const { a, b } = body;
    const driverA = state.leaderboard.find((d) => d.id === a);
    const driverB = state.leaderboard.find((d) => d.id === b);
    if (!driverA || !driverB) {
      res.writeHead(400);
      res.end(JSON.stringify({ error: "Driver not found" }));
      return;
    }
    const posA = driverA.position;
    const posB = driverB.position;
    // Enregistre comme dépassement si c'est un vrai gain de position
    if (posA > posB) {
      state.recentOvertakes = [
        ...state.recentOvertakes.slice(-(MAX_RECENT_OVERTAKES - 1)),
        {
          overtakingDriver: driverA.name,
          overtakenDriver: driverB.name,
          position: posB,
          lapNumber: state.currentLap,
        },
      ];
    }
    driverA.position = posB;
    driverB.position = posA;
    res.writeHead(200);
    res.end(JSON.stringify({ ok: true, a: driverA.name, b: driverB.name }));
    return;
  }

  // Modifier le tour
  if (pathname === "/api/control/lap" && req.method === "POST") {
    const body = await parseBody(req);
    const lap = parseInt(body.lap, 10);
    if (lap >= 1 && lap <= state.totalLaps) {
      state.currentLap = lap;
      res.writeHead(200);
      res.end(JSON.stringify({ ok: true }));
    } else {
      res.writeHead(400);
      res.end(JSON.stringify({ error: `lap must be 1-${state.totalLaps}` }));
    }
    return;
  }

  // Modifier le nombre total de tours
  if (pathname === "/api/control/total" && req.method === "POST") {
    const body = await parseBody(req);
    const total = parseInt(body.total, 10);
    if (total >= 1 && total <= 100) {
      state.totalLaps = total;
      res.writeHead(200);
      res.end(JSON.stringify({ ok: true }));
    } else {
      res.writeHead(400);
      res.end(JSON.stringify({ error: "total must be 1-100" }));
    }
    return;
  }

  // AutoPlay Toggle
  if (pathname === "/api/control/autoplay" && req.method === "POST") {
    const body = await parseBody(req);
    state.autoPlay = !!body.autoPlay;
    res.writeHead(200);
    res.end(JSON.stringify({ ok: true, autoPlay: state.autoPlay }));
    return;
  }

  // Pit stop : changement de pneu + perte de places
  if (pathname === "/api/control/pit" && req.method === "POST") {
    const body = await parseBody(req);
    const id = body.id;
    const tire = body.tire;
    if (typeof id !== "string" || !id) {
      res.writeHead(400);
      res.end(JSON.stringify({ error: "id required" }));
      return;
    }
    const result = applyPitStop(id, tire);
    if (result.ok) {
      res.writeHead(200);
      res.end(
        JSON.stringify({
          ok: true,
          lost: result.lost,
          position: result.position,
        }),
      );
    } else {
      res.writeHead(400);
      res.end(JSON.stringify({ error: result.error || "Pit failed" }));
    }
    return;
  }

  // Driver Status updates
  if (pathname === "/api/control/driver-status" && req.method === "POST") {
    const body = await parseBody(req);
    const driver = state.leaderboard.find((d) => d.id === body.id);
    if (driver && ["racing", "pit", "out"].includes(body.status)) {
      driver.status = body.status;
      res.writeHead(200);
      res.end(JSON.stringify({ ok: true }));
    } else {
      res.writeHead(400);
      res.end(JSON.stringify({ error: "Invalid parameters" }));
    }
    return;
  }

  res.writeHead(404);
  res.end(JSON.stringify({ error: "Not found" }));
});

function updateEnvFile(key, value) {
  let content = "";
  try {
    content = fs.readFileSync(ENV_PATH, "utf-8");
  } catch {
    // fichier inexistant, on le crée
  }
  const regex = new RegExp(`^${key}=.*$`, "m");
  const line = `${key}=${value}`;
  if (regex.test(content)) {
    content = content.replace(regex, line);
  } else {
    content = content ? `${content.trimEnd()}\n${line}\n` : `${line}\n`;
  }
  fs.writeFileSync(ENV_PATH, content, "utf-8");
}

server.listen(PORT, BIND_HOST, async () => {
  console.log(
    `\n🏎️  Émulateur de course démarré (écoute ${BIND_HOST}:${PORT})`,
  );
  console.log(`   Panneau de contrôle : http://localhost:${PORT}/`);
  console.log(`   API app mobile     : http://localhost:${PORT}/api/live-race`);
  const lans = getLanIPv4Addresses();
  if (lans.length > 0) {
    console.log(
      `\n   Depuis un téléphone / autre machine sur le même réseau :`,
    );
    for (const { name, address } of lans) {
      console.log(
        `   • http://${address}:${PORT}/api/live-race  (${name})  →  EXPO_PUBLIC_RACE_EMULATOR_URL=http://${address}:${PORT}`,
      );
    }
    console.log(
      `   Si timeout : ouvrez le port ${PORT} TCP entrant (pare-feu Windows) ou lancez avec --tunnel`,
    );
  }

  if (USE_TUNNEL) {
    console.log(`\n⏳ Création du tunnel public (localtunnel)...`);
    try {
      const localtunnel = require("localtunnel");
      const tunnel = await localtunnel({ port: Number(PORT) });
      const publicUrl = tunnel.url;

      updateEnvFile("EXPO_PUBLIC_RACE_EMULATOR_URL", publicUrl);

      console.log(`\n✅ Tunnel actif : ${publicUrl}`);
      console.log(`   .env mis à jour automatiquement`);
      console.log(
        `\n   ➡  Redémarre Expo (npx expo start --tunnel) pour prendre en compte l'URL\n`,
      );

      tunnel.on("close", () => {
        console.log(
          "\n⚠️  Tunnel fermé — l'app ne pourra plus joindre l'émulateur.",
        );
      });
    } catch (e) {
      console.error(`\n❌ Impossible de créer le tunnel :`, e.message);
      console.log(
        `   Installe localtunnel : npm install --save-dev localtunnel\n`,
      );
    }
  } else {
    console.log(
      `\n   .env : EXPO_PUBLIC_RACE_EMULATOR_URL=http://localhost:${PORT}`,
    );
    console.log(
      `   (Appareil physique/tunnel : utilise --tunnel pour un URL public)\n`,
    );
  }
});
