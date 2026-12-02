import { useEffect, useState } from "react";
import { useSearchParams, Link } from "react-router-dom";
import { getDrinks, placeOrder } from "../api.js";
import Message from "../components/Message.jsx";
import StatusBadge from "../components/StatusBadge.jsx";
import { saveMobile } from "../utils.js";

const emptyForm = { name: "", mobile: "", drinkId: "", size: "Medium", quantity: 1, address: "" };
const SIZES = [
  { value: "Small", short: "S" },
  { value: "Medium", short: "M" },
  { value: "Large", short: "L" },
];

// Checks each field and returns an object of error messages.
function validate(form, quantity) {
  const errors = {};
  if (!form.name.trim()) errors.name = "Please enter your name.";
  if (!/^\d{10}$/.test(form.mobile)) errors.mobile = "Mobile number must be exactly 10 digits.";
  if (!form.drinkId) errors.drinkId = "Please choose a drink.";
  if (!Number.isInteger(quantity) || quantity < 1) errors.quantity = "Quantity must be a whole number, 1 or more.";
  if (!form.address.trim()) errors.address = "Please enter a delivery address.";
  return errors;
}

export default function OrderForm() {
  const [searchParams] = useSearchParams();
  const [drinks, setDrinks] = useState([]);
  const [form, setForm] = useState({ ...emptyForm, drinkId: searchParams.get("drink") || "" });
  const [errors, setErrors] = useState({});
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [placedOrder, setPlacedOrder] = useState(null);

  useEffect(() => {
    getDrinks().then(setDrinks).catch((err) => setError(`Could not load drinks. ${err.message}`));
  }, []);

  const selectedDrink = drinks.find((d) => d._id === form.drinkId);
  const quantity = Number(form.quantity);
  const total = selectedDrink && quantity > 0 ? selectedDrink.price * quantity : 0;

  function handleChange(e) {
    setForm({ ...form, [e.target.name]: e.target.value });
    setErrors({ ...errors, [e.target.name]: "" });
  }

  function changeQuantity(step) {
    const next = Math.max(1, (Number.isInteger(quantity) ? quantity : 1) + step);
    setForm({ ...form, quantity: next });
    setErrors({ ...errors, quantity: "" });
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError("");

    const found = validate(form, quantity);
    setErrors(found);
    if (Object.keys(found).length > 0) return;
    if (selectedDrink && selectedDrink.stock < quantity) return setError("Out of stock");

    setSubmitting(true);
    try {
      const order = await placeOrder({ ...form, quantity });
      setPlacedOrder(order);
      saveMobile(order.mobile); // so the Track page opens on this customer's orders
      setForm(emptyForm);
      getDrinks().then(setDrinks); // refresh stock
    } catch (err) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  }

  // Conditional rendering: show confirmation after the order is placed
  if (placedOrder) {
    return (
      <div className="container narrow">
        <div className="card confirm">
          <p className="eyebrow">Order confirmed</p>
          <h1>Thank you, {placedOrder.customerName}.</h1>
          <div className="confirm-id">
            <span className="muted">Order ID</span>
            <strong>{placedOrder.orderId}</strong>
          </div>
          <dl className="summary-list">
            <div><dt>Drink</dt><dd>{placedOrder.quantity} × {placedOrder.drinkName} ({placedOrder.size})</dd></div>
            <div><dt>Total</dt><dd>₹{placedOrder.totalAmount}</dd></div>
            <div><dt>Status</dt><dd><StatusBadge status={placedOrder.status} /></dd></div>
          </dl>
          <div className="actions center">
            <Link to="/status" className="btn">Track Order</Link>
            <button className="btn btn-ghost" onClick={() => setPlacedOrder(null)}>Place another</button>
          </div>
        </div>
      </div>
    );
  }

  const outOfStock = selectedDrink && selectedDrink.stock < (quantity || 1);

  return (
    <div className="container">
      <div className="page-head">
        <div>
          <p className="eyebrow">Checkout</p>
          <h1 className="page-title">Place your order</h1>
        </div>
      </div>

      <form className="order-layout" onSubmit={handleSubmit} noValidate>
        <div className="card form">
          <fieldset>
            <legend>Your details</legend>
            <div className="two-col">
              <label className="field">
                <span>Customer name</span>
                <input name="name" value={form.name} onChange={handleChange} aria-invalid={!!errors.name} />
                {errors.name && <small className="field-error">{errors.name}</small>}
              </label>
              <label className="field">
                <span>Mobile number</span>
                <input name="mobile" inputMode="numeric" maxLength={10} value={form.mobile} onChange={handleChange} placeholder="10-digit number" aria-invalid={!!errors.mobile} />
                {errors.mobile && <small className="field-error">{errors.mobile}</small>}
              </label>
            </div>
            <label className="field">
              <span>Delivery address</span>
              <textarea name="address" rows="3" value={form.address} onChange={handleChange} aria-invalid={!!errors.address} />
              {errors.address && <small className="field-error">{errors.address}</small>}
            </label>
          </fieldset>

          <fieldset>
            <legend>Your drink</legend>
            <label className="field">
              <span>Drink</span>
              <select name="drinkId" value={form.drinkId} onChange={handleChange} aria-invalid={!!errors.drinkId}>
                <option value="">Select a drink</option>
                {drinks.map((d) => (
                  <option key={d._id} value={d._id}>
                    {d.name} — ₹{d.price} {d.stock === 0 ? "(out of stock)" : `(${d.stock} left)`}
                  </option>
                ))}
              </select>
              {errors.drinkId && <small className="field-error">{errors.drinkId}</small>}
            </label>

            <div className="two-col">
              <div className="field">
                <span>Size</span>
                <div className="segmented" role="radiogroup" aria-label="Size">
                  {SIZES.map((s) => (
                    <label key={s.value} className={form.size === s.value ? "seg active" : "seg"}>
                      <input type="radio" name="size" value={s.value} checked={form.size === s.value} onChange={handleChange} />
                      <strong>{s.short}</strong> {s.value}
                    </label>
                  ))}
                </div>
              </div>
              <div className="field">
                <span>Quantity</span>
                <div className="stepper">
                  <button type="button" onClick={() => changeQuantity(-1)} aria-label="Decrease quantity">−</button>
                  <input type="number" name="quantity" min="1" step="1" value={form.quantity} onChange={handleChange} aria-invalid={!!errors.quantity} />
                  <button type="button" onClick={() => changeQuantity(1)} aria-label="Increase quantity">+</button>
                </div>
                {errors.quantity && <small className="field-error">{errors.quantity}</small>}
              </div>
            </div>
          </fieldset>
        </div>

        <aside className="card summary">
          <p className="eyebrow">Order summary</p>
          {selectedDrink ? (
            <>
              <img src={selectedDrink.image} alt={selectedDrink.name} />
              <h3>{selectedDrink.name}</h3>
              <p className="muted">{form.size}</p>
            </>
          ) : (
            <p className="muted">Choose a drink to see your summary.</p>
          )}
          <dl className="summary-list">
            <div><dt>Price</dt><dd>{selectedDrink ? `₹${selectedDrink.price}` : "—"}</dd></div>
            <div><dt>Quantity</dt><dd>{quantity > 0 ? quantity : "—"}</dd></div>
          </dl>
          <div className="total">
            <span>Total = Price × Quantity</span>
            <strong>₹{total}</strong>
          </div>
          {outOfStock && <Message type="error" text="Out of stock" />}
          <Message type="error" text={error} />
          <button className="btn btn-lg full" type="submit" disabled={submitting}>
            {submitting ? "Placing order..." : "Place Order"}
          </button>
        </aside>
      </form>
    </div>
  );
}
