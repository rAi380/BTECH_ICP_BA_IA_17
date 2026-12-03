import { useState } from "react";
import Navbar from "./components/Navbar.jsx";
import Home from "./pages/Home.jsx";
import Builder from "./pages/Builder.jsx";

export default function App() {
  const [page, setPage] = useState("home");

  return (
    <div className="app-shell">
      <Navbar
        onHome={() => setPage("home")}
        onBuild={() => setPage("builder")}
        activePage={page}
      />
      {page === "builder" ? (
        <Builder onExit={() => setPage("home")} />
      ) : (
        <Home onStart={() => setPage("builder")} />
      )}
    </div>
  );
}
