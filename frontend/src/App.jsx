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
} from "recharts";
import "./App.css";

const API = "http://127.0.0.1:8000";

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
      } catch (e) {
        setError(
          "Could not reach the backend. Is uvicorn running on port 8000?"
        );
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  // Merge history + forecast into one series for the chart.
  // Forecast is padded with nulls so the two lines are visually separate.
  const lastMonth = history.length ? history[history.length - 1].month : null;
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

  // Connect the forecast line to the last historical point
  if (lastMonth && chartData.length > history.length) {
    const lastIdx = history.length - 1;
    chartData[lastIdx].forecast = history[lastIdx].revenue;
  }

  return (
    <div className="app">
      <header className="app-header">
        <h1>Stock Pulse Lite</h1>
        <p className="subtitle">
          Monthly revenue intelligence — Online Retail II
        </p>
      </header>

      {loading && <p className="status">Loading data…</p>}
      {error && <p className="status error">{error}</p>}

      {!loading && !error && (
        <>
          <section className="chart-card">
            <h2>Historical Revenue &amp; 3-Month Forecast</h2>
            <ResponsiveContainer width="100%" height={400}>
              <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis
                  tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`}
                  tick={{ fontSize: 11 }}
                />
                <Tooltip
                  formatter={(v) =>
                    v == null ? "—" : `£${Number(v).toLocaleString()}`
                  }
                />
                <Legend />
                <Line
                  type="monotone"
                  dataKey="revenue"
                  name="Historical revenue"
                  stroke="#2563eb"
                  dot={{ r: 3 }}
                  connectNulls={false}
                />
                <Line
                  type="monotone"
                  dataKey="forecast"
                  name="Forecast (seasonal linear)"
                  stroke="#dc2626"
                  strokeDasharray="5 5"
                  dot={{ r: 3 }}
                  connectNulls
                />
              </LineChart>
            </ResponsiveContainer>
            <p className="note">
              Model: seasonal linear regression · R² = 0.2076 · trained on
              25 months (Dec 2009–Dec 2011). Forecast is indicative only.
            </p>
          </section>

          <section className="table-card">
            <h2>Forecast — next 3 months</h2>
            <table>
              <thead>
                <tr>
                  <th>Month</th>
                  <th>Predicted revenue</th>
                </tr>
              </thead>
              <tbody>
                {forecast.map((f) => (
                  <tr key={f.month}>
                    <td>{f.month}</td>
                    <td>£{f.predicted_revenue.toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>
        </>
      )}
    </div>
  );
}