import { useEffect, useState } from "react";
import { getCustomerOrders, cancelOrder } from "../api.js";
import StatusBadge from "../components/StatusBadge.jsx";
import StatusTimeline from "../components/StatusTimeline.jsx";
import Message from "../components/Message.jsx";
import { getSavedMobile, saveMobile } from "../utils.js";

export default function OrderStatus() {
  // "mobile" is the number being tracked; "input" is what is typed in the box.
  const [mobile, setMobile] = useState(getSavedMobile);
  const [input, setInput] = useState(getSavedMobile);
  const [inputError, setInputError] = useState("");
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [msg, setMsg] = useState({ type: "", text: "" });
  const [cancelling, setCancelling] = useState("");

  // Only this customer's orders are fetched (GET /api/orders/customer/:mobile)
  function loadOrders(number) {
    return getCustomerOrders(number)
      .then((data) => {
        setOrders(data);
        setMsg((m) => (m.type === "error" && m.load ? { type: "", text: "" } : m));
      })
      .catch((err) => setMsg({ type: "error", text: `Could not load orders. ${err.message}`, load: true }))
      .finally(() => setLoading(false));
  }

  // Load now, then refresh every 5 seconds
  useEffect(() => {
    if (!mobile) return;
    setLoading(true);
    setOrders([]);
    loadOrders(mobile);
    const timer = setInterval(() => loadOrders(mobile), 5000);
    return () => clearInterval(timer);
  }, [mobile]);

  function handleTrack(e) {
    e.preventDefault();
    const number = input.trim();
    if (!/^\d{10}$/.test(number)) return setInputError("Mobile number must be exactly 10 digits.");
    setInputError("");
    setMsg({ type: "", text: "" });
    saveMobile(number);
    setMobile(number);
  }

  async function handleCancel(orderId) {
    if (!window.confirm(`Cancel order ${orderId}?`)) return;
    setCancelling(orderId);
    try {
      const res = await cancelOrder(orderId);
      setMsg({ type: "success", text: res.message });
      await loadOrders(mobile);
    } catch (err) {
      setMsg({ type: "error", text: err.message });
      loadOrders(mobile);
    } finally {
      setCancelling("");
    }
  }

  return (
    <div className="container">
      <div className="page-head">
        <div>
          <p className="eyebrow">Order tracking</p>
          <h1 className="page-title">Order Status</h1>
        </div>
        {mobile && <p className="live"><span className="live-dot" /> Refreshes every 5 seconds</p>}
      </div>

      <form className="card track-form" onSubmit={handleTrack} noValidate>
        <label className="field">
          <span>Your mobile number</span>
          <input
            name="mobile"
            inputMode="numeric"
            maxLength={10}
            placeholder="10-digit number used for the order"
            value={input}
            onChange={(e) => { setInput(e.target.value); setInputError(""); }}
            aria-invalid={!!inputError}
          />
          {inputError && <small className="field-error">{inputError}</small>}
        </label>
        <button className="btn" type="submit">Track orders</button>
      </form>

      <Message type={msg.type} text={msg.text} />

      {!mobile ? (
        <div className="card empty">Enter the mobile number you ordered with to see your orders.</div>
      ) : loading ? (
        <p className="muted">Loading orders...</p>
      ) : orders.length === 0 ? (
        msg.type !== "error" && <div className="card empty">No orders found for {mobile}. Place one from the menu.</div>
      ) : (
        <div className="order-list">
          {orders.map((o) => (
            <article key={o.orderId} className="card order-card">
              <div className="order-top">
                <div>
                  <span className="order-id">{o.orderId}</span>
                  <h3>{o.quantity} × {o.drinkName} <span className="muted">· {o.size}</span></h3>
                  <p className="muted">{o.customerName}</p>
                </div>
                <div className="order-right">
                  <StatusBadge status={o.status} />
                  <strong className="amount">₹{o.totalAmount}</strong>
                </div>
              </div>
              <StatusTimeline status={o.status} />
              {o.status === "Received" ? (
                <button className="btn btn-danger small" disabled={cancelling === o.orderId} onClick={() => handleCancel(o.orderId)}>
                  {cancelling === o.orderId ? "Cancelling..." : "Cancel order"}
                </button>
              ) : (
                <p className="muted note">This order can no longer be cancelled.</p>
              )}
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
