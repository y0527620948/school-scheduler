import { BrowserRouter, Route, Routes } from "react-router";
import { HomePage } from "./routes/HomePage";
import { NotFoundPage } from "./routes/NotFoundPage";

/**
 * Application routes. Screens from the PRD (login, institutions, classes,
 * teachers, ...) will be added here phase by phase.
 */
export default function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Routes>
    </BrowserRouter>
  );
}
