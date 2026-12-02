import { useEffect, useState } from "react";
import { getOrders, getDrinks, updateStatus } from "../api.js";
import { useAuth } from "../auth.jsx";
import Message from "../components/Message.jsx";
import { STATUS_STEPS, isLowStock } from "../utils.js";

// Which status comes next for each status
const nextStatus = { Received: "Being Prepared", "Being Prepared": "Delivered" };

// One order ticket in the kitchen board
function Ticket({ order, onUpdate, busy }) {
  const next = nextStatus[order.status];
  return (
    <div className="ticket">
      <div className="ticket-top">
        <span className="order-id">{order.orderId}</span>
        <span className="muted">{new Date(order.orderDate).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</span>
      </div>
      <h3>{order.quantity} × {order.drinkName}</h3>
      <p className="size-chip">{order.size}</p>
      <p className="muted">{order.customerName} · {order.mobile}</p>
      <p className="muted small-text">{order.address}</p>
      <div className="ticket-foot">
        <strong>₹{order.totalAmount}</strong>
        {next ? (
          <button className="btn small" disabled={busy} onClick={() => onUpdate(order.orderId, next)}>
            {busy ? "Updating..." : `Mark ${next}`}
          </button>
        ) : (
          <span className="done">✓ Delivered</span>
        )}
      </div>
    </div>
  );
}

export default function Kitchen() {
  const { staff } = useAuth();
  const [orders, setOrders] = useState([]);
  const [drinks, setDrinks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState("");
  const [msg, setMsg] = useState({ type: "", text: "" });
  const [busyId, setBusyId] = useState("");

  function loadData() {
    getDrinks().then(setDrinks).catch(() => {});
    return getOrders()
      .then((data) => { setOrders(data); setLoadError(""); })
      .catch((err) => setLoadError(`Could not load orders. ${err.message}`))
      .finally(() => setLoading(false));
  }

  useEffect(() => {
    loadData();
    const timer = setInterval(loadData, 5000);
    return () => clearInterval(timer);
  }, []);

  async function handleUpdate(orderId, status) {
    setBusyId(orderId);
    try {
      const res = await updateStatus(orderId, status);
      setMsg({ type: "success", text: `${orderId}: ${res.message}` });
    } catch (err) {
      setMsg({ type: "error", text: `${orderId}: ${err.message}` });
    } finally {
      await loadData();
      setBusyId("");
    }
  }

  const stockAlerts = drinks.filter((d) => d.stock === 0 || isLowStock(d));

  return (
    <div className="container wide">
      <div className="page-head">
        <div>
          <p className="eyebrow">Staff only</p>
          <h1 className="page-title">Kitchen / Admin</h1>
        </div>
        <p className="muted">{loading ? "Loading..." : `${orders.length} orders in total`} · Signed in as {staff?.name}</p>
      </div>

      {stockAlerts.length > 0 && (
        <div className="stock-alerts">
          <strong>Stock alerts</strong>
          {stockAlerts.map((d) => (
            <span key={d._id} className={d.stock === 0 ? "alert out" : "alert"}>
              {d.name}: {d.stock === 0 ? "out of stock" : `${d.stock} left`}
            </span>
          ))}
        </div>
      )}

      <Message type="error" text={loadError} />
      <Message type={msg.type} text={msg.text} />

      {loading ? (
        <p className="muted">Loading orders...</p>
      ) : (
        <div className="board">
          {STATUS_STEPS.map((status) => {
            const column = orders.filter((o) => o.status === status);
            return (
              <section key={status} className="lane">
                <header className="lane-head">
                  <h2>{status}</h2>
                  <span className="count">{column.length}</span>
                </header>
                {column.length === 0 ? (
                  <p className="muted lane-empty">No orders here.</p>
                ) : (
                  column.map((o) => <Ticket key={o.orderId} order={o} onUpdate={handleUpdate} busy={busyId === o.orderId} />)
                )}
              </section>
            );
          })}
        </div>
      )}
    </div>
  );
}
