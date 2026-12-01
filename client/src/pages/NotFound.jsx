import { Link } from "react-router-dom";

function NotFound() {
  return (
    <section className="not-found">
      <span className="eyebrow">404 · Page not found</span>
      <h1>This page isn&apos;t in the queue.</h1>
      <p>The link may be incorrect, or the page may have moved.</p>
      <Link className="button" to="/">Back to QueueLess</Link>
    </section>
  );
}

export default NotFound;
