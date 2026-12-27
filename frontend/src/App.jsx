import { useEffect, useState } from "react";
import axios from "axios";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  ReferenceLine,
} from "recharts";
import "./App.css";

const API = "http://127.0.0.1:8000";

const gbp = (v) =>
  v == null ? "—" : `£${Number(v).toLocaleString(undefined, {
      maximumFractionDigits: 0,
    })}`;

export default function App() {
  const [history, setHistory] = useState([]);
  const [forecast, setForecast] = useState([]);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    async function load() {
      try {
        const [h, f] = await Promise.all([
          axios.get(`${API}/history`),
          axios.get(`${API}/forecast`),
        ]);
        setHistory(h.data.history);
        setForecast(f.data.forecast);
      } catch {
        setError("Could not reach the backend. Is uvicorn running on port 8000?");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  const lastMonth = history.length ? history[history.length - 1] : null;
  const avgRevenue = history.length
    ? history.reduce((s, h) => s + h.revenue, 0) / history.length
    : 0;
  const janForecast = forecast.length ? forecast[0] : null;

  // Merge into one chart series
  const chartData = [
    ...history.map((h) => ({
      month: h.month,
      revenue: h.revenue,
      forecast: null,
    })),
    ...forecast.map((f) => ({
      month: f.month,
      revenue: null,
      forecast: f.predicted_revenue,
    })),
  ];
  // connect forecast line back to last actual point
  if (lastMonth && chartData.length > history.length) {
    chartData[history.length - 1].forecast = lastMonth.revenue;
  }

  return (
    <div className="app">
      <header className="app-header">
        <div>
          <h1>Stock Pulse Lite</h1>
          <p className="subtitle">
            Monthly revenue intelligence · Online Retail II
          </p>
        </div>
        <span className="badge">Seasonal linear model</span>
      </header>

      {loading && <p className="status">Loading data…</p>}
      {error && <p className="status error">{error}</p>}

      {!loading && !error && (
        <>
          <section className="stats">
            <div className="stat">
              <span className="stat-label">Last actual month</span>
              <span className="stat-value">
                {lastMonth ? gbp(lastMonth.revenue) : "—"}
              </span>
              <span className="stat-sub">{lastMonth?.month}</span>
            </div>
            <div className="stat">
              <span className="stat-label">Avg monthly revenue</span>
              <span className="stat-value">{gbp(avgRevenue)}</span>
              <span className="stat-sub">{history.length} months</span>
            </div>
            <div className="stat">
              <span className="stat-label">Jan 2012 forecast</span>
              <span className="stat-value accent">
                {janForecast ? gbp(janForecast.predicted_revenue) : "—"}
              </span>
              <span className="stat-sub">next month</span>
            </div>
            <div className="stat">
              <span className="stat-label">Model R²</span>
              <span className="stat-value">0.2076</span>
              <span className="stat-sub">modest fit</span>
            </div>
          </section>

          <section className="card">
            <h2>Historical revenue &amp; 3-month forecast</h2>
            <ResponsiveContainer width="100%" height={420}>
              <LineChart data={chartData} margin={{ top: 8, right: 16, left: 0, bottom: 0 }}>
                <CartesianGrid stroke="#232936" strokeDasharray="3 3" />
                <XAxis
                  dataKey="month"
                  tick={{ fontSize: 11, fill: "#9ca3af" }}
                  stroke="#3a4252"
                />
                <YAxis
                  tickFormatter={(v) => `£${Math.round(v / 1000)}k`}
                  tick={{ fontSize: 11, fill: "#9ca3af" }}
                  stroke="#3a4252"
                />
                <Tooltip
                  contentStyle={{
                    background: "#151a24",
                    border: "1px solid #2a3240",
                    borderRadius: 8,
                    color: "#e5e7eb",
                  }}
                  formatter={(v) => (v == null ? "—" : gbp(v))}
                />
                <Legend wrapperStyle={{ fontSize: 12, color: "#9ca3af" }} />
                {lastMonth && (
                  <ReferenceLine
                    x={lastMonth.month}
                    stroke="#4b5563"
                    strokeDasharray="4 4"
                    label={{
                      value: "forecast →",
                      position: "insideTopRight",
                      fill: "#9ca3af",
                      fontSize: 11,
                    }}
                  />
                )}
                <Line
                type="monotone"
                dataKey="revenue"
                name="Historical revenue"
                stroke="#6366f1"
                strokeWidth={2.5}
                dot={{ r: 3, fill: "#6366f1", stroke: "#6366f1" }}
                activeDot={{ r: 5 }}
                connectNulls={false}
                animationDuration={900}
                />
                <Line
                  type="monotone"
                  dataKey="forecast"
                  name="Forecast"
                  stroke="#f59e0b"
                  strokeWidth={2.5}
                  strokeDasharray="6 4"
                  dot={{ r: 3, fill: "#f59e0b", stroke: "#f59e0b" }}
                  connectNulls
                  animationDuration={900}
                  animationBegin={500}
                />
              </LineChart>
            </ResponsiveContainer>
            <p className="note">
              Trained on 25 months (Dec 2009–Dec 2011). Forecast is indicative
              only — the test set is small (5 months) and R² is modest.
            </p>
          </section>

          <section className="card">
            <h2>Forecast — next 3 months</h2>
            <table>
              <thead>
                <tr>
                  <th>Month</th>
                  <th className="num">Predicted revenue</th>
                  <th className="num">Δ vs last actual</th>
                </tr>
              </thead>
              <tbody>
                {forecast.map((f) => {
                  const delta = lastMonth
                    ? f.predicted_revenue - lastMonth.revenue
                    : null;
                  return (
                    <tr key={f.month}>
                      <td>{f.month}</td>
                      <td className="num">{gbp(f.predicted_revenue)}</td>
                      <td
                        className={`num ${
                          delta != null && delta >= 0 ? "up" : "down"
                        }`}
                      >
                        {delta == null
                          ? "—"
                          : `${delta >= 0 ? "+" : "−"}${gbp(
                              Math.abs(delta)
                            )}`}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </section>

          <footer className="footer">
            <span>Data: Online Retail II</span>
            <span>·</span>
            <span>Model: seasonal linear regression</span>
            <span>·</span>
            <span>Currency assumed GBP</span>
          </footer>
        </>
      )}
    </div>
  );
}