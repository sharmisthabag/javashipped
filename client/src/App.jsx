import { Routes, Route, Link } from "react-router-dom";
import Navbar from "./components/Navbar.jsx";
import Home from "./pages/Home.jsx";
import Menu from "./pages/Menu.jsx";
import OrderForm from "./pages/OrderForm.jsx";
import OrderStatus from "./pages/OrderStatus.jsx";
import Kitchen from "./pages/Kitchen.jsx";
import Analytics from "./pages/Analytics.jsx";
import Login from "./pages/Login.jsx";
import Register from "./pages/Register.jsx";
import { ProtectedRoute } from "./auth.jsx";

// App sets up React Router - each path shows one page component.
export default function App() {
  return (
    <>
      <Navbar />
      <main>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/menu" element={<Menu />} />
          <Route path="/order" element={<OrderForm />} />
          <Route path="/status" element={<OrderStatus />} />
          {/* Staff only: unauthenticated visitors are redirected to /login */}
          <Route path="/kitchen" element={<ProtectedRoute><Kitchen /></ProtectedRoute>} />
          <Route path="/analytics" element={<Analytics />} />
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="*" element={<div className="container narrow"><div className="card empty">Page not found. <Link to="/" className="btn-text">Go home</Link></div></div>} />
        </Routes>
      </main>
      <footer className="footer">
        <div>
          <p className="footer-brand">JavaShipped</p>
          <p className="muted">Fresh coffee. Fast delivery.</p>
        </div>
        <nav>
          <Link to="/menu">Menu</Link>
          <Link to="/status">Track order</Link>
          <Link to="/kitchen">Kitchen</Link>
          <Link to="/analytics">Analytics</Link>
        </nav>
      </footer>
    </>
  );
}
