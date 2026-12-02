<?php

namespace App\Http\Controllers;

use App\Models\Jadwal;
use App\Models\Pasien;
use App\Models\PendaftaranKonsultasi;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class PasienPortalController extends Controller
{
    private const TZ = 'Asia/Jakarta';

    private function resolvePasien(Request $request): Pasien
    {
        $user = $request->user();
        $pasien = Pasien::with('user')->where('user_id', $user->id)->first();
        abort_if(!$pasien, 404, 'Data profil pasien tidak ditemukan.');
        return $pasien;
    }

    public function publicPoliklinik()
    {
        $poli = DB::table('posisi as p')
            ->leftJoin('kategori_posisi as kp', 'p.kategori_id', '=', 'kp.id')
            ->where('p.is_deleted', 0)
            ->select(
                'p.id_posisi',
                'p.nama_posisi as nama_poliklinik',
                'p.kode_poli',
                'p.jam_operasional',
                'p.kuota_harian',
                'p.status_poli',
                'kp.nama_kategori',
                DB::raw('(SELECT COUNT(*) FROM bagian_paramedic bp WHERE bp.id_posisi = p.id_posisi AND bp.is_deleted = 0) as jumlah_dokter')
            )
            ->orderBy('kp.urutan')
            ->orderBy('p.urutan')
            ->get();

        return response()->json([
            'success' => true,
            'status'  => true,
            'data'    => $poli,
        ]);
    }

    /**
     * 1. Data Pasien
     */
    public function profil(Request $request)
    {
        $pasien = $this->resolvePasien($request);

        return response()->json([
            'success' => true,
            'status'  => true,
            'data'    => $pasien,
        ]);
    }

    public function updateProfil(Request $request)
    {
        $pasien = $this->resolvePasien($request);
        $validated = $request->validate([
            'nama_lengkap'   => 'required|string|max:150',
            'jenis_kelamin'  => 'nullable|in:L,P',
            'no_hp'          => 'nullable|string|max:30',
            'alamat'         => 'nullable|string',
            'golongan_darah' => 'nullable|string|max:5',
            'riwayat_alergi' => 'nullable|string',
            'password_baru'  => 'nullable|string|min:6',
        ]);

        $pasien->update([
            'nama_lengkap'   => $validated['nama_lengkap'],
            'jenis_kelamin'  => $validated['jenis_kelamin'] ?? $pasien->jenis_kelamin,
            'no_hp'          => $validated['no_hp'] ?? $pasien->no_hp,
            'alamat'         => $validated['alamat'] ?? $pasien->alamat,
            'golongan_darah' => $validated['golongan_darah'] ?? $pasien->golongan_darah,
            'riwayat_alergi' => $validated['riwayat_alergi'] ?? $pasien->riwayat_alergi,
        ]);

        if ($pasien->user) {
            $userUpdate = [
                'name'  => $validated['nama_lengkap'],
                'no_hp' => $validated['no_hp'] ?? $pasien->user->no_hp,
            ];
            if (!empty($validated['password_baru'])) {
                $userUpdate['password'] = Hash::make($validated['password_baru']);
            }
            $pasien->user->update($userUpdate);
        }

        return response()->json([
            'success' => true,
            'status'  => true,
            'message' => 'Data pasien berhasil diperbarui.',
            'data'    => $pasien->fresh('user'),
        ]);
    }

    /**
     * 2. Rencana Jadwal Dokter
     */
    public function jadwalDokter(Request $request)
    {
        $nowWib      = Carbon::now(self::TZ);
        $tanggal     = $request->input('tanggal') ?? $request->input('tanggal_spesifik');
        $startDate   = $request->input('start_date', $nowWib->toDateString());
        $endDate     = $request->input('end_date', $nowWib->copy()->addDays(30)->toDateString());
        $idPosisi    = $request->input('id_posisi');
        $idParamedic = $request->input('id_paramedic');
        $search      = $request->input('search');

        $query = DB::table('jadwal as j')
            ->join('bagian_paramedic as bp', 'j.id_bagian_paramedic', '=', 'bp.id_bagian_paramedic')
            ->join('paramedic as d', 'bp.id_paramedic', '=', 'd.id_paramedic')
            ->join('posisi as p', 'bp.id_posisi', '=', 'p.id_posisi')
            ->leftJoin('kategori_posisi as kp', 'p.kategori_id', '=', 'kp.id')
            ->where('j.is_deleted', 0)
            ->where('bp.is_deleted', 0)
            ->where('d.is_deleted', 0)
            ->where('p.is_deleted', 0)
            ->where('p.status_poli', 'Buka');

        if ($tanggal) {
            $query->whereDate('j.tanggal', $tanggal);
        } else {
            $query->whereBetween('j.tanggal', [$startDate, $endDate]);
        }

        if ($idPosisi) {
            $query->where('p.id_posisi', $idPosisi);
        }
        if ($idParamedic) {
            $query->where('d.id_paramedic', $idParamedic);
        }
        if ($search) {
            $query->where(function ($q) use ($search) {
                $q->where('d.nama_paramedic', 'like', "%{$search}%")
                  ->orWhere('d.spesialisasi', 'like', "%{$search}%")
                  ->orWhere('p.nama_posisi', 'like', "%{$search}%");
            });
        }

        $rows = $query->select(
                'j.id as jadwal_id',
                'j.tanggal',
                'j.peran',
                'j.tipe_jaga',
                'j.jam_mulai',
                'j.jam_selesai',
                'j.kuota_pasien',
                'j.keterangan',
                'd.id_paramedic',
                'd.npk as npk_dokter',
                'd.nama_paramedic as nama_dokter',
                'd.spesialisasi',
                'p.id_posisi',
                'p.kode_poli',
                'p.nama_posisi as poliklinik',
                'p.jam_operasional',
                'p.status_poli',
                'kp.nama_kategori',
                DB::raw('(SELECT COUNT(*) FROM pendaftaran_konsultasi pk WHERE pk.jadwal_id = j.id AND pk.status_antrian != "Batal") as terisi')
            )
            ->orderBy('j.tanggal')
            ->orderBy('j.jam_mulai')
            ->get()
            ->map(function ($item) {
                $sisaKuota = max(0, (int) $item->kuota_pasien - (int) $item->terisi);
                $item->sisa_kuota   = $sisaKuota;
                $item->status_kuota = $sisaKuota > 0 ? 'Tersedia' : 'Penuh';
                $item->hari         = Carbon::parse($item->tanggal, self::TZ)->locale('id')->translatedFormat('l');
                return $item;
            });

        return response()->json([
            'success' => true,
            'status'  => true,
            'data'    => $rows,
        ]);
    }

    /**
     * 3. Pendaftaran Konsultasi Dokter Sesuai Jadwal
     */
    public function daftarKonsultasi(Request $request)
    {
        $pasien = $this->resolvePasien($request);
        $validated = $request->validate([
            'jadwal_id' => 'required|integer|exists:jadwal,id',
            'keluhan'   => 'required|string|max:1000',
        ]);

        return DB::transaction(function () use ($pasien, $validated) {
            $nowWib = Carbon::now(self::TZ);

            $jadwal = Jadwal::with(['bagianParamedic.posisi', 'bagianParamedic.paramedic'])
                ->where('is_deleted', 0)
                ->lockForUpdate()
                ->findOrFail($validated['jadwal_id']);

            if (Carbon::parse($jadwal->tanggal, self::TZ)->lt($nowWib->copy()->startOfDay())) {
                return response()->json([
                    'success' => false,
                    'message' => 'Jadwal konsultasi yang dipilih sudah terlewat.',
                ], 422);
            }

            $sudahTerdaftar = PendaftaranKonsultasi::where('id_pasien', $pasien->id_pasien)
                ->where('jadwal_id', $jadwal->id)
                ->whereIn('status_antrian', ['Menunggu', 'Dipanggil'])
                ->exists();

            if ($sudahTerdaftar) {
                return response()->json([
                    'success' => false,
                    'message' => 'Anda sudah terdaftar pada jadwal dokter tersebut.',
                ], 422);
            }

            $jumlahAktif = PendaftaranKonsultasi::where('jadwal_id', $jadwal->id)
                ->where('status_antrian', '!=', 'Batal')
                ->count();

            if ($jumlahAktif >= $jadwal->kuota_pasien) {
                return response()->json([
                    'success' => false,
                    'message' => 'Kuota pendaftaran untuk jadwal dokter ini sudah penuh.',
                ], 422);
            }

            $maxUrutan = PendaftaranKonsultasi::where('jadwal_id', $jadwal->id)
                ->max('urutan_antrian') ?? 0;
            $urutanBaru = $maxUrutan + 1;

            $poli = $jadwal->bagianParamedic->posisi ?? null;
            $kodePoli = $poli?->kode_poli ?: strtoupper(substr(preg_replace('/[^A-Za-z]/', '', $poli?->nama_posisi ?? 'UMU'), 0, 3));

            $nomorAntrian = $kodePoli . '-' . str_pad((string) $urutanBaru, 3, '0', STR_PAD_LEFT);
            $kodeBooking  = 'RSC-' . Carbon::parse($jadwal->tanggal, self::TZ)->format('Ymd') . '-' . substr($kodePoli, 0, 1) . str_pad((string) random_int(1, 9999), 4, '0', STR_PAD_LEFT);

            $pendaftaran = PendaftaranKonsultasi::create([
                'kode_booking'      => $kodeBooking,
                'nomor_antrian'     => $nomorAntrian,
                'urutan_antrian'    => $urutanBaru,
                'id_pasien'         => $pasien->id_pasien,
                'jadwal_id'         => $jadwal->id,
                'tanggal_kunjungan' => $jadwal->tanggal,
                'keluhan'           => $validated['keluhan'],
                'status_antrian'    => 'Menunggu',
                'waktu_daftar'      => $nowWib,
            ]);

            $tiket = $this->buildTiketAntrian($pendaftaran->id_pendaftaran, $pasien->id_pasien);

            return response()->json([
                'success' => true,
                'status'  => true,
                'message' => "Pendaftaran berhasil. Nomor Antrian Anda: {$nomorAntrian}",
                'data'    => $tiket,
                'tiket'   => $tiket,
            ], 201);
        });
    }

    /**
     * Riwayat Pendaftaran Konsultasi Pasien (disertai estimasi_dilayani & sisa_antrean)
     */
    public function riwayatPendaftaran(Request $request)
    {
        $pasien = $this->resolvePasien($request);

        $list = PendaftaranKonsultasi::with([
                'jadwal.bagianParamedic.paramedic',
                'jadwal.bagianParamedic.posisi',
                'konsultasi',
            ])
            ->where('id_pasien', $pasien->id_pasien)
            ->orderByDesc('tanggal_kunjungan')
            ->orderByDesc('id_pendaftaran')
            ->get()
            ->map(function ($item) use ($pasien) {
                $tiket = $this->buildTiketAntrian($item->id_pendaftaran, $pasien->id_pasien);
                $item->sisa_antrean      = $tiket['sisa_antrean'];
                $item->peserta_dilayani  = $tiket['peserta_dilayani'];
                $item->estimasi_dilayani = $tiket['estimasi_dilayani'];
                return $item;
            });

        return response()->json([
            'success' => true,
            'status'  => true,
            'data'    => $list,
        ]);
    }

    public function batalkanPendaftaran(Request $request, int $idPendaftaran)
    {
        $pasien = $this->resolvePasien($request);
        $pendaftaran = PendaftaranKonsultasi::where('id_pasien', $pasien->id_pasien)
            ->findOrFail($idPendaftaran);

        if ($pendaftaran->status_antrian !== 'Menunggu') {
            return response()->json([
                'success' => false,
                'message' => 'Hanya antrian dengan status Menunggu yang dapat dibatalkan.',
            ], 422);
        }

        $pendaftaran->update(['status_antrian' => 'Batal']);

        return response()->json([
            'success' => true,
            'status'  => true,
            'message' => 'Pendaftaran konsultasi berhasil dibatalkan.',
        ]);
    }

    /**
     * 4. Cetak Nomor Antrian
     */
    public function cetakAntrian(Request $request, int $idPendaftaran)
    {
        $pasien = $this->resolvePasien($request);
        $tiket  = $this->buildTiketAntrian($idPendaftaran, $pasien->id_pasien);

        return response()->json([
            'success' => true,
            'status'  => true,
            'message' => 'Data tiket antrian berhasil dimuat.',
            'data'    => $tiket,
            'tiket'   => $tiket,
        ]);
    }

    public function cetakNomorAntrian(Request $request, int $idPendaftaran)
    {
        return $this->cetakAntrian($request, $idPendaftaran);
    }

    private function buildTiketAntrian(int $idPendaftaran, int $idPasien): array
    {
        $nowWib = Carbon::now(self::TZ);

        $pendaftaran = PendaftaranKonsultasi::with([
                'pasien',
                'jadwal.bagianParamedic.paramedic',
                'jadwal.bagianParamedic.posisi',
            ])
            ->where('id_pasien', $idPasien)
            ->findOrFail($idPendaftaran);

        $jadwal = $pendaftaran->jadwal;
        $dokter = $jadwal?->bagianParamedic?->paramedic;
        $poli   = $jadwal?->bagianParamedic?->posisi;

        $tanggalStr = Carbon::parse($pendaftaran->tanggal_kunjungan, self::TZ)->format('Y-m-d');

        // 1. Peserta yang sedang dilayani saat ini
        $sedangDipanggil = PendaftaranKonsultasi::where('jadwal_id', $pendaftaran->jadwal_id)
            ->whereDate('tanggal_kunjungan', $tanggalStr)
            ->where('status_antrian', 'Dipanggil')
            ->orderByDesc('urutan_antrian')
            ->first();

        $terakhirSelesai = PendaftaranKonsultasi::where('jadwal_id', $pendaftaran->jadwal_id)
            ->whereDate('tanggal_kunjungan', $tanggalStr)
            ->where('status_antrian', 'Selesai')
            ->orderByDesc('urutan_antrian')
            ->first();

        $pesertaDilayani = $sedangDipanggil?->nomor_antrian
            ?? $terakhirSelesai?->nomor_antrian
            ?? 'Belum Dimulai';

        // 2. Hitung sisa antrean aktif di depan pasien pada jadwal & tanggal yang sama
        $sisaAntrean = 0;
        if (in_array($pendaftaran->status_antrian, ['Menunggu', 'Dipanggil'], true)) {
            $sisaAntrean = PendaftaranKonsultasi::where('jadwal_id', $pendaftaran->jadwal_id)
                ->whereDate('tanggal_kunjungan', $tanggalStr)
                ->whereIn('status_antrian', ['Menunggu', 'Dipanggil'])
                ->where('urutan_antrian', '<', $pendaftaran->urutan_antrian)
                ->count();
        }

        // 3. Estimasi waktu dilayani (WIB):
        //    - 15 menit per pasien aktif di depan
        //    - Minimal 15 menit di depan waktu pendaftaran
        //    - Minimal 30 menit di depan waktu dokter masuk/absen
        $jamMulaiRaw     = $jadwal?->jam_mulai ?? '08:00:00';
        $jamSelesaiRaw   = $jadwal?->jam_selesai ?? '14:00:00';
        $jamMulaiPraktik = Carbon::parse($tanggalStr . ' ' . $jamMulaiRaw, self::TZ);

        // Cari absensi dokter berdasarkan jadwal_id; fallback ke id_paramedic + tanggal
        $absensiDokter = DB::table('absensi_dokter')
            ->where('jadwal_id', $pendaftaran->jadwal_id)
            ->when($dokter?->id_paramedic, fn ($q) => $q->where('id_paramedic', $dokter->id_paramedic))
            ->whereNotNull('waktu_masuk')
            ->orderByDesc('id_absensi')
            ->first();

        if (!$absensiDokter && $dokter?->id_paramedic) {
            $absensiDokter = DB::table('absensi_dokter')
                ->where('id_paramedic', $dokter->id_paramedic)
                ->whereDate('tanggal', $tanggalStr)
                ->whereNotNull('waktu_masuk')
                ->orderByDesc('id_absensi')
                ->first();
        }

        $waktuDokterMasuk = null;
        if (!empty($absensiDokter?->waktu_masuk)) {
            $rawMasuk = (string) $absensiDokter->waktu_masuk;
            $waktuDokterMasuk = str_contains($rawMasuk, '-')
                ? Carbon::parse($rawMasuk, self::TZ)
                : Carbon::parse($tanggalStr . ' ' . $rawMasuk, self::TZ);
        }

        $waktuDaftarObj = null;
        $rawDaftar = $pendaftaran->waktu_daftar ?? $pendaftaran->created_at;
        if (!empty($rawDaftar)) {
            $waktuDaftarObj = Carbon::parse((string) $rawDaftar, self::TZ);
        }

        if ($pendaftaran->status_antrian === 'Selesai') {
            $estimasiLabel = 'Sudah Dilayani';
        } elseif ($pendaftaran->status_antrian === 'Batal') {
            $estimasiLabel = 'Dibatalkan';
        } elseif ($pendaftaran->status_antrian === 'Dipanggil') {
            $estimasiLabel = 'Sekarang (Silakan Masuk Poli)';
        } else {
            // Acuan awal pelayanan: jam mulai praktik, 30 menit setelah dokter absen masuk, atau waktu berjalan
            $waktuAcuan = $jamMulaiPraktik->copy();

            if ($waktuDokterMasuk) {
                $acuanAbsenDokter = $waktuDokterMasuk->copy()->addMinutes(30);
                if ($acuanAbsenDokter->gt($waktuAcuan)) {
                    $waktuAcuan = $acuanAbsenDokter;
                }
            }

            if ($nowWib->isSameDay($jamMulaiPraktik) && $nowWib->gt($waktuAcuan)) {
                $waktuAcuan = $nowWib->copy()->addMinutes(5);
            }

            // Tambahkan 15 menit per pasien aktif di depan
            $estimasiWaktu = $waktuAcuan->copy()->addMinutes($sisaAntrean * 15);

            // Pastikan estimasi minimal 15 menit di depan waktu pendaftaran
            if ($waktuDaftarObj) {
                $acuanWaktuDaftar = $waktuDaftarObj->copy()->addMinutes(15);
                if ($acuanWaktuDaftar->gt($estimasiWaktu)) {
                    $estimasiWaktu = $acuanWaktuDaftar;
                }
            }

            $estimasiLabel = $estimasiWaktu->format('H:i') . ' WIB';
        }

        return [
            'rumah_sakit'        => 'RS St. Carolus',
            'id_pendaftaran'     => $pendaftaran->id_pendaftaran,
            'kode_booking'       => $pendaftaran->kode_booking,
            'nomor_antrian'      => $pendaftaran->nomor_antrian,
            'urutan_antrian'     => (int) $pendaftaran->urutan_antrian,
            'status_antrian'     => $pendaftaran->status_antrian,
            'sisa_antrean'       => $sisaAntrean,
            'peserta_dilayani'   => $pesertaDilayani,
            'estimasi_dilayani'  => $estimasiLabel,
            'waktu_dokter_masuk' => $waktuDokterMasuk ? $waktuDokterMasuk->format('H:i') . ' WIB' : null,
            'tanggal_konsultasi' => $tanggalStr,
            'hari_konsultasi'    => Carbon::parse($tanggalStr, self::TZ)->locale('id')->translatedFormat('l, d F Y'),
            'jam_praktik'        => substr($jamMulaiRaw, 0, 5) . ' - ' . substr($jamSelesaiRaw, 0, 5) . ' WIB',
            'poliklinik'         => [
                'id_posisi'       => $poli?->id_posisi,
                'kode_poli'       => $poli?->kode_poli ?? '-',
                'nama_poliklinik' => $poli?->nama_posisi ?? '-',
                'jam_operasional' => $poli?->jam_operasional ?? '-',
            ],
            'dokter_konsultasi'  => [
                'id_paramedic' => $dokter?->id_paramedic,
                'npk'          => $dokter?->npk ?? '-',
                'nama_dokter'  => $dokter?->nama_paramedic ?? '-',
                'spesialisasi' => $dokter?->spesialisasi ?? 'Dokter Spesialis',
            ],
            'pasien'             => [
                'no_rm'         => $pendaftaran->pasien?->no_rm ?? '-',
                'nik'           => $pendaftaran->pasien?->nik ?? '-',
                'nama_lengkap'  => $pendaftaran->pasien?->nama_lengkap ?? '-',
                'tanggal_lahir' => $pendaftaran->pasien?->tanggal_lahir
                    ? Carbon::parse($pendaftaran->pasien->tanggal_lahir, self::TZ)->format('Y-m-d')
                    : '-',
                'jenis_kelamin' => $pendaftaran->pasien?->jenis_kelamin ?? '-',
                'no_hp'         => $pendaftaran->pasien?->no_hp ?? '-',
            ],
            'keluhan'            => $pendaftaran->keluhan ?? '-',
            'waktu_daftar'       => $waktuDaftarObj
                ? $waktuDaftarObj->format('d/m/Y H:i') . ' WIB'
                : '-',
            'dicetak_pada'       => $nowWib->format('d/m/Y H:i') . ' WIB',
        ];
    }
}
