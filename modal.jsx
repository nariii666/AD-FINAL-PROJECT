import { StrictMode, useState } from "react";
import { createRoot } from "react-dom/client";
import Login from "./login.jsx";
import Register from "./register.jsx";
import AddPage from "./addpage.jsx";

function App() {
  const [showRegister, setShowRegister] = useState(false);
  const [username, setUsername] = useState("");

  if (username) {
    return <AddPage username={username} onLogout={() => setUsername("")} />;
  }

  return showRegister ? (
    <Register onLogin={() => setShowRegister(false)} onRegister={setUsername} />
  ) : (
    <Login onRegister={() => setShowRegister(true)} onLogin={setUsername} />
  );
}

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>,
);
