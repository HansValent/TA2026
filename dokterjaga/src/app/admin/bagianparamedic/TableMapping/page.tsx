"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import { useRouter } from "next/navigation";
import {
  getposisi,
  getBagianParamedic,
  getBagianParamedicView,
  deleteBagianParamedic,
  restoreBagianParamedic,
  permanentDeleteBagianParamedic,
  type BagianParamedicItem,
  type PosisiItem,
} from "@/services/jadwalService";
import { useAuth } from "@/app/admin/context/AuthContext";
import { useConfirm } from "@/app/admin/context/ConfirmContext";
import { Toast } from "@/components/Toast";
import { useExportTemplate } from "@/hooks/useExportTemplate";
import {
  Search,
  Trash2,
  RotateCcw,
  Plus,
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  CheckCircle2,
  XCircle,
  FileSpreadsheet,
} from "lucide-react";

type StatusFilter = "aktif" | "deleted" | "semua";

interface NormalizedPosisi extends Omit<PosisiItem, "urutan"> {
  id: number;
  urutan?: number;
  deleted_at?: string | null;
}

interface NormalizedMapping extends BagianParamedicItem {
  id: number;
  deleted_at?: string | null;
}

interface GroupedParamedicRow {
  rowKey: string;
  id_paramedic: number;
  nama_paramedic: string;
  jenis_paramedic: string;
  npk: string;
  mappings: NormalizedMapping[];
  hasDeleted: boolean;
  allDeleted: boolean;
}

const PER_PAGE = 10;

export default function TableMappingPage() {
  const router = useRouter();
  const { hasPermission } = useAuth();
  const confirm = useConfirm();
  const { download: downloadTemplate, loading: downloading } =
    useExportTemplate();

  const [mappings, setMappings] = useState<NormalizedMapping[]>([]);
  const [posisiList, setPosisiList] = useState<NormalizedPosisi[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [statusFilter, setStatusFilter] = useState<StatusFilter>("aktif");
  const [searchQuery, setSearchQuery] = useState<string>("");
  const [page, setPage] = useState<number>(1);

  const [toast, setToast] = useState<{
    message: string;
    type: "success" | "error";
  } | null>(null);

  const showToast = useCallback(
    (message: string, type: "success" | "error" = "success") => {
      setToast({ message, type });
    },
    []
  );

  const canCreate = hasPermission("bagian_paramedic.create");
  const canDelete = hasPermission("bagian_paramedic.delete");
  const canRestore = hasPermission("bagian_paramedic.restore");

  const isItemDeleted = useCallback(
    (item: { is_deleted?: number; deleted_at?: string | null }) =>
      Number(item.is_deleted ?? 0) === 1 || Boolean(item.deleted_at),
    []
  );

  // ================= LOAD DATA =================
  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [bagianRes, posisiRes] = await Promise.all([
        getBagianParamedicView().catch(() => getBagianParamedic()),
        getposisi(),
      ]);

      const rawBagian = Array.isArray(bagianRes)
        ? bagianRes
        : (bagianRes as { data?: BagianParamedicItem[] })?.data ?? [];

      const normalizedBagian: NormalizedMapping[] = rawBagian.map(
        (item, index) => {
          const resolvedId = Number(
            item.id_bagian_paramedic ??
              (item as { id?: number }).id ??
              index + 1
          );
          return {
            ...item,
            id: resolvedId,
            id_bagian_paramedic: Number(
              item.id_bagian_paramedic ?? resolvedId
            ),
          };
        }
      );
      setMappings(normalizedBagian);

      const rawPosisi = Array.isArray(posisiRes)
        ? posisiRes
        : (posisiRes as { data?: PosisiItem[] })?.data ?? [];

      const normalizedPosisi: NormalizedPosisi[] = rawPosisi
        .map((item, index) => {
          const resolvedId = Number(
            item.id_posisi ?? (item as { id?: number }).id ?? index + 1
          );
          return {
            ...item,
            id: resolvedId,
            id_posisi: Number(item.id_posisi ?? resolvedId),
            urutan: item.urutan ?? undefined,
          };
        })
        .sort((a, b) => (a.urutan ?? 999) - (b.urutan ?? 999));

      setPosisiList(normalizedPosisi);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Gagal mengambil data mapping bagian paramedic";
      showToast(msg, "error");
    } finally {
      setLoading(false);
    }
  }, [showToast]);

  useEffect(() => {
    void fetchData();
  }, [fetchData]);

  // Reset ke halaman 1 ketika filter atau kata kunci pencarian berubah
  useEffect(() => {
    setPage(1);
  }, [statusFilter, searchQuery]);

  // ================= FILTER KOLOM POSISI AKTIF =================
  const activePosisiColumns = useMemo(() => {
    return posisiList.filter((p) => !isItemDeleted(p));
  }, [posisiList, isItemDeleted]);

  // ================= KELOMPOKKAN MAPPING PER DOKTER/PARAMEDIC =================
  const groupedRows = useMemo<GroupedParamedicRow[]>(() => {
    const filteredMappings = mappings.filter((m) => {
      const deleted = isItemDeleted(m);
      if (statusFilter === "aktif") return !deleted;
      if (statusFilter === "deleted") return deleted;
      return true;
    });

    const mapByParamedic = new Map<string, GroupedParamedicRow>();

    filteredMappings.forEach((m, idx) => {
      const paramedicId = Number(m.id_paramedic ?? 0);
      const groupKey =
        paramedicId > 0 ? `paramedic-${paramedicId}` : `mapping-${m.id}-${idx}`;

      const existing = mapByParamedic.get(groupKey);
      const rawRecord = m as NormalizedMapping & {
        npk?: string | null;
        paramedic?: {
          nama_paramedic?: string;
          jenis_paramedic?: string | null;
          npk?: string | null;
        };
      };

      const nama =
        m.nama_paramedic || rawRecord.paramedic?.nama_paramedic || "-";
      const jenis =
        m.jenis_paramedic || rawRecord.paramedic?.jenis_paramedic || "-";
      const npk = rawRecord.npk || rawRecord.paramedic?.npk || "-";

      if (!existing) {
        mapByParamedic.set(groupKey, {
          rowKey: groupKey,
          id_paramedic: paramedicId,
          nama_paramedic: nama,
          jenis_paramedic: jenis,
          npk,
          mappings: [m],
          hasDeleted: isItemDeleted(m),
          allDeleted: isItemDeleted(m),
        });
      } else {
        existing.mappings.push(m);
        const deletedFlag = isItemDeleted(m);
        if (deletedFlag) existing.hasDeleted = true;
        if (!deletedFlag) existing.allDeleted = false;
      }
    });

    const rows = Array.from(mapByParamedic.values()).sort((a, b) =>
      a.nama_paramedic.localeCompare(b.nama_paramedic, "id")
    );

    if (!searchQuery.trim()) return rows;

    const kw = searchQuery.toLowerCase();
    return rows.filter((row) => {
      const matchDokter =
        row.nama_paramedic.toLowerCase().includes(kw) ||
        row.jenis_paramedic.toLowerCase().includes(kw) ||
        row.npk.toLowerCase().includes(kw);

      const matchPosisi = row.mappings.some((m) =>
        (m.nama_posisi || "").toLowerCase().includes(kw)
      );

      return matchDokter || matchPosisi;
    });
  }, [mappings, statusFilter, searchQuery, isItemDeleted]);

  // ================= PAGINASI =================
  const totalPages = Math.max(1, Math.ceil(groupedRows.length / PER_PAGE));
  const paginatedData = useMemo(() => {
    const start = (page - 1) * PER_PAGE;
    return groupedRows.slice(start, start + PER_PAGE);
  }, [groupedRows, page]);

  // ================= AKSI HAPUS / RESTORE / HAPUS PERMANEN =================
  const handleDeleteMapping = async (mapping: NormalizedMapping) => {
    const targetId = mapping.id_bagian_paramedic || mapping.id;
    const posisiNama =
      mapping.nama_posisi ||
      posisiList.find((p) => p.id === mapping.id_posisi)?.nama_posisi ||
      "posisi ini";

    const ok = await confirm({
      title: "Hapus Mapping Bagian",
      message: `Yakin ingin menghapus penugasan "${mapping.nama_paramedic ?? "Dokter"}" pada ${posisiNama}?`,
      confirmText: "Hapus",
      variant: "danger",
    });
    if (!ok) return;

    try {
      await deleteBagianParamedic(targetId);
      showToast("Mapping bagian berhasil dihapus.", "success");
      await fetchData();
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Gagal menghapus mapping bagian";
      showToast(msg, "error");
    }
  };

  const handleRestoreMapping = async (mapping: NormalizedMapping) => {
    const targetId = mapping.id_bagian_paramedic || mapping.id;
    const ok = await confirm({
      title: "Pulihkan Mapping Bagian",
      message: `Pulihkan penugasan "${mapping.nama_paramedic ?? "Dokter"}" pada ${mapping.nama_posisi ?? "posisi ini"}?`,
      confirmText: "Pulihkan",
      variant: "info",
    });
    if (!ok) return;

    try {
      await restoreBagianParamedic(targetId);
      showToast("Mapping bagian berhasil dipulihkan.", "success");
      await fetchData();
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Gagal memulihkan mapping bagian";
      showToast(msg, "error");
    }
  };

  const handlePermanentDeleteMapping = async (mapping: NormalizedMapping) => {
    const targetId = mapping.id_bagian_paramedic || mapping.id;
    const ok = await confirm({
      title: "Hapus Permanen Mapping",
      message: `Data mapping "${mapping.nama_paramedic ?? "Dokter"}" akan dihapus permanen dan tidak dapat dikembalikan. Lanjutkan?`,
      confirmText: "Hapus Permanen",
      variant: "danger",
    });
    if (!ok) return;

    try {
      await permanentDeleteBagianParamedic(targetId);
      showToast("Mapping bagian berhasil dihapus permanen.", "success");
      await fetchData();
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : "Gagal menghapus permanen mapping bagian";
      showToast(msg, "error");
    }
  };

  const handleDownloadTemplate = async () => {
    try {
      await downloadTemplate("paramedic");
      showToast("Template Excel berhasil diunduh.", "success");
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Gagal mengunduh template Excel";
      showToast(msg, "error");
    }
  };

  const totalColSpan = 4 + activePosisiColumns.length + 1;

  return (
    <div className="space-y-6">
      {toast && (
        <Toast
          message={toast.message}
          type={toast.type}
          onClose={() => setToast(null)}
        />
      )}

      {/* ================= HEADER ================= */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 bg-white p-5 rounded-xl border border-slate-200 shadow-xs">
        <div>
          <div className="flex items-center gap-2 text-xs text-slate-500 mb-1">
            <button
              type="button"
              onClick={() => router.push("/admin/bagianparamedic")}
              className="inline-flex items-center gap-1 text-emerald-700 hover:underline font-medium"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              Kembali ke Daftar Bagian
            </button>
          </div>
          <h1 className="text-xl font-bold text-slate-800">
            Matriks Mapping Bagian &amp; Posisi Paramedic
          </h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Pemetaan penugasan dokter/paramedic ke masing-masing bagian atau
            poliklinik.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            disabled={downloading}
            onClick={() => void handleDownloadTemplate()}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold rounded-lg border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-50"
          >
            <FileSpreadsheet className="w-4 h-4 text-emerald-600" />
            {downloading ? "Mengunduh..." : "Template Excel"}
          </button>

          {canCreate && (
            <button
              type="button"
              onClick={() => router.push("/admin/bagianparamedic")}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold rounded-lg bg-emerald-600 text-white hover:bg-emerald-700 shadow-xs"
            >
              <Plus className="w-4 h-4" />
              Kelola Penugasan
            </button>
          )}
        </div>
      </div>

      {/* ================= FILTER & SEARCH BAR ================= */}
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3 bg-white p-4 rounded-xl border border-slate-200 shadow-xs">
        <div className="flex items-center gap-1.5 bg-slate-100 p-1 rounded-lg w-fit">
          {(
            [
              { key: "aktif", label: "Aktif" },
              { key: "deleted", label: "Dihapus" },
              { key: "semua", label: "Semua" },
            ] as const
          ).map((tab) => (
            <button
              key={tab.key}
              type="button"
              onClick={() => setStatusFilter(tab.key)}
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                statusFilter === tab.key
                  ? "bg-white text-emerald-700 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          <div className="relative w-full sm:w-75">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari Nama Dokter, NPK, atau Posisi..."
              className="w-full pl-9 pr-3 py-2 text-xs border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-emerald-500/30 focus:border-emerald-500"
            />
          </div>

          <span className="text-xs text-slate-500 whitespace-nowrap">
            Halaman <strong>{page}</strong> dari <strong>{totalPages}</strong> (
            {groupedRows.length} dokter)
          </span>
        </div>
      </div>

      {/* ================= TABEL MATRIKS MAPPING ================= */}
      <div className="bg-white rounded-xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-700 font-semibold uppercase tracking-wider">
                <th className="py-3 px-3 w-12 text-center sticky left-0 bg-slate-50 z-10 border-r border-slate-200">
                  No
                </th>
                <th className="py-3 px-3 min-w-48 sticky left-12 bg-slate-50 z-10 border-r border-slate-200">
                  Nama Dokter / Paramedic
                </th>
                <th className="py-3 px-3 min-w-28 border-r border-slate-200">
                  Jenis
                </th>
                <th className="py-3 px-3 min-w-28 border-r border-slate-200">
                  NPK
                </th>
                {activePosisiColumns.map((pos, posIdx) => (
                  <th
                    key={`col-pos-${pos.id || pos.id_posisi || posIdx}`}
                    className="py-3 px-3 text-center min-w-32 border-r border-slate-200 whitespace-nowrap"
                    title={pos.nama_posisi}
                  >
                    {pos.nama_posisi}
                  </th>
                ))}
                <th className="py-3 px-3 text-center min-w-28">Status</th>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-200">
              {loading ? (
                <tr>
                  <td
                    colSpan={totalColSpan}
                    className="py-10 text-center text-slate-500"
                  >
                    Memuat matriks mapping bagian paramedic...
                  </td>
                </tr>
              ) : paginatedData.length === 0 ? (
                <tr>
                  <td
                    colSpan={totalColSpan}
                    className="py-10 text-center text-slate-500 italic"
                  >
                    Tidak ada data mapping bagian paramedic yang ditemukan.
                  </td>
                </tr>
              ) : (
                paginatedData.map((row, idx) => {
                  const no = (page - 1) * PER_PAGE + idx + 1;

                  return (
                    <tr
                      key={row.rowKey}
                      className={`transition-colors hover:bg-slate-50/80 ${
                        row.allDeleted ? "bg-red-50/60 text-red-900" : ""
                      }`}
                    >
                      <td className="py-3 px-3 text-center font-medium text-slate-600 sticky left-0 bg-white z-10 border-r border-slate-200">
                        {no}
                      </td>
                      <td className="py-3 px-3 font-semibold text-slate-800 sticky left-12 bg-white z-10 border-r border-slate-200">
                        {row.nama_paramedic}
                      </td>
                      <td className="py-3 px-3 text-slate-600 border-r border-slate-200">
                        <span className="inline-flex px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 font-medium">
                          {row.jenis_paramedic}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-slate-600 border-r border-slate-200 font-mono">
                        {row.npk}
                      </td>

                      {activePosisiColumns.map((pos, posIdx) => {
                        const posId = pos.id || pos.id_posisi;
                        const matchedMapping = row.mappings.find(
                          (m) => Number(m.id_posisi) === Number(posId)
                        );
                        const cellKey = `${row.rowKey}-pos-${posId || posIdx}`;

                        if (!matchedMapping) {
                          return (
                            <td
                              key={cellKey}
                              className="py-3 px-3 text-center text-slate-300 border-r border-slate-200"
                            >
                              -
                            </td>
                          );
                        }

                        const deletedCell = isItemDeleted(matchedMapping);

                        return (
                          <td
                            key={cellKey}
                            className={`py-2.5 px-2 text-center border-r border-slate-200 ${
                              deletedCell ? "bg-red-50/80" : "bg-emerald-50/30"
                            }`}
                          >
                            <div className="inline-flex items-center justify-center gap-1.5">
                              {deletedCell ? (
                                <span
                                  className="inline-flex items-center gap-1 text-red-600 font-semibold"
                                  title="Mapping dihapus"
                                >
                                  <XCircle className="w-4 h-4" />
                                </span>
                              ) : (
                                <span
                                  className="inline-flex items-center gap-1 text-emerald-600 font-semibold"
                                  title={`Aktif di ${pos.nama_posisi}`}
                                >
                                  <CheckCircle2 className="w-4 h-4" />
                                </span>
                              )}

                              {!deletedCell && canDelete && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleDeleteMapping(matchedMapping)
                                  }
                                  title="Hapus mapping posisi ini"
                                  className="p-1 rounded text-slate-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}

                              {deletedCell && canRestore && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handleRestoreMapping(matchedMapping)
                                  }
                                  title="Pulihkan mapping posisi ini"
                                  className="p-1 rounded text-emerald-600 hover:bg-emerald-100 transition-colors"
                                >
                                  <RotateCcw className="w-3.5 h-3.5" />
                                </button>
                              )}

                              {deletedCell && canDelete && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    void handlePermanentDeleteMapping(
                                      matchedMapping
                                    )
                                  }
                                  title="Hapus permanen"
                                  className="p-1 rounded text-red-600 hover:bg-red-100 transition-colors"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        );
                      })}

                      <td className="py-3 px-3 text-center">
                        {row.allDeleted ? (
                          <span className="inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold bg-red-100 text-red-700">
                            Dihapus
                          </span>
                        ) : (
                          <span className="inline-flex px-2 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-100 text-emerald-700">
                            {row.mappings.filter((m) => !isItemDeleted(m)).length}{" "}
                            Bagian
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>

        {/* ================= PAGINATION FOOTER ================= */}
        {totalPages > 1 && (
          <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200 bg-slate-50 text-xs">
            <span className="text-slate-600">
              Menampilkan {(page - 1) * PER_PAGE + 1} -{" "}
              {Math.min(page * PER_PAGE, groupedRows.length)} dari{" "}
              {groupedRows.length} data
            </span>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={page <= 1}
                onClick={() => setPage((p) => Math.max(1, p - 1))}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                <ChevronLeft className="w-3.5 h-3.5" />
                Sebelumnya
              </button>

              <button
                type="button"
                disabled={page >= totalPages}
                onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-md border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 disabled:opacity-40"
              >
                Berikutnya
                <ChevronRight className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}