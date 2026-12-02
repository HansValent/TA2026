// services/menuService.ts
import { fetchAPI } from "./api"
import type { ApiResponse } from "@/lib/type"

export type MenuItem = {
  id: number
  name: string
  icon?: string
  url?: string
  parent_id: number | null
  permission?: string
  order: number
  children?: MenuItem[]
}

// ✅ Ambil menu untuk sidebar user
export async function getMyMenus(): Promise<MenuItem[]> {
  const res = await fetchAPI<ApiResponse<MenuItem[]>>("/api/me/menus")
  return res.data || []
}

// ✅ Admin CRUD
export async function getMenus(): Promise<MenuItem[]> {
  try {
    const res = await fetchAPI<{ data?: MenuItem[] } | MenuItem[]>(
      "/api/admin/menus",
      { timeoutMs: 6000 }
    );
    if (Array.isArray(res)) return res;
    return Array.isArray(res?.data) ? res.data : [];
  } catch {
    return [];
  }
}

export async function createMenu(data: Partial<MenuItem>) {
  return fetchAPI<ApiResponse<MenuItem>>("/api/admin/menus", {
    method: "POST",
    body: data,
  })
}

export async function updateMenu(id: number, data: Partial<MenuItem>) {
  return fetchAPI<ApiResponse<MenuItem>>(`/api/admin/menus/${id}`, {
    method: "PUT",
    body: data,
  })
}

export async function deleteMenu(id: number) {
  return fetchAPI<ApiResponse<null>>(`/api/admin/menus/${id}`, {
    method: "DELETE",
  })
}