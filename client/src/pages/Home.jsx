import { Link } from "react-router-dom";

// One numbered feature row, data comes in through props.
function Feature({ number, title, text, to, linkText }) {
  return (
    <Link to={to} className="feature">
      <span className="feature-num">{number}</span>
      <div>
        <h3>{title}</h3>
        <p className="muted">{text}</p>
      </div>
      <span className="feature-link">{linkText} →</span>
    </Link>
  );
}

export default function Home() {
  return (
    <>
      <section className="hero">
        <div className="hero-text">
          <p className="eyebrow">JavaShipped · Specialty coffee delivery</p>
          <h1>
            Slow-brewed coffee, <em>swiftly</em> delivered.
          </h1>
          <p className="lead">
            JavaShipped is an online coffee delivery company. Every cup is brewed to order
            from carefully roasted beans and brought straight to your door — fresh coffee,
            fast delivery.
          </p>
          <div className="actions">
            <Link to="/menu" className="btn btn-lg">Explore Menu</Link>
            <Link to="/status" className="btn-text">Track an order →</Link>
          </div>
        </div>
        <div className="hero-media">
          <img src="/images/hero.jpg" alt="Latte with leaf art on a wooden cafe counter" />
          <div className="hero-note">
            <span className="eyebrow">Brewed to order</span>
            <p>Six signature drinks, hot and cold.</p>
          </div>
        </div>
      </section>

      <section className="container">
        <div className="section-head">
          <p className="eyebrow">How it works</p>
          <h2>From our counter to your door</h2>
        </div>
        <div className="features">
          <Feature number="01" title="Our Drinks" text="Lattes, cappuccinos, mochas and cold coffee — each with live stock from our kitchen." to="/menu" linkText="See the menu" />
          <Feature number="02" title="Track Your Order" text="Follow every order from Received to Being Prepared to Delivered." to="/status" linkText="Track an order" />
          <Feature number="03" title="Live Analytics" text="Total orders, total sales and our most popular drinks, straight from the database." to="/analytics" linkText="View analytics" />
        </div>
      </section>

      <section className="container gallery">
        <figure><img src="/images/cappuccino.jpg" alt="Cappuccino" loading="lazy" /><figcaption>Cappuccino</figcaption></figure>
        <figure><img src="/images/cold-coffee.jpg" alt="Cold coffee" loading="lazy" /><figcaption>Cold Coffee</figcaption></figure>
        <figure><img src="/images/mocha.jpg" alt="Mocha" loading="lazy" /><figcaption>Mocha</figcaption></figure>
      </section>
    </>
  );
}
