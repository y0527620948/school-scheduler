import { Link } from "react-router";

export function NotFoundPage() {
  return (
    <main className="page">
      <h1>הדף לא נמצא</h1>
      <p>
        <Link to="/">חזרה לדף הבית</Link>
      </p>
    </main>
  );
}
