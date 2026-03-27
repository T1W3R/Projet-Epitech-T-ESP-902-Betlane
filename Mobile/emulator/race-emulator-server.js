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

const PORT = process.env.EMULATOR_PORT || 3999;
const USE_TUNNEL = process.argv.includes("--tunnel");
const ENV_PATH = path.resolve(__dirname, "../.env");

// ─── État partagé ────────────────────────────────────────────────────────────

// Grille F1 2026 (11 équipes, nouvelle réglementation)
const DRIVER_LIST = [
  { id: "ver", name: "VER", team: "Red Bull" },
  { id: "had", name: "HAD", team: "Red Bull" },
  { id: "lec", name: "LEC", team: "Ferrari" },
  { id: "ham", name: "HAM", team: "Ferrari" },
  { id: "nor", name: "NOR", team: "McLaren" },
  { id: "pia", name: "PIA", team: "McLaren" },
  { id: "rus", name: "RUS", team: "Mercedes" },
  { id: "ant", name: "ANT", team: "Mercedes" },
  { id: "alo", name: "ALO", team: "Aston Martin" },
  { id: "str", name: "STR", team: "Aston Martin" },
  { id: "law", name: "LAW", team: "Racing Bulls" },
  { id: "lin", name: "LIN", team: "Racing Bulls" },
  { id: "oco", name: "OCO", team: "Haas" },
  { id: "bea", name: "BEA", team: "Haas" },
  { id: "gas", name: "GAS", team: "Alpine" },
  { id: "col", name: "COL", team: "Alpine" },
  { id: "alb", name: "ALB", team: "Williams" },
  { id: "sai", name: "SAI", team: "Williams" },
  { id: "hul", name: "HUL", team: "Audi" },
  { id: "bor", name: "BOR", team: "Audi" },
  { id: "per", name: "PER", team: "Cadillac" },
  { id: "bot", name: "BOT", team: "Cadillac" },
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
  totalLaps: 71,
  leaderboard: DRIVER_LIST.map((d, i) => ({ ...d, position: i + 1 })),
  recentOvertakes: [],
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
      status: "racing",
      gapDisplay: i === 0 ? undefined : undefined,
    }));
}

function getLiveRaceData() {
  const lb = getLeaderboard();
  return {
    race: {
      id: "emulator-race",
      name: "Test Direct (Émulateur)",
      circuit: "Circuit de test",
      country: "Test",
      date: new Date().toISOString(),
      distance: 305.879,
      laps: state.totalLaps,
      status: state.status === "checkered" ? "finished" : "live",
    },
    leaderboard: lb,
    status: state.status,
    currentLap: state.currentLap,
    totalLaps: state.totalLaps,
    sessionTime: new Date().toISOString(),
    flagReason: STATUS_REASONS[state.status] || "",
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

// ─── HTML du panneau ─────────────────────────────────────────────────────────

const CONTROL_HTML = `<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Émulateur F1 — Contrôle</title>
<style>
:root {
  --bg: #0b0c12;
  --card: #13141e;
  --border: #1e2030;
  --gold: #d4af37;
  --text: #e8e8e8;
  --muted: #666;
}
* { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: system-ui, -apple-system, sans-serif; background: var(--bg); color: var(--text); min-height: 100vh; }
header { padding: 20px 24px; border-bottom: 1px solid var(--border); display: flex; align-items: center; gap: 12px; }
header h1 { font-size: 20px; font-weight: 700; color: var(--gold); }
header .lap-badge { margin-left: auto; background: var(--card); border: 1px solid var(--border); padding: 6px 14px; border-radius: 20px; font-size: 13px; }
.layout { display: grid; grid-template-columns: 280px 1fr; gap: 0; height: calc(100vh - 61px); overflow: hidden; }
.sidebar { border-right: 1px solid var(--border); overflow-y: auto; padding: 20px; display: flex; flex-direction: column; gap: 20px; }
.main { overflow-y: auto; padding: 20px; }

/* Flags */
h2 { font-size: 11px; text-transform: uppercase; letter-spacing: .08em; color: var(--muted); margin-bottom: 10px; }
.flags { display: grid; grid-template-columns: 1fr 1fr; gap: 6px; }
.flag-btn { padding: 9px 6px; border-radius: 8px; border: 1px solid var(--border); background: var(--card); color: var(--text); cursor: pointer; font-size: 13px; transition: all .15s; }
.flag-btn:hover { background: #1e2030; }
.flag-btn.active { border-color: var(--gold); background: rgba(212,175,55,.15); }

/* Lap */
.lap-row { display: flex; gap: 8px; align-items: center; }
.lap-row input { flex: 1; padding: 8px 10px; border-radius: 6px; background: var(--card); border: 1px solid var(--border); color: var(--text); font-size: 14px; }
.lap-row button { padding: 8px 14px; border-radius: 6px; border: none; background: #1e2030; color: var(--text); cursor: pointer; }
.lap-row button:hover { background: #2a2d40; }

/* Leaderboard drag */
.lb-title { display: flex; justify-content: space-between; align-items: center; margin-bottom: 12px; }
.lb-title span { font-size: 12px; color: var(--muted); }
#leaderboard { list-style: none; display: flex; flex-direction: column; gap: 5px; max-width: 480px; }
.driver-item { display: flex; align-items: center; gap: 12px; padding: 10px 14px; background: var(--card); border: 1px solid var(--border); border-radius: 10px; cursor: grab; user-select: none; transition: background .1s, border-color .1s; position: relative; will-change: transform; }
.driver-item:hover { background: #1a1b28; }
.driver-item.dragging { opacity: .4; cursor: grabbing; }
.driver-item.over { border-color: var(--gold); background: rgba(212,175,55,.08); }
.pos { width: 28px; text-align: center; font-weight: 700; font-size: 15px; color: var(--muted); }
.pos.p1 { color: #ffd700; }
.pos.p2 { color: #c0c0c0; }
.pos.p3 { color: #cd7f32; }
.team-dot { width: 10px; height: 10px; border-radius: 50%; flex-shrink: 0; }
.name { font-weight: 700; font-size: 15px; letter-spacing: .04em; }
.team-name { font-size: 11px; color: var(--muted); margin-top: 1px; }
.drag-handle { margin-left: auto; color: #333; font-size: 18px; }

/* Toast */
#toast { position: fixed; bottom: 20px; right: 20px; background: #1e2030; border: 1px solid var(--gold); border-radius: 8px; padding: 10px 18px; font-size: 13px; opacity: 0; transition: opacity .3s; pointer-events: none; }
#toast.show { opacity: 1; }
</style>
</head>
<body>
<header>
  <span>🏎️</span>
  <h1>Émulateur F1 — Contrôle</h1>
  <div class="lap-badge" id="lapBadge">Tour 1 / 71</div>
</header>
<div class="layout">
  <aside class="sidebar">
    <section>
      <h2>Drapeau</h2>
      <div class="flags" id="flags"></div>
    </section>
    <section>
      <h2>Tour actuel</h2>
      <div class="lap-row">
        <input type="number" id="lapInput" min="1" max="71" value="1"/>
        <button onclick="setLap()">OK</button>
      </div>
    </section>
    <section>
      <h2>Total tours</h2>
      <div class="lap-row">
        <input type="number" id="totalInput" min="1" max="100" value="71"/>
        <button onclick="setTotal()">OK</button>
      </div>
    </section>
  </aside>
  <main class="main">
    <div class="lb-title">
      <h2>Classement — glisse pour modifier les positions</h2>
      <span id="lastUpdate"></span>
    </div>
    <ul id="leaderboard"></ul>
  </main>
</div>
<div id="toast"></div>

<script>
const FLAGS = ['green','yellow','red','vsc','sc','checkered'];
const FLAG_LABELS = {
  green: '🟢 Vert',
  yellow: '🟡 Jaune',
  red: '🔴 Rouge',
  vsc: '🟠 VSC',
  sc: '🚗 Safety Car',
  checkered: '🏁 Damier',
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

function toast(msg) {
  const el = document.getElementById('toast');
  el.textContent = msg;
  el.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => el.classList.remove('show'), 2000);
}

async function fetchState() {
  const r = await fetch('/api/state');
  currentState = await r.json();
  render();
}

function render() {
  if (!currentState) return;
  // Flags
  const flagsEl = document.getElementById('flags');
  flagsEl.innerHTML = FLAGS.map(f =>
    '<button class="flag-btn' + (currentState.status === f ? ' active' : '') +
    '" onclick="setFlag(\\''+f+'\\')">'+FLAG_LABELS[f]+'</button>'
  ).join('');
  // Lap
  document.getElementById('lapBadge').textContent = 'Tour ' + currentState.currentLap + ' / ' + currentState.totalLaps;
  document.getElementById('lapInput').value = currentState.currentLap;
  document.getElementById('totalInput').value = currentState.totalLaps;
  document.getElementById('lastUpdate').textContent = 'màj ' + new Date().toLocaleTimeString();
  // Leaderboard
  const lb = currentState.leaderboard;
  const ul = document.getElementById('leaderboard');
  ul.innerHTML = '';
  lb.forEach((d, i) => {
    const li = document.createElement('li');
    li.className = 'driver-item';
    li.draggable = true;
    li.dataset.id = d.id;
    li.dataset.pos = i + 1;
    const posClass = i === 0 ? 'p1' : i === 1 ? 'p2' : i === 2 ? 'p3' : '';
    const color = TEAM_COLORS[d.team] || '#888';
    li.innerHTML =
      '<span class="pos ' + posClass + '">' + (i+1) + '</span>' +
      '<span class="team-dot" style="background:' + color + '"></span>' +
      '<div><div class="name">' + d.name + '</div><div class="team-name">' + d.team + '</div></div>' +
      '<span class="drag-handle">⠿</span>';
    li.addEventListener('dragstart', onDragStart);
    li.addEventListener('dragover', onDragOver);
    li.addEventListener('drop', onDrop);
    li.addEventListener('dragend', onDragEnd);
    ul.appendChild(li);
  });
}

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
  const srcId = dragSrc.dataset.id;
  const tgtId = target.dataset.id;
  swapDrivers(srcId, tgtId);
}
function onDragEnd(e) {
  e.currentTarget.classList.remove('dragging');
  document.querySelectorAll('.over').forEach(el => el.classList.remove('over'));
}

async function swapDrivers(srcId, tgtId) {
  // FLIP step 1 — mémoriser les positions avant le re-render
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
    toast('✅ ' + d.a + ' ⇄ ' + d.b);
    await fetchState(); // re-render synchrone

    // FLIP step 2 — appliquer les transforms inverses puis animer vers 0
    document.querySelectorAll('.driver-item').forEach(el => {
      const id = el.dataset.id;
      if (oldTops[id] === undefined) return;
      const deltaY = oldTops[id] - el.getBoundingClientRect().top;
      if (Math.abs(deltaY) < 1) return;

      const isActor = id === srcId || id === tgtId;

      // Position initiale (où l'élément était)
      el.style.transition = 'none';
      el.style.transform = 'translateY(' + deltaY + 'px) ' + (isActor ? 'scale(1.04)' : 'scale(1)');
      if (isActor) {
        el.style.boxShadow = '0 10px 36px rgba(0,0,0,0.7)';
        el.style.zIndex = '20';
        el.style.borderColor = 'var(--gold)';
      }

      // Double rAF : attend que le navigateur valide le style initial
      requestAnimationFrame(() => requestAnimationFrame(() => {
        el.style.transition = 'transform 0.42s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.42s ease, border-color 0.3s ease';
        el.style.transform = '';
        if (isActor) {
          el.style.boxShadow = '';
          el.style.zIndex = '';
          el.style.borderColor = '';
        }
      }));
    });
  } else {
    toast('❌ ' + (d.error || 'Erreur'));
  }
}

async function setFlag(flag) {
  await fetch('/api/control/flag', {
    method: 'POST',
    headers: {'Content-Type':'application/json'},
    body: JSON.stringify({ status: flag })
  });
  toast('🏁 Drapeau : ' + FLAG_LABELS[flag]);
  fetchState();
}

async function setLap() {
  const lap = parseInt(document.getElementById('lapInput').value, 10);
  await fetch('/api/control/lap', {
    method: 'POST',
    headers: {'Content-Type':'application/json'},
    body: JSON.stringify({ lap })
  });
  toast('Tour → ' + lap);
  fetchState();
}

async function setTotal() {
  const total = parseInt(document.getElementById('totalInput').value, 10);
  await fetch('/api/control/total', {
    method: 'POST',
    headers: {'Content-Type':'application/json'},
    body: JSON.stringify({ total })
  });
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
        leaderboard: state.leaderboard
          .slice()
          .sort((a, b) => a.position - b.position),
      })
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
      res.writeHead(200);
      res.end(JSON.stringify({ ok: true }));
    } else {
      res.writeHead(400);
      res.end(JSON.stringify({ error: "Invalid status" }));
    }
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
        ...state.recentOvertakes.slice(-9),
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

server.listen(PORT, async () => {
  console.log(`\n🏎️  Émulateur de course démarré`);
  console.log(`   Panneau de contrôle : http://localhost:${PORT}/`);
  console.log(`   API app mobile     : http://localhost:${PORT}/api/live-race`);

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
        `\n   ➡  Redémarre Expo (npx expo start --tunnel) pour prendre en compte l'URL\n`
      );

      tunnel.on("close", () => {
        console.log("\n⚠️  Tunnel fermé — l'app ne pourra plus joindre l'émulateur.");
      });
    } catch (e) {
      console.error(`\n❌ Impossible de créer le tunnel :`, e.message);
      console.log(
        `   Installe localtunnel : npm install --save-dev localtunnel\n`
      );
    }
  } else {
    console.log(
      `\n   .env : EXPO_PUBLIC_RACE_EMULATOR_URL=http://localhost:${PORT}`
    );
    console.log(
      `   (Appareil physique/tunnel : utilise --tunnel pour un URL public)\n`
    );
  }
});
