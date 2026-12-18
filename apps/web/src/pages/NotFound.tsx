import { Link } from "react-router-dom";

export function NotFound() {
  return (
    <div className="page container">
      <div className="empty">
        <h1 className="heading-lg">Page not found</h1>
        <p className="text-dim">That address does not match a brand or page in the library.</p>
        <Link className="mu-btn" to="/">Go to the library</Link>
      </div>
    </div>
  );
}
