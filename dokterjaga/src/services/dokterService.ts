// src/services/dokterService.ts
import { fetchAPI, BASE_URL } from "./api";
import { 
  DokterProfil,
  DokterDashboardKPI,
  GrafikKunjunganHarian,
  GrafikPerPoli,
  GrafikTipeJaga,
  DokterDashboardResponse,
  JadwalDokterItem,
  PendaftaranPasienDokter,
  KonsultasiPayload,
  LaporanKonsultasiItem,
  LaporanJadwalAbsensiItem,
  PoliklinikInfo
  } from "@/lib/dokter";


export async function getDokterDashboard(bulan?: string) {
  const qs = bulan ? `?bulan=${encodeURIComponent(bulan)}` : "";
  return fetchAPI<DokterDashboardResponse>(`/api/dokter/dashboard${qs}`);
}

export async function getJadwalDokterSaya(bulan?: string) {
  const qs = bulan ? `?bulan=${encodeURIComponent(bulan)}` : "";
  return fetchAPI<{ success?: boolean; status: boolean; data: JadwalDokterItem[] }>(
    `/api/dokter/jadwal${qs}`
  );
}

export async function submitAbsensiPraktik(payload: {
  jadwal_id: number;
  aksi: "masuk" | "keluar";
  catatan?: string;
}) {
  return fetchAPI<{
    success?: boolean;
    status: boolean;
    message: string;
    data: unknown;
  }>("/api/dokter/absensi", {
    method: "POST",
    body: payload,
  });
}

export async function getPendaftaranPasienDokter(tanggal?: string) {
  const qs = tanggal ? `?tanggal=${encodeURIComponent(tanggal)}` : "";
  return fetchAPI<{
    success?: boolean;
    status: boolean;
    data: PendaftaranPasienDokter[];
  }>(`/api/dokter/pendaftaran${qs}`);
}

export async function panggilAntrianPasien(idPendaftaran: number) {
  return fetchAPI<{ success?: boolean; status: boolean; message: string }>(
    `/api/dokter/pendaftaran/${idPendaftaran}/panggil`,
    {
      method: "POST",
    }
  );
}

export async function simpanKonsultasiPasien(
  idPendaftaran: number,
  payload: KonsultasiPayload
) {
  return fetchAPI<{ success?: boolean; status: boolean; message: string }>(
    `/api/dokter/pendaftaran/${idPendaftaran}/konsultasi`,
    {
      method: "POST",
      body: payload,
    }
  );
}

export async function getLaporanDokter(
  startDate: string,
  endDate: string,
  jenis: "konsultasi" | "jadwal_absensi" = "konsultasi"
) {
  const params = new URLSearchParams({
    start_date: startDate,
    end_date: endDate,
    jenis,
  });
  return fetchAPI<{
    success?: boolean;
    status: boolean;
    jenis?: string;
    total: number;
    data: (LaporanKonsultasiItem | LaporanJadwalAbsensiItem)[];
  }>(`/api/dokter/laporan?${params.toString()}`);
}

export async function downloadLaporanDokterCsv(
  startDate: string,
  endDate: string,
  jenis: "konsultasi" | "jadwal_absensi" = "konsultasi"
): Promise<void> {
  const token =
    typeof window !== "undefined" ? localStorage.getItem("token") : null;
  const params = new URLSearchParams({
    start_date: startDate,
    end_date: endDate,
    jenis,
    download: "1",
  });

  const res = await fetch(`${BASE_URL}/api/dokter/laporan?${params.toString()}`, {
    headers: {
      Accept: "text/csv",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
  });

  if (!res.ok) {
    throw new Error("Gagal mengunduh berkas laporan CSV.");
  }

  const blob = await res.blob();
  const url = window.URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = `laporan_${jenis}_${startDate}_sd_${endDate}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.URL.revokeObjectURL(url);
}

export async function getProfilDokter() {
  return fetchAPI<{
    success?: boolean;
    status: boolean;
    data: {
      profil: DokterProfil;
      poliklinik: {
        id_posisi: number;
        nama_posisi: string;
        kode_poli?: string | null;
        jam_operasional?: string | null;
        nama_kategori?: string | null;
      }[];
    };
  }>("/api/dokter/profil");
}

export async function updateProfilDokter(payload: {
  npk?: string;
  spesialisasi?: string;
  no_str?: string;
  no_sip?: string;
  no_hp?: string;
  email?: string;
}) {
  return fetchAPI<{
    success?: boolean;
    status: boolean;
    message: string;
    data: DokterProfil;
  }>("/api/dokter/profil", {
    method: "PUT",
    body: payload,
  });
}

export async function getInfoPoliklinikDokter() {
  return fetchAPI<{
    success?: boolean;
    status: boolean;
    data: PoliklinikInfo[];
  }>("/api/dokter/poliklinik");
}