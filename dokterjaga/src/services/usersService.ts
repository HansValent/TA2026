// src/services/usersService.ts
import type {
  ApiResponse,
  User,
  Role,
  Permission,
  UserPermission,
  UserRole,
  CreateUserPayload,
  LoginRequest,
} from "@/lib/type";
import { fetchAPI } from "./api";

/* ============================================================================
 * TYPES & INTERFACES
 * ============================================================================ */

export interface PasienProfile {
  id_pasien: number;
  user_id?: number | null;
  no_rm: string;
  nik: string;
  nama_lengkap: string;
  tanggal_lahir: string;
  jenis_kelamin?: "L" | "P" | null;
  no_hp?: string | null;
  alamat?: string | null;
  golongan_darah?: string | null;
  riwayat_alergi?: string | null;
}

export interface AuthUser extends Omit<User, "roles" | "permissions"> {
  email?: string;
  no_hp?: string | null;
  roles: { id_role: number; role_name: string }[];
  permissions: { id_permission: number; permission_name: string }[];
  dokter?: Record<string, unknown> | null;
  pasien?: PasienProfile | null;
}

export interface LoginResponse {
  success: boolean;
  status?: boolean;
  message?: string;
  token: string;
  user: AuthUser;
  roles: string[];
  permissions: string[];
  redirect_to?: string;
  pasien?: PasienProfile | null;
  paramedic?: Record<string, unknown> | null;
}

export type EmailLoginPayload = {
  email: string;
  password: string;
  role?: "admin" | "dokter" | "pasien";
};

export type PasienLoginPayload = {
  username?: string;
  identifier?: string;
  password?: string;
  no_rm_atau_nik?: string;
  tanggal_lahir?: string;
};

export type PasienRegisterPayload = {
  nama_lengkap: string;
  nik: string;
  username?: string;
  tanggal_lahir: string;
  jenis_kelamin: "L" | "P";
  no_hp: string;
  alamat?: string;
  golongan_darah?: string;
  riwayat_alergi?: string;
};

const ADMIN_STAFF_ROLES = [
  "super admin",
  "admin",
  "editor",
  "power user",
  "igd",
  "icu",
  "users",
];

/* ============================================================================
 * API ENDPOINTS
 * ============================================================================ */

const API = {
  loginUsers: "/api/login",
  loginToken: "/api/login-token",
  logoutUsers: "/api/logout",
  me: "/api/me",
  mePermissions: "/api/me/permissions",
  forgotSendOtp: "/api/forgot-password/send-otp",
  forgotVerifyOtp: "/api/forgot-password/verify-otp",
  forgotReset: "/api/forgot-password/reset",
  loginPasien: "/api/pasien/login",
  registerPasien: "/api/pasien/register",
  users: "/api/users",
  roles: "/api/roles",
  permissions: "/api/permissions",
  rolePermission: "/api/role-permission",
  userRole: "/api/user-role",
  userPermission: "/api/user-permission",
};

/* ============================================================================
 * INTERNAL HELPERS & NORMALIZERS
 * ============================================================================ */

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function normalizeRoleObjects(
  rawRoles: unknown
): { id_role: number; role_name: string }[] {
  if (!Array.isArray(rawRoles)) return [];
  return rawRoles
    .map((item, idx) => {
      if (typeof item === "string") {
        return { id_role: idx + 1, role_name: item };
      }
      if (isRecord(item)) {
        const roleName =
          typeof item.role_name === "string"
            ? item.role_name
            : typeof item.name === "string"
            ? item.name
            : "";
        if (!roleName) return null;
        return {
          id_role: Number(item.id_role ?? item.id ?? idx + 1),
          role_name: roleName,
        };
      }
      return null;
    })
    .filter((r): r is { id_role: number; role_name: string } => r !== null);
}

function normalizePermissionObjects(
  rawPermissions: unknown
): { id_permission: number; permission_name: string }[] {
  if (!Array.isArray(rawPermissions)) return [];
  return rawPermissions
    .map((item, idx) => {
      if (typeof item === "string") {
        return { id_permission: idx + 1, permission_name: item };
      }
      if (isRecord(item)) {
        const permName =
          typeof item.permission_name === "string"
            ? item.permission_name
            : typeof item.name === "string"
            ? item.name
            : "";
        if (!permName) return null;
        return {
          id_permission: Number(item.id_permission ?? item.id ?? idx + 1),
          permission_name: permName,
        };
      }
      return null;
    })
    .filter(
      (p): p is { id_permission: number; permission_name: string } => p !== null
    );
}

function normalizeUser(raw: unknown): AuthUser {
  const item = isRecord(raw) ? raw : {};
  const roles = normalizeRoleObjects(item.roles);
  const permissions = normalizePermissionObjects(item.permissions);

  return {
    id: Number(item.id ?? 0),
    npk: typeof item.npk === "string" ? item.npk : null,
    name:
      typeof item.name === "string"
        ? item.name
        : typeof item.nama_lengkap === "string"
        ? item.nama_lengkap
        : "",
    username:
      typeof item.username === "string"
        ? item.username
        : typeof item.email === "string"
        ? item.email
        : "",
    email: typeof item.email === "string" ? item.email : undefined,
    no_hp: typeof item.no_hp === "string" ? item.no_hp : null,
    status: item.status === "inactive" ? "inactive" : "active",
    roles,
    permissions,
    dokter: isRecord(item.dokter) ? item.dokter : null,
    pasien: isRecord(item.pasien)
      ? (item.pasien as unknown as PasienProfile)
      : null,
  };
}

function buildLoginResponse(raw: unknown): LoginResponse {
  const json = isRecord(raw) ? raw : {};
  const nestedData = isRecord(json.data) ? json.data : {};

  const token =
    (typeof json.token === "string" && json.token) ||
    (typeof json.access_token === "string" && json.access_token) ||
    (typeof nestedData.token === "string" && nestedData.token) ||
    "";

  const rawUser = json.user ?? nestedData.user ?? json.pasien ?? nestedData;
  if (!token || !isRecord(rawUser)) {
    throw new Error("Token atau data pengguna tidak valid dari server.");
  }

  const normalizedUser = normalizeUser(rawUser);

  const userRoleNames = normalizedUser.roles.map((r) => r.role_name);
  const topLevelRoleNames = normalizeRoleObjects(json.roles).map(
    (r) => r.role_name
  );
  const roleNames: string[] =
    userRoleNames.length > 0 ? userRoleNames : topLevelRoleNames;

  if (normalizedUser.roles.length === 0 && roleNames.length > 0) {
    normalizedUser.roles = normalizeRoleObjects(roleNames);
  }

  const userPermNames = normalizedUser.permissions.map((p) => p.permission_name);
  const topLevelPermNames = normalizePermissionObjects(json.permissions).map(
    (p) => p.permission_name
  );
  const permissionNames: string[] =
    userPermNames.length > 0 ? userPermNames : topLevelPermNames;

  if (normalizedUser.permissions.length === 0 && permissionNames.length > 0) {
    normalizedUser.permissions = normalizePermissionObjects(permissionNames);
  }

  const pasien = isRecord(json.pasien)
    ? (json.pasien as unknown as PasienProfile)
    : normalizedUser.pasien ?? null;

  const paramedic = isRecord(json.paramedic)
    ? json.paramedic
    : normalizedUser.dokter ?? null;

  const resolved = resolveRedirectByRoles(roleNames);
  const redirectTo =
    typeof json.redirect_to === "string" && json.redirect_to.trim() !== ""
      ? json.redirect_to
      : resolved.redirectPath;

  return {
    success: Boolean(json.success ?? json.status ?? true),
    status: Boolean(json.status ?? json.success ?? true),
    message: typeof json.message === "string" ? json.message : undefined,
    token,
    user: normalizedUser,
    roles: roleNames,
    permissions: permissionNames,
    redirect_to: redirectTo,
    pasien,
    paramedic,
  };
}

/* ============================================================================
 * SESSION, PERMISSIONS & REDIRECT HELPERS
 * ============================================================================ */

export async function getMyPermissions(forceRefresh = false): Promise<string[]> {
  if (!forceRefresh && typeof window !== "undefined") {
    try {
      const cached = localStorage.getItem("permissions");
      if (cached) {
        const parsed: unknown = JSON.parse(cached);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed.filter((item): item is string => typeof item === "string");
        }
      }
    } catch {
      // Lanjut fetch ke server jika cache rusak
    }
  }

  try {
    const res = await fetchAPI<unknown>(API.mePermissions, { timeoutMs: 6000 });
    let perms: string[] = [];

    if (Array.isArray(res)) {
      perms = res.filter((item): item is string => typeof item === "string");
    } else if (isRecord(res)) {
      if (Array.isArray(res.data)) {
        perms = res.data.filter(
          (item): item is string => typeof item === "string"
        );
      } else if (Array.isArray(res.permissions)) {
        perms = res.permissions.filter(
          (item): item is string => typeof item === "string"
        );
      }
    }

    const cleaned = perms.map((p) => p.trim()).filter((p) => p !== "");
    if (typeof window !== "undefined" && cleaned.length > 0) {
      localStorage.setItem("permissions", JSON.stringify(cleaned));
    }
    return cleaned;
  } catch {
    return [];
  }
}

export async function getMe(): Promise<AuthUser> {
  const res = await fetchAPI<unknown>(API.me, { timeoutMs: 6000 });
  const rawUser = isRecord(res) && res.user ? res.user : res;
  return normalizeUser(rawUser);
}

export function resolveRedirectByRoles(roles: string[]): {
  portal: "admin" | "dokter" | "pasien" | "unknown";
  redirectPath: string;
} {
  const normalized = roles.map((r) => r.trim().toLowerCase());

  if (normalized.some((r) => ADMIN_STAFF_ROLES.includes(r))) {
    return { portal: "admin", redirectPath: "/admin" };
  }
  if (normalized.includes("dokter")) {
    return { portal: "dokter", redirectPath: "/dokter/dashboard" };
  }
  if (normalized.includes("pasien")) {
    return { portal: "pasien", redirectPath: "/pasien" };
  }
  return { portal: "unknown", redirectPath: "/login" };
}

export function persistAuthSession(data: LoginResponse): void {
  if (typeof window === "undefined") return;

  const roles = Array.isArray(data.roles) ? data.roles : [];
  const permissions = Array.isArray(data.permissions) ? data.permissions : [];

  localStorage.setItem("token", data.token);
  localStorage.setItem("user", JSON.stringify(data.user));
  localStorage.setItem("roles", JSON.stringify(roles));
  localStorage.setItem("permissions", JSON.stringify(permissions));

  if (data.pasien) {
    localStorage.setItem("pasien", JSON.stringify(data.pasien));
    localStorage.setItem("pasien_user", JSON.stringify(data.user));
  } else {
    localStorage.removeItem("pasien");
    localStorage.removeItem("pasien_user");
  }

  if (data.paramedic) {
    localStorage.setItem("paramedic", JSON.stringify(data.paramedic));
  } else {
    localStorage.removeItem("paramedic");
  }

  const maxAge = 60 * 60 * 8;
  document.cookie = `token=${encodeURIComponent(data.token)}; path=/; max-age=${maxAge}; SameSite=Lax`;
  document.cookie = `auth_token=${encodeURIComponent(data.token)}; path=/; max-age=${maxAge}; SameSite=Lax`;
  document.cookie = `user=${encodeURIComponent(JSON.stringify(data.user))}; path=/; max-age=${maxAge}; SameSite=Lax`;
  document.cookie = `user_roles=${encodeURIComponent(JSON.stringify(roles))}; path=/; max-age=${maxAge}; SameSite=Lax`;

  window.dispatchEvent(new Event("auth-change"));
}

export function clearAuthSession(): void {
  if (typeof window === "undefined") return;

  localStorage.removeItem("token");
  localStorage.removeItem("user");
  localStorage.removeItem("roles");
  localStorage.removeItem("permissions");
  localStorage.removeItem("pasien");
  localStorage.removeItem("pasien_user");
  localStorage.removeItem("paramedic");

  document.cookie = "token=; path=/; max-age=0; SameSite=Lax";
  document.cookie = "auth_token=; path=/; max-age=0; SameSite=Lax";
  document.cookie = "user=; path=/; max-age=0; SameSite=Lax";
  document.cookie = "user_roles=; path=/; max-age=0; SameSite=Lax";

  window.dispatchEvent(new Event("auth-change"));
}

/* ============================================================================
 * AUTHENTICATION (ADMIN, DOKTER & PASIEN)
 * ============================================================================ */

export async function loginUser(
  credentials:
    | { username: string; password: string }
    | EmailLoginPayload
    | (LoginRequest & { email?: string })
): Promise<LoginResponse> {
  const raw = credentials as Record<string, unknown>;
  const username =
    typeof raw.username === "string" && raw.username.trim() !== ""
      ? raw.username.trim()
      : typeof raw.email === "string"
      ? raw.email.trim()
      : "";

  const res = await fetchAPI<unknown>(API.loginUsers, {
    method: "POST",
    skipAuth: true,
    timeoutMs: 8000,
    body: {
      username,
      password: credentials.password,
      ...(typeof raw.role === "string" ? { role: raw.role } : {}),
    },
  });

  const session = buildLoginResponse(res);
  persistAuthSession(session);
  return session;
}

export async function loginWithToken(
  accessToken: string
): Promise<LoginResponse> {
  const res = await fetchAPI<unknown>(API.loginToken, {
    method: "POST",
    skipAuth: true,
    timeoutMs: 8000,
    body: {
      accessToken,
      access_token: accessToken,
    },
  });

  const session = buildLoginResponse(res);
  persistAuthSession(session);
  return session;
}

export async function sendForgotPasswordOtp(payload: {
  username?: string;
  no_hp?: string;
}) {
  return fetchAPI<{
    success: boolean;
    message: string;
    username: string;
    masked_phone?: string;
    otp_debug?: string;
  }>(API.forgotSendOtp, {
    method: "POST",
    skipAuth: true,
    timeoutMs: 8000,
    body: payload,
  });
}

export async function resetPasswordWithOtp(payload: {
  username: string;
  otp: string;
  password: string;
  password_confirmation: string;
}) {
  return fetchAPI<{
    success: boolean;
    message: string;
  }>(API.forgotReset, {
    method: "POST",
    skipAuth: true,
    timeoutMs: 8000,
    body: payload,
  });
}

export async function loginPasien(
  payload: PasienLoginPayload
): Promise<LoginResponse> {
  const identifier = (
    payload.username ??
    payload.identifier ??
    payload.no_rm_atau_nik ??
    ""
  ).trim();
  const password = (payload.password ?? payload.tanggal_lahir ?? "").trim();

  const res = await fetchAPI<unknown>(API.loginPasien, {
    method: "POST",
    skipAuth: true,
    timeoutMs: 8000,
    body: {
      username: identifier,
      identifier,
      password,
      ...(payload.tanggal_lahir ? { tanggal_lahir: payload.tanggal_lahir } : {}),
    },
  });

  const session = buildLoginResponse(res);
  persistAuthSession(session);
  return session;
}

export async function registerPasien(
  payload: PasienRegisterPayload
): Promise<LoginResponse> {
  const res = await fetchAPI<unknown>(API.registerPasien, {
    method: "POST",
    skipAuth: true,
    timeoutMs: 8000,
    body: payload,
  });

  const session = buildLoginResponse(res);
  persistAuthSession(session);
  return session;
}

export async function logoutUser(redirectTo = "/login"): Promise<void> {
  try {
    await fetchAPI<ApiResponse<null>>(API.logoutUsers, {
      method: "POST",
      timeoutMs: 3005,
    });
  } catch {
    // Tetap bersihkan sesi lokal meskipun token sudah kedaluwarsa
  } finally {
    clearAuthSession();
    if (typeof window !== "undefined") {
      localStorage.setItem("forced_logout_broadcast", String(Date.now()));
      localStorage.removeItem("forced_logout_broadcast");
      if (redirectTo) {
        window.location.replace(redirectTo);
      }
    }
  }
}

/* ============================================================================
 * USERS, ROLES & PERMISSIONS CRUD
 * ============================================================================ */

export async function getUsers() {
  const res = await fetchAPI<ApiResponse<unknown[]>>(API.users);
  const list = Array.isArray(res?.data) ? res.data : [];
  return {
    ...res,
    data: list.map(normalizeUser),
  };
}

export async function createUser(data: CreateUserPayload) {
  return fetchAPI<ApiResponse<User>>(API.users, {
    method: "POST",
    body: data,
  });
}

export async function updateUser(id: number, data: Partial<CreateUserPayload>) {
  return fetchAPI<ApiResponse<User>>(`${API.users}/${id}`, {
    method: "PUT",
    body: data,
  });
}

export async function deleteUser(id: number) {
  return fetchAPI<ApiResponse<null>>(`${API.users}/${id}`, {
    method: "DELETE",
  });
}

export function getStatusLabel(status: "active" | "inactive") {
  return status === "active" ? "Active" : "Inactive";
}

export function getStatusColor(status: "active" | "inactive") {
  return status === "active" ? "text-green-600" : "text-red-500";
}

export const statusOptions = [
  { value: "active", label: "Aktif" },
  { value: "inactive", label: "Nonaktif" },
];

export async function getRoles() {
  const res = await fetchAPI<ApiResponse<Role[]>>(API.roles);
  return {
    ...res,
    data: res?.data ?? [],
  };
}

export async function postRoles(data: { role_name: string }) {
  return fetchAPI<ApiResponse<Role>>(API.roles, {
    method: "POST",
    body: data,
  });
}

export async function putRoles(id: number, data: Partial<Role>) {
  return fetchAPI<ApiResponse<Role>>(`${API.roles}/${id}`, {
    method: "PUT",
    body: data,
  });
}

export async function deleteRoles(id: number) {
  return fetchAPI<ApiResponse<null>>(`${API.roles}/${id}`, {
    method: "DELETE",
  });
}

export async function getPermissions() {
  return fetchAPI<ApiResponse<Permission[]>>(API.permissions);
}

export async function createPermission(data: {
  permission_name: string;
  route: string;
}) {
  return fetchAPI(API.permissions, {
    method: "POST",
    body: data,
  });
}

export async function updatePermission(
  id: number,
  data: { permission_name: string; route: string }
) {
  return fetchAPI(`${API.permissions}/${id}`, {
    method: "PUT",
    body: data,
  });
}

export async function deletePermission(id: number) {
  return fetchAPI<ApiResponse<null>>(`${API.permissions}/${id}`, {
    method: "DELETE",
  });
}

export async function getRolePermission(role_id: number) {
  return fetchAPI<ApiResponse<unknown[]>>(`${API.rolePermission}/${role_id}`);
}

export async function updateRolePermission(
  role_id: number,
  permissions: number[]
) {
  return fetchAPI<ApiResponse<null>>(`${API.rolePermission}/${role_id}`, {
    method: "POST",
    body: { permissions },
  });
}

export async function getUserRole(user_id: number) {
  return fetchAPI<ApiResponse<UserRole[]>>(`${API.userRole}/${user_id}`);
}

export async function updateUserRole(user_id: number, roles: number[]) {
  return fetchAPI<ApiResponse<UserRole[]>>(`${API.userRole}/${user_id}`, {
    method: "POST",
    body: { roles },
  });
}

export async function getUserPermission(user_id: number) {
  return fetchAPI<ApiResponse<UserPermission[]>>(
    `${API.userPermission}/${user_id}`
  );
}

export async function updateUserPermission(
  user_id: number,
  permissions: number[]
) {
  return fetchAPI<ApiResponse<UserPermission[]>>(
    `${API.userPermission}/${user_id}`,
    {
      method: "POST",
      body: { permissions },
    }
  );
}