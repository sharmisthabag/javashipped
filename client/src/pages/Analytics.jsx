import { useEffect, useState } from "react";
import { getAnalytics } from "../api.js";
import Message from "../components/Message.jsx";

// Colours for the chart segments, in ranking order
const COLORS = ["#4a2c1d", "#7b5236", "#a77b52", "#7d8a63", "#b8c09a", "#d9c7aa"];

function StatCard({ label, value, hint }) {
  return (
    <div className="card stat">
      <p className="eyebrow">{label}</p>
      <p className="stat-value">{value}</p>
      {hint && <p className="muted">{hint}</p>}
    </div>
  );
}

export default function Analytics() {
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const load = () =>
      getAnalytics()
        .then((d) => { setData(d); setError(""); })
        .catch((err) => setError(`Could not load analytics. ${err.message}`));
    load();
    const timer = setInterval(load, 5000);
    return () => clearInterval(timer);
  }, []);

  // Sort drinks from most to least ordered
  const ranking = data ? [...data.drinkStats].sort((a, b) => b.count - a.count) : [];

  // Build the donut chart from the real percentages
  let start = 0;
  const slices = ranking.map((d, i) => {
    const end = start + d.percentage;
    const part = `${COLORS[i % COLORS.length]} ${start}% ${end}%`;
    start = end;
    return part;
  });
  const donut = slices.length ? `conic-gradient(${slices.join(", ")})` : "none";

  return (
    <div className="container">
      <div className="page-head">
        <div>
          <p className="eyebrow">Live from coffeeDB</p>
          <h1 className="page-title">Analytics Dashboard</h1>
        </div>
      </div>
      <Message type="error" text={error} />
      {!data && !error && <p className="muted">Loading analytics...</p>}

      {data && (
        <>
          <div className="stats">
            <StatCard label="Total orders" value={data.totalOrders} />
            <StatCard label="Total sales" value={`₹${data.totalSales}`} />
            <StatCard
              label="Average order"
              value={data.totalOrders ? `₹${Math.round(data.totalSales / data.totalOrders)}` : "—"}
              hint="Total sales ÷ total orders"
            />
          </div>

          {ranking.length === 0 ? (
            <div className="card empty">No orders yet — analytics will appear after the first order.</div>
          ) : (
            <div className="analytics-grid">
              <div className="card">
                <h2 className="card-title">Orders per drink</h2>
                <ol className="ranking">
                  {ranking.map((d, i) => (
                    <li key={d.name}>
                      <span className="rank">{i + 1}</span>
                      <div className="rank-body">
                        <div className="rank-row">
                          <strong>{d.name}</strong>
                          <span>{d.count} {d.count === 1 ? "order" : "orders"} · {d.percentage}%</span>
                        </div>
                        <div className="bar">
                          <div className="bar-fill" style={{ width: `${d.percentage}%`, background: COLORS[i % COLORS.length] }} />
                        </div>
                      </div>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="card">
                <h2 className="card-title">Share of orders</h2>
                <div className="donut" style={{ background: donut }} role="img" aria-label="Percentage of each drink ordered">
                  <div className="donut-hole">
                    <strong>{data.totalOrders}</strong>
                    <span>orders</span>
                  </div>
                </div>
                <ul className="legend">
                  {ranking.map((d, i) => (
                    <li key={d.name}><span className="swatch" style={{ background: COLORS[i % COLORS.length] }} />{d.name} — {d.percentage}%</li>
                  ))}
                </ul>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
