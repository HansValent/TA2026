// src/hooks/useProfile.ts
"use client";

import { useState, useCallback } from "react";
import {
  AuthUser,
  logoutUser,
  updateUser,
} from "@/services/usersService";

function readStoredProfile(): AuthUser | null {
  if (typeof window === "undefined") return null;
  try {
    const raw = localStorage.getItem("user");
    return raw ? (JSON.parse(raw) as AuthUser) : null;
  } catch {
    return null;
  }
}

export function useProfile() {
  const [user, setUser] = useState<AuthUser | null>(() => readStoredProfile());
  const [saving, setSaving] = useState(false);

  const refreshProfile = useCallback(() => {
    setUser(readStoredProfile());
  }, []);

  const changePassword = useCallback(
    async (newPassword: string) => {
      if (!user?.id) throw new Error("Sesi pengguna tidak ditemukan.");
      setSaving(true);
      try {
        await updateUser(user.id, { password: newPassword });
      } finally {
        setSaving(false);
      }
    },
    [user]
  );

  const logout = useCallback(async (redirectTo = "/login") => {
    await logoutUser(redirectTo);
  }, []);

  return {
    user,
    saving,
    refreshProfile,
    changePassword,
    logout,
  };
}