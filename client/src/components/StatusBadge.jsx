// Shows a coloured badge for each order status.
export default function StatusBadge({ status }) {
  const cls = status === "Received" ? "received" : status === "Being Prepared" ? "preparing" : "delivered";
  return <span className={`badge ${cls}`}>{status}</span>;
}
