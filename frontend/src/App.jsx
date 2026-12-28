import { useState, useEffect, useMemo, useRef } from "react";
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
  v == null
    ? "—"
    : `£${Number(v).toLocaleString(undefined, { maximumFractionDigits: 0 })}`;

export default function App() {
  const [tab, setTab] = useState("overview");
  const [history, setHistory] = useState([]);
  const [forecast, setForecast] = useState([]);
  const [summary, setSummary] = useState(null);
  const [products, setProducts] = useState([]);
  const [countries, setCountries] = useState([]);
  const [transactions, setTransactions] = useState([]);
  const [search, setSearch] = useState("");
  const [startMonth, setStartMonth] = useState("");
  const [endMonth, setEndMonth] = useState("");
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);

  // assistant state
  const [messages, setMessages] = useState([]);
  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const chatEndRef = useRef(null);

  // initial load
  useEffect(() => {
    async function load() {
      try {
        const [h, f, s, p, c, t] = await Promise.all([
          axios.get(`${API}/history`),
          axios.get(`${API}/forecast`),
          axios.get(`${API}/summary`),
          axios.get(`${API}/top-products?limit=10`),
          axios.get(`${API}/top-countries?limit=10`),
          axios.get(`${API}/transactions?limit=50`),
        ]);
        setHistory(h.data.history);
        setForecast(f.data.forecast);
        setSummary(s.data);
        setProducts(p.data.products);
        setCountries(c.data.countries);
        setTransactions(t.data.transactions);
        if (h.data.history.length) {
          setStartMonth(h.data.history[0].month);
          setEndMonth(h.data.history[h.data.history.length - 1].month);
        }
      } catch {
        setError("Could not reach the backend. Is uvicorn running on port 8000?");
      } finally {
        setLoading(false);
      }
    }
    load();
  }, []);

  // debounced transaction search
  useEffect(() => {
    const id = setTimeout(async () => {
      try {
        const res = await axios.get(`${API}/transactions`, {
          params: { limit: 50, search },
        });
        setTransactions(res.data.transactions);
      } catch {
        /* ignore */
      }
    }, 300);
    return () => clearTimeout(id);
  }, [search]);

  // auto-scroll chat
  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, asking]);

  async function askAssistant(e) {
    e?.preventDefault();
    const q = question.trim();
    if (!q || asking) return;
    setMessages((m) => [...m, { role: "user", text: q }]);
    setQuestion("");
    setAsking(true);
    try {
      const res = await axios.get(`${API}/ask`, { params: { question: q } });
      setMessages((m) => [
        ...m,
        { role: "assistant", text: res.data.answer, sources: res.data.sources },
      ]);
    } catch {
      setMessages((m) => [
        ...m,
        {
          role: "assistant",
          text: "Could not reach the assistant endpoint.",
          sources: [],
        },
      ]);
    } finally {
      setAsking(false);
    }
  }

  const monthOptions = useMemo(() => history.map((h) => h.month), [history]);

  const filteredHistory = useMemo(() => {
    if (!startMonth || !endMonth) return history;
    return history.filter((h) => h.month >= startMonth && h.month <= endMonth);
  }, [history, startMonth, endMonth]);

  const lastMonth = history.length ? history[history.length - 1] : null;

  const chartData = useMemo(() => {
    const data = [
      ...filteredHistory.map((h) => ({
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
    if (filteredHistory.length && data.length > filteredHistory.length) {
      const lastIdx = filteredHistory.length - 1;
      data[lastIdx].forecast = filteredHistory[lastIdx].revenue;
    }
    return data;
  }, [filteredHistory, forecast]);

  const totalCountryRevenue = useMemo(
    () => countries.reduce((s, c) => s + c.revenue, 0),
    [countries]
  );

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

      {!loading && !error && summary && (
        <>
          {/* KPI cards */}
          <section className="stats">
            <div className="stat">
              <span className="stat-label">Total revenue</span>
              <span className="stat-value">{gbp(summary.total_revenue)}</span>
              <span className="stat-sub">all sales</span>
            </div>
            <div className="stat">
              <span className="stat-label">Total orders</span>
              <span className="stat-value">
                {summary.total_orders.toLocaleString()}
              </span>
              <span className="stat-sub">unique invoices</span>
            </div>
            <div className="stat">
              <span className="stat-label">Units sold</span>
              <span className="stat-value">
                {summary.total_units.toLocaleString()}
              </span>
              <span className="stat-sub">positive quantity</span>
            </div>
            <div className="stat">
              <span className="stat-label">Active customers</span>
              <span className="stat-value">
                {summary.active_customers.toLocaleString()}
              </span>
              <span className="stat-sub">with Customer ID</span>
            </div>
            <div className="stat">
              <span className="stat-label">Avg order value</span>
              <span className="stat-value">{gbp(summary.avg_order_value)}</span>
              <span className="stat-sub">per invoice</span>
            </div>
          </section>

          {/* tabs */}
          <nav className="tabs">
            {["overview", "products", "countries", "transactions", "assistant"].map(
              (t) => (
                <button
                  key={t}
                  className={`tab ${tab === t ? "active" : ""}`}
                  onClick={() => setTab(t)}
                >
                  {t.charAt(0).toUpperCase() + t.slice(1)}
                </button>
              )
            )}
          </nav>

          {tab === "overview" && (
            <section className="card">
              <div className="card-head">
                <h2>Historical revenue &amp; 3-month forecast</h2>
                <div className="filters">
                  <label>
                    From
                    <select
                      value={startMonth}
                      onChange={(e) => setStartMonth(e.target.value)}
                    >
                      {monthOptions.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label>
                    To
                    <select
                      value={endMonth}
                      onChange={(e) => setEndMonth(e.target.value)}
                    >
                      {monthOptions.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </label>
                </div>
              </div>
              <ResponsiveContainer width="100%" height={420}>
                <LineChart
                  data={chartData}
                  margin={{ top: 8, right: 16, left: 0, bottom: 0 }}
                >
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
                  {lastMonth && endMonth === lastMonth.month && (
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
                    isAnimationActive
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
                    isAnimationActive
                  />
                </LineChart>
              </ResponsiveContainer>
              <p className="note">
                Trained on 25 months (Dec 2009–Dec 2011). Forecast indicative
                only — 5-month test set, R² = 0.2076.
              </p>
            </section>
          )}

          {tab === "products" && (
            <section className="card">
              <h2>Top 10 products by revenue</h2>
              <table>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Stock code</th>
                    <th>Description</th>
                    <th className="num">Revenue</th>
                  </tr>
                </thead>
                <tbody>
                  {products.map((p, i) => (
                    <tr key={p.stock_code + i}>
                      <td>{i + 1}</td>
                      <td>{p.stock_code}</td>
                      <td>{p.description}</td>
                      <td className="num">{gbp(p.revenue)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          )}

          {tab === "countries" && (
            <section className="card">
              <h2>Top 10 countries by revenue</h2>
              <table>
                <thead>
                  <tr>
                    <th>#</th>
                    <th>Country</th>
                    <th className="num">Revenue</th>
                    <th className="num">Share of top-10</th>
                  </tr>
                </thead>
                <tbody>
                  {countries.map((c, i) => {
                    const share =
                      totalCountryRevenue > 0
                        ? (c.revenue / totalCountryRevenue) * 100
                        : 0;
                    return (
                      <tr key={c.country + i}>
                        <td>{i + 1}</td>
                        <td>{c.country}</td>
                        <td className="num">{gbp(c.revenue)}</td>
                        <td className="num">{share.toFixed(1)}%</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </section>
          )}

          {tab === "transactions" && (
            <section className="card">
              <div className="card-head">
                <h2>Transactions</h2>
                <input
                  className="search"
                  type="text"
                  placeholder="Search code, description, country…"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                />
              </div>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Invoice</th>
                      <th>Code</th>
                      <th>Description</th>
                      <th className="num">Qty</th>
                      <th className="num">Price</th>
                      <th className="num">Revenue</th>
                      <th>Country</th>
                      <th>Date</th>
                    </tr>
                  </thead>
                  <tbody>
                    {transactions.map((t, i) => (
                      <tr key={t.invoice + t.stock_code + i}>
                        <td>{t.invoice}</td>
                        <td>{t.stock_code}</td>
                        <td>{t.description}</td>
                        <td className="num">{t.quantity}</td>
                        <td className="num">£{t.price.toFixed(2)}</td>
                        <td className="num">{gbp(t.revenue)}</td>
                        <td>{t.country}</td>
                        <td>{t.date}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {tab === "assistant" && (
            <section className="card">
              <h2>Domain Assistant</h2>
              <p className="note" style={{ marginTop: 0, marginBottom: 16 }}>
                Ask about retail KPIs, inventory concepts, pricing, or what this
                dataset can and cannot do. Answers are grounded in the project
                documents and cite their sources.
              </p>

              <div className="chat">
                {messages.length === 0 && (
                  <div className="chat-empty">
                    Try: “What is AOV?” · “Can we calculate profit?” · “What is a
                    reorder point?”
                  </div>
                )}
                {messages.map((m, i) => (
                  <div key={i} className={`msg ${m.role}`}>
                    <div className="msg-text">{m.text}</div>
                    {m.sources && m.sources.length > 0 && (
                      <div className="msg-sources">
                        {m.sources.map((s) => (
                          <span key={s} className="source-chip">
                            {s}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
                {asking && (
                  <div className="msg assistant">
                    <div className="msg-text">
                      <span className="typing">Thinking…</span>
                    </div>
                  </div>
                )}
                <div ref={chatEndRef} />
              </div>

              <form className="chat-form" onSubmit={askAssistant}>
                <input
                  className="search"
                  type="text"
                  placeholder="Ask a question about retail analytics…"
                  value={question}
                  onChange={(e) => setQuestion(e.target.value)}
                  disabled={asking}
                />
                <button
                  type="submit"
                  className="send-btn"
                  disabled={asking || !question.trim()}
                >
                  {asking ? "…" : "Ask"}
                </button>
              </form>
            </section>
          )}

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