// src/services/pasienService.ts
import { fetchAPI } from "./api";
import type { PasienProfile } from "@/lib/type";

export interface JadwalDokterPasien {
  jadwal_id: number;
  tanggal: string;
  hari?: string;
  peran: string;
  tipe_jaga: string;
  jam_mulai: string | null;
  jam_selesai: string | null;
  kuota_pasien: number;
  terisi: number;
  sisa_kuota: number;
  status_kuota?: "Tersedia" | "Penuh" | string;
  keterangan?: string | null;
  id_paramedic: number;
  npk_dokter?: string | null;
  nama_dokter: string;
  spesialisasi?: string | null;
  id_posisi: number;
  kode_poli?: string | null;
  poliklinik: string;
  jam_operasional?: string | null;
  status_poli?: string | null;
  nama_kategori?: string | null;
}

export interface PoliklinikPublikItem {
  id_posisi: number;
  nama_poliklinik: string;
  kode_poli?: string | null;
  jam_operasional?: string | null;
  kuota_harian?: number | null;
  status_poli?: string | null;
  nama_kategori?: string | null;
  jumlah_dokter: number;
}

export interface RiwayatPendaftaranItem {
  id_pendaftaran: number;
  kode_booking: string;
  nomor_antrian: string;
  urutan_antrian: number;
  id_pasien: number;
  jadwal_id: number;
  tanggal_kunjungan: string;
  keluhan?: string | null;
  status_antrian: "Menunggu" | "Dipanggil" | "Selesai" | "Batal" | string;
  waktu_daftar?: string | null;
  waktu_dipanggil?: string | null;
  waktu_selesai?: string | null;
  jadwal?: {
    id: number;
    tanggal: string;
    tipe_jaga?: string | null;
    jam_mulai?: string | null;
    jam_selesai?: string | null;
    bagian_paramedic?: {
      paramedic?: {
        id_paramedic: number;
        npk?: string | null;
        nama_paramedic: string;
        spesialisasi?: string | null;
      };
      posisi?: {
        id_posisi: number;
        kode_poli?: string | null;
        nama_posisi: string;
        jam_operasional?: string | null;
      };
    };
  };
  konsultasi?: {
    id_konsultasi: number;
    anamnesis_keluhan: string;
    diagnosis: string;
    tindakan_terapi?: string | null;
    resep_obat?: string | null;
    catatan_dokter?: string | null;
  } | null;
}

export interface TiketAntrian {
  rumah_sakit: string;
  id_pendaftaran: number;
  kode_booking: string;
  nomor_antrian: string;
  urutan_antrian: number;
  status_antrian: "Menunggu" | "Dipanggil" | "Selesai" | "Batal" | string;
  sisa_antrean: number;
  peserta_dilayani: string;
  estimasi_dilayani: string;
  tanggal_konsultasi: string;
  hari_konsultasi: string;
  jam_praktik: string;
  poliklinik: {
    id_posisi?: number;
    kode_poli?: string;
    nama_poliklinik: string;
    jam_operasional?: string;
  };
  dokter_konsultasi: {
    id_paramedic?: number;
    npk?: string;
    nama_dokter: string;
    spesialisasi?: string;
  };
  pasien: {
    no_rm: string;
    nik?: string;
    nama_lengkap: string;
    tanggal_lahir?: string;
    jenis_kelamin?: string;
    no_hp?: string;
  };
  keluhan?: string;
  waktu_daftar?: string;
  dicetak_pada?: string;
}

interface CetakAntrianApiResponse {
  success?: boolean;
  status?: boolean;
  message?: string;
  data?: TiketAntrian;
  tiket?: TiketAntrian;
}

// Endpoint Publik HomePageLanding (Tanpa Login)
export async function getPublicPoliklinik() {
  return fetchAPI<{
    success?: boolean;
    status: boolean;
    data: PoliklinikPublikItem[];
  }>("/api/public/poliklinik", {
    skipAuth: true,
  });
}

export async function getPublicJadwalDokter(params?: {
  tanggal?: string;
  start_date?: string;
  end_date?: string;
  id_posisi?: number;
  search?: string;
}) {
  const query = new URLSearchParams();
  if (params?.tanggal) query.set("tanggal", params.tanggal);
  if (params?.start_date) query.set("start_date", params.start_date);
  if (params?.end_date) query.set("end_date", params.end_date);
  if (params?.id_posisi) query.set("id_posisi", String(params.id_posisi));
  if (params?.search) query.set("search", params.search);
  const qs = query.toString() ? `?${query.toString()}` : "";

  return fetchAPI<{
    success?: boolean;
    status: boolean;
    data: JadwalDokterPasien[];
  }>(`/api/public/jadwal-dokter${qs}`, {
    skipAuth: true,
  });
}

// Endpoint Terproteksi Role Pasien
export async function getProfilPasien() {
  return fetchAPI<{
    success?: boolean;
    status: boolean;
    data: PasienProfile;
  }>("/api/pasien/profil");
}

export async function updateProfilPasien(payload: {
  nama_lengkap: string;
  jenis_kelamin?: "L" | "P" | null;
  no_hp?: string;
  alamat?: string;
  golongan_darah?: string;
  riwayat_alergi?: string;
  password_baru?: string;
}) {
  return fetchAPI<{
    success?: boolean;
    status: boolean;
    message: string;
    data: PasienProfile;
  }>("/api/pasien/profil", {
    method: "PUT",
    body: payload,
  });
}

export async function getJadwalDokterPasien(params?: {
  tanggal?: string;
  tanggal_spesifik?: string;
  start_date?: string;
  end_date?: string;
  id_posisi?: number;
  search?: string;
}) {
  const query = new URLSearchParams();
  if (params?.tanggal) query.set("tanggal", params.tanggal);
  if (params?.tanggal_spesifik) {
    query.set("tanggal_spesifik", params.tanggal_spesifik);
  }
  if (params?.start_date) query.set("start_date", params.start_date);
  if (params?.end_date) query.set("end_date", params.end_date);
  if (params?.id_posisi) query.set("id_posisi", String(params.id_posisi));
  if (params?.search) query.set("search", params.search);
  const qs = query.toString() ? `?${query.toString()}` : "";

  return fetchAPI<{
    success?: boolean;
    status: boolean;
    data: JadwalDokterPasien[];
  }>(`/api/pasien/jadwal-dokter${qs}`);
}

export async function daftarKonsultasiPasien(payload: {
  jadwal_id: number;
  keluhan: string;
}) {
  return fetchAPI<CetakAntrianApiResponse>("/api/pasien/daftar-konsultasi", {
    method: "POST",
    body: payload,
  });
}

export async function getRiwayatPendaftaranPasien() {
  return fetchAPI<{
    success?: boolean;
    status: boolean;
    data: RiwayatPendaftaranItem[];
  }>("/api/pasien/riwayat-pendaftaran");
}

export async function batalkanPendaftaranPasien(idPendaftaran: number) {
  return fetchAPI<{
    success?: boolean;
    status: boolean;
    message: string;
  }>(`/api/pasien/pendaftaran/${idPendaftaran}/batal`, {
    method: "POST",
  });
}

export async function cetakAntrianPasien(
  idPendaftaran: number
): Promise<TiketAntrian> {
  const res = await fetchAPI<CetakAntrianApiResponse>(
    `/api/pasien/pendaftaran/${idPendaftaran}/cetak-antrian`
  );

  const tiket = res?.data ?? res?.tiket;
  if (!tiket || !tiket.nomor_antrian) {
    throw new Error(res?.message || "Data tiket antrian tidak ditemukan.");
  }

  return tiket;
}