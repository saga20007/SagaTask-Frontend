import { useEffect, useRef, useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import API from "../services/api";
import logo from "../assets/sagatask-logo.png";
import "./VerifyEmail.css";

const CODE_LENGTH = 6;
const RESEND_SECONDS = 60;

// alexis@gmail.com -> al*****@gmail.com
const maskEmail = (email) => {
  const [local, domain] = email.split("@");
  if (!domain) return email;
  const visible = local.slice(0, Math.min(2, local.length));
  const hidden = "*".repeat(Math.max(local.length - visible.length, 3));
  return `${visible}${hidden}@${domain}`;
};

const emptyCode = () => Array(CODE_LENGTH).fill("");

function VerifyEmail() {
  const navigate = useNavigate();
  const location = useLocation();

  // L'email vient de la navigation, ou de sessionStorage si on recharge la page
  const email = location.state?.email || sessionStorage.getItem("pendingEmail");

  const [digits, setDigits] = useState(emptyCode());
  const [error, setError] = useState("");
  const [info, setInfo] = useState(
    location.state?.justSent
      ? ""
      : "Ton email n'est pas encore vérifié. Entre le code reçu, ou demande-en un nouveau."
  );
  const [loading, setLoading] = useState(false);
  const [cooldown, setCooldown] = useState(
    location.state?.justSent ? RESEND_SECONDS : 0
  );
  const inputs = useRef([]);

  // Décompte avant de pouvoir renvoyer un code
  useEffect(() => {
    if (cooldown <= 0) return;
    const id = setTimeout(() => setCooldown((c) => c - 1), 1000);
    return () => clearTimeout(id);
  }, [cooldown]);

  // Curseur dans la première case à l'ouverture
  useEffect(() => {
    inputs.current[0]?.focus();
  }, []);

  // Sans adresse à vérifier, cette page n'a pas de sens
  if (!email) {
    return <Navigate to="/login" replace />;
  }

  const code = digits.join("");

  const setDigit = (index, value) => {
    setDigits((prev) => {
      const next = [...prev];
      next[index] = value;
      return next;
    });
  };

  // Répartit plusieurs chiffres (collage, saisie automatique) à partir d'une case
  const fillFrom = (start, text) => {
    setDigits((prev) => {
      const next = [...prev];
      text.split("").forEach((char, i) => {
        if (start + i < CODE_LENGTH) next[start + i] = char;
      });
      return next;
    });
    const lastFilled = Math.min(start + text.length, CODE_LENGTH) - 1;
    inputs.current[Math.min(lastFilled + 1, CODE_LENGTH - 1)]?.focus();
  };

  const handleChange = (index, value) => {
    const clean = value.replace(/\D/g, "");

    if (!clean) {
      setDigit(index, "");
      return;
    }
    // La case contenait déjà un chiffre : on garde le dernier tapé
    if (digits[index] && clean.length === 2) {
      setDigit(index, clean[1]);
      if (index < CODE_LENGTH - 1) inputs.current[index + 1]?.focus();
      return;
    }
    if (clean.length > 1) {
      fillFrom(index, clean);
      return;
    }
    setDigit(index, clean);
    if (index < CODE_LENGTH - 1) inputs.current[index + 1]?.focus();
  };

  const handleKeyDown = (index, e) => {
    if (e.key === "Backspace" && !digits[index] && index > 0) {
      e.preventDefault();
      setDigit(index - 1, "");
      inputs.current[index - 1]?.focus();
    } else if (e.key === "ArrowLeft" && index > 0) {
      inputs.current[index - 1]?.focus();
    } else if (e.key === "ArrowRight" && index < CODE_LENGTH - 1) {
      inputs.current[index + 1]?.focus();
    }
  };

  const handlePaste = (e) => {
    e.preventDefault();
    const text = e.clipboardData
      .getData("text")
      .replace(/\D/g, "")
      .slice(0, CODE_LENGTH);
    if (text) fillFrom(0, text);
  };

  const handleVerify = async (e) => {
    e.preventDefault();
    if (code.length < CODE_LENGTH || loading) return;

    setError("");
    setInfo("");
    setLoading(true);
    try {
      const res = await API.post("/auth/verify-email", { email, code });
      localStorage.setItem("token", res.data.token);
      sessionStorage.removeItem("pendingEmail");
      navigate("/todos", { replace: true });
    } catch (err) {
      setError(err.response?.data?.error || "Impossible de contacter le serveur");
      setDigits(emptyCode());
      inputs.current[0]?.focus();
    } finally {
      setLoading(false);
    }
  };

  const handleResend = async () => {
    if (cooldown > 0) return;
    setError("");
    setInfo("");
    try {
      await API.post("/auth/resend-code", { email });
      setInfo("Un nouveau code vient d'être envoyé. L'ancien n'est plus valable.");
      setCooldown(RESEND_SECONDS);
      setDigits(emptyCode());
      inputs.current[0]?.focus();
    } catch (err) {
      setError(err.response?.data?.error || "Impossible d'envoyer le code.");
    }
  };

  const backToLogin = () => {
    sessionStorage.removeItem("pendingEmail");
    navigate("/login");
  };

  return (
    <div className="verify-page">
      <div className="verify-container">
        <div className="verify-form-side">
          <form onSubmit={handleVerify} noValidate>
            <img src={logo} alt="SagaTask" className="verify-logo" />
            <h1>Vérification de votre adresse email</h1>
            <p className="verify-text">
              Un code à 6 chiffres a été envoyé à{" "}
              <strong>{maskEmail(email)}</strong>. Saisis-le pour activer ton
              compte.
            </p>

            <div
              className="code-row"
              role="group"
              aria-label="Code de vérification à 6 chiffres"
            >
              {digits.map((digit, index) => (
                <input
                  key={index}
                  ref={(el) => {
                    inputs.current[index] = el;
                  }}
                  className="code-box"
                  type="text"
                  inputMode="numeric"
                  autoComplete={index === 0 ? "one-time-code" : "off"}
                  maxLength={CODE_LENGTH}
                  value={digit}
                  aria-label={`Chiffre ${index + 1} sur ${CODE_LENGTH}`}
                  onChange={(e) => handleChange(index, e.target.value)}
                  onKeyDown={(e) => handleKeyDown(index, e)}
                  onPaste={handlePaste}
                  onFocus={(e) => e.target.select()}
                />
              ))}
            </div>

            {error && (
              <p className="verify-message erreur" role="alert">
                {error}
              </p>
            )}
            {info && (
              <p className="verify-message info" role="status">
                {info}
              </p>
            )}

            <button
              type="submit"
              className="verify-btn"
              disabled={loading || code.length < CODE_LENGTH}
            >
              {loading ? "Vérification..." : "Vérifier mon compte"}
            </button>

            <button
              type="button"
              className="verify-link"
              onClick={handleResend}
              disabled={cooldown > 0}
            >
              {cooldown > 0
                ? `Renvoyer le code (${cooldown} s)`
                : "Renvoyer le code"}
            </button>

            <button
              type="button"
              className="verify-link mobile-back"
              onClick={backToLogin}
            >
              Retour à la connexion
            </button>
          </form>
        </div>

        <div className="verify-side">
          <h2>Presque terminé !</h2>
          <p>Vérifier ton adresse email protège ton compte et tes tâches.</p>
          <p className="verify-hint">Rien reçu ? Regarde aussi dans tes spams.</p>
          <button type="button" className="verify-ghost" onClick={backToLogin}>
            Retour à la connexion
          </button>
        </div>
      </div>
    </div>
  );
}

export default VerifyEmail;