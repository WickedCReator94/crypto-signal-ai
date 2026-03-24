import { app, BrowserWindow, ipcMain, Notification } from "electron";
import path from "node:path";
import fs from "node:fs";
import os from "node:os";

let mainWindow: BrowserWindow | null = null;

const DATA_DIR = path.join(app.getPath("userData"), "data");
const CACHE_FILE = path.join(DATA_DIR, "market-cache.json");

function ensureDataDir() {
  if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
}

function readCache() {
  ensureDataDir();
  if (!fs.existsSync(CACHE_FILE)) {
    return { updatedAt: null, market: [], sentiment: null };
  }
  try {
    return JSON.parse(fs.readFileSync(CACHE_FILE, "utf-8"));
  } catch {
    return { updatedAt: null, market: [], sentiment: null };
  }
}

function writeCache(data: unknown) {
  ensureDataDir();
  fs.writeFileSync(CACHE_FILE, JSON.stringify(data, null, 2), "utf-8");
}

async function fetchMarket() {
  const res = await fetch("https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=12&page=1&sparkline=false&price_change_percentage=24h");
  if (!res.ok) throw new Error(`CoinGecko failed: ${res.status}`);
  const rows = await res.json() as Array<any>;
  return rows.map((coin) => ({
    symbol: String(coin.symbol || "").toUpperCase(),
    name: coin.name,
    price: Number(coin.current_price ?? 0),
    marketCapRank: Number(coin.market_cap_rank ?? 9999),
    volume24h: Number(coin.total_volume ?? 0),
    change24h: Number(coin.price_change_percentage_24h ?? 0)
  }));
}

async function fetchFearGreed() {
  const res = await fetch("https://api.alternative.me/fng/?limit=1&format=json");
  if (!res.ok) throw new Error(`Fear & Greed failed: ${res.status}`);
  const json = await res.json() as any;
  const row = json?.data?.[0];
  return row ? {
    value: Number(row.value),
    classification: row.value_classification,
    timestamp: row.timestamp
  } : null;
}

function scoreCoin(coin: any, macroValue: number | null) {
  const momentum = Math.max(0, Math.min(1, (coin.change24h + 15) / 30));
  const rank = Math.max(0, Math.min(1, 1 - ((coin.marketCapRank || 100) - 1) / 100));
  const liquidity = Math.max(0, Math.min(1, (coin.volume24h / 1_000_000_000) / 25));
  const macro = macroValue == null ? 0.5 : Math.max(0, Math.min(1, 0.5 + ((macroValue - 50) / 50) * 0.25));

  const raw = momentum * 0.36 + rank * 0.24 + liquidity * 0.22 + macro * 0.18;
  const score = Math.round(Math.max(0, Math.min(100, raw * 100)));
  const confidence = Math.round(Math.max(35, Math.min(94, 48 + rank * 18 + liquidity * 14 + Math.abs(coin.change24h) * 1.2)));
  const directionProbUp = Number(Math.max(0.05, Math.min(0.95, 0.35 + raw * 0.45)).toFixed(4));
  const expectedMovePct = Number(((raw - 0.48) * 8).toFixed(2));

  return {
    ...coin,
    horizon: "24h",
    score,
    confidence,
    directionProbUp,
    expectedMovePct,
    lowerRangePct: Number((expectedMovePct - 2.2).toFixed(2)),
    upperRangePct: Number((expectedMovePct + 2.2).toFixed(2)),
    regime: expectedMovePct >= 0 ? "trend_up" : "range"
  };
}

async function refreshData() {
  const [market, sentiment] = await Promise.all([fetchMarket(), fetchFearGreed()]);
  const scored = market
    .map((coin) => scoreCoin(coin, sentiment?.value ?? null))
    .sort((a, b) => b.score - a.score);

  const payload = {
    updatedAt: new Date().toISOString(),
    market: scored,
    sentiment
  };
  writeCache(payload);
  return payload;
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1460,
    height: 920,
    minWidth: 1200,
    minHeight: 780,
    backgroundColor: "#03060d",
    title: "Crypto Signal AI",
    webPreferences: {
      preload: path.join(__dirname, "preload.js"),
      contextIsolation: true,
      nodeIntegration: false
    }
  });

  const devUrl = process.env.VITE_DEV_SERVER_URL;
  if (devUrl) {
    void mainWindow.loadURL(devUrl);
  } else {
    void mainWindow.loadFile(path.join(process.cwd(), "dist", "index.html"));
  }
}

ipcMain.handle("app:get-data", async () => {
  try {
    return await refreshData();
  } catch (error: any) {
    return { ...readCache(), error: String(error?.message || error) };
  }
});

ipcMain.handle("app:get-info", async () => ({
  version: app.getVersion(),
  platform: process.platform,
  home: os.homedir()
}));

ipcMain.on("app:notify", (_e, payload: { title: string; body: string }) => {
  new Notification({ title: payload.title, body: payload.body }).show();
});

app.whenReady().then(createWindow);
