"use client";

import { useState } from "react";
import {
  CalendarClock,
  Edit3,
  LoaderCircle,
  Mail,
  Phone,
  RefreshCw,
  ShieldCheck,
  User,
} from "lucide-react";
import { PROFILE_RULES } from "../../lib/constants";
import Field from "../ui/Field";

function validateProfileForm({ name, mobile }) {
  const errs = {};
  const trimmedName = name.trim();
  if (!trimmedName) {
    errs.name = "Name is required.";
  } else if (
    trimmedName.length < PROFILE_RULES.nameMin ||
    trimmedName.length > PROFILE_RULES.nameMax
  ) {
    errs.name = `Name must be between ${PROFILE_RULES.nameMin} and ${PROFILE_RULES.nameMax} characters.`;
  } else if (!PROFILE_RULES.namePattern.test(trimmedName)) {
    errs.name = "Name must contain only letters, numbers, and spaces.";
  }

  if (!mobile.trim()) {
    errs.mobile = "Mobile number is required.";
  } else if (!PROFILE_RULES.mobilePattern.test(mobile.trim())) {
    errs.mobile = "Mobile number must be 10 digits.";
  }
  return errs;
}

function getInitials(name) {
  if (!name) return "W";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 1) return parts[0][0].toUpperCase();
  return `${parts[0][0]}${parts[1][0]}`.toUpperCase();
}

function formatCreatedAt(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  return new Intl.DateTimeFormat("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  }).format(date);
}

/**
 * ProfileTab — Account identity view displaying the authenticated user's
 * profile details from the `GET /profile` endpoint, with an inline edit form
 * for name and mobile (`PUT /profile` via `onSaveProfile`).
 */
export default function ProfileTab({
  profile,
  loading,
  error,
  profileMessage,
  onRefreshProfile,
  onSaveProfile,
}) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ name: "", mobile: "" });
  const [fieldErrors, setFieldErrors] = useState({});
  const [saveError, setSaveError] = useState("");
  const [saving, setSaving] = useState(false);

  function startEditing() {
    setForm({ name: profile?.name || "", mobile: profile?.mobile || "" });
    setFieldErrors({});
    setSaveError("");
    setEditing(true);
  }

  function cancelEditing() {
    setEditing(false);
    setFieldErrors({});
    setSaveError("");
  }

  const updateField = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
    setFieldErrors((prev) => ({ ...prev, [name]: undefined }));
  };

  async function handleSave(e) {
    e.preventDefault();
    if (saving) return; // guard against duplicate submissions
    setSaveError("");

    const errs = validateProfileForm(form);
    setFieldErrors(errs);
    if (Object.keys(errs).length > 0) return;

    // Send only the fields that actually changed.
    const changes = {};
    if (form.name.trim() !== (profile?.name || "")) changes.name = form.name.trim();
    if (form.mobile.trim() !== (profile?.mobile || "")) changes.mobile = form.mobile.trim();
    if (Object.keys(changes).length === 0) {
      setSaveError("No changes to save.");
      return;
    }

    setSaving(true);
    try {
      await onSaveProfile(changes);
      setEditing(false);
    } catch (err) {
      setSaveError(err.message);
    } finally {
      setSaving(false);
    }
  }

  const details = [
    { label: "Full Name", value: profile?.name, icon: User },
    { label: "Mobile Number", value: profile?.mobile, icon: Phone },
    { label: "Email Address", value: profile?.email, icon: Mail },
    {
      label: "Account Created At",
      value: formatCreatedAt(profile?.createdAt),
      icon: CalendarClock,
    },
    {
      label: "Account Last Updated At",
      value: formatCreatedAt(profile?.updatedAt),
      icon: CalendarClock,
    },
  ];

  return (
    <>
      <div className="mb-6">
        <div className="text-[11px] font-bold uppercase tracking-[.17em] text-teal">
          Account
        </div>
        <h1 className="display mt-1 text-[28px] font-medium text-slateblue">
          Your profile
        </h1>
        <p className="mt-1 text-[11px] text-slateblue/50">
          Your account identity from the secure profile endpoint.
        </p>
      </div>

      {loading && !profile ? (
        <div className="max-w-[680px] rounded-2xl border border-slateblue/[.08] bg-white p-6 shadow-soft">
          <div className="h-12 w-12 animate-pulse rounded-full bg-slateblue/10" />
          <div className="mt-4 h-5 w-44 animate-pulse rounded bg-slateblue/10" />
          <div className="mt-2 h-3 w-56 animate-pulse rounded bg-slateblue/10" />
          <div className="mt-6 grid gap-4 sm:grid-cols-2">
            {[1, 2, 3, 4].map((item) => (
              <div
                key={item}
                className="h-16 animate-pulse rounded-xl bg-paper"
              />
            ))}
          </div>
        </div>
      ) : error && !profile ? (
        <div className="max-w-[680px] rounded-2xl border border-rose/25 bg-white p-6 shadow-soft">
          <p className="text-[12px] font-semibold text-slateblue">
            Could not load your profile
          </p>
          <p className="mt-1 text-[11px] text-slateblue/60">{error}</p>
          <button
            onClick={onRefreshProfile}
            className="mt-4 inline-flex items-center gap-2 rounded-lg border border-slateblue/10 px-4 py-2 text-[10px] font-semibold text-slateblue hover:bg-paper"
          >
            <RefreshCw size={13} />
            Try again
          </button>
        </div>
      ) : !profile ? (
        <div className="max-w-[680px] rounded-2xl border border-slateblue/[.08] bg-white p-6 shadow-soft">
          <p className="text-[12px] font-semibold text-slateblue">
            No profile information available
          </p>
          <p className="mt-1 text-[11px] text-slateblue/55">
            Refresh to fetch your account details.
          </p>
          <button
            onClick={onRefreshProfile}
            className="mt-4 inline-flex items-center gap-2 rounded-lg border border-slateblue/10 px-4 py-2 text-[10px] font-semibold text-slateblue hover:bg-paper"
          >
            <RefreshCw size={13} />
            Load profile
          </button>
        </div>
      ) : (
        <div className="max-w-[680px] rounded-2xl border border-slateblue/[.08] bg-white p-6 shadow-soft">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slateblue/[.08] pb-5">
            <div className="flex items-center gap-4">
              <div className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-teal/10 text-[17px] font-bold text-teal">
                {getInitials(profile.name)}
              </div>
              <div>
                <div className="text-[9px] font-bold uppercase tracking-[.15em] text-slateblue/45">
                  Account holder
                </div>
                <div className="display mt-0.5 text-[22px] font-medium text-slateblue">
                  {profile.name || "—"}
                </div>
                <div className="text-[11px] text-slateblue/55">
                  {profile.email || "—"}
                </div>
              </div>
            </div>

            {!editing && (
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={onRefreshProfile}
                  disabled={loading}
                  className="inline-flex items-center gap-2 rounded-lg border border-slateblue/10 px-4 py-2 text-[10px] font-semibold text-slateblue transition hover:bg-paper disabled:opacity-50"
                >
                  <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
                  {loading ? "Refreshing…" : "Refresh profile"}
                </button>
                {onSaveProfile && (
                  <button
                    onClick={startEditing}
                    className="inline-flex items-center gap-2 rounded-lg bg-deepteal px-4 py-2 text-[10px] font-semibold text-white transition hover:bg-deepteal/90"
                  >
                    <Edit3 size={13} />
                    Edit profile
                  </button>
                )}
              </div>
            )}
          </div>

          {editing ? (
            <form onSubmit={handleSave} noValidate className="mt-5 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <Field
                    label="Full name"
                    name="name"
                    value={form.name}
                    onChange={updateField}
                    maxLength={PROFILE_RULES.nameMax}
                    autoComplete="name"
                    placeholder="Your full name"
                  />
                  {fieldErrors.name && (
                    <p className="mt-1 text-[10px] text-rose">{fieldErrors.name}</p>
                  )}
                </div>
                <div>
                  <Field
                    label="Mobile number"
                    name="mobile"
                    type="tel"
                    inputMode="numeric"
                    maxLength={10}
                    value={form.mobile}
                    onChange={updateField}
                    autoComplete="tel-national"
                    placeholder="10-digit mobile number"
                  />
                  {fieldErrors.mobile && (
                    <p className="mt-1 text-[10px] text-rose">{fieldErrors.mobile}</p>
                  )}
                </div>
              </div>

              <div>
                <span className="mb-1.5 block text-[9px] font-bold uppercase tracking-[.12em] text-slateblue/55">
                  Email address
                </span>
                <div className="flex h-10 items-center justify-between rounded-lg border border-slateblue/[.06] bg-paper px-3 text-[11px] text-slateblue/60">
                  <span className="truncate">{profile.email || "—"}</span>
                  <span className="shrink-0 text-[9px] font-semibold uppercase tracking-wider text-slateblue/40">
                    Read-only
                  </span>
                </div>
              </div>

              {saveError && (
                <div
                  role="alert"
                  className="rounded-lg bg-rose/10 px-3 py-2 text-[10px] text-burgundy"
                >
                  {saveError}
                </div>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={cancelEditing}
                  disabled={saving}
                  className="rounded-lg border border-slateblue/15 px-4 py-2 text-[10px] font-semibold text-slateblue hover:bg-paper disabled:opacity-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-2 rounded-lg bg-deepteal px-4 py-2 text-[10px] font-semibold text-white hover:bg-deepteal/90 disabled:opacity-60"
                >
                  {saving && <LoaderCircle size={13} className="animate-spin" />}
                  {saving ? "Saving…" : "Save changes"}
                </button>
              </div>
            </form>
          ) : (
            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              {details.map(({ label, value, icon: Icon }) => (
                <div
                  key={label}
                  className="rounded-xl border border-slateblue/[.06] bg-paper/60 p-4"
                >
                  <div className="flex items-center gap-2 text-[9px] font-bold uppercase tracking-[.14em] text-slateblue/45">
                    <Icon size={13} className="text-teal" />
                    {label}
                  </div>
                  <div className="mt-1.5 break-words text-[13px] font-semibold text-slateblue">
                    {value || "—"}
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="mt-5 flex items-center gap-2 rounded-lg bg-teal/5 px-3 py-2.5 text-[10px] text-teal">
            <ShieldCheck size={14} />
            Authenticated with a secure session token
          </div>

          {error && (
            <p className="mt-3 text-[10px] text-rose">{error}</p>
          )}
          {profileMessage && !error && (
            <p className="mt-3 text-[10px] text-teal">{profileMessage}</p>
          )}
        </div>
      )}
    </>
  );
}
