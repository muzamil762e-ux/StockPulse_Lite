import { useEffect, useState } from "react";

/* Small roaming sparkline graph widget */
export function Sparkline({ data = [], color = "#6366f1", height = 44 }) {
  if (!data.length) return null;
  const w = 160;
  const min = Math.min(...data);
  const max = Math.max(...data);
  const span = max - min || 1;

  const pts = data.map((v, i) => {
    const x = (i / (data.length - 1)) * w;
    const y = height - ((v - min) / span) * (height - 8) - 4;
    return `${x.toFixed(1)},${y.toFixed(1)}`;
  });

  const area = `0,${height} ${pts.join(" ")} ${w},${height}`;

  return (
    <svg width={w} height={height} viewBox={`0 0 ${w} ${height}`} className="spark-svg">
      <polygon points={area} fill={color} opacity="0.14" />
      <polyline
        points={pts.join(" ")}
        fill="none"
        stroke={color}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

/* Floating left widget: live KPI ticker + mini trend */
export function FloatLeft({ history = [], summary, forecast = [] }) {
  const revs = history.map((h) => h.revenue);
  const last = history[history.length - 1];
  const next = forecast[0];
  const growth =
    last && forecast[1]
      ? (((forecast[0].predicted_revenue - last.revenue) / last.revenue) * 100).toFixed(1)
      : null;

  return (
    <aside className="float-widget float-left" aria-hidden="true">
      <div className="fw-title">
        <span className="fw-dot" />
        <span>LIVE PULSE</span>
      </div>

      <div className="fw-section">
        <span className="fw-label">Monthly trend</span>
        <Sparkline data={revs} color="#818cf8" />
      </div>

      <div className="fw-row">
        <div>
          <span className="fw-label">Last month</span>
          <strong>{last ? `£${Math.round(last.revenue / 1000)}k` : "—"}</strong>
        </div>
        <div>
          <span className="fw-label">Next forecast</span>
          <strong className="accent">
            {next ? `£${Math.round(next.predicted_revenue / 1000)}k` : "—"}
          </strong>
        </div>
      </div>

      {growth && (
        <div className="fw-pill">
          Forecast Δ {growth > 0 ? "+" : ""}{growth}% vs last actual
        </div>
      )}
    </aside>
  );
}

/* Floating right widget: quick revenue calculator */
export function FloatRight({ summary }) {
  const [qty, setQty] = useState(100);
  const [price, setPrice] = useState(12.5);
  const [discount, setDiscount] = useState(0);

  const gross = qty * price;
  const net = gross * (1 - discount / 100);

  return (
    <aside className="float-widget float-right">
      <div className="fw-title">
        <span className="fw-dot warm" />
        <span>ESTIMATOR</span>
      </div>

      <div className="fw-calc-row">
        <label>
          Qty
          <input
            type="number"
            min="0"
            value={qty}
            onChange={(e) => setQty(Number(e.target.value) || 0)}
          />
        </label>
        <label>
          Price £
          <input
            type="number"
            min="0"
            step="0.5"
            value={price}
            onChange={(e) => setPrice(Number(e.target.value) || 0)}
          />
        </label>
      </div>

      <label className="fw-slider-label">
        <span>Discount {discount}%</span>
        <input
          type="range"
          min="0"
          max="50"
          value={discount}
          onChange={(e) => setDiscount(Number(e.target.value))}
        />
      </label>

      <div className="fw-total">
        <span>Line revenue</span>
        <strong>£{net.toLocaleString(undefined, { maximumFractionDigits: 0 })}</strong>
      </div>

      <p className="fw-footnote">
        Revenue only — profit requires unit cost (not in dataset).
      </p>
    </aside>
  );
}