import dayjs from "dayjs"
import { number } from "framer-motion"

// ======================
// 📌 GENERIC
// ======================
export interface ApiResponse<T = unknown> {
  success?: boolean;
  status?: boolean;
  message?: string;
  data?: T;
  errors?: Record<string, string[]>;
}

export interface Role {
  id_role: number;
  role_name: string;
  description?: string | null;
}

export interface Permission {
  id_permission: number;
  permission_name: string;
  description?: string | null;
  route?: string;
}

export interface User {
  id: number;
  npk?: string | null;
  name: string;
  username: string;
  email?: string | null;
  no_hp?: string | null;
  status: "active" | "inactive" | string;
  roles?: Role[];
  permissions?: Permission[];
  created_at?: string;
  updated_at?: string;
}

export interface KategoriPosisi {
  id: number;
  nama_kategori: string;
  urutan?: number;
}

export interface Posisi {
  id_posisi: number;
  nama_posisi: string;
  kode_poli?: string | null;
  jam_operasional?: string | null;
  kuota_harian?: number | null;
  status_poli?: "Buka" | "Tutup" | string | null;
  kategori_id?: number | null;
  nama_kategori?: string | null;
  urutan?: number;
  is_deleted?: number;
}

export interface Paramedic {
  id_paramedic: number;
  user_id?: number | null;
  npk?: string | null;
  nama_paramedic: string;
  jenis_paramedic?: string | null;
  spesialisasi?: string | null;
  no_str?: string | null;
  no_sip?: string | null;
  no_hp?: string | null;
  email?: string | null;
  is_deleted?: number;
}

export interface BagianParamedic {
  id_bagian_paramedic: number;
  id_paramedic: number;
  id_posisi: number;
  nama_paramedic?: string;
  nama_posisi?: string;
  kode_poli?: string | null;
  is_deleted?: number;
}

export interface Jadwal {
  id: number;
  tanggal: string;
  id_bagian_paramedic: number;
  peran: string;
  tipe_jaga: string;
  kuota_pasien?: number;
  jam_mulai?: string | null;
  jam_selesai?: string | null;
  keterangan?: string | null;
  id_paramedic?: number;
  nama_paramedic?: string;
  npk?: string | null;
  spesialisasi?: string | null;
  id_posisi?: number;
  nama_posisi?: string;
  kode_poli?: string | null;
  jam_operasional?: string | null;
  status_poli?: string | null;
  kategori_id?: number | null;
  nama_kategori?: string | null;
  kuota_terisi?: number;
  is_deleted?: number;
}

export interface PenanggungJawab {
  id_pj?: number;
  id?: number;
  tanggal: string;
  nama_pj?: string;
  nama_paramedic?: string;
  jabatan?: string;
  no_hp?: string;
  keterangan?: string | null;
  is_deleted?: number;
}

export interface MoD {
  id?: number;
  tanggal?: string;
  nama?: string;
  nama_paramedic?: string;
  jabatan?: string;
  no_hp?: string;
  shift?: string;
  keterangan?: string;
}

export interface JadwalBroadcastPayload {
  type:
    | "create"
    | "update"
    | "delete"
    | "restore"
    | "permanent_delete"
    | "refresh_all"
    | string;
  entity?: "jadwal" | "posisi" | "penanggung_jawab" | string;
  data?: unknown;
}

export interface PasienProfile {
  id_pasien: number;
  user_id: number;
  no_rm: string;
  nik?: string | null;
  nama_lengkap: string;
  tanggal_lahir: string;
  jenis_kelamin?: "L" | "P" | null;
  no_hp?: string | null;
  alamat?: string | null;
  golongan_darah?: string | null;
  riwayat_alergi?: string | null;
  user?: {
    id: number;
    username: string;
    name: string;
    status: string;
  };
}

export type CalendarGridProps = {
  currentDate: dayjs.Dayjs
  jadwalMap: Record<string, string[]>
  loading?: boolean
}

// 🔥 Untuk UI (flatten) - Digunakan di hook Calendar/List agar mudah dibaca
export type JadwalItem = {
  id: number
  tanggal: string
  nama_paramedic: string
  nama_posisi: string
  peran?: string
  tipe_jaga?: string
}

// 🔥 Untuk calendar/grouping tampilan display publik
export type JadwalDisplay = {
  tanggal: string
  data: {
    posisi: string
    paramedic: string[]
  }[]
}

// 🔥 Response backend khusus calendar / display
export type JadwalResponse = {
  success: boolean
  data: JadwalDisplay[]
}

// ======================
// 📌 AUTH & RBAC
// ======================

// 🔥 LOGIN REQUEST
export type LoginRequest = {
  username: string
  password: string
}

// 🔥 CREATE USER PAYLOAD
export type CreateUserPayload = {
  name: string
  username: string
  password: string
  status: "active" | "inactive"
  roles: number[]
  npk?: string | null
}

// 🔥 USER ROLE
export type UserRole = {
  id: number
  user_id: number
  username: string
  id_role: number
  role_name: string
}

// 🔥 USER PERMISSION
export type UserPermission = {
  id: number
  user_id: number
  username: string
  id_permission: number
  permission_name: string
}

// 🔥 LOGIN RESPONSE (REALISTIC)
export type LoginResponse = {
  id: number
  name: string
  username: string
  roles: {
    id_role: number
    role_name: string
  }[]
}

//
// ======================
// 📌 PENANGGUNG JAWAB
// ======================
//


type PJView = {
  perawat_penanggung_jawab: string
  kepala_jaga: string
  ponek: string
}



export type CreatePJPayload = {
  tanggal: string
  id_perawat?: number | null
  id_kepala_jaga?: number | null
  id_ponek?: number | null
}

export type UpdatePJPayload = CreatePJPayload

export type PJMap = Record<
  string,
  {
    perawat: string | null
    kepala_jaga: string | null
    ponek: string | null
  }
>

export type posisiPayload = {
  nama_posisi: string
  kategori_id?: number | null
  urutan?: number
}

export type Kategori = {
  id: number
  nama_kategori: string
  urutan: number

  created_by?: string | null
  created_at?: string | null
  updated_by?: string | null
  updated_at?: string | null
  deleted_by?: string | null
  deleted_at?: string | null

}
