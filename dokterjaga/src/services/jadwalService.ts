import { fetchAPI } from "./api";

/* ============================================================================
 * TYPES & INTERFACES (Sesuai Skema Database dokter_jaga & Backend API)
 * ============================================================================ */

export type PeranJadwal = "-" | "Utama" | "Backup 1" | "Backup 2" | "Backup 3";
export type TipeJaga = "-" | "Oncall" | "Onsite Pagi" | "Onsite Malam";
export type StatusPoli = "Buka" | "Tutup";
export type StatusAntrian = "Menunggu" | "Dipanggil" | "Selesai" | "Batal";

export interface ApiMutationResponse<T = unknown> {
  success?: boolean;
  status?: boolean;
  message?: string;
  data?: T;
  errors?: Record<string, string[]>;
  copied_count?: number;
  skipped_count?: number;
  [key: string]: unknown;
}

/**
 * Mendukung akses langsung sebagai Array (list.map) sekaligus objek ApiResponse (res.data)
 */
export type DualListResponse<T> = T[] & {
  success: boolean;
  status: boolean;
  data: T[];
};

export type ReorderPosisiPayload =
  | { order: number[] }
  | { items: Array<{ id_posisi: number; urutan: number; kategori_id?: number | null }> }
  | Array<{ id?: number; id_posisi: number; urutan: number; kategori_id?: number | null }>
  | Record<string, unknown>;

export interface MoDShiftInfo {
  id?: number;
  nama: string;
  no_hp?: string;
  jabatan?: string;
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
  pagi?: MoDShiftInfo | string | null;
  sore?: MoDShiftInfo | string | null;
  malam?: MoDShiftInfo | string | null;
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

export interface JadwalItem {
  id: number;
  tanggal: string;
  id_bagian_paramedic: number;
  peran: PeranJadwal;
  tipe_jaga: TipeJaga | null;
  kuota_pasien: number;
  kuota_terisi: number;
  sisa_kuota: number;
  jam_mulai: string;
  jam_selesai: string;
  keterangan: string | null;
  is_deleted: number;
  created_by?: number | string | null;
  created_at?: string | null;
  updated_at?: string | null;
  deleted_at?: string | null;
  creator_name?: string | null;
  paramedic_id: number;
  paramedic_nama: string;
  paramedic_npk?: string | null;
  paramedic_jenis_paramedic?: string | null;
  posisi_id: number;
  posisi_nama: string;
  posisi_kode_poli?: string | null;
  posisi_jam_operasional?: string | null;
  posisi_status_poli?: StatusPoli | null;
  paramedic?: {
    id_paramedic: number;
    nama_paramedic: string;
    npk?: string | null;
    jenis_paramedic?: string | null;
  };
  posisi?: {
    id_posisi: number;
    nama_posisi: string;
    kode_poli?: string | null;
    jam_operasional?: string | null;
    status_poli?: StatusPoli | null;
    kategori_id?: number | null;
    nama_kategori?: string | null;
  };
}

export interface JadwalPayload {
  tanggal: string;
  id_bagian_paramedic: number;
  peran: PeranJadwal;
  tipe_jaga: TipeJaga;
  kuota_pasien?: number;
  jam_mulai?: string;
  jam_selesai?: string;
  keterangan?: string | null;
}

export interface ParamedicItem {
  id_paramedic: number;
  user_id?: number | null;
  nama_paramedic: string;
  npk?: string | null;
  jenis_paramedic?: string | null;
  spesialisasi?: string | null;
  no_str?: string | null;
  no_sip?: string | null;
  no_hp?: string | null;
  email?: string | null;
  is_deleted?: number;
}

export interface PosisiItem {
  id_posisi: number;
  nama_posisi: string;
  kode_poli?: string | null;
  jam_operasional?: string | null;
  kuota_harian?: number;
  status_poli?: StatusPoli;
  kategori_id?: number | null;
  nama_kategori?: string | null;
  urutan?: number | null;
  is_deleted?: number;
}

export interface KategoriPosisiItem {
  id: number;
  nama_kategori: string;
  urutan: number;
  is_deleted?: number;
}

export interface BagianParamedicItem {
  id_bagian_paramedic: number;
  id_paramedic: number;
  id_posisi: number;
  nama_paramedic?: string;
  jenis_paramedic?: string | null;
  nama_posisi?: string;
  kode_poli?: string | null;
  is_deleted?: number;
}

export interface PenanggungJawabItem {
  id?: number;
  id_penanggung_jawab?: number;
  tanggal: string;
  id_perawat?: number | null;
  id_kepala_jaga?: number | null;
  id_ponek?: number | null;
  perawat_id?: number | null;
  kepala_jaga_id?: number | null;
  ponek_id?: number | null;
  perawat?: ParamedicItem | null;
  kepala_jaga?: ParamedicItem | null;
  ponek?: ParamedicItem | null;
  perawat_nama?: string | null;
  kepala_jaga_nama?: string | null;
  ponek_nama?: string | null;
  nama_perawat?: string | null;
  nama_kepala_jaga?: string | null;
  nama_ponek?: string | null;
  is_deleted?: number;
}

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

export interface PendaftaranKonsultasiItem {
  id_pendaftaran: number;
  kode_booking: string;
  nomor_antrian: string;
  urutan_antrian: number;
  id_pasien: number;
  jadwal_id: number;
  tanggal_kunjungan: string;
  keluhan?: string | null;
  status_antrian: StatusAntrian;
  waktu_daftar?: string | null;
  waktu_dipanggil?: string | null;
  waktu_selesai?: string | null;
  jadwal?: JadwalItem;
  pasien?: PasienProfile;
}

export interface DaftarKonsultasiPayload {
  jadwal_id: number;
  tanggal_kunjungan?: string;
  keluhan?: string;
}

/* Re-export Alias Tipe untuk Komponen & Hooks Lama */
export type Jadwal = JadwalItem;
export type Paramedic = ParamedicItem;
export type Posisi = PosisiItem;
export type KategoriPosisi = KategoriPosisiItem;
export type BagianParamedic = BagianParamedicItem;
export type BagianParamedicView = BagianParamedicItem;
export type PenanggungJawab = PenanggungJawabItem;
export type PJ = PenanggungJawabItem;

/* ============================================================================
 * INTERNAL TYPE GUARDS & RESPONSE HELPERS
 * ============================================================================ */

interface RawParamedicNested {
  id_paramedic?: number | string;
  nama_paramedic?: string;
  npk?: string | null;
  jenis_paramedic?: string | null;
}

interface RawPosisiNested {
  id_posisi?: number | string;
  nama_posisi?: string;
  kode_poli?: string | null;
  jam_operasional?: string | null;
  status_poli?: StatusPoli | null;
  kategori_id?: number | string | null;
  nama_kategori?: string | null;
}

interface RawJadwalRecord {
  id?: number | string;
  tanggal?: string;
  id_bagian_paramedic?: number | string;
  peran?: PeranJadwal;
  tipe_jaga?: TipeJaga | null;
  kuota_pasien?: number | string;
  kuota_terisi?: number | string;
  sisa_kuota?: number | string;
  jam_mulai?: string;
  jam_selesai?: string;
  keterangan?: string | null;
  is_deleted?: number | string;
  created_by?: number | string | null;
  created_at?: string | null;
  updated_at?: string | null;
  deleted_at?: string | null;
  creator_name?: string | null;
  paramedic_id?: number | string;
  paramedic_nama?: string;
  paramedic_npk?: string | null;
  paramedic_jenis_paramedic?: string | null;
  posisi_id?: number | string;
  posisi_nama?: string;
  posisi_kode_poli?: string | null;
  posisi_jam_operasional?: string | null;
  posisi_status_poli?: StatusPoli | null;
  kategori_id?: number | string | null;
  nama_kategori?: string | null;
  paramedic?: RawParamedicNested;
  posisi?: RawPosisiNested;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function extractArray<T>(res: unknown): T[] {
  if (Array.isArray(res)) {
    return res as T[];
  }
  if (isRecord(res)) {
    if (Array.isArray(res.data)) {
      return res.data as T[];
    }
    if (isRecord(res.data) && Array.isArray(res.data.data)) {
      return res.data.data as T[];
    }
  }
  return [];
}

function toDualList<T>(items: T[]): DualListResponse<T> {
  return Object.assign(items, {
    success: true,
    status: true,
    data: items,
  });
}

function unwrapData<T>(res: unknown): T {
  if (isRecord(res) && res.data !== undefined) {
    return res.data as T;
  }
  return res as T;
}

function normalizeMutationResponse<T = unknown>(
  res: unknown,
  mapData?: (raw: unknown) => T
): ApiMutationResponse<T> {
  if (!isRecord(res)) {
    return { success: true, status: true };
  }

  const mappedData =
    res.data !== undefined
      ? mapData
        ? mapData(res.data)
        : (res.data as T)
      : undefined;

  return {
    success: true,
    status: true,
    ...res,
    data: mappedData,
  };
}



/* ============================================================================
 * NORMALIZER
 * ============================================================================ */

export function normalizeJadwal(raw: unknown): JadwalItem {
  const item: RawJadwalRecord = isRecord(raw) ? (raw as RawJadwalRecord) : {};

  const paramedicId = Number(item.paramedic_id ?? item.paramedic?.id_paramedic ?? 0);
  const paramedicNama = item.paramedic_nama ?? item.paramedic?.nama_paramedic ?? "-";
  const paramedicNpk = item.paramedic_npk ?? item.paramedic?.npk ?? null;
  const paramedicJenis =
    item.paramedic_jenis_paramedic ?? item.paramedic?.jenis_paramedic ?? null;

  const posisiId = Number(item.posisi_id ?? item.posisi?.id_posisi ?? 0);
  const posisiNama = item.posisi_nama ?? item.posisi?.nama_posisi ?? "-";
  const posisiKodePoli = item.posisi_kode_poli ?? item.posisi?.kode_poli ?? null;
  const posisiJamOperasional =
    item.posisi_jam_operasional ?? item.posisi?.jam_operasional ?? null;
  const posisiStatus = item.posisi_status_poli ?? item.posisi?.status_poli ?? "Buka";

  const kuotaPasien = Number(item.kuota_pasien ?? 20);
  const kuotaTerisi = Number(item.kuota_terisi ?? 0);
  const sisaKuota =
    item.sisa_kuota !== undefined
      ? Number(item.sisa_kuota)
      : Math.max(0, kuotaPasien - kuotaTerisi);

  const rawKategoriId = item.posisi?.kategori_id ?? item.kategori_id ?? null;

  return {
    id: Number(item.id ?? 0),
    tanggal: item.tanggal ?? "",
    id_bagian_paramedic: Number(item.id_bagian_paramedic ?? 0),
    peran: (item.peran ?? "Utama") as PeranJadwal,
    tipe_jaga: (item.tipe_jaga ?? "Oncall") as TipeJaga,
    kuota_pasien: kuotaPasien,
    kuota_terisi: kuotaTerisi,
    sisa_kuota: sisaKuota,
    jam_mulai: item.jam_mulai ?? "08:00:00",
    jam_selesai: item.jam_selesai ?? "14:00:00",
    keterangan: item.keterangan ?? null,
    is_deleted: Number(item.is_deleted ?? 0),
    created_by: item.created_by ?? null,
    created_at: item.created_at ?? null,
    updated_at: item.updated_at ?? null,
    deleted_at: item.deleted_at ?? null,
    creator_name: item.creator_name ?? null,
    paramedic_id: paramedicId,
    paramedic_nama: paramedicNama,
    paramedic_npk: paramedicNpk,
    paramedic_jenis_paramedic: paramedicJenis,
    posisi_id: posisiId,
    posisi_nama: posisiNama,
    posisi_kode_poli: posisiKodePoli,
    posisi_jam_operasional: posisiJamOperasional,
    posisi_status_poli: posisiStatus,
    paramedic: {
      id_paramedic: paramedicId,
      nama_paramedic: paramedicNama,
      npk: paramedicNpk,
      jenis_paramedic: paramedicJenis,
    },
    posisi: {
      id_posisi: posisiId,
      nama_posisi: posisiNama,
      kode_poli: posisiKodePoli,
      jam_operasional: posisiJamOperasional,
      status_poli: posisiStatus,
      kategori_id: rawKategoriId !== null ? Number(rawKategoriId) : null,
      nama_kategori: item.posisi?.nama_kategori ?? item.nama_kategori ?? null,
    },
  };
}

async function fetchPJEndpoint<T>(
  primaryPath: string,
  fallbackPath: string,
  options?: Parameters<typeof fetchAPI>[1]
): Promise<T> {
  try {
    return await fetchAPI<T>(primaryPath, options);
  } catch (err: unknown) {
    const status =
      typeof err === "object" && err !== null && "status" in err
        ? Number((err as { status?: number }).status)
        : 0;
    const msg = err instanceof Error ? err.message.toLowerCase() : "";

    if (status === 404 || msg.includes("could not be found")) {
      return await fetchAPI<T>(fallbackPath, options);
    }
    throw err;
  }
}

/* ============================================================================
 * 1. JADWAL (Admin & Public Display & MoD)
 * ============================================================================ */

export async function getJadwal(params?: {
  start_date?: string;
  end_date?: string;
  tanggal?: string;
  posisi_id?: number;
  paramedic_id?: number;
  search?: string;
  show_deleted?: boolean;
}): Promise<DualListResponse<JadwalItem>> {
  const query = new URLSearchParams();
  if (params?.start_date) query.set("start_date", params.start_date);
  if (params?.end_date) query.set("end_date", params.end_date);
  if (params?.tanggal) query.set("tanggal", params.tanggal);
  if (params?.posisi_id) query.set("posisi_id", String(params.posisi_id));
  if (params?.paramedic_id) query.set("paramedic_id", String(params.paramedic_id));
  if (params?.search) query.set("search", params.search);
  if (params?.show_deleted) query.set("show_deleted", "1");

  const qs = query.toString();
  const res: unknown = await fetchAPI(`/api/jadwal${qs ? `?${qs}` : ""}`);
  return toDualList(extractArray<unknown>(res).map(normalizeJadwal));
}

export async function getJadwalDisplay(params?: {
  start_date?: string;
  end_date?: string;
  tanggal?: string;
}): Promise<DualListResponse<JadwalItem>> {
  const query = new URLSearchParams();
  if (params?.start_date) query.set("start_date", params.start_date);
  if (params?.end_date) query.set("end_date", params.end_date);
  if (params?.tanggal) query.set("tanggal", params.tanggal);

  const qs = query.toString();
  const res: unknown = await fetchAPI(`/api/jadwalDisplay${qs ? `?${qs}` : ""}`, {
    skipAuth: true,
  });
  return toDualList(extractArray<unknown>(res).map(normalizeJadwal));
}

export async function getJadwalById(
  id: number,
  showDeleted = false
): Promise<JadwalItem> {
  const res: unknown = await fetchAPI(
    `/api/jadwal/${id}${showDeleted ? "?show_deleted=1" : ""}`
  );
  return normalizeJadwal(unwrapData<unknown>(res));
}

export async function createJadwal(
  payload: JadwalPayload
): Promise<ApiMutationResponse<JadwalItem>> {
  const res: unknown = await fetchAPI("/api/jadwal", {
    method: "POST",
    body: payload,
  });
  return normalizeMutationResponse<JadwalItem>(res, normalizeJadwal);
}

export async function updateJadwal(
  id: number,
  payload: JadwalPayload
): Promise<ApiMutationResponse<JadwalItem>> {
  const res: unknown = await fetchAPI(`/api/jadwal/${id}`, {
    method: "PUT",
    body: payload,
  });
  return normalizeMutationResponse<JadwalItem>(res, normalizeJadwal);
}

export async function deleteJadwal(id: number): Promise<ApiMutationResponse> {
  const res: unknown = await fetchAPI(`/api/jadwal/${id}`, {
    method: "DELETE",
  });
  return normalizeMutationResponse(res);
}

export async function getDeletedJadwal(): Promise<DualListResponse<JadwalItem>> {
  const res: unknown = await fetchAPI("/api/jadwal/jadwal-deleted");
  return toDualList(extractArray<unknown>(res).map(normalizeJadwal));
}

export async function restoreJadwal(id: number): Promise<ApiMutationResponse> {
  const res: unknown = await fetchAPI(`/api/jadwal/restore/${id}`, {
    method: "PUT",
  });
  return normalizeMutationResponse(res);
}

export async function permanentDeleteJadwal(
  id: number
): Promise<ApiMutationResponse> {
  const res: unknown = await fetchAPI(`/api/jadwal/${id}/permanent`, {
    method: "DELETE",
  });
  return normalizeMutationResponse(res);
}

export async function copyWeekJadwal(payload: {
  source_start: string;
  source_end: string;
  target_start: string;
  kuota_pasien?: number;
  jam_mulai?: string;
  jam_selesai?: string;
}): Promise<ApiMutationResponse> {
  const res: unknown = await fetchAPI("/api/jadwal/copy-week", {
    method: "POST",
    body: payload,
  });
  return normalizeMutationResponse(res);
}

export async function copyDayJadwal(payload: {
  source_date: string;
  target_date: string;
  kuota_pasien?: number;
  jam_mulai?: string;
  jam_selesai?: string;
}): Promise<ApiMutationResponse> {
  const res: unknown = await fetchAPI("/api/jadwal/copy-day", {
    method: "POST",
    body: payload,
  });
  return normalizeMutationResponse(res);
}

export async function getModJadwal(
  tanggal?: string
): Promise<ApiMutationResponse<MoD[] | MoD | null>> {
  const qs = tanggal ? `?tanggal=${encodeURIComponent(tanggal)}` : "";
  const res: unknown = await fetchAPI(`/api/jadwal/mod${qs}`, {
    skipAuth: true,
  });
  return normalizeMutationResponse<MoD[] | MoD | null>(res);
}

/* ============================================================================
 * 2. PORTAL PASIEN & PENDAFTARAN KONSULTASI
 * ============================================================================ */

export async function getProfilPasien(): Promise<PasienProfile> {
  const res: unknown = await fetchAPI("/api/pasien/profil");
  return unwrapData<PasienProfile>(res);
}

export async function updateProfilPasien(
  payload: Partial<PasienProfile>
): Promise<ApiMutationResponse<PasienProfile>> {
  const res: unknown = await fetchAPI("/api/pasien/profil", {
    method: "PUT",
    body: payload,
  });
  return normalizeMutationResponse<PasienProfile>(res);
}

export async function getJadwalDokterPasien(params?: {
  tanggal?: string;
  posisi_id?: number;
  search?: string;
}): Promise<DualListResponse<JadwalItem>> {
  const query = new URLSearchParams();
  if (params?.tanggal) query.set("tanggal", params.tanggal);
  if (params?.posisi_id) query.set("posisi_id", String(params.posisi_id));
  if (params?.search) query.set("search", params.search);

  const qs = query.toString();
  const res: unknown = await fetchAPI(
    `/api/pasien/jadwal-dokter${qs ? `?${qs}` : ""}`
  );
  return toDualList(extractArray<unknown>(res).map(normalizeJadwal));
}

export async function daftarKonsultasiPasien(
  payload: DaftarKonsultasiPayload
): Promise<ApiMutationResponse<PendaftaranKonsultasiItem>> {
  const res: unknown = await fetchAPI("/api/pasien/daftar-konsultasi", {
    method: "POST",
    body: payload,
  });
  return normalizeMutationResponse<PendaftaranKonsultasiItem>(res);
}

export async function getRiwayatPendaftaranPasien(): Promise<
  DualListResponse<PendaftaranKonsultasiItem>
> {
  const res: unknown = await fetchAPI("/api/pasien/riwayat-pendaftaran");
  return toDualList(extractArray<PendaftaranKonsultasiItem>(res));
}

export async function cetakNomorAntrianPasien(
  idPendaftaran: number
): Promise<ApiMutationResponse> {
  const res: unknown = await fetchAPI(
    `/api/pasien/pendaftaran/${idPendaftaran}/cetak-antrian`
  );
  return normalizeMutationResponse(res);
}

/* ============================================================================
 * 3. PARAMEDIC
 * ============================================================================ */

export async function getParamedic(): Promise<DualListResponse<ParamedicItem>> {
  const res: unknown = await fetchAPI("/api/paramedic");
  return toDualList(extractArray<ParamedicItem>(res));
}

export async function getParamedicDisplay(): Promise<
  DualListResponse<ParamedicItem>
> {
  const res: unknown = await fetchAPI("/api/paramedicDisplay", {
    skipAuth: true,
  });
  return toDualList(extractArray<ParamedicItem>(res));
}

export async function createParamedic(
  payload: Partial<ParamedicItem>
): Promise<ApiMutationResponse<ParamedicItem>> {
  const res: unknown = await fetchAPI("/api/paramedic", {
    method: "POST",
    body: payload,
  });
  return normalizeMutationResponse<ParamedicItem>(res);
}

export async function updateParamedic(
  id: number,
  payload: Partial<ParamedicItem>
): Promise<ApiMutationResponse<ParamedicItem>> {
  const res: unknown = await fetchAPI(`/api/paramedic/${id}`, {
    method: "PUT",
    body: payload,
  });
  return normalizeMutationResponse<ParamedicItem>(res);
}

export async function deleteParamedic(id: number): Promise<ApiMutationResponse> {
  const res: unknown = await fetchAPI(`/api/paramedic/${id}`, {
    method: "DELETE",
  });
  return normalizeMutationResponse(res);
}

export async function getDeletedParamedic(): Promise<
  DualListResponse<ParamedicItem>
> {
  const res: unknown = await fetchAPI("/api/paramedic/paramedic-deleted");
  return toDualList(extractArray<ParamedicItem>(res));
}

export async function restoreParamedic(id: number): Promise<ApiMutationResponse> {
  const res: unknown = await fetchAPI(`/api/paramedic/restore/${id}`, {
    method: "PUT",
  });
  return normalizeMutationResponse(res);
}

export async function permanentDeleteParamedic(
  id: number
): Promise<ApiMutationResponse> {
  const res: unknown = await fetchAPI(`/api/paramedic/${id}/permanent`, {
    method: "DELETE",
  });
  return normalizeMutationResponse(res);
}

/* ============================================================================
 * 4. POSISI & KATEGORI POSISI
 * ============================================================================ */

export async function getPosisi(): Promise<DualListResponse<PosisiItem>> {
  const res: unknown = await fetchAPI("/api/posisi");
  return toDualList(extractArray<PosisiItem>(res));
}

export async function getPosisiDisplay(): Promise<DualListResponse<PosisiItem>> {
  const res: unknown = await fetchAPI("/api/posisiDisplay", {
    skipAuth: true,
  });
  return toDualList(extractArray<PosisiItem>(res));
}

export async function createPosisi(
  payload: Partial<PosisiItem>
): Promise<ApiMutationResponse<PosisiItem>> {
  const res: unknown = await fetchAPI("/api/posisi", {
    method: "POST",
    body: payload,
  });
  return normalizeMutationResponse<PosisiItem>(res);
}

export async function updatePosisi(
  id: number,
  payload: Partial<PosisiItem>
): Promise<ApiMutationResponse<PosisiItem>> {
  const res: unknown = await fetchAPI(`/api/posisi/${id}`, {
    method: "PUT",
    body: payload,
  });
  return normalizeMutationResponse<PosisiItem>(res);
}

export async function deletePosisi(id: number): Promise<ApiMutationResponse> {
  const res: unknown = await fetchAPI(`/api/posisi/${id}`, {
    method: "DELETE",
  });
  return normalizeMutationResponse(res);
}

export async function getDeletedPosisi(): Promise<DualListResponse<PosisiItem>> {
  const res: unknown = await fetchAPI("/api/posisi/posisi-deleted");
  return toDualList(extractArray<PosisiItem>(res));
}

export async function restorePosisi(id: number): Promise<ApiMutationResponse> {
  const res: unknown = await fetchAPI(`/api/posisi/restore/${id}`, {
    method: "PUT",
  });
  return normalizeMutationResponse(res);
}

export async function permanentDeletePosisi(
  id: number
): Promise<ApiMutationResponse> {
  const res: unknown = await fetchAPI(`/api/posisi/${id}/permanent`, {
    method: "DELETE",
  });
  return normalizeMutationResponse(res);
}

export async function reorderPosisi(
  payload: ReorderPosisiPayload
): Promise<ApiMutationResponse> {
  const res: unknown = await fetchAPI("/api/posisi/reorder", {
    method: "POST",
    body: payload,
  });
  return normalizeMutationResponse(res);
}

export async function getKategoriPosisi(): Promise<
  DualListResponse<KategoriPosisiItem>
> {
  const res: unknown = await fetchAPI("/api/kategori-posisi");
  return toDualList(extractArray<KategoriPosisiItem>(res));
}

export async function createKategoriPosisi(
  payload: Partial<KategoriPosisiItem>
): Promise<ApiMutationResponse<KategoriPosisiItem>> {
  const res: unknown = await fetchAPI("/api/kategori-posisi", {
    method: "POST",
    body: payload,
  });
  return normalizeMutationResponse<KategoriPosisiItem>(res);
}

export async function updateKategoriPosisi(
  id: number,
  payload: Partial<KategoriPosisiItem>
): Promise<ApiMutationResponse<KategoriPosisiItem>> {
  const res: unknown = await fetchAPI(`/api/kategori-posisi/${id}`, {
    method: "PUT",
    body: payload,
  });
  return normalizeMutationResponse<KategoriPosisiItem>(res);
}

export async function deleteKategoriPosisi(
  id: number
): Promise<ApiMutationResponse> {
  const res: unknown = await fetchAPI(`/api/kategori-posisi/${id}`, {
    method: "DELETE",
  });
  return normalizeMutationResponse(res);
}

export async function getDeletedKategoriPosisi(): Promise<
  DualListResponse<KategoriPosisiItem>
> {
  const res: unknown = await fetchAPI(
    "/api/kategori-posisi/kategori-posisi-deleted"
  );
  return toDualList(extractArray<KategoriPosisiItem>(res));
}

export async function restoreKategoriPosisi(
  id: number
): Promise<ApiMutationResponse> {
  const res: unknown = await fetchAPI(`/api/kategori-posisi/restore/${id}`, {
    method: "PUT",
  });
  return normalizeMutationResponse(res);
}

export async function permanentDeleteKategoriPosisi(
  id: number
): Promise<ApiMutationResponse> {
  const res: unknown = await fetchAPI(`/api/kategori-posisi/${id}/permanent`, {
    method: "DELETE",
  });
  return normalizeMutationResponse(res);
}

/* ============================================================================
 * 5. BAGIAN PARAMEDIC (Mapping Dokter <-> Posisi/Poli)
 * ============================================================================ */

export async function getBagianParamedic(): Promise<
  DualListResponse<BagianParamedicItem>
> {
  const res: unknown = await fetchAPI("/api/bagian-paramedic");
  return toDualList(extractArray<BagianParamedicItem>(res));
}

export async function getBagianParamedicView(): Promise<
  DualListResponse<BagianParamedicItem>
> {
  const res: unknown = await fetchAPI("/api/bagian-paramedic/view");
  return toDualList(extractArray<BagianParamedicItem>(res));
}

export async function getBagianParamedicDisplay(): Promise<
  DualListResponse<BagianParamedicItem>
> {
  const res: unknown = await fetchAPI("/api/bagian-paramedicDisplay", {
    skipAuth: true,
  });
  return toDualList(extractArray<BagianParamedicItem>(res));
}

export async function createBagianParamedic(payload: {
  id_paramedic: number;
  id_posisi: number;
}): Promise<ApiMutationResponse<BagianParamedicItem>> {
  const res: unknown = await fetchAPI("/api/bagian-paramedic", {
    method: "POST",
    body: payload,
  });
  return normalizeMutationResponse<BagianParamedicItem>(res);
}

export async function updateBagianParamedic(
  id: number,
  payload: { id_paramedic: number; id_posisi: number }
): Promise<ApiMutationResponse<BagianParamedicItem>> {
  const res: unknown = await fetchAPI(`/api/bagian-paramedic/${id}`, {
    method: "PUT",
    body: payload,
  });
  return normalizeMutationResponse<BagianParamedicItem>(res);
}

export async function deleteBagianParamedic(
  id: number
): Promise<ApiMutationResponse> {
  const res: unknown = await fetchAPI(`/api/bagian-paramedic/${id}`, {
    method: "DELETE",
  });
  return normalizeMutationResponse(res);
}

export async function getDeletedBagianParamedic(): Promise<
  DualListResponse<BagianParamedicItem>
> {
  const res: unknown = await fetchAPI(
    "/api/bagian-paramedic/bagian-paramedic-deleted"
  );
  return toDualList(extractArray<BagianParamedicItem>(res));
}

export async function restoreBagianParamedic(
  id: number
): Promise<ApiMutationResponse> {
  const res: unknown = await fetchAPI(`/api/bagian-paramedic/restore/${id}`, {
    method: "PUT",
  });
  return normalizeMutationResponse(res);
}

export async function permanentDeleteBagianParamedic(
  id: number
): Promise<ApiMutationResponse> {
  const res: unknown = await fetchAPI(`/api/bagian-paramedic/${id}/permanent`, {
    method: "DELETE",
  });
  return normalizeMutationResponse(res);
}

/* ============================================================================
 * 6. PENANGGUNG JAWAB (PJ)
 * ============================================================================ */

function normalizePenanggungJawab(raw: Record<string, unknown>): PenanggungJawab {
  const resolvedId = Number(raw.id ?? raw.id_penanggung_jawab ?? 0);
  return {
    ...(raw as unknown as PenanggungJawab),
    id: resolvedId,
    id_penanggung_jawab: Number(raw.id_penanggung_jawab ?? resolvedId),
  };
}

export async function getPenanggungJawab(params?: {
  tanggal?: string;
  search?: string;
  show_deleted?: boolean;
}) {
  const query = new URLSearchParams();
  if (params?.tanggal) query.set("tanggal", params.tanggal);
  if (params?.search) query.set("search", params.search);
  if (params?.show_deleted) query.set("show_deleted", "1");
  const qs = query.toString() ? `?${query.toString()}` : "";

  const res = await fetchPJEndpoint<
    | { success?: boolean; status?: boolean; data?: Record<string, unknown>[] }
    | Record<string, unknown>[]
  >(`/api/pj${qs}`, `/api/penanggung_jawab${qs}`);

  const list = Array.isArray(res)
    ? res
    : Array.isArray(res?.data)
      ? res.data
      : [];

  const normalized = list.map(normalizePenanggungJawab);

  return {
    success: true,
    status: true,
    total: normalized.length,
    data: normalized,
  };
}

export async function getPenanggungJawabById(id: number) {
  const res = await fetchPJEndpoint<{
    success?: boolean;
    status?: boolean;
    data?: Record<string, unknown>;
  }>(`/api/pj/${id}`, `/api/penanggung_jawab/${id}`);

  return {
    success: true,
    status: true,
    data: res?.data ? normalizePenanggungJawab(res.data) : null,
  };
}

export async function getPenanggungJawabDisplay(
  tanggal?: string
): Promise<DualListResponse<PenanggungJawabItem>> {
  const qs = tanggal ? `?tanggal=${encodeURIComponent(tanggal)}` : "";
  const res: unknown = await fetchAPI(`/api/penanggung-jawabDisplay${qs}`, {
    skipAuth: true,
  });
  return toDualList(extractArray<PenanggungJawabItem>(res));
}

export async function getPenanggungJawabCalendar(params?: {
  start_date?: string;
  end_date?: string;
}): Promise<ApiMutationResponse> {
  const query = new URLSearchParams();
  if (params?.start_date) query.set("start_date", params.start_date);
  if (params?.end_date) query.set("end_date", params.end_date);
  const qs = query.toString();
  const res: unknown = await fetchAPI(
    `/api/penanggung-jawabCalendar${qs ? `?${qs}` : ""}`
  );
  return normalizeMutationResponse(res);
}

export async function createPenanggungJawab(payload: Record<string, unknown>) {
  return fetchPJEndpoint<{
    success?: boolean;
    status?: boolean;
    message?: string;
    data?: PenanggungJawab;
  }>(`/api/pj`, `/api/penanggung_jawab`, {
    method: "POST",
    body: payload,
  });
}

export async function updatePenanggungJawab(
  id: number,
  payload: Record<string, unknown>
) {
  return fetchPJEndpoint<{
    success?: boolean;
    status?: boolean;
    message?: string;
    data?: PenanggungJawab;
  }>(`/api/pj/${id}`, `/api/penanggung_jawab/${id}`, {
    method: "PUT",
    body: payload,
  });
}

export async function deletePenanggungJawab(id: number) {
  return fetchPJEndpoint<{
    success?: boolean;
    status?: boolean;
    message?: string;
  }>(`/api/pj/${id}`, `/api/penanggung_jawab/${id}`, {
    method: "DELETE",
  });
}

export async function getPenanggungJawabDeleted() {
  const res = await fetchPJEndpoint<
    | { success?: boolean; status?: boolean; data?: Record<string, unknown>[] }
    | Record<string, unknown>[]
  >(`/api/penanggung_jawab/pj-deleted`, `/api/penanggung_jawab/penanggung-jawab-deleted`);

  const list = Array.isArray(res)
    ? res
    : Array.isArray(res?.data)
      ? res.data
      : [];

  const normalized = list.map(normalizePenanggungJawab);

  return {
    success: true,
    status: true,
    total: normalized.length,
    data: normalized,
  };
}

export async function restorePenanggungJawab(id: number) {
  return fetchPJEndpoint<{
    success?: boolean;
    status?: boolean;
    message?: string;
  }>(`/api/pj/restore/${id}`, `/api/penanggung_jawab/restore/${id}`, {
    method: "POST",
  });
}

export async function permanentDeletePenanggungJawab(id: number) {
  return fetchPJEndpoint<{
    success?: boolean;
    status?: boolean;
    message?: string;
  }>(`/api/pj/${id}/force`, `/api/penanggung_jawab/${id}/permanent`, {
    method: "DELETE",
  });
}

/* ============================================================================
 * 7. COMPATIBILITY ALIASES (Untuk Seluruh Komponen, Hooks, & Halaman Admin)
 * ============================================================================ */

// Penanggung Jawab (PJ)
export const getPJ = getPenanggungJawab;
export const getPJAdmin = getPenanggungJawab;
export const getPJById = getPenanggungJawabById;
export const getPJDisplay = getPenanggungJawabDisplay;
export const getPJCalendar = getPenanggungJawabCalendar;
export const createPJ = createPenanggungJawab;
export const updatePJ = updatePenanggungJawab;
export const deletePJ = deletePenanggungJawab;
export const getDeletedPJ = getPenanggungJawabDeleted;
export const getPJDeleted = getPenanggungJawabDeleted;
export const restorePJ = restorePenanggungJawab;
export const permanentDeletePJ = permanentDeletePenanggungJawab;

// Paramedic
export const getParamedicAdmin = getParamedic;
export const getParamedicDeleted = getDeletedParamedic;

// Posisi (PascalCase & camelCase)
export const getPosisiAdmin = getPosisi;
export const getposisi = getPosisi;
export const getposisiAdmin = getPosisi;
export const getposisiDisplay = getPosisiDisplay;
export const createposisi = createPosisi;
export const updateposisi = updatePosisi;
export const deleteposisi = deletePosisi;
export const getPosisiDeleted = getDeletedPosisi;
export const getDeletedposisi = getDeletedPosisi;
export const getposisiDeleted = getDeletedPosisi;
export const restoreposisi = restorePosisi;
export const permanentDeleteposisi = permanentDeletePosisi;
export const reorderposisi = reorderPosisi;

// Kategori Posisi
export const getKategoriPosisiAdmin = getKategoriPosisi;
export const getkategoriposisi = getKategoriPosisi;

// Bagian Paramedic
export const getBagianParamedicAdmin = getBagianParamedic;
export const getBagianParamedicDeleted = getDeletedBagianParamedic;

// Jadwal & MoD
export const getJadwalAdmin = getJadwal;
export const getJadwalByRange = (start_date: string, end_date: string) =>
  getJadwal({ start_date, end_date });
export const getJadwalDeleted = getDeletedJadwal;
export const copyWeekJadwalCustom = copyWeekJadwal;
export const getMoD = getModJadwal;