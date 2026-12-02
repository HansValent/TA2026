// src/hooks/useJadwalDisplay.ts
"use client";

import { useEffect, useMemo, useState, useRef, useCallback } from "react";
import dayjs from "dayjs";
import "dayjs/locale/id";
import { DragEndEvent } from "@dnd-kit/core";
import { arrayMove } from "@dnd-kit/sortable";
import { useJadwalSocket } from "@/hooks/useJadwalSocket";
import {
  getposisiDisplay,
  getJadwalDisplay,
  getPJDisplay,
  reorderposisi,
  MoD,
  getMoD,
} from "@/services/jadwalService";

import type { PenanggungJawab, Posisi, Jadwal } from "@/lib/type";

/* ================= TYPES ================= */
type ParamedicItem = {
  id: number;
  id_paramedic: number;
  nama: string;
  jenis_paramedic?: string;
  peran?: string;
  tipe_jaga?: string;
};

type DisplayItem = {
  id: number;
  posisi: string;
  paramedic: ParamedicItem[];
  urutan: number;
  kategori_id: number | null;
};

type DisplayGroup = {
  kategori: string;
  kategori_urutan: number;
  kategori_id: number | null;
  items: DisplayItem[];
};

interface PosisiDisplayRecord extends Posisi {
  id?: number;
  kategori_nama?: string | null;
  kategori_urutan?: number | null;
}

interface JadwalDisplayRecord extends Jadwal {
  posisi_id?: number;
  paramedic_id?: number;
  paramedic_nama?: string;
  paramedic_jenis_paramedic?: string | null;
  jenis_paramedic?: string | null;
  posisi?: {
    id?: number;
    id_posisi?: number;
    nama_posisi?: string;
  };
  paramedic?: {
    id_paramedic?: number;
    nama_paramedic?: string;
    jenis_paramedic?: string | null;
  };
}

interface ReorderPosisiItemPayload {
  id: number;
  id_posisi: number;
  urutan: number;
  kategori_id: number | null;
}

/* ================= HELPERS ================= */
function extractList<T>(res: unknown): T[] {
  if (Array.isArray(res)) return res as T[];
  if (res && typeof res === "object" && "data" in res) {
    const data = (res as { data?: unknown }).data;
    if (Array.isArray(data)) return data as T[];
  }
  return [];
}

function extractModSingle(res: unknown): MoD | null {
  if (!res) return null;
  if (Array.isArray(res)) {
    return (res[0] as MoD) ?? null;
  }
  if (typeof res === "object" && "data" in res) {
    const data = (res as { data?: unknown }).data;
    if (Array.isArray(data)) return (data[0] as MoD) ?? null;
    if (data && typeof data === "object") return data as MoD;
    return null;
  }
  if (typeof res === "object" && ("nama" in res || "nama_paramedic" in res || "shift" in res)) {
    return res as MoD;
  }
  return null;
}

/* ================= HOOK ================= */
export const useJadwalDisplay = () => {
  const [tanggal, setTanggal] = useState(dayjs().format("YYYY-MM-DD"));

  const [posisi, setposisi] = useState<PosisiDisplayRecord[]>([]);
  const [jadwal, setJadwal] = useState<JadwalDisplayRecord[]>([]);
  const [pjToday, setPjToday] = useState<PenanggungJawab | null>(null);
  const [modData, setModData] = useState<MoD | null>(null);
  const [loading, setLoading] = useState(false);

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedJadwal, setSelectedJadwal] = useState<Jadwal | null>(null);

  const isFetchingRef = useRef(false);

  // Fetch seluruh data display (mendukung mode silent untuk polling & WebSocket)
  const fetchData = useCallback(
    async (silent = false) => {
      if (isFetchingRef.current) return;
      isFetchingRef.current = true;

      if (!silent) {
        // Tunda 1 microtask agar tidak memicu react-hooks/set-state-in-effect saat dipanggil dari useEffect
        await Promise.resolve();
        setLoading(true);
      }

      try {
        const [posisiRes, jadwalRes, pjRes, modRes] = await Promise.all([
          getposisiDisplay(),
          getJadwalDisplay({ tanggal }),
          getPJDisplay(tanggal),
          getMoD(tanggal).catch(() => ({
            success: false,
            offline: true,
            data: null,
          })),
        ]);

        const posisiList = extractList<PosisiDisplayRecord>(posisiRes);
        const jadwalList = extractList<JadwalDisplayRecord>(jadwalRes);
        const pjList = extractList<PenanggungJawab>(pjRes);

        setposisi(posisiList);
        setJadwal(jadwalList);

        const matchedPj =
          pjList.find(
            (item) => dayjs(item.tanggal).format("YYYY-MM-DD") === tanggal
          ) ??
          pjList[0] ??
          null;
        setPjToday(matchedPj);

        setModData(extractModSingle(modRes));
      } catch (err) {
        console.warn("Gagal memuat sebagian data display:", err);
      } finally {
        isFetchingRef.current = false;
        setLoading(false);
      }
    },
    [tanggal]
  );

  // Auto fetch saat tanggal berubah atau komponen pertama kali dimuat
  useEffect(() => {
    let isMounted = true;
    const load = async () => {
      if (!isMounted) return;
      await fetchData(false);
    };
    void load();
    return () => {
      isMounted = false;
    };
  }, [fetchData]);

  // Polling MoD setiap 5 detik
  useEffect(() => {
    const interval = setInterval(async () => {
      try {
        const modRes = await getMoD(tanggal);
        setModData(extractModSingle(modRes));
      } catch (e) {
        console.warn("MoD polling error:", e);
      }
    }, 5000);
    return () => clearInterval(interval);
  }, [tanggal]);

  // Sinkronisasi real-time WebSocket (mode silent agar tidak berkedip loading)
  const socketEvents = useMemo(
    () => ["jadwal-updated", "posisi-updated", "pj-updated"],
    []
  );
  useJadwalSocket(
    socketEvents,
    useCallback(() => {
      void fetchData(true);
    }, [fetchData])
  );

  /* ================= COMPUTED ================= */
  const displayData: DisplayGroup[] = useMemo(() => {
    const grouped: Record<string, DisplayGroup> = {};

    const jadwalHariIni = jadwal.filter(
      (j) => dayjs(j.tanggal).format("YYYY-MM-DD") === tanggal
    );

    posisi.forEach((s) => {
      const posisiId = s.id_posisi ?? s.id ?? 0;
      const kategori =
        s.nama_kategori || s.kategori_nama || "Tanpa Kategori";

      if (!grouped[kategori]) {
        grouped[kategori] = {
          kategori,
          kategori_urutan: s.kategori_urutan ?? 0,
          kategori_id: s.kategori_id ?? null,
          items: [],
        };
      }

      const paramedicMap = new Map<number, ParamedicItem>();

      jadwalHariIni
        .filter((j) => {
          const jPosisiId =
            j.posisi?.id_posisi ??
            j.posisi?.id ??
            j.posisi_id ??
            j.id_posisi ??
            0;
          return jPosisiId === posisiId;
        })
        .forEach((j) => {
          const paramedicId =
            j.paramedic?.id_paramedic ??
            j.paramedic_id ??
            j.id_paramedic ??
            0;
          const paramedicNama =
            j.paramedic?.nama_paramedic ??
            j.paramedic_nama ??
            j.nama_paramedic ??
            "-";
          const jenisParamedic =
            j.paramedic?.jenis_paramedic ??
            j.paramedic_jenis_paramedic ??
            j.jenis_paramedic ??
            "";

          paramedicMap.set(j.id, {
            id: j.id,
            id_paramedic: paramedicId,
            nama: paramedicNama,
            jenis_paramedic: jenisParamedic,
            peran: j.peran || "-",
            tipe_jaga: j.tipe_jaga || "-",
          });
        });

      grouped[kategori].items.push({
        id: posisiId,
        posisi: s.nama_posisi,
        paramedic: [...paramedicMap.values()],
        urutan: s.urutan ?? 0,
        kategori_id: s.kategori_id ?? null,
      });
    });

    return Object.values(grouped)
      .sort((a, b) => a.kategori_urutan - b.kategori_urutan)
      .map((group) => ({
        ...group,
        items: group.items.sort((a, b) => a.urutan - b.urutan),
      }));
  }, [posisi, jadwal, tanggal]);

  /* ================= CLICK ================= */
  const onClickParamedic = (item: ParamedicItem) => {
    const found = jadwal.find((j) => j.id === item.id);
    if (found) {
      setSelectedJadwal(found);
      setIsModalOpen(true);
    }
  };

  /* ================= REORDER ================= */
  const handleReorderposisi = async (items: ReorderPosisiItemPayload[]) => {
    try {
      await reorderposisi(items);
      await fetchData(true);
    } catch (err) {
      console.warn("Reorder posisi error:", err);
    }
  };

  /* ================= GLOBAL DRAG ================= */
  const handleDragEndGlobal = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const activeId = Number(active.id);
    const overId = Number(over.id);

    const sourceGroup = displayData.find((group) =>
      group.items.some((i: DisplayItem) => i.id === activeId)
    );
    const targetGroup = displayData.find((group) =>
      group.items.some((i: DisplayItem) => i.id === overId)
    );
    if (!sourceGroup || !targetGroup) return;

    const sourceIndex = sourceGroup.items.findIndex(
      (i: DisplayItem) => i.id === activeId
    );
    const targetIndex = targetGroup.items.findIndex(
      (i: DisplayItem) => i.id === overId
    );
    if (sourceIndex === -1 || targetIndex === -1) return;

    let newSourceItems = [...sourceGroup.items];
    const newTargetItems = [...targetGroup.items];

    if (sourceGroup === targetGroup) {
      newSourceItems = arrayMove(newSourceItems, sourceIndex, targetIndex);
      const payload: ReorderPosisiItemPayload[] = newSourceItems.map(
        (item, index) => ({
          id: item.id,
          id_posisi: item.id,
          urutan: index + 1,
          kategori_id: item.kategori_id,
        })
      );
      await handleReorderposisi(payload);
      return;
    }

    const [moved] = newSourceItems.splice(sourceIndex, 1);
    const updatedMoved: DisplayItem = {
      ...moved,
      kategori_id: targetGroup.kategori_id,
    };
    newTargetItems.splice(targetIndex, 0, updatedMoved);

    const payload: ReorderPosisiItemPayload[] = [
      ...newSourceItems.map((item, index) => ({
        id: item.id,
        id_posisi: item.id,
        urutan: index + 1,
        kategori_id: item.kategori_id,
      })),
      ...newTargetItems.map((item, index) => ({
        id: item.id,
        id_posisi: item.id,
        urutan: index + 1,
        kategori_id: item.kategori_id,
      })),
    ];
    await handleReorderposisi(payload);
  };

  /* ================= RETURN ================= */
  return {
    tanggal,
    tanggalDisplay: dayjs(tanggal).locale("id").format("ddd, DD MMMM YYYY"),
    setTanggal,
    displayData,
    loading,
    onClickParamedic,
    isModalOpen,
    setIsModalOpen,
    selectedJadwal,
    reloadData: fetchData,
    pjToday,
    modData,
    handleReorderposisi,
    handleDragEndGlobal,
  };
};