import { useState } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import API from "../services/api";
import logo from "../assets/sagatask-logo.png";
import "./AuthPage.css";

const DEMO_TASKS = [
  "Réviser le cours de Node.js",
  "Envoyer le rapport",
  "Séance de sport à 17 h",
];

// Petite démonstration animée (purement décorative)
function TaskDemo() {
  return (
    <div className="task-demo" aria-hidden="true">
      {DEMO_TASKS.map((label, i) => (
        <div key={label} className="demo-row" style={{ "--i": i }}>
          <div className="demo-check">
            <svg viewBox="0 0 24 24">
              <polyline points="5 12 10 17 19 7" />
            </svg>
          </div>
          <div className="demo-label">{label}</div>
        </div>
      ))}
    </div>
  );
}

function AuthPage() {
  const navigate = useNavigate();
  const location = useLocation();

  // true = on montre l'inscription, false = la connexion
  const [isSignUp, setIsSignUp] = useState(location.pathname === "/register");

  const [loginData, setLoginData] = useState({ email: "", password: "" });
  const [registerData, setRegisterData] = useState({
    name: "",
    email: "",
    password: "",
  });

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [loading, setLoading] = useState(false);

  const switchMode = (signUp) => {
    setError("");
    setSuccess("");
    setIsSignUp(signUp);
  };

  const handleLoginChange = (e) => {
    setLoginData({ ...loginData, [e.target.name]: e.target.value });
  };

  const handleRegisterChange = (e) => {
    setRegisterData({ ...registerData, [e.target.name]: e.target.value });
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);
    try {
      const res = await API.post("/auth/login", loginData);
      localStorage.setItem("token", res.data.token);
      navigate("/todos");
    } catch (err) {
      const data = err.response?.data;
      // Compte créé mais email pas encore vérifié : direction la saisie du code
      if (err.response?.status === 403 && data?.code === "EMAIL_NOT_VERIFIED") {
        sessionStorage.setItem("pendingEmail", data.email);
        navigate("/verify", { state: { email: data.email, justSent: false } });
        return;
      }
      setError(data?.error || "Impossible de contacter le serveur");
    } finally {
      setLoading(false);
    }
  };

  const handleRegister = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");
    setLoading(true);
    try {
      const res = await API.post("/auth/register", registerData);

      if (res.data.needsVerification) {
        sessionStorage.setItem("pendingEmail", res.data.email);
        setRegisterData({ name: "", email: "", password: "" });
        navigate("/verify", {
          state: { email: res.data.email, justSent: res.status === 201 },
        });
        return;
      }

      // Cas de secours : aucune vérification demandée par le serveur
      setLoginData({ email: registerData.email, password: "" });
      setRegisterData({ name: "", email: "", password: "" });
      setSuccess("Compte créé ! Tu peux te connecter.");
      setIsSignUp(false);
    } catch (err) {
      setError(err.response?.data?.error || "Impossible de contacter le serveur");
    } finally {
      setLoading(false);
    }
  };

  return (
        <div className="auth-page">
      <div className="mobile-hero" aria-hidden="true">
        <p className="mobile-hero-title">Organise tes journées</p>
        <TaskDemo />
      </div>

      <div className={`auth-container ${isSignUp ? "active" : ""}`}>
        {/* Formulaire d'inscription */}
        <div className="form-container sign-up">
          <form onSubmit={handleRegister}>
            <img src={logo} alt="SagaTask" className="auth-logo" />
            <h1>Créer un compte</h1>
            <span>Renseigne tes informations</span>
            <input
              type="text"
              name="name"
              placeholder="Nom"
              value={registerData.name}
              onChange={handleRegisterChange}
              required
            />
            <input
              type="email"
              name="email"
              placeholder="Email"
              value={registerData.email}
              onChange={handleRegisterChange}
              required
            />
            <input
              type="password"
              name="password"
              placeholder="Mot de passe (6 caractères minimum)"
              value={registerData.password}
              onChange={handleRegisterChange}
              minLength={6}
              required
            />
            {isSignUp && error && <p className="message erreur">{error}</p>}
            <button type="submit" disabled={loading}>
              {loading ? "Patiente..." : "S'inscrire"}
            </button>
            <p className="mobile-switch">
              Déjà un compte ?
              <button type="button" onClick={() => switchMode(false)}>
                Se connecter
              </button>
            </p>
          </form>
        </div>

        {/* Formulaire de connexion */}
        <div className="form-container sign-in">
          <form onSubmit={handleLogin}>
            <img src={logo} alt="SagaTask" className="auth-logo" />
            <h1>Connexion</h1>
            <span>Utilise ton email et ton mot de passe</span>
            <input
              type="email"
              name="email"
              placeholder="Email"
              value={loginData.email}
              onChange={handleLoginChange}
              required
            />
            <input
              type="password"
              name="password"
              placeholder="Mot de passe"
              value={loginData.password}
              onChange={handleLoginChange}
              required
            />
            {!isSignUp && success && <p className="message succes">{success}</p>}
            {!isSignUp && error && <p className="message erreur">{error}</p>}
            <button type="submit" disabled={loading}>
              {loading ? "Patiente..." : "Se connecter"}
            </button>
            <p className="mobile-switch">
              Pas encore de compte ?
              <button type="button" onClick={() => switchMode(true)}>
                S'inscrire
              </button>
            </p>
          </form>
        </div>

        {/* Panneau noir qui glisse */}
        <div className="toggle-container">
          <div className="toggle">
            <div className="toggle-panel toggle-left">
              <h1>Content de te revoir !</h1>
              <p>Connecte-toi pour retrouver toutes tes tâches.</p>
              <TaskDemo />
              <button
                type="button"
                className="ghost"
                onClick={() => switchMode(false)}
              >
                Se connecter
              </button>
            </div>
            <div className="toggle-panel toggle-right">
              <h1>Bienvenue !</h1>
              <p>Crée ton compte pour organiser tes journées.</p>
              <TaskDemo />
              <button
                type="button"
                className="ghost"
                onClick={() => switchMode(true)}
              >
                S'inscrire
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export default AuthPage;