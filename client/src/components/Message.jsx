// Success / error message box. Renders nothing when there is no text.
export default function Message({ type, text }) {
  if (!text) return null;
  return <div className={`message ${type}`}>{text}</div>;
}
