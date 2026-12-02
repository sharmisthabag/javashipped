import { useNavigate } from "react-router-dom";
import { getCategory, isLowStock } from "../utils.js";

// Receives one drink object through props.
export default function DrinkCard({ drink }) {
  const navigate = useNavigate();
  const outOfStock = drink.stock === 0;

  return (
    <article className="drink-card">
      <div className="drink-image">
        <img src={drink.image} alt={drink.name} loading="lazy" />
        <span className="tag">{getCategory(drink)}</span>
      </div>
      <div className="drink-body">
        <div className="drink-head">
          <h3>{drink.name}</h3>
          <span className="price">₹{drink.price}</span>
        </div>
        <p className="muted">{drink.description}</p>
        <div className="drink-foot">
          {outOfStock ? (
            <span className="stock out">Out of stock</span>
          ) : isLowStock(drink) ? (
            <span className="stock low">Only {drink.stock} left</span>
          ) : (
            <span className="stock">{drink.stock} in stock</span>
          )}
          <button className="btn" disabled={outOfStock} onClick={() => navigate(`/order?drink=${drink._id}`)}>
            Order Now
          </button>
        </div>
      </div>
    </article>
  );
}
