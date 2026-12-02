export interface DokterProfil {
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
}

export interface DokterDashboardKPI {
  total_jadwal_bulan_ini: number;
  pasien_hari_ini: number;
  pasien_menunggu_hari_ini: number;
  total_konsultasi_bulan_ini: number;
}

export interface GrafikKunjunganHarian {
  tanggal: string;
  total_pendaftar: number;
  selesai: number;
  menunggu?: number;
  batal: number;
}

export interface GrafikPerPoli {
  poliklinik: string;
  jumlah_pasien: number;
}

export interface GrafikTipeJaga {
  tipe_jaga: string;
  total_shift: number;
}

export interface DokterDashboardResponse {
  success?: boolean;
  status: boolean;
  dokter: DokterProfil;
  kpi: DokterDashboardKPI;
  grafik: {
    kunjungan_harian: GrafikKunjunganHarian[];
    per_poliklinik: GrafikPerPoli[];
    tipe_jaga: GrafikTipeJaga[];
  };
}

export interface JadwalDokterItem {
  jadwal_id: number;
  tanggal: string;
  peran: string;
  tipe_jaga: string;
  jam_mulai: string | null;
  jam_selesai: string | null;
  kuota_pasien: number;
  keterangan?: string | null;
  id_posisi: number;
  kode_poli?: string | null;
  poliklinik: string;
  nama_kategori?: string | null;
  id_absensi?: number | null;
  waktu_masuk?: string | null;
  waktu_keluar?: string | null;
  status_kehadiran?: "Hadir" | "Terlambat" | string | null;
  total_terdaftar: number;
}

export interface PendaftaranPasienDokter {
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
  pasien?: {
    id_pasien: number;
    no_rm: string;
    nik?: string;
    nama_lengkap: string;
    tanggal_lahir?: string;
    jenis_kelamin?: "L" | "P" | null;
    no_hp?: string | null;
    golongan_darah?: string | null;
    riwayat_alergi?: string | null;
  };
  jadwal?: {
    id: number;
    jam_mulai?: string | null;
    jam_selesai?: string | null;
    bagian_paramedic?: {
      posisi?: {
        nama_posisi: string;
        kode_poli?: string | null;
      };
    };
  };
  konsultasi?: {
    anamnesis_keluhan: string;
    diagnosis: string;
    tindakan_terapi?: string | null;
    resep_obat?: string | null;
    catatan_dokter?: string | null;
  } | null;
}

export interface KonsultasiPayload {
  anamnesis_keluhan: string;
  diagnosis: string;
  tindakan_terapi?: string;
  resep_obat?: string;
  catatan_dokter?: string;
}

export interface LaporanKonsultasiItem {
  tanggal_konsultasi: string;
  nomor_antrian: string;
  no_rm: string;
  nama_pasien: string;
  poliklinik: string;
  anamnesis_keluhan: string;
  diagnosis: string;
  tindakan_terapi?: string | null;
  resep_obat?: string | null;
}

export interface LaporanJadwalAbsensiItem {
  tanggal: string;
  poliklinik: string;
  peran: string;
  tipe_jaga: string;
  jam_mulai?: string | null;
  jam_selesai?: string | null;
  waktu_masuk?: string | null;
  waktu_keluar?: string | null;
  status_kehadiran: string;
}

export interface PoliklinikInfo {
  id_posisi: number;
  nama_poliklinik: string;
  kode_poli?: string | null;
  jam_operasional?: string | null;
  kuota_harian?: number | null;
  status_poli?: string | null;
  nama_kategori?: string | null;
  jumlah_dokter: number;
}