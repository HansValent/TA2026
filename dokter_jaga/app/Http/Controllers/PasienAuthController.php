<?php

namespace App\Http\Controllers;

use App\Models\Pasien;
use App\Models\Role;
use App\Models\Users;
use Carbon\Carbon;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Hash;

class PasienAuthController extends Controller
{
    /**
     * Mengambil seluruh permission milik user (dari role_permission & user_permission)
     * dan memastikan nilai kembalian bertipe native PHP array.
     */
    private function resolvePermissions(Users $user): array
    {
        $user->loadMissing(['roles', 'permissions']);

        $roleIds = $user->roles->pluck('id')->filter()->values()->toArray();

        $rolePermissions = collect();
        if (!empty($roleIds)) {
            $rolePermissions = DB::table('role_permission')
                ->join('permissions', 'role_permission.permission_id', '=', 'permissions.id')
                ->whereIn('role_permission.role_id', $roleIds)
                ->pluck('permissions.permission_name');
        }

        $directPermissions = $user->permissions->pluck('permission_name');

        $merged = $rolePermissions
            ->merge($directPermissions)
            ->filter(fn ($perm) => is_string($perm) && trim($perm) !== '');

        if (!$merged->contains('pasien.portal.access')) {
            $merged->push('pasien.portal.access');
        }

        return $merged->unique()->values()->toArray();
    }

    public function login(Request $request)
    {
        $validated = $request->validate([
            'username'      => 'nullable|string',
            'identifier'    => 'nullable|string',
            'nik'           => 'nullable|string',
            'no_rm'         => 'nullable|string',
            'password'      => 'nullable|string',
            'tanggal_lahir' => 'nullable|string',
        ]);

        $loginId = trim((string) (
            $validated['username']
            ?? $validated['identifier']
            ?? $validated['nik']
            ?? $validated['no_rm']
            ?? ''
        ));

        $passInput = trim((string) (
            $validated['password']
            ?? $validated['tanggal_lahir']
            ?? ''
        ));

        if ($loginId === '' || $passInput === '') {
            return response()->json([
                'success' => false,
                'status'  => false,
                'message' => 'Username (NIK / No. RM) dan Password wajib diisi.',
            ], 422);
        }

        $pasien = Pasien::with(['user.roles', 'user.permissions'])
            ->where(function ($query) use ($loginId) {
                $query->where('no_rm', $loginId)
                    ->orWhere('nik', $loginId)
                    ->orWhereHas('user', function ($u) use ($loginId) {
                        $u->where('username', $loginId);
                    });
            })
            ->first();

        if (!$pasien || !$pasien->user) {
            return response()->json([
                'success' => false,
                'status'  => false,
                'message' => 'Akun pasien tidak ditemukan. Periksa kembali No. RM, NIK, atau Username Anda.',
            ], 401);
        }

        $user = $pasien->user;
        $roleNames = $user->roles->pluck('role_name')->values()->toArray();

        // Tolak akun khusus Admin / Dokter agar masuk lewat halaman login staf
        $isPasien = collect($roleNames)->contains(fn ($r) => strcasecmp($r, 'Pasien') === 0);
        if (!empty($roleNames) && !$isPasien) {
            return response()->json([
                'success' => false,
                'status'  => false,
                'message' => 'Akun Admin atau Dokter silakan masuk melalui halaman Login Admin / Dokter.',
            ], 403);
        }

        // Format tanggal_lahir ke string Y-m-d agar aman dari casting Carbon
        $dobFormatted = $pasien->tanggal_lahir
            ? Carbon::parse($pasien->tanggal_lahir)->format('Y-m-d')
            : null;

        $isHashValid = !empty($user->password) && Hash::check($passInput, $user->password);
        $isDobValid  = $dobFormatted !== null && $passInput === $dobFormatted;

        if (!$isHashValid && !$isDobValid) {
            return response()->json([
                'success' => false,
                'status'  => false,
                'message' => 'Password salah. Gunakan password Anda atau tanggal lahir format TTTT-BB-DD (contoh: 2000-01-01).',
            ], 401);
        }

        if ($user->status !== 'active') {
            return response()->json([
                'success' => false,
                'status'  => false,
                'message' => 'Akun pasien tidak aktif. Silakan hubungi bagian pendaftaran.',
            ], 403);
        }

        // Sinkronkan hash password jika user belum memiliki password ter-hash
        if (empty($user->password) && $isDobValid) {
            $user->update(['password' => Hash::make($dobFormatted)]);
        }

        if (empty($roleNames)) {
            $roleNames = ['Pasien'];
        }

        $permissions = $this->resolvePermissions($user);
        $token = $user->createToken('pasien-portal')->plainTextToken;

        return response()->json([
            'success'     => true,
            'status'      => true,
            'message'     => 'Login pasien berhasil.',
            'token'       => $token,
            'roles'       => $roleNames,
            'permissions' => $permissions,
            'pasien'      => $pasien,
            'redirect_to' => '/pasien',
            'user'        => [
                'id'          => $user->id,
                'name'        => $pasien->nama_lengkap,
                'username'    => $user->username,
                'status'      => $user->status,
                'roles'       => $roleNames,
                'permissions' => $permissions,
                'pasien'      => $pasien,
            ],
        ]);
    }

    public function register(Request $request)
    {
        $validated = $request->validate([
            'username'       => 'nullable|string|max:100|unique:users,username',
            'nik'            => 'required|string|max:20|unique:pasien,nik',
            'nama_lengkap'   => 'required|string|max:150',
            'tanggal_lahir'  => 'required|date_format:Y-m-d',
            'jenis_kelamin'  => 'required|in:L,P',
            'no_hp'          => 'required|string|max:30',
            'alamat'         => 'nullable|string',
            'golongan_darah' => 'nullable|string|max:5',
            'riwayat_alergi' => 'nullable|string',
        ]);

        return DB::transaction(function () use ($validated) {
            $prefix = 'RM-' . now()->format('Ym') . '-';
            $lastPasien = Pasien::where('no_rm', 'like', $prefix . '%')
                ->orderByDesc('id_pasien')
                ->lockForUpdate()
                ->first();

            $nextUrut = $lastPasien ? ((int) substr($lastPasien->no_rm, -4)) + 1 : 1;
            $noRm = $prefix . str_pad((string) $nextUrut, 4, '0', STR_PAD_LEFT);

            $username = !empty($validated['username'])
                ? trim($validated['username'])
                : trim($validated['nik']);
            $defaultPassword = $validated['tanggal_lahir'];

            $user = Users::create([
                'name'     => $validated['nama_lengkap'],
                'username' => $username,
                'password' => Hash::make($defaultPassword),
                'status'   => 'active',
            ]);

            $rolePasien = Role::where('role_name', 'Pasien')->first();
            if ($rolePasien) {
                $user->roles()->syncWithoutDetaching([$rolePasien->id]);
            }

            $pasien = Pasien::create([
                'user_id'        => $user->id,
                'no_rm'          => $noRm,
                'nik'            => $validated['nik'],
                'nama_lengkap'   => $validated['nama_lengkap'],
                'tanggal_lahir'  => $validated['tanggal_lahir'],
                'jenis_kelamin'  => $validated['jenis_kelamin'],
                'no_hp'          => $validated['no_hp'],
                'alamat'         => $validated['alamat'] ?? null,
                'golongan_darah' => $validated['golongan_darah'] ?? null,
                'riwayat_alergi' => $validated['riwayat_alergi'] ?? null,
            ]);

            $permissions = $this->resolvePermissions($user);
            $token = $user->createToken('pasien-portal')->plainTextToken;

            return response()->json([
                'success'     => true,
                'status'      => true,
                'message'     => "Registrasi berhasil. No. RM: {$noRm} | Username: {$username} | Password Default: {$defaultPassword}",
                'token'       => $token,
                'roles'       => ['Pasien'],
                'permissions' => $permissions,
                'pasien'      => $pasien,
                'redirect_to' => '/pasien',
                'user'        => [
                    'id'          => $user->id,
                    'name'        => $pasien->nama_lengkap,
                    'username'    => $user->username,
                    'status'      => $user->status,
                    'roles'       => ['Pasien'],
                    'permissions' => $permissions,
                    'pasien'      => $pasien,
                ],
            ], 201);
        });
    }

    public function sendForgotPasswordOtp(Request $request)
    {
        return app(AuthController::class)->sendForgotPasswordOtp($request);
    }

    public function verifyForgotPasswordOtp(Request $request)
    {
        return app(AuthController::class)->verifyForgotPasswordOtp($request);
    }

    public function resetPasswordWithOtp(Request $request)
    {
        return app(AuthController::class)->resetPasswordWithOtp($request);
    }
}
