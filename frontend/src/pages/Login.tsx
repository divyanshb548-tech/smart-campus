
import { useState, type FormEvent } from "react";
import {
  signInWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithPopup,
} from "firebase/auth";

import { auth } from "../lib/firebase";
import {
  Building2,
  Eye,
  EyeOff,
  Lock,
  Mail,
} from "lucide-react";

interface LoginProps {
  onLoginSuccess: () => void;
}

export default function Login({ onLoginSuccess }: LoginProps) {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleLogin = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      await signInWithEmailAndPassword(auth, email, password);
      onLoginSuccess();
    } catch (error) {
      setError(
        error instanceof Error ? error.message : "Login failed"
      );
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleLogin = async () => {
    setError("");
    setLoading(true);

    try {
      const provider = new GoogleAuthProvider();
      provider.setCustomParameters({
        prompt: "select_account",
      });

      await signInWithPopup(auth, provider);
      onLoginSuccess();
    } catch (error) {
      setError(
        error instanceof Error
          ? error.message
          : "Google sign-in failed"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <main style={styles.page}>
      <section style={styles.card}>
        <div style={styles.logo}>
          <Building2 size={30} color="#ffffff" />
        </div>

        <h1 style={styles.title}>Smart Campus</h1>
        <p style={styles.subtitle}>
          Infrastructure Management System
        </p>

        <h2 style={styles.heading}>Welcome Back</h2>
        <p style={styles.description}>
          Sign in to access your campus workspace.
        </p>

        <form onSubmit={handleLogin}>
          <label style={styles.label}>Email Address</label>

          <div style={styles.inputWrapper}>
            <Mail size={18} color="#64748b" />
            <input
              style={styles.input}
              type="email"
              placeholder="Enter your email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              disabled={loading}
            />
          </div>

          <label style={styles.label}>Password</label>

          <div style={styles.inputWrapper}>
            <Lock size={18} color="#64748b" />
            <input
              style={styles.input}
              type={showPassword ? "text" : "password"}
              placeholder="Enter your password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              disabled={loading}
            />

            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              style={styles.eyeButton}
              disabled={loading}
            >
              {showPassword ? (
                <EyeOff size={18} />
              ) : (
                <Eye size={18} />
              )}
            </button>
          </div>

          {error && <p style={styles.error}>{error}</p>}

          <button
            type="submit"
            disabled={loading}
            style={{
              ...styles.button,
              opacity: loading ? 0.7 : 1,
            }}
          >
            {loading ? "Signing in..." : "Sign In"}
          </button>
        </form>

        <div style={styles.divider}>
          <span />
          <p>OR CONTINUE WITH</p>
          <span />
        </div>

        <button
          type="button"
          onClick={handleGoogleLogin}
          disabled={loading}
          style={{
            ...styles.googleButton,
            opacity: loading ? 0.7 : 1,
          }}
        >
          <span style={styles.googleIcon}>G</span>
          {loading ? "Please wait..." : "Continue with Google"}
        </button>

        {error && (
          <p style={styles.error}>
            {error}
          </p>
        )}

        <p style={styles.footer}>
          Secure Campus Access · Smart Campus © 2026
        </p>
      </section>
    </main>
  );
}

const styles: Record<string, React.CSSProperties> = {
  page: {
    minHeight: "100vh",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    background: "#eef3f9",
    fontFamily: "Arial, sans-serif",
    padding: "20px",
  },
  card: {
    width: "100%",
    maxWidth: "420px",
    background: "#ffffff",
    padding: "40px",
    borderRadius: "18px",
    boxShadow: "0 12px 40px rgba(15, 35, 65, 0.10)",
  },
  logo: {
    width: "58px",
    height: "58px",
    background: "#17365c",
    borderRadius: "14px",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    margin: "0 auto 16px",
  },
  title: {
    textAlign: "center",
    color: "#17365c",
    margin: "0",
    fontSize: "27px",
  },
  subtitle: {
    textAlign: "center",
    color: "#64748b",
    fontSize: "13px",
    marginBottom: "35px",
  },
  heading: {
    color: "#172b4d",
    fontSize: "23px",
    marginBottom: "8px",
  },
  description: {
    color: "#64748b",
    fontSize: "14px",
    marginBottom: "25px",
  },
  label: {
    display: "block",
    fontSize: "14px",
    fontWeight: 600,
    color: "#334155",
    marginBottom: "9px",
    marginTop: "18px",
  },
  inputWrapper: {
    display: "flex",
    alignItems: "center",
    gap: "10px",
    border: "1px solid #dbe3ed",
    borderRadius: "9px",
    padding: "0 12px",
    height: "48px",
  },
  input: {
    flex: 1,
    width: "100%",
    border: "none",
    outline: "none",
    fontSize: "14px",
    color: "#172b4d",
    background: "transparent",
  },
  eyeButton: {
    border: "none",
    background: "transparent",
    cursor: "pointer",
    color: "#64748b",
    display: "flex",
  },
  button: {
    width: "100%",
    padding: "14px",
    marginTop: "25px",
    border: "none",
    borderRadius: "9px",
    background: "#17365c",
    color: "#ffffff",
    fontSize: "15px",
    fontWeight: 600,
    cursor: "pointer",
  },
  divider: {
    display: "flex",
    alignItems: "center",
    gap: "12px",
    margin: "25px 0 18px",
  },
  googleButton: {
    width: "100%",
    padding: "13px",
    border: "1px solid #dbe3ed",
    borderRadius: "9px",
    background: "#ffffff",
    color: "#334155",
    fontSize: "14px",
    fontWeight: 600,
    cursor: "pointer",
    display: "flex",
    alignItems: "center",
    justifyContent: "center",
    gap: "12px",
  },
  googleIcon: {
    fontSize: "20px",
    fontWeight: 700,
    color: "#4285F4",
  },
  error: {
    color: "#dc2626",
    fontSize: "13px",
    marginTop: "12px",
  },
  footer: {
    textAlign: "center",
    color: "#94a3b8",
    fontSize: "11px",
    marginTop: "30px",
  },
};
