"use client";

import { useEffect, useState } from "react";
import { LoaderCircle } from "lucide-react";
import LoginPanel from "../components/auth/LoginPanel";
import AppView from "../components/workspace/AppView";
import { api, requestPasswordReset, resetPassword, resetUnauthorizedState, setUnauthorizedHandler } from "../lib/api";

/**
 * Home — Root entry component for WealthTrack.
 * Restores the user's session from localStorage, handles login/registration/sign-out,
 * and gates access between LoginPanel (unauthenticated) and AppView (authenticated).
 */
export default function Home() {
  const [session, setSession] = useState(null);
  const [ready, setReady] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    setUnauthorizedHandler(() => {
      localStorage.removeItem("wealthtrack_token");
      localStorage.removeItem("wealthtrack_user");
      setSession(null);
      setError("Your session has expired. Please sign in again.");
    });

    try {
      const token = localStorage.getItem("wealthtrack_token");
      const user = JSON.parse(
        localStorage.getItem("wealthtrack_user") || "null"
      );
      if (token) setSession({ token, user });
    } catch {}
    setReady(true);

    return () => setUnauthorizedHandler(null);
  }, []);

  async function authenticate(mode, form) {
    setBusy(true);
    setError("");
    try {
      if (mode === "register") {
        await api("/register", {
          method: "POST",
          body: JSON.stringify({
            name: form.name.trim(),
            email: form.email.trim(),
            mobile: form.mobile,
            password: form.password,
          }),
        });
      }

      const data = await api("/login", {
        method: "POST",
        body: JSON.stringify({
          email: form.email.trim(),
          password: form.password,
        }),
      });

      if (!data?.token) {
        throw new Error("The API response did not include a login token.");
      }

      resetUnauthorizedState();
      localStorage.setItem("wealthtrack_token", data.token);
      localStorage.setItem("wealthtrack_user", JSON.stringify(data.user || null));
      setSession({ token: data.token, user: data.user || null });
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  async function recoverPassword(mode, payload) {
    setBusy(true);
    setError("");
    try {
      if (mode === "forgot") await requestPasswordReset(payload.email);
      else await resetPassword(payload);
      return true;
    } catch (e) {
      setError(e.message);
      return false;
    } finally {
      setBusy(false);
    }
  }

  // After PUT /profile: refresh the stored user so the sidebar, header and a page
  // reload show the new details. The JWT is left untouched (no re-login needed).
  function updateSessionUser(updated) {
    if (!updated) return;
    setSession((prev) => {
      if (!prev) return prev;
      const user = {
        ...(prev.user || {}),
        id: updated.id,
        name: updated.name,
        email: updated.email,
        mobile: updated.mobile,
      };
      localStorage.setItem("wealthtrack_user", JSON.stringify(user));
      return { ...prev, user };
    });
  }

  function signOut() {
    localStorage.removeItem("wealthtrack_token");
    localStorage.removeItem("wealthtrack_user");
    setSession(null);
  }

  if (!ready) {
    return (
      <div className="grid min-h-screen place-items-center">
        <LoaderCircle size={22} className="animate-spin text-teal" />
      </div>
    );
  }

  if (!session) {
    return (
      <LoginPanel
        onAuth={authenticate}
        onRecovery={recoverPassword}
        busy={busy}
        error={error}
        setError={setError}
      />
    );
  }

  return (
    <AppView
      user={session.user}
      token={session.token}
      onSignOut={signOut}
      onUserUpdated={updateSessionUser}
    />
  );
}
