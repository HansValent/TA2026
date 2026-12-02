<?php

namespace App\Http\Controllers;

use App\Models\Paramedic;
use App\Models\Pasien;
use App\Models\Users;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Validator;
use Firebase\JWT\JWT;
use Firebase\JWT\Key;
use Firebase\JWT\ExpiredException;
use Firebase\JWT\SignatureInvalidException;

class AuthController extends Controller
{
    /**
     * Registrasi pengguna baru.
     */
    public function register(Request $request)
    {
        $rules = [
            'name'     => 'required|string|max:255',
            'username' => 'required|string|max:100|unique:users,username',
            'npk'      => 'nullable|string|max:100|unique:users,npk',
            'no_hp'    => 'nullable|string|max:30',
            'password' => 'required|string|min:6',
        ];

        $validator = Validator::make($request->all(), $rules);
        if ($validator->fails()) {
            return response()->json([
                'success' => false,
                'status'  => false,
                'message' => 'Proses validasi gagal.',
                'data'    => $validator->errors(),
            ], 422);
        }

        $user = new Users();
        $user->name     = trim($request->name);
        $user->username = trim($request->username);
        $user->npk      = $request->filled('npk') ? trim($request->npk) : null;
        $user->no_hp    = $request->filled('no_hp') ? $this->normalizePhone($request->no_hp) : null;
        $user->password = Hash::make($request->password);
        $user->status   = 'active';
        $user->save();

        return response()->json([
            'success' => true,
            'status'  => true,
            'message' => 'Berhasil memasukkan data pengguna baru.',
            'data'    => $user,
        ], 201);
    }

    /**
     * Helper terpusat:
     * 1. Menolak akun yang hanya memiliki role Pasien
     * 2. Menentukan rute dashboard otomatis (/admin vs /dokter/dashboard)
     * 3. Mengambil profil dokter dari tabel paramedic jika memiliki role Dokter
     */
    private function resolveAuthPayload(Users $user): array
    {
        $roleNames = $user->roles->pluck('role_name')->toArray();

        // Tolak akun yang hanya memiliki role Pasien
        if (in_array('Pasien', $roleNames, true) && count($roleNames) === 1) {
            return [
                'allowed' => false,
                'code'    => 403,
                'message' => 'Akun pasien silakan login melalui Halaman Utama (Portal Pasien).',
            ];
        }

        // Verifikasi hak akses Admin atau Dokter
        $adminRoles    = ['Super Admin', 'Admin', 'Power User', 'Editor', 'IGD', 'ICU'];
        $hasAdminRole  = count(array_intersect($adminRoles, $roleNames)) > 0;
        $hasDokterRole = in_array('Dokter', $roleNames, true);

        if (!$hasAdminRole && !$hasDokterRole) {
            return [
                'allowed' => false,
                'code'    => 403,
                'message' => 'Akun Anda belum memiliki hak akses Admin maupun Dokter.',
            ];
        }

        // Penentuan rute dashboard otomatis berdasarkan role
        $redirectTo = ($hasDokterRole && !$hasAdminRole) ? '/dokter/dashboard' : '/admin';

        // Ambil data profil dokter jika memiliki role Dokter
        $dokterProfile = null;
        if ($hasDokterRole) {
            $dokterProfile = Paramedic::where('is_deleted', 0)
                ->where(function ($q) use ($user) {
                    $q->where('user_id', $user->id);
                    if (!empty($user->npk)) {
                        $q->orWhere('npk', $user->npk);
                    }
                })
                ->first();
        }

        return [
            'allowed'       => true,
            'roleNames'     => $roleNames,
            'redirectTo'    => $redirectTo,
            'dokterProfile' => $dokterProfile,
        ];
    }

    /**
     * Login Terhubung Admin & Dokter.
     * Mencari berdasarkan username, NPK, atau email di tabel paramedic.
     */
    public function login(Request $request)
    {
        $request->validate([
            'username' => 'required_without:email|string',
            'email'    => 'required_without:username|string',
            'password' => 'required|string',
        ]);

        $loginInput = trim((string) ($request->input('username') ?? $request->input('email')));

        // 1. Cari berdasarkan username atau NPK di tabel users
        $user = Users::with(['roles', 'permissions'])
            ->where(function ($q) use ($loginInput) {
                $q->where('username', $loginInput)
                  ->orWhere('npk', $loginInput);
            })
            ->first();

        // 2. Jika belum ditemukan, cari berdasarkan email (atau NPK) di tabel paramedic
        if (!$user) {
            $paramedic = Paramedic::where('is_deleted', 0)
                ->where(function ($q) use ($loginInput) {
                    $q->where('email', $loginInput)
                      ->orWhere('npk', $loginInput);
                })
                ->first();

            if ($paramedic) {
                $user = Users::with(['roles', 'permissions'])
                    ->where(function ($q) use ($paramedic) {
                        if (!empty($paramedic->user_id)) {
                            $q->where('id', $paramedic->user_id);
                        }
                        if (!empty($paramedic->npk)) {
                            $q->orWhere('npk', $paramedic->npk);
                        }
                    })
                    ->first();
            }
        }

        if (!$user || !Hash::check($request->password, $user->password)) {
            return response()->json([
                'success' => false,
                'status'  => false,
                'message' => 'Username, NPK, email, atau password salah.',
            ], 401);
        }

        if ($user->status !== 'active') {
            return response()->json([
                'success' => false,
                'status'  => false,
                'message' => 'Akun Anda tidak aktif. Silakan hubungi administrator.',
            ], 403);
        }

        $authMeta = $this->resolveAuthPayload($user);
        if (!$authMeta['allowed']) {
            return response()->json([
                'success' => false,
                'status'  => false,
                'message' => $authMeta['message'],
            ], $authMeta['code']);
        }

        $token = $user->createToken('api-user')->plainTextToken;

        return response()->json([
            'success'     => true,
            'status'      => true,
            'message'     => 'Login berhasil.',
            'token'       => $token,
            'roles'       => $authMeta['roleNames'],
            'redirect_to' => $authMeta['redirectTo'],
            'paramedic'   => $authMeta['dokterProfile'],
            'user'        => [
                'id'          => $user->id,
                'npk'         => $user->npk,
                'name'        => $user->name,
                'username'    => $user->username,
                'no_hp'       => $user->no_hp,
                'status'      => $user->status,
                'roles'       => $authMeta['roleNames'],
                'permissions' => $user->getAllPermissions(),
                'dokter'      => $authMeta['dokterProfile'],
            ],
        ]);
    }

    /**
     * Ambil profil pengguna yang sedang terautentikasi.
     */
    public function me(Request $request)
    {
        $user = $request->user()->load(['roles', 'permissions']);
        $roleNames = $user->roles->pluck('role_name')->toArray();

        $dokterProfile = null;
        if (in_array('Dokter', $roleNames, true)) {
            $dokterProfile = Paramedic::where('is_deleted', 0)
                ->where(function ($q) use ($user) {
                    $q->where('user_id', $user->id);
                    if (!empty($user->npk)) {
                        $q->orWhere('npk', $user->npk);
                    }
                })
                ->first();
        }

        $pasienProfile = null;
        if (in_array('Pasien', $roleNames, true)) {
            $pasienProfile = Pasien::where('user_id', $user->id)->first();
        }

        return response()->json([
            'success' => true,
            'status'  => true,
            'user'    => [
                'id'          => $user->id,
                'npk'         => $user->npk,
                'name'        => $user->name,
                'username'    => $user->username,
                'no_hp'       => $user->no_hp,
                'status'      => $user->status,
                'roles'       => $roleNames,
                'permissions' => $user->getAllPermissions(),
                'dokter'      => $dokterProfile,
                'pasien'      => $pasienProfile,
            ],
        ]);
    }

    /**
     * Logout pengguna yang sedang aktif.
     */
    public function logout(Request $request)
    {
        $user = $request->user();
        if ($user && $user->currentAccessToken()) {
            $user->currentAccessToken()->delete();
        }

        return response()->json([
            'success' => true,
            'status'  => true,
            'message' => 'Logout berhasil.',
        ]);
    }

    /**
     * Login menggunakan token JWT eksternal (Carolus Connect).
     */
    public function loginWithToken(Request $request)
    {
        $accessToken = $request->input('accessToken') ?? $request->input('access_token');
        if (empty($accessToken)) {
            return response()->json([
                'success' => false,
                'status'  => false,
                'message' => 'Access token wajib disertakan.',
            ], 422);
        }

        try {
            $secret  = env('CAROLUS_CONNECT_SECRET');
            $decoded = JWT::decode($accessToken, new Key($secret, 'HS256'));
            $npk     = $decoded->npk ?? null;

            if (!$npk) {
                return response()->json([
                    'success' => false,
                    'status'  => false,
                    'message' => 'Token tidak mengandung NPK.',
                ], 401);
            }

            $user = Users::with(['roles', 'permissions'])->where('npk', $npk)->first();

            if (!$user) {
                return response()->json([
                    'success' => false,
                    'status'  => false,
                    'message' => 'User dengan NPK tersebut tidak ditemukan.',
                ], 401);
            }

            if ($user->status !== 'active') {
                return response()->json([
                    'success' => false,
                    'status'  => false,
                    'message' => 'Akun Anda tidak aktif. Hubungi administrator.',
                ], 403);
            }

            $authMeta = $this->resolveAuthPayload($user);
            if (!$authMeta['allowed']) {
                return response()->json([
                    'success' => false,
                    'status'  => false,
                    'message' => $authMeta['message'],
                ], $authMeta['code']);
            }

            $token = $user->createToken('carolus-connect')->plainTextToken;

            return response()->json([
                'success'     => true,
                'status'      => true,
                'message'     => 'Login via token berhasil.',
                'token'       => $token,
                'roles'       => $authMeta['roleNames'],
                'redirect_to' => $authMeta['redirectTo'],
                'paramedic'   => $authMeta['dokterProfile'],
                'user'        => [
                    'id'          => $user->id,
                    'npk'         => $user->npk,
                    'name'        => $user->name,
                    'username'    => $user->username,
                    'no_hp'       => $user->no_hp,
                    'status'      => $user->status,
                    'roles'       => $authMeta['roleNames'],
                    'permissions' => $user->getAllPermissions(),
                    'dokter'      => $authMeta['dokterProfile'],
                ],
            ]);
        } catch (ExpiredException $e) {
            return response()->json([
                'success' => false,
                'status'  => false,
                'message' => 'Token sudah kadaluarsa.',
            ], 401);
        } catch (SignatureInvalidException $e) {
            return response()->json([
                'success' => false,
                'status'  => false,
                'message' => 'Tanda tangan token tidak valid.',
            ], 401);
        } catch (\Exception $e) {
            Log::error('LoginWithToken error: ' . $e->getMessage());
            return response()->json([
                'success' => false,
                'status'  => false,
                'message' => 'Token tidak valid.',
            ], 401);
        }
    }

    // =========================================================================
    // FITUR LUPA PASSWORD & UBAH PASSWORD VIA KODE OTP NOMOR PONSEL
    // =========================================================================

    /**
     * Tahap 1 Lupa Password: Kirim Kode OTP 6 Digit ke Nomor Ponsel Terdaftar
     * (Mendukung akun Pasien maupun Admin/Dokter)
     */
    public function sendForgotPasswordOtp(Request $request)
    {
        $validated = $request->validate([
            'username' => 'nullable|string',
            'no_hp'    => 'nullable|string',
        ]);

        $identifier = trim((string) ($validated['username'] ?? ''));
        $phoneInput = trim((string) ($validated['no_hp'] ?? ''));

        if ($identifier === '' && $phoneInput === '') {
            return response()->json([
                'success' => false,
                'status'  => false,
                'message' => 'Masukkan Username (NIK / No. RM / NPK) atau Nomor Ponsel yang terdaftar.',
            ], 422);
        }

        $user = null;

        if ($identifier !== '') {
            $user = Users::where('status', 'active')
                ->where(function ($q) use ($identifier) {
                    $q->where('username', $identifier)
                      ->orWhere('npk', $identifier);
                })
                ->first();

            // Cek melalui tabel pasien (NIK / No. RM) jika belum ditemukan di users
            if (!$user) {
                $pasien = Pasien::with('user')
                    ->where('nik', $identifier)
                    ->orWhere('no_rm', $identifier)
                    ->first();
                if ($pasien && $pasien->user && $pasien->user->status === 'active') {
                    $user = $pasien->user;
                }
            }
        }

        if (!$user && $phoneInput !== '') {
            $normalizedPhone = $this->normalizePhone($phoneInput);
            $user = Users::where('status', 'active')
                ->where('no_hp', $normalizedPhone)
                ->first();

            if (!$user) {
                $pasien = Pasien::with('user')->where('no_hp', $normalizedPhone)->first();
                if ($pasien && $pasien->user && $pasien->user->status === 'active') {
                    $user = $pasien->user;
                }
            }

            if (!$user) {
                $paramedic = Paramedic::with('user')
                    ->where('no_hp', $normalizedPhone)
                    ->where('is_deleted', 0)
                    ->first();
                if ($paramedic && $paramedic->user && $paramedic->user->status === 'active') {
                    $user = $paramedic->user;
                }
            }
        }

        if (!$user) {
            return response()->json([
                'success' => false,
                'status'  => false,
                'message' => 'Akun tidak ditemukan. Periksa kembali Username/NIK/No. RM atau Nomor Ponsel Anda.',
            ], 404);
        }

        // Ambil nomor ponsel dari users, atau fallback ke tabel pasien / paramedic
        $registeredPhone = $user->no_hp
            ?? Pasien::where('user_id', $user->id)->value('no_hp')
            ?? Paramedic::where('user_id', $user->id)->where('is_deleted', 0)->value('no_hp');

        if (empty($registeredPhone)) {
            return response()->json([
                'success' => false,
                'status'  => false,
                'message' => 'Nomor ponsel belum terdaftar pada akun ini. Silakan hubungi petugas pendaftaran.',
            ], 404);
        }

        $registeredPhone = $this->normalizePhone($registeredPhone);

        // Jika user juga mengisikan nomor ponsel, pastikan cocok dengan nomor terdaftar
        if ($phoneInput !== '' && $this->normalizePhone($phoneInput) !== $registeredPhone) {
            return response()->json([
                'success' => false,
                'status'  => false,
                'message' => 'Nomor ponsel tidak sesuai dengan data akun yang terdaftar.',
            ], 422);
        }

        $otpCode   = (string) random_int(100000, 999999);
        $expiresAt = now()->addMinutes(5);

        DB::table('password_reset_tokens')->updateOrInsert(
            ['username' => $user->username],
            [
                'no_hp'      => $registeredPhone,
                'token'      => Hash::make($otpCode),
                'expires_at' => $expiresAt,
                'attempts'   => 0,
                'created_at' => now(),
            ]
        );

        $pesan = "Kode OTP Ubah Password RS St. Carolus Anda adalah: {$otpCode}. Berlaku selama 5 menit. Jangan berikan kode ini kepada siapapun.";
        $this->dispatchPhoneOtp($registeredPhone, $pesan);

        $response = [
            'success'      => true,
            'status'       => true,
            'message'      => 'Kode OTP telah dikirim ke nomor ponsel ' . $this->maskPhone($registeredPhone),
            'username'     => $user->username,
            'masked_phone' => $this->maskPhone($registeredPhone),
            'expires_in'   => 300,
        ];

        // Memudahkan pengujian skripsi pada environment lokal
        if (app()->environment('local')) {
            $response['otp_debug'] = $otpCode;
        }

        return response()->json($response);
    }

    /**
     * Tahap 2 Lupa Password: Verifikasi Kode OTP
     */
    public function verifyForgotPasswordOtp(Request $request)
    {
        $validated = $request->validate([
            'username' => 'required|string',
            'otp'      => 'required|string|size:6',
        ]);

        $record = DB::table('password_reset_tokens')
            ->where('username', trim($validated['username']))
            ->first();

        if (!$record) {
            return response()->json([
                'success' => false,
                'status'  => false,
                'message' => 'Permintaan OTP tidak ditemukan. Silakan kirim ulang kode OTP.',
            ], 404);
        }

        if ($record->attempts >= 5) {
            return response()->json([
                'success' => false,
                'status'  => false,
                'message' => 'Batas percobaan OTP terlampaui. Silakan minta kode OTP baru.',
            ], 429);
        }

        if (Carbon::parse($record->expires_at)->isPast()) {
            return response()->json([
                'success' => false,
                'status'  => false,
                'message' => 'Kode OTP sudah kedaluwarsa. Silakan minta kode OTP baru.',
            ], 422);
        }

        if (!Hash::check($validated['otp'], $record->token)) {
            DB::table('password_reset_tokens')
                ->where('username', $record->username)
                ->increment('attempts');

            return response()->json([
                'success' => false,
                'status'  => false,
                'message' => 'Kode OTP yang Anda masukkan tidak sesuai.',
            ], 422);
        }

        return response()->json([
            'success' => true,
            'status'  => true,
            'message' => 'Kode OTP terverifikasi. Silakan masukkan password baru.',
        ]);
    }

    /**
     * Tahap 3 Lupa Password (Halaman Ubah Password): Simpan Password Baru
     */
    public function resetPasswordWithOtp(Request $request)
    {
        $validated = $request->validate([
            'username' => 'required|string',
            'otp'      => 'required|string|size:6',
            'password' => 'required|string|min:6|confirmed',
        ]);

        $record = DB::table('password_reset_tokens')
            ->where('username', trim($validated['username']))
            ->first();

        if (!$record || Carbon::parse($record->expires_at)->isPast() || !Hash::check($validated['otp'], $record->token)) {
            return response()->json([
                'success' => false,
                'status'  => false,
                'message' => 'Kode OTP tidak valid atau sudah kedaluwarsa.',
            ], 422);
        }

        $user = Users::where('username', $record->username)->firstOrFail();
        $user->update([
            'password' => Hash::make($validated['password']),
        ]);

        // Cabut token aktif sebelumnya & hapus OTP yang sudah terpakai
        $user->tokens()->delete();
        DB::table('password_reset_tokens')->where('username', $record->username)->delete();

        return response()->json([
            'success' => true,
            'status'  => true,
            'message' => 'Password berhasil diubah. Silakan login menggunakan password baru Anda.',
        ]);
    }

    private function normalizePhone(string $phone): string
    {
        $clean = preg_replace('/[^0-9]/', '', $phone);
        if (str_starts_with($clean, '62')) {
            return '0' . substr($clean, 2);
        }
        return $clean;
    }

    private function maskPhone(string $phone): string
    {
        $len = strlen($phone);
        if ($len <= 6) {
            return $phone;
        }
        return substr($phone, 0, 4) . str_repeat('*', $len - 7) . substr($phone, -3);
    }

    private function dispatchPhoneOtp(string $phone, string $message): void
    {
        Log::info("[OTP SMS/WA -> {$phone}] {$message}");

        $gatewayToken = env('OTP_GATEWAY_TOKEN');
        $gatewayUrl   = env('OTP_GATEWAY_URL', 'https://api.fonnte.com/send');

        if (!empty($gatewayToken)) {
            try {
                Http::withHeaders(['Authorization' => $gatewayToken])
                    ->post($gatewayUrl, [
                        'target'  => $phone,
                        'message' => $message,
                    ]);
            } catch (\Throwable $e) {
                Log::error('Gagal mengirim OTP ke gateway: ' . $e->getMessage());
            }
        }
    }
}
