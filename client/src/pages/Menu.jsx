import { useEffect, useState } from "react";
import { getDrinks } from "../api.js";
import DrinkCard from "../components/DrinkCard.jsx";
import Message from "../components/Message.jsx";
import { getCategory } from "../utils.js";

const FILTERS = ["All", "Hot", "Cold"];

export default function Menu() {
  const [drinks, setDrinks] = useState([]);
  const [filter, setFilter] = useState("All");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Load drinks from the backend when the page opens
  useEffect(() => {
    getDrinks()
      .then(setDrinks)
      .catch((err) => setError(`Could not load drinks. ${err.message}`))
      .finally(() => setLoading(false));
  }, []);

  // Filtering only changes what is shown; the data itself is untouched
  const shown = filter === "All" ? drinks : drinks.filter((d) => getCategory(d) === filter);

  return (
    <div className="container">
      <div className="page-head">
        <div>
          <p className="eyebrow">The menu</p>
          <h1 className="page-title">Our Drinks</h1>
        </div>
        <div className="filters" role="group" aria-label="Filter drinks">
          {FILTERS.map((f) => (
            <button key={f} className={filter === f ? "pill active" : "pill"} onClick={() => setFilter(f)}>
              {f}
            </button>
          ))}
        </div>
      </div>
      <Message type="error" text={error} />
      {loading ? (
        <p className="muted">Loading drinks...</p>
      ) : shown.length === 0 ? (
        <p className="muted">No drinks in this category.</p>
      ) : (
        <div className="grid">
          {shown.map((d) => (
            <DrinkCard key={d._id} drink={d} />
          ))}
        </div>
      )}
    </div>
  );
}
