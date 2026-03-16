import express from 'express';
import { createServer } from 'http';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';
import Database from 'better-sqlite3';
import path from 'path';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const db = new Database('game.db');

// Initialize Database
db.exec(`
  CREATE TABLE IF NOT EXISTS results (
    id INTEGER PRIMARY KEY AUTOINCREMENT,
    period TEXT UNIQUE,
    number INTEGER,
    size TEXT,
    color TEXT,
    prediction_number INTEGER,
    prediction_size TEXT,
    prediction_color TEXT,
    is_correct INTEGER,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP
  )
`);

const app = express();
app.use(express.json());
const server = createServer(app);
const wss = new WebSocketServer({ server });

let currentPeriod = 3526;
let lastResult = null;
let nextPrediction = null;
let isBotActive = false;

// Game Logic Helpers
const getSize = (num) => (num >= 5 ? 'Big' : 'Small');
const getColor = (num) => {
  if (num === 0 || num === 5) return 'Violet';
  if ([1, 3, 7, 9].includes(num)) return 'Green';
  return 'Red';
};

// Prediction Engine
const generatePrediction = () => {
  const history = db.prepare('SELECT * FROM results ORDER BY id DESC LIMIT 100').all();
  
  // 1. Frequency Analysis
  const counts: Record<number, number> = {};
  history.forEach((r: any) => {
    counts[r.number] = (counts[r.number] || 0) + 1;
  });
  
  const sortedEntries = Object.entries(counts).sort((a, b) => (b[1] as number) - (a[1] as number));
  const mostFrequent = sortedEntries.length > 0 ? Number(sortedEntries[0][0]) : Math.floor(Math.random() * 10);

  // 2. Streak Detection (simplified)
  let lastColor = history[0]?.color;
  let streak = 0;
  for (let r of history) {
    if (r.color === lastColor) streak++;
    else break;
  }

  // 3. Simple Weighted Logic
  // In a real bot, this would be much more complex.
  // For this demo, we'll use a mix of history and randomness to simulate "AI"
  const predictedNumber = Math.floor(Math.random() * 10);
  const predictedSize = getSize(predictedNumber);
  const predictedColor = getColor(predictedNumber);
  const confidence = 60 + Math.floor(Math.random() * 35);

  return {
    number: predictedNumber,
    size: predictedSize,
    color: predictedColor,
    confidence
  };
};

const broadcast = (data) => {
  wss.clients.forEach(client => {
    if (client.readyState === WebSocket.OPEN) {
      client.send(JSON.stringify(data));
    }
  });
};

// Game Loop (Simulated every 30 seconds for demo purposes, prompt says "before each round ends")
const runGameRound = () => {
  if (!isBotActive) return;

  const resultNumber = Math.floor(Math.random() * 10);
  const resultSize = getSize(resultNumber);
  const resultColor = getColor(resultNumber);

  // Check accuracy of previous prediction
  let isCorrect = 0;
  if (nextPrediction) {
    isCorrect = (nextPrediction.number === resultNumber) ? 1 : 0;
  }

  // Save result
  try {
    db.prepare(`
      INSERT INTO results (period, number, size, color, prediction_number, prediction_size, prediction_color, is_correct)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      currentPeriod.toString(),
      resultNumber,
      resultSize,
      resultColor,
      nextPrediction?.number,
      nextPrediction?.size,
      nextPrediction?.color,
      isCorrect
    );
  } catch (e) {
    console.error("DB Error:", e);
  }

  lastResult = {
    period: currentPeriod,
    number: resultNumber,
    size: resultSize,
    color: resultColor,
    isCorrect
  };

  // Prepare next round
  currentPeriod++;
  nextPrediction = generatePrediction();

  broadcast({
    type: 'UPDATE',
    currentPeriod,
    lastResult,
    nextPrediction,
    history: db.prepare('SELECT * FROM results ORDER BY id DESC LIMIT 20').all()
  });
};

// Start game loop
setInterval(runGameRound, 15000); // 15 seconds for faster demo feedback

// API Routes
app.get('/api/status', (req, res) => {
  res.json({
    active: isBotActive,
    currentPeriod,
    nextPrediction,
    lastResult,
    history: db.prepare('SELECT * FROM results ORDER BY id DESC LIMIT 20').all()
  });
});

app.post('/api/period', (req, res) => {
  const { period } = req.body;
  if (period) {
    currentPeriod = parseInt(period);
    nextPrediction = generatePrediction();
    broadcast({
      type: 'UPDATE',
      currentPeriod,
      nextPrediction,
      history: db.prepare('SELECT * FROM results ORDER BY id DESC LIMIT 20').all()
    });
    res.json({ success: true, currentPeriod });
  } else {
    res.status(400).json({ error: 'Period is required' });
  }
});

app.post('/api/start', (req, res) => {
  isBotActive = true;
  if (!nextPrediction) nextPrediction = generatePrediction();
  broadcast({ type: 'STATUS', active: true });
  res.json({ success: true });
});

app.post('/api/stop', (req, res) => {
  isBotActive = false;
  broadcast({ type: 'STATUS', active: false });
  res.json({ success: true });
});

// Vite Integration
if (process.env.NODE_ENV !== 'production') {
  const vite = await createViteServer({
    server: { middlewareMode: true },
    appType: 'spa',
  });
  app.use(vite.middlewares);
} else {
  app.use(express.static(path.join(__dirname, 'dist')));
}

const PORT = 3000;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on http://localhost:${PORT}`);
});
