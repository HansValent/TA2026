// src/services/api.ts
export const BASE_URL =
  process.env.NEXT_PUBLIC_API_URL?.replace(/\/+$/, "") ||
  (typeof window !== "undefined"
    ? `${window.location.protocol}//${window.location.hostname}:8000`
    : "http://localhost:8000");

export interface FetchOptions extends Omit<RequestInit, "body"> {
  body?: unknown;
  skipAuth?: boolean;
  timeoutMs?: number;
}

export class ApiError extends Error {
  status: number;
  fieldErrors: Record<string, string[]>;

  constructor(
    message: string,
    status = 400,
    fieldErrors: Record<string, string[]> = {}
  ) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.fieldErrors = fieldErrors;
  }
}

function getCookieValue(name: string): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(new RegExp(`(^| )${name}=([^;]+)`));
  return match ? decodeURIComponent(match[2]) : null;
}

function normalizeFieldErrors(rawErrors: unknown): Record<string, string[]> {
  if (!rawErrors || typeof rawErrors !== "object") return {};
  const result: Record<string, string[]> = {};

  for (const [key, val] of Object.entries(rawErrors as Record<string, unknown>)) {
    if (Array.isArray(val)) {
      result[key] = val.map((item) => String(item));
    } else if (typeof val === "string") {
      result[key] = [val];
    }
  }
  return result;
}

export async function fetchAPI<T = unknown>(
  endpoint: string,
  options: FetchOptions = {}
): Promise<T> {
  const {
    body,
    headers,
    skipAuth = false,
    timeoutMs = 10000,
    method = "GET",
    signal: externalSignal,
    ...rest
  } = options;

  const normalizedEndpoint = endpoint.startsWith("http")
    ? endpoint
    : `${BASE_URL}${endpoint.startsWith("/") ? endpoint : `/${endpoint}`}`;

  const token =
    !skipAuth && typeof window !== "undefined"
      ? localStorage.getItem("token") ||
        getCookieValue("token") ||
        getCookieValue("auth_token")
      : null;

  const isFormData =
    typeof FormData !== "undefined" && body instanceof FormData;

  const requestHeaders: Record<string, string> = {
    Accept: "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
    ...((headers as Record<string, string>) || {}),
  };

  if (body !== undefined && body !== null && !isFormData) {
    requestHeaders["Content-Type"] = "application/json";
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  if (externalSignal) {
    externalSignal.addEventListener("abort", () => controller.abort(), {
      once: true,
    });
  }

  let res: Response;
  try {
    res = await fetch(normalizedEndpoint, {
      method,
      headers: requestHeaders,
      signal: controller.signal,
      body:
        body === undefined || body === null
          ? undefined
          : isFormData
          ? (body as FormData)
          : typeof body === "string"
          ? body
          : JSON.stringify(body),
      ...rest,
    });
  } catch (err) {
    if (err instanceof DOMException && err.name === "AbortError") {
      throw new ApiError(
        "Waktu koneksi ke server habis (timeout). Pastikan server Laravel berjalan.",
        408
      );
    }
    throw new ApiError(
      "Tidak dapat terhubung ke server. Periksa koneksi jaringan Anda.",
      0
    );
  } finally {
    clearTimeout(timer);
  }

  const text = await res.text();
  let json: Record<string, unknown> | null = null;
  if (text) {
    try {
      json = JSON.parse(text) as Record<string, unknown>;
    } catch {
      json = null;
    }
  }

  if (res.status === 401 && !skipAuth && typeof window !== "undefined") {
    const isIdle =
      typeof json?.message === "string" &&
      json.message.toLowerCase().includes("idle");

    localStorage.removeItem("token");
    localStorage.removeItem("user");
    localStorage.removeItem("roles");
    localStorage.removeItem("permissions");
    document.cookie = "token=; path=/; max-age=0; SameSite=Lax";
    document.cookie = "auth_token=; path=/; max-age=0; SameSite=Lax";
    document.cookie = "user=; path=/; max-age=0; SameSite=Lax";
    document.cookie = "user_roles=; path=/; max-age=0; SameSite=Lax";

    if (!window.location.pathname.startsWith("/login")) {
      window.location.replace(isIdle ? "/login?message=idle" : "/login");
    }
  }

  if (!res.ok) {
    const fieldErrors = normalizeFieldErrors(json?.errors);
    const firstFieldMsg = Object.values(fieldErrors)[0]?.[0];
    const errorMsg =
      (typeof json?.message === "string" && json.message.trim() !== ""
        ? json.message
        : firstFieldMsg) || `HTTP Error ${res.status}`;

    throw new ApiError(errorMsg, res.status, fieldErrors);
  }

  return (json ?? ({} as T)) as T;
}