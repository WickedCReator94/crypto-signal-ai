import { useEffect, useMemo, useState } from "react";

declare global {
  interface Window {
    cryptoApp: {
      getData: () => Promise<any>;
      getInfo: () => Promise<any>;
      notify: (title: string, body: string) => void;
    };
  }
}

type Row = {
  symbol: string;
  name: string;
  price: number;
  score: number;
  confidence: number;
  expectedMovePct: number;
  directionProbUp: number;
  lowerRangePct: number;
  upperRangePct: number;
  regime: string;
  change24h: number;
  volume24h: number;
};

export default function App() {
  const [rows, setRows] = useState<Row[]>([]);
  const [updatedAt, setUpdatedAt] = useState<string | null>(null);
  const [sentiment, setSentiment] = useState<any>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    async function load() {
      const data = await window.cryptoApp.getData();
      if (!active) return;
      setRows(data.market || []);
      setUpdatedAt(data.updatedAt || null);
      setSentiment(data.sentiment || null);
      setError(data.error || null);
    }

    void load();
    const timer = window.setInterval(load, 120000);
    return () => {
      active = false;
      window.clearInterval(timer);
    };
  }, []);

  const top = rows[0];
  const avgConfidence = useMemo(
    () => rows.length ? Math.round(rows.reduce((a, b) => a + b.confidence, 0) / rows.length) : 0,
    [rows]
  );

  return (
    <div className="lux-shell">
      <aside className="lux-sidebar glass-panel">
        <div>
          <div className="brand-block">
            <div className="brand-mark">✦</div>
            <div>
              <div className="brand-title">Crypto Signal AI</div>
              <div className="brand-subtitle">Executive Intelligence Terminal</div>
            </div>
          </div>

          <div className="nav-group">
            <div className="nav-btn active">Command Center</div>
            <div className="nav-btn">Alert Vault</div>
            <div className="nav-btn">Research Layer</div>
          </div>
        </div>

        <div className="sidebar-foot glass-subpanel">
          <div className="sidebar-label">Macro sentiment</div>
          <div className="sidebar-value">
            {sentiment ? `${sentiment.classification} (${sentiment.value})` : "Loading"}
          </div>
        </div>
      </aside>

      <main className="lux-main">
        <div className="lux-topbar glass-panel">
          <div>
            <div className="eyebrow">Private Market Operations</div>
            <h1>Strategic Forecast Command</h1>
            <p>Luxury crypto intelligence terminal with free live data.</p>
          </div>
          <div className={error ? "status down" : "status ok"}>
            {error ? "Using Cached Data" : "Live Intelligence Online"}
          </div>
        </div>

        <div className="stats-grid">
          <div className="glass-panel stat-card">
            <div className="stat-label">Dominant Opportunity</div>
            <div className="stat-value">{top?.symbol ?? "—"}</div>
            <div className="stat-sub">Highest-ranked live forecast</div>
          </div>
          <div className="glass-panel stat-card">
            <div className="stat-label">Average Confidence</div>
            <div className="stat-value">{avgConfidence}%</div>
            <div className="stat-sub">System-wide conviction</div>
          </div>
          <div className="glass-panel stat-card">
            <div className="stat-label">Last Refresh</div>
            <div className="stat-value smallish">{updatedAt ? new Date(updatedAt).toLocaleTimeString() : "—"}</div>
            <div className="stat-sub">Auto-refresh every 2 minutes</div>
          </div>
        </div>

        {error && <div className="glass-panel warning">Live fetch failed: {error}. Cached data shown if available.</div>}

        <div className="glass-panel table-panel">
          <div className="panel-title-row">
            <div>
              <div className="panel-kicker">Institutional Ranking Matrix</div>
              <div className="panel-title">Priority Forecast Grid</div>
            </div>
            <div className="panel-badge">Free Live Mode</div>
          </div>

          <table className="table luxury-table">
            <thead>
              <tr>
                <th>Asset</th>
                <th>Price</th>
                <th>Score</th>
                <th>Prob. Up</th>
                <th>Expected Move</th>
                <th>Range</th>
                <th>Confidence</th>
                <th>24h Change</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((row) => (
                <tr key={row.symbol}>
                  <td>
                    <div className="coin-name-cell">
                      <span className="coin-symbol">{row.symbol}</span>
                      <span className="coin-name">{row.name}</span>
                    </div>
                  </td>
                  <td>${row.price.toLocaleString()}</td>
                  <td>{row.score}</td>
                  <td>{Math.round(row.directionProbUp * 100)}%</td>
                  <td className={row.expectedMovePct >= 0 ? "green" : "red"}>
                    {row.expectedMovePct}%
                  </td>
                  <td>{row.lowerRangePct}% to {row.upperRangePct}%</td>
                  <td>{row.confidence}%</td>
                  <td className={row.change24h >= 0 ? "green" : "red"}>{row.change24h.toFixed(2)}%</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </main>
    </div>
  );
}
