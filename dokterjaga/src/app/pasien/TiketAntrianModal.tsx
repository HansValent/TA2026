// src/components/pasien/TiketAntrianModal.tsx
"use client";

import React from "react";
import { Printer, X, Clock, UserCheck, Calendar, Stethoscope } from "lucide-react";
import type { TiketAntrian } from "@/services/pasienService";

interface TiketAntrianModalProps {
  tiket: TiketAntrian | null;
  onClose: () => void;
}

export default function TiketAntrianModal({
  tiket,
  onClose,
}: TiketAntrianModalProps) {
  if (!tiket) return null;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-xs print:static print:bg-transparent print:p-0">
      <div className="w-full max-w-md overflow-hidden rounded-2xl bg-white shadow-2xl border border-slate-200 print:max-w-none print:rounded-none print:border-none print:shadow-none">
        {/* Header Modal (Disembunyikan saat Print) */}
        <div className="flex items-center justify-between border-b border-slate-100 bg-emerald-700 px-5 py-3.5 text-white print:hidden">
          <div className="flex items-center gap-2">
            <Printer className="h-4 w-4" />
            <span className="text-sm font-semibold">
              Pratinjau Tiket Nomor Antrian
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg p-1 text-emerald-100 hover:bg-emerald-600 hover:text-white"
            aria-label="Tutup"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* AREA KHUSUS CETAK STRUK */}
        <div id="area-cetak-antrian" className="p-6 text-slate-800 print:p-2">
          {/* Kop Rumah Sakit */}
          <div className="border-b-2 border-dashed border-slate-300 pb-4 text-center">
            <p className="text-xs font-bold uppercase tracking-widest text-emerald-700">
              {tiket.rumah_sakit || "RS St. Carolus"}
            </p>
            <h2 className="mt-0.5 text-base font-bold text-slate-900">
              BUKTI PENDAFTARAN &amp; ANTRIAN POLI
            </h2>
            <p className="mt-1 font-mono text-xs text-slate-500">
              Kode Booking: <strong className="text-slate-800">{tiket.kode_booking}</strong>
            </p>
          </div>

          {/* Nomor Antrian Utama */}
          <div className="my-4 rounded-xl border border-emerald-200 bg-emerald-50/70 py-4 text-center print:border-slate-400 print:bg-white">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-800">
              Nomor Antrian Anda
            </p>
            <p className="mt-1 text-4xl font-extrabold tracking-tight text-emerald-700 print:text-slate-900">
              {tiket.nomor_antrian}
            </p>
            <span className="mt-2 inline-block rounded-full bg-white px-3 py-0.5 text-xs font-semibold text-emerald-800 border border-emerald-200">
              Status: {tiket.status_antrian}
            </span>
          </div>

          {/* Info Antrian Real-time */}
          <div className="mb-4 grid grid-cols-3 gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-center text-xs print:bg-white">
            <div>
              <p className="text-slate-500 flex items-center justify-center gap-1">
                <UserCheck className="h-3.5 w-3.5 text-emerald-600" />
                Dilayani
              </p>
              <p className="mt-0.5 font-bold text-slate-900">
                {tiket.peserta_dilayani}
              </p>
            </div>
            <div className="border-x border-slate-200 px-1">
              <p className="text-slate-500">Sisa Antrean</p>
              <p className="mt-0.5 font-bold text-amber-700">
                {tiket.sisa_antrean} Pasien
              </p>
            </div>
            <div>
              <p className="text-slate-500 flex items-center justify-center gap-1">
                <Clock className="h-3.5 w-3.5 text-emerald-600" />
                Estimasi
              </p>
              <p className="mt-0.5 font-bold text-slate-900">
                {tiket.estimasi_dilayani}
              </p>
            </div>
          </div>

          {/* Detail Jadwal & Dokter */}
          <div className="space-y-2 border-y border-dashed border-slate-300 py-3.5 text-xs">
            <div className="flex justify-between gap-2">
              <span className="text-slate-500 flex items-center gap-1">
                <Stethoscope className="h-3.5 w-3.5" /> Poliklinik
              </span>
              <span className="font-semibold text-right text-slate-900">
                {tiket.poliklinik.nama_poliklinik}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Dokter Tujuan</span>
              <span className="font-semibold text-right text-slate-900">
                {tiket.dokter_konsultasi.nama_dokter}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500 flex items-center gap-1">
                <Calendar className="h-3.5 w-3.5" /> Tanggal
              </span>
              <span className="font-semibold text-right text-slate-900">
                {tiket.hari_konsultasi}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Jam Praktik</span>
              <span className="font-semibold text-right text-slate-900">
                {tiket.jam_praktik}
              </span>
            </div>
          </div>

          {/* Identitas Pasien */}
          <div className="mt-3.5 space-y-1.5 text-xs">
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">No. Rekam Medis</span>
              <span className="font-mono font-semibold text-slate-900">
                {tiket.pasien.no_rm}
              </span>
            </div>
            <div className="flex justify-between gap-2">
              <span className="text-slate-500">Nama Pasien</span>
              <span className="font-semibold text-slate-900">
                {tiket.pasien.nama_lengkap}
              </span>
            </div>
          </div>

          {/* Footer Struk */}
          <div className="mt-4 border-t border-slate-200 pt-3 text-center text-[11px] text-slate-500">
            <p>Harap hadir 15 menit sebelum estimasi waktu pelayanan.</p>
            {tiket.dicetak_pada && (
              <p className="mt-0.5">Dicetak pada: {tiket.dicetak_pada}</p>
            )}
          </div>
        </div>

        {/* Tombol Aksi Modal (Disembunyikan saat Print) */}
        <div className="flex items-center justify-end gap-2.5 border-t border-slate-100 bg-slate-50 px-5 py-3.5 print:hidden">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            Tutup
          </button>
          <button
            type="button"
            onClick={handlePrint}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2 text-xs font-semibold text-white shadow-xs hover:bg-emerald-700"
          >
            <Printer className="h-4 w-4" />
            Cetak Tiket / Simpan PDF
          </button>
        </div>
      </div>
    </div>
  );
}