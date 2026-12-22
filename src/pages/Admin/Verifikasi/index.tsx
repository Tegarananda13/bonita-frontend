import { useState, useEffect, useCallback, useRef } from "react";
import {
  LuBookOpen,
  LuCalendarDays,
  LuCheck,
  LuCircleCheck,
  LuClipboardList,
  LuCreditCard,
  LuEye,
  LuFileText,
  LuFolderOpen,
  LuHourglass,
  LuIdCard,
  LuImage,
  LuLock,
  LuPartyPopper,
  LuPlane,
  LuRefreshCw,
  LuScrollText,
  LuSearch,
  LuSparkles,
  LuSyringe,
  LuTriangleAlert,
  LuUserRound,
  LuUsers,
  LuX,
} from "react-icons/lu";
import axios from "axios";
import { useAuth } from "../../../context/AuthContext";
import { useToast } from "../../../context/ToastContext";
import JamaahTravelDocs from "./JamaahTravelDocs";
import "./Verifikasi.css";

const API = import.meta.env.VITE_API_BASE_URL || "http://localhost:8080";

interface QueueItem {
  nomor_pendaftaran: string;
  nomor_invoice: string;
  nama_customer: string;
  nik_customer: string;
  total_jamaah: number;
  paket: string;
  tanggal_berangkat: string;
  total_tagihan: number;
  total_pembayaran: number;
  payment_status: string;
  document_status: string;
  tanggal_daftar: string;
  status: string;
  catatan_verifikasi_manager?: string;
  approved_by?: string;
  approved_at?: string;
  approver_nama?: string;
}

type TabType = "menunggu_verifikasi_manager" | "siap_berangkat" | "perlu_perbaikan";

interface ManagerBadges {
  menunggu_verifikasi: number;
  perlu_perbaikan: number;
  siap_berangkat: number;
}

interface DocItem {
  id: string;
  jenis: string;
  status: string;
  file: string;
  alasan_penolakan?: string;
  created_at?: string;
}

interface JamaahDetail {
  nomor_pendaftaran: string;
  nama: string;
  nik: string;
  tempat_lahir: string;
  tanggal_lahir: string;
  jenis_kelamin: string;
  no_hp: string;
  email: string;
  alamat_lengkap: string;
  ambil_perlengkapan: boolean;
  harga_perlengkapan: number;
  document_status: string;
  dokumen_persyaratan: DocItem[];
  dokumen_perjalanan: DocItem[];
}

interface PayItem {
  ID?: string;
  id?: string;
  Jumlah?: number;
  jumlah?: number;
  Status?: string;
  status?: string;
  TanggalBayar?: string;
  tanggal_bayar?: string;
  BuktiPembayaran?: string;
  bukti_pembayaran?: string;
}

export interface DetailPerbaikanItem {
  id: string;
  permintaan_perbaikan_id: string;
  nomor_pendaftaran: string;
  kategori: string;
  target_id?: string;
  jenis_dokumen?: string;
  nama_item: string;
  alasan: string;
  status: string;
  diperbaiki_pada?: string;
  diverifikasi_pada?: string;
  diverifikasi_oleh?: string;
  created_at: string;
}

export interface PermintaanPerbaikanData {
  id: string;
  nomor_pendaftaran: string;
  nomor_invoice?: string;
  catatan?: string;
  status: string;
  created_by?: string;
  created_at: string;
  updated_at: string;
  manager?: { id: string; nama: string };
  detail?: DetailPerbaikanItem[];
}

interface DetailVerifikasiData {
  pendaftaran: {
    nomor_pendaftaran: string;
    nomor_invoice: string;
    tanggal_daftar: string;
    status: string;
    document_status: string;
    payment_status: string;
    total_tagihan: number;
    total_pembayaran: number;
    total_perlengkapan: number;
    catatan_verifikasi_manager?: string;
    approved_by?: string;
    approved_at?: string;
    approver_nama?: string;
    approver?: { id?: string; nama?: string; Nama?: string; username?: string; role?: string };
  };
  paket: {
    id: string;
    nama_paket: string;
    jenis_paket: string;
    harga: number;
    tanggal_berangkat: string;
    durasi: number;
    deskripsi: string;
  };
  jamaah: JamaahDetail[];
  pembayaran: PayItem[];
  perbaikan_aktif?: PermintaanPerbaikanData | null;
  riwayat_perbaikan?: PermintaanPerbaikanData[];
}

const fmtDate = (d?: string) => {
  if (!d) return "-";
  const date = new Date(d);
  if (isNaN(date.getTime())) return "-";
  return date.toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });
};

const fmtDateTime = (d?: string) => {
  if (!d) return "-";
  const date = new Date(d);
  if (isNaN(date.getTime())) return "-";
  return date.toLocaleDateString("id-ID", {
    day: "2-digit",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
};

const fmtRupiah = (n?: number) => "Rp " + (n ?? 0).toLocaleString("id-ID");

const DocTypeIcon = ({ jenis, size = 14 }: { jenis?: string; size?: number }) => {
  switch ((jenis || "").toLowerCase()) {
    case "paspor":
      return <LuBookOpen size={size} strokeWidth={2} aria-hidden="true" />;
    case "ktp":
      return <LuIdCard size={size} strokeWidth={2} aria-hidden="true" />;
    case "kartu_keluarga":
      return <LuUsers size={size} strokeWidth={2} aria-hidden="true" />;
    case "akta_lahir":
    case "akte_lahir":
      return <LuScrollText size={size} strokeWidth={2} aria-hidden="true" />;
    case "vaksin":
      return <LuSyringe size={size} strokeWidth={2} aria-hidden="true" />;
    case "pas_foto":
    case "foto":
      return <LuImage size={size} strokeWidth={2} aria-hidden="true" />;
    default:
      return <LuFileText size={size} strokeWidth={2} aria-hidden="true" />;
  }
};

const JENIS_LABEL_MAP: Record<string, string> = {
  paspor: "Paspor",
  ktp: "KTP",
  kartu_keluarga: "Kartu Keluarga",
  akta_lahir: "Akta Lahir",
  akte_lahir: "Akta Lahir",
  vaksin: "Vaksin",
  pas_foto: "Pas Foto",
  foto: "Pas Foto",
  lainnya: "Lainnya",
};
const getDocLabel = (jenis: string) => JENIS_LABEL_MAP[jenis?.toLowerCase()] ?? jenis.replace(/_/g, " ");

export default function VerifikasiManager() {
  const { token } = useAuth();
  const { showToast } = useToast();

  const [activeTab, setActiveTab] = useState<TabType>("menunggu_verifikasi_manager");
  const [queue, setQueue] = useState<QueueItem[]>([]);
  const [badges, setBadges] = useState<ManagerBadges>({
    menunggu_verifikasi: 0,
    perlu_perbaikan: 0,
    siap_berangkat: 0,
  });
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [selectedNomor, setSelectedNomor] = useState<string | null>(
    () => new URLSearchParams(window.location.search).get("nomor")
  );

  const fetchQueue = useCallback(async (tabToFetch: TabType = activeTab) => {
    if (!token) return;
    try {
      setLoading(true);
      const [queueRes, badgeRes] = await Promise.all([
        axios.get(`${API}/manager/verifikasi?status=${tabToFetch}`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
        axios.get(`${API}/manager/badges`, {
          headers: { Authorization: `Bearer ${token}` },
        }),
      ]);
      setQueue(queueRes.data?.data || []);
      setBadges(badgeRes.data || { menunggu_verifikasi: 0, perlu_perbaikan: 0, siap_berangkat: 0 });
    } catch {
      showToast("error", "Gagal memuat data verifikasi.");
    } finally {
      setLoading(false);
    }
  }, [token, activeTab, showToast]);

  const handleTabChange = (tab: TabType) => {
    setActiveTab(tab);
    setSearch("");
    fetchQueue(tab);
  };

  useEffect(() => {
    fetchQueue(activeTab);
  }, []);

  useEffect(() => {
    const handleRefresh = () => fetchQueue(activeTab);
    window.addEventListener("admin-badge-refresh", handleRefresh);
    return () => window.removeEventListener("admin-badge-refresh", handleRefresh);
  }, [fetchQueue, activeTab]);

  const filteredQueue = queue.filter((item) => {
    const q = search.toLowerCase();
    return (
      item.nomor_pendaftaran.toLowerCase().includes(q) ||
      (item.nomor_invoice && item.nomor_invoice.toLowerCase().includes(q)) ||
      item.nama_customer.toLowerCase().includes(q) ||
      item.paket.toLowerCase().includes(q) ||
      (item.approver_nama && item.approver_nama.toLowerCase().includes(q)) ||
      (item.catatan_verifikasi_manager && item.catatan_verifikasi_manager.toLowerCase().includes(q))
    );
  });

  return (
    <div className="verifikasi-page">
      {/* ── Top Header ── */}
      <div className="verifikasi-header">
        <div className="verifikasi-title-wrap">
          <h1>Verifikasi Pendaftaran</h1>
          <p>
            Pusat pengelolaan dan pemeriksaan akhir (Final Verification) berkas dan pembayaran jamaah oleh Administration Manager.
          </p>
        </div>
      </div>

      {/* ── Stats Overview (Klik untuk switch tab) ── */}
      <div className="verifikasi-stats">
        <div
          className={`verif-stat-card ${activeTab === "menunggu_verifikasi_manager" ? "active active-amber" : ""}`}
          onClick={() => handleTabChange("menunggu_verifikasi_manager")}
          title="Klik untuk membuka tab Menunggu Verifikasi"
        >
          <div className="verif-stat-icon stat-icon-amber">
            <LuHourglass size={20} strokeWidth={2} aria-hidden="true" />
          </div>
          <div className="verif-stat-info">
            <span className="verif-stat-label">Menunggu Verifikasi</span>
            <span className="verif-stat-val">{badges.menunggu_verifikasi}</span>
            <span className="verif-stat-sub">antrean final verification</span>
          </div>
        </div>

        <div
          className={`verif-stat-card ${activeTab === "siap_berangkat" ? "active active-emerald" : ""}`}
          onClick={() => handleTabChange("siap_berangkat")}
          title="Klik untuk membuka tab Sudah Diverifikasi"
        >
          <div className="verif-stat-icon stat-icon-emerald">
            <LuCircleCheck size={20} strokeWidth={2} aria-hidden="true" />
          </div>
          <div className="verif-stat-info">
            <span className="verif-stat-label">Sudah Diverifikasi</span>
            <span className="verif-stat-val">{badges.siap_berangkat}</span>
            <span className="verif-stat-sub">disahkan Siap Berangkat</span>
          </div>
        </div>

        <div
          className={`verif-stat-card ${activeTab === "perlu_perbaikan" ? "active active-rose" : ""}`}
          onClick={() => handleTabChange("perlu_perbaikan")}
          title="Klik untuk membuka tab Perlu Perbaikan"
        >
          <div className="verif-stat-icon stat-icon-rose">
            <LuTriangleAlert size={20} strokeWidth={2} aria-hidden="true" />
          </div>
          <div className="verif-stat-info">
            <span className="verif-stat-label">Perlu Perbaikan</span>
            <span className="verif-stat-val">{badges.perlu_perbaikan}</span>
            <span className="verif-stat-sub">dikembalikan ke Admin</span>
          </div>
        </div>
      </div>

      {/* ── Tabs Navigation Bar ── */}
      <div className="verif-tabs-bar">
        <div className="verif-tabs">
          <button
            type="button"
            className={`verif-tab ${activeTab === "menunggu_verifikasi_manager" ? "active" : ""}`}
            onClick={() => handleTabChange("menunggu_verifikasi_manager")}
          >
            <LuHourglass size={14} strokeWidth={2} aria-hidden="true" />
            <span>Menunggu Verifikasi</span>
            <span className="verif-tab-badge badge-amber">{badges.menunggu_verifikasi}</span>
          </button>
          <button
            type="button"
            className={`verif-tab ${activeTab === "siap_berangkat" ? "active" : ""}`}
            onClick={() => handleTabChange("siap_berangkat")}
          >
            <LuCircleCheck size={14} strokeWidth={2} aria-hidden="true" />
            <span>Sudah Diverifikasi</span>
            <span className="verif-tab-badge badge-emerald">{badges.siap_berangkat}</span>
          </button>
          <button
            type="button"
            className={`verif-tab ${activeTab === "perlu_perbaikan" ? "active" : ""}`}
            onClick={() => handleTabChange("perlu_perbaikan")}
          >
            <LuTriangleAlert size={14} strokeWidth={2} aria-hidden="true" />
            <span>Perlu Perbaikan</span>
            <span className="verif-tab-badge badge-rose">{badges.perlu_perbaikan}</span>
          </button>
        </div>
      </div>

      {/* ── Queue Table Card ── */}
      <div className="verifikasi-card">
        <div className="verifikasi-card-header">
          <div className="verifikasi-card-title">
            {activeTab === "menunggu_verifikasi_manager" && (
              <>
                <LuHourglass size={16} strokeWidth={2} style={{ color: "#d97706" }} aria-hidden="true" />
                <span>Antrean Menunggu Verifikasi ({filteredQueue.length})</span>
              </>
            )}
            {activeTab === "siap_berangkat" && (
              <>
                <LuCircleCheck size={16} strokeWidth={2} style={{ color: "#059669" }} aria-hidden="true" />
                <span>Pendaftaran Sudah Diverifikasi ({filteredQueue.length})</span>
              </>
            )}
            {activeTab === "perlu_perbaikan" && (
              <>
                <LuTriangleAlert size={16} strokeWidth={2} style={{ color: "#e11d48" }} aria-hidden="true" />
                <span>Pendaftaran Perlu Perbaikan ({filteredQueue.length})</span>
              </>
            )}
          </div>
          <div className="verifikasi-search-wrap">
            <span className="verifikasi-search-icon" style={{ display: "inline-flex", alignItems: "center" }}>
              <LuSearch size={15} strokeWidth={2} aria-hidden="true" />
            </span>
            <input
              type="text"
              className="verifikasi-search-input"
              placeholder="Cari nomor, invoice, nama..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>

        {loading ? (
          <div style={{ textAlign: "center", padding: "3rem", color: "#64748b" }}>
            <div className="mini-spin-dark" style={{ margin: "0 auto 0.75rem" }} />
            Memuat data verifikasi...
          </div>
        ) : filteredQueue.length === 0 ? (
          <div className="verifikasi-empty">
            {activeTab === "menunggu_verifikasi_manager" && (
              <>
                <div className="verifikasi-empty-icon">
                  <LuPartyPopper size={30} strokeWidth={1.75} style={{ color: "#1a6b43" }} aria-hidden="true" />
                </div>
                <h3>Semua Pendaftaran Telah Diverifikasi</h3>
                <p>
                  Tidak ada pendaftaran yang sedang menunggu verifikasi Administration Manager saat ini.
                </p>
              </>
            )}
            {activeTab === "siap_berangkat" && (
              <>
                <div className="verifikasi-empty-icon">
                  <LuFolderOpen size={30} strokeWidth={1.75} style={{ color: "#64748b" }} aria-hidden="true" />
                </div>
                <h3>Belum Ada Pendaftaran Yang Diverifikasi</h3>
                <p>
                  Pendaftaran yang telah Anda setujui dan sahkan akan muncul dan tercatat di sini.
                </p>
              </>
            )}
            {activeTab === "perlu_perbaikan" && (
              <>
                <div className="verifikasi-empty-icon">
                  <LuSparkles size={30} strokeWidth={1.75} style={{ color: "#059669" }} aria-hidden="true" />
                </div>
                <h3>Tidak Ada Pendaftaran Dalam Perbaikan</h3>
                <p>
                  Semua berkas berjalan lancar. Belum ada pendaftaran yang dikembalikan ke Admin untuk perbaikan.
                </p>
              </>
            )}
          </div>
        ) : (
          <div className="verifikasi-table-wrap">
            <table className="verifikasi-table">
              <thead>
                {activeTab === "menunggu_verifikasi_manager" && (
                  <tr>
                    <th>No. Pendaftaran &amp; Invoice</th>
                    <th>Nama / Jamaah</th>
                    <th>Paket &amp; Jadwal</th>
                    <th>Tagihan &amp; Pembayaran</th>
                    <th>Dokumen</th>
                    <th>Pembayaran</th>
                    <th>Tanggal Masuk</th>
                    <th style={{ textAlign: "center" }}>Aksi</th>
                  </tr>
                )}
                {activeTab === "siap_berangkat" && (
                  <tr>
                    <th>No. Pendaftaran &amp; Invoice</th>
                    <th>Nama / Jamaah</th>
                    <th>Paket &amp; Jadwal</th>
                    <th>Tagihan &amp; Pembayaran</th>
                    <th>Status Akhir</th>
                    <th>Disahkan Oleh &amp; Waktu Verifikasi</th>
                    <th style={{ textAlign: "center" }}>Aksi</th>
                  </tr>
                )}
                {activeTab === "perlu_perbaikan" && (
                  <tr>
                    <th>No. Pendaftaran &amp; Invoice</th>
                    <th>Nama / Jamaah</th>
                    <th>Paket &amp; Jadwal</th>
                    <th>Tagihan &amp; Pembayaran</th>
                    <th>Catatan Perbaikan Manager</th>
                    <th>Tanggal Masuk</th>
                    <th style={{ textAlign: "center" }}>Aksi</th>
                  </tr>
                )}
              </thead>
              <tbody>
                {filteredQueue.map((item) => (
                  <tr key={item.nomor_pendaftaran}>
                    <td>
                      <div className="verifikasi-nomor-cell">
                        <span className="verifikasi-nomor-val">{item.nomor_pendaftaran}</span>
                        {item.nomor_invoice && (
                          <span className="verifikasi-invoice-val">{item.nomor_invoice}</span>
                        )}
                      </div>
                    </td>
                    <td>
                      <div className="verifikasi-customer-cell">
                        <span className="verifikasi-customer-name">
                          {item.total_jamaah > 1 ? `Grup ${item.nama_customer}` : item.nama_customer}
                        </span>
                        {item.total_jamaah > 1 && (
                          <span className="verifikasi-customer-badge" style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem" }}>
                            <LuUsers size={12} strokeWidth={2.2} aria-hidden="true" />
                            <span>{item.total_jamaah} Jamaah (Grup)</span>
                          </span>
                        )}
                      </div>
                    </td>
                    <td>
                      <div>
                        <div style={{ fontWeight: 600 }}>{item.paket}</div>
                        <div style={{ fontSize: "0.75rem", color: "#64748b", display: "inline-flex", alignItems: "center", gap: "0.3rem" }}>
                          <LuPlane size={12} strokeWidth={2} aria-hidden="true" />
                          <span>{fmtDate(item.tanggal_berangkat)}</span>
                        </div>
                      </div>
                    </td>
                    <td>
                      <div>
                        <div style={{ fontWeight: 700, color: "#0f172a" }}>
                          {fmtRupiah(item.total_pembayaran)}
                        </div>
                        <div style={{ fontSize: "0.75rem", color: "#64748b" }}>
                          dari {fmtRupiah(item.total_tagihan)}
                        </div>
                      </div>
                    </td>

                    {/* Kolom conditional sesuai Tab */}
                    {activeTab === "menunggu_verifikasi_manager" && (
                      <>
                        <td>
                          <span className="status-pill status-selesai" style={{ display: "inline-flex", alignItems: "center", gap: "0.25rem" }}>
                            <LuCheck size={12} strokeWidth={2.4} aria-hidden="true" />
                            <span>{item.document_status === "lengkap" ? "Lengkap" : item.document_status}</span>
                          </span>
                        </td>
                        <td>
                          <span className="status-pill status-lunas" style={{ display: "inline-flex", alignItems: "center", gap: "0.25rem" }}>
                            <LuCheck size={12} strokeWidth={2.4} aria-hidden="true" />
                            <span>{item.payment_status === "lunas" ? "Lunas" : item.payment_status}</span>
                          </span>
                        </td>
                        <td>
                          <span style={{ fontSize: "0.82rem", color: "#64748b" }}>
                            {fmtDate(item.tanggal_daftar)}
                          </span>
                        </td>
                        <td style={{ textAlign: "center" }}>
                          <button
                            type="button"
                            className="verifikasi-btn-periksa"
                            onClick={() => setSelectedNomor(item.nomor_pendaftaran)}
                            title="Periksa pendaftaran"
                          >
                            <LuEye size={13} />
                            Periksa
                          </button>
                        </td>
                      </>
                    )}

                    {activeTab === "siap_berangkat" && (
                      <>
                        <td>
                          <span className="status-pill status-selesai" style={{ display: "inline-flex", alignItems: "center", gap: "0.25rem" }}>
                            <LuCheck size={12} strokeWidth={2.4} aria-hidden="true" />
                            <span>Siap Berangkat</span>
                          </span>
                        </td>
                        <td>
                          <div className="verif-approver-cell">
                            <span className="verif-approver-name">
                              {item.approver_nama || "Administration Manager"}
                            </span>
                            <span className="verif-approver-time">
                              {fmtDateTime(item.approved_at)}
                            </span>
                          </div>
                        </td>
                        <td style={{ textAlign: "center" }}>
                          <button
                            type="button"
                            className="verifikasi-btn-lihat"
                            onClick={() => setSelectedNomor(item.nomor_pendaftaran)}
                            title="Lihat pendaftaran"
                          >
                            <LuEye size={13} />
                            Lihat
                          </button>
                        </td>
                      </>
                    )}

                    {activeTab === "perlu_perbaikan" && (
                      <>
                        <td>
                          <div className="verif-catatan-cell" title={item.catatan_verifikasi_manager} style={{ display: "flex", alignItems: "flex-start", gap: "0.35rem" }}>
                            <LuTriangleAlert size={13} strokeWidth={2.2} style={{ color: "#d97706", flexShrink: 0, marginTop: 2 }} aria-hidden="true" />
                            <span>{item.catatan_verifikasi_manager || "Perlu perbaikan berkas"}</span>
                          </div>
                        </td>
                        <td>
                          <span style={{ fontSize: "0.82rem", color: "#64748b" }}>
                            {fmtDate(item.tanggal_daftar)}
                          </span>
                        </td>
                        <td style={{ textAlign: "center" }}>
                          <button
                            type="button"
                            className="verifikasi-btn-lihat"
                            onClick={() => setSelectedNomor(item.nomor_pendaftaran)}
                            title="Lihat pendaftaran"
                          >
                            <LuEye size={13} />
                            Lihat
                          </button>
                        </td>
                      </>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* ── Detail Modal ── */}
      {selectedNomor && (
        <DetailVerifikasiModal
          nomor={selectedNomor}
          token={token!}
          onClose={() => setSelectedNomor(null)}
          onSuccess={() => {
            setSelectedNomor(null);
            fetchQueue(activeTab);
            window.dispatchEvent(new Event("admin-badge-refresh"));
          }}
        />
      )}
    </div>
  );
}

// ── Detail Verifikasi Modal ──────────────────────────────────────────────────

export function DetailVerifikasiModal({
  nomor,
  token,
  onClose,
  onSuccess,
}: {
  nomor: string;
  token: string;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const { showToast } = useToast();
  const [data, setData] = useState<DetailVerifikasiData | null>(null);
  const [loading, setLoading] = useState(true);
  const [previewUrl, setPreviewUrl] = useState<string | null>(null);

  // Perbaikan modal state
  const [showNoteModal, setShowNoteModal] = useState(false);
  const [catatan, setCatatan] = useState("");
  const [selectedItems, setSelectedItems] = useState<
    Record<
      string,
      {
        nomor_pendaftaran?: string;
        kategori: "dokumen" | "pembayaran" | "biodata";
        target_id?: string;
        jenis_dokumen?: string;
        nama_item: string;
        alasan: string;
      }
    >
  >({});
  const [submittingNote, setSubmittingNote] = useState(false);
  const [approving, setApproving] = useState(false);

  const toggleSelectItem = (
    key: string,
    itemData: {
      nomor_pendaftaran?: string;
      kategori: "dokumen" | "pembayaran" | "biodata";
      target_id?: string;
      jenis_dokumen?: string;
      nama_item: string;
    }
  ) => {
    setSelectedItems((prev) => {
      const next = { ...prev };
      if (next[key]) {
        delete next[key];
      } else {
        next[key] = { ...itemData, alasan: "" };
      }
      return next;
    });
  };

  const updateItemAlasan = (key: string, alasan: string) => {
    setSelectedItems((prev) => {
      if (!prev[key]) return prev;
      return {
        ...prev,
        [key]: { ...prev[key], alasan },
      };
    });
  };

  const modalBodyRef = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const fetchDetail = useCallback(
    async (isSilent = false) => {
      const currentScroll = modalBodyRef.current?.scrollTop;
      try {
        if (!isSilent) {
          setLoading(true);
        }
        const res = await axios.get(`${API}/manager/verifikasi/${nomor}`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        setData(res.data);
        if (isSilent && currentScroll !== undefined) {
          requestAnimationFrame(() => {
            if (modalBodyRef.current && currentScroll !== undefined) {
              modalBodyRef.current.scrollTop = currentScroll;
            }
          });
        }
      } catch {
        showToast("error", "Gagal memuat detail verifikasi.");
        onCloseRef.current();
      } finally {
        if (!isSilent) {
          setLoading(false);
        }
      }
    },
    [nomor, token, showToast]
  );

  useEffect(() => {
    fetchDetail(false);
  }, [fetchDetail]);

  const handleApprove = async () => {
    if (!window.confirm("Apakah Anda yakin ingin menyetujui dan mengesahkan pendaftaran ini menjadi SIAP BERANGKAT?")) {
      return;
    }
    setApproving(true);
    try {
      const res = await axios.post(
        `${API}/manager/verifikasi/${nomor}/approve`,
        {},
        { headers: { Authorization: `Bearer ${token}` } }
      );
      showToast("success", res.data?.message || "Pendaftaran berhasil disetujui & disahkan!");
      onSuccess();
    } catch (err: unknown) {
      const msg = axios.isAxiosError(err)
        ? (err.response?.data?.error ?? "Gagal menyetujui pendaftaran.")
        : "Gagal menyetujui pendaftaran.";
      showToast("error", msg);
    } finally {
      setApproving(false);
    }
  };

  const handleSubmitPerbaikan = async () => {
    const selectedList = Object.values(selectedItems);
    if (selectedList.length === 0 && !catatan.trim()) {
      showToast("error", "Pilih minimal satu item dokumen/pembayaran/biodata yang perlu diperbaiki, atau isi catatan perbaikan.");
      return;
    }

    for (const item of selectedList) {
      if (!item.alasan.trim()) {
        showToast("error", `Alasan perbaikan untuk "${item.nama_item}" wajib diisi.`);
        return;
      }
    }

    setSubmittingNote(true);
    try {
      const payload = {
        catatan: catatan.trim(),
        items: selectedList.map((it) => ({
          nomor_pendaftaran: it.nomor_pendaftaran,
          kategori: it.kategori,
          target_id: it.target_id,
          jenis_dokumen: it.jenis_dokumen,
          nama_item: it.nama_item,
          alasan: it.alasan.trim(),
        })),
      };
      const res = await axios.post(
        `${API}/manager/verifikasi/${nomor}/perbaikan`,
        payload,
        { headers: { Authorization: `Bearer ${token}` } }
      );
      showToast("success", res.data?.message || "Permintaan perbaikan berhasil dikirim ke Admin.");
      setShowNoteModal(false);
      setSelectedItems({});
      setCatatan("");
      onSuccess();
    } catch (err: unknown) {
      const msg = axios.isAxiosError(err)
        ? (err.response?.data?.error ?? "Gagal meminta perbaikan.")
        : "Gagal meminta perbaikan.";
      showToast("error", msg);
    } finally {
      setSubmittingNote(false);
    }
  };

  const handleOpenInvoice = async () => {
    if (!data?.pendaftaran.nomor_invoice) return;
    try {
      const res = await fetch(`${API}/admin/invoice?nomor=${data.pendaftaran.nomor_invoice}`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) {
        showToast("error", "Gagal membuka invoice.");
        return;
      }
      const html = await res.text();
      const blob = new Blob([html], { type: "text/html" });
      const url = URL.createObjectURL(blob);
      window.open(url, "_blank");
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch {
      showToast("error", "Gagal membuka invoice.");
    }
  };

  if (loading || !data) {
    return (
      <div className="verif-modal-overlay">
        <div className="verif-modal-panel" style={{ padding: "3rem", textAlign: "center" }}>
          <div className="mini-spin-dark" style={{ margin: "0 auto 1rem" }} />
          Memuat data verifikasi...
        </div>
      </div>
    );
  }

  const { pendaftaran, paket, jamaah, pembayaran } = data;

  return (
    <div className="verif-modal-overlay" onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div className="verif-modal-panel">
        {/* Header */}
        <div className="verif-modal-header">
          <div>
            <div className="verif-modal-title">
              {pendaftaran.status === "siap_berangkat" ? (
                <>Detail Pendaftaran Terverifikasi — Siap Berangkat</>
              ) : pendaftaran.status === "perlu_perbaikan" ? (
                <span style={{ display: "inline-flex", alignItems: "center", gap: "0.45rem" }}>
                  <LuTriangleAlert size={17} strokeWidth={2.2} style={{ color: "#d97706" }} aria-hidden="true" />
                  <span>Detail Pendaftaran — Perlu Perbaikan</span>
                </span>
              ) : (
                <>Pemeriksaan Pendaftaran — Administration Manager</>
              )}
            </div>
            <div className="verif-modal-sub">
              {pendaftaran.nomor_pendaftaran} {pendaftaran.nomor_invoice ? `• ${pendaftaran.nomor_invoice}` : ""}
            </div>
          </div>
          <button type="button" className="verif-modal-close" onClick={onClose} aria-label="Tutup">
            <LuX size={16} />
          </button>
        </div>

        {/* Body */}
        <div className="verif-modal-body" ref={modalBodyRef}>
          {/* Stamp Banner jika Siap Berangkat */}
          {pendaftaran.status === "siap_berangkat" && (
            <div className="verif-stamp-banner">
              <div className="verif-stamp-left">
                <div className="verif-stamp-icon">
                  <LuCheck size={20} strokeWidth={2.5} aria-hidden="true" />
                </div>
                <div>
                  <div className="verif-stamp-title">
                    Pendaftaran Telah Disahkan Menjadi Siap Berangkat
                  </div>
                  <div className="verif-stamp-desc">
                    Disahkan oleh{" "}
                    <strong>
                      {pendaftaran.approver?.nama || pendaftaran.approver?.Nama || pendaftaran.approver_nama || "Administration Manager"}
                    </strong>{" "}
                    pada {fmtDateTime(pendaftaran.approved_at)}. Seluruh persyaratan berkas jamaah dan pelunasan invoice telah tervalidasi final.
                  </div>
                </div>
              </div>
              <span className="verif-readonly-pill" style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                <LuLock size={12} strokeWidth={2.2} aria-hidden="true" />
                <span>Mode Read-Only</span>
              </span>
            </div>
          )}

          {/* Banner jika Perlu Perbaikan */}
          {pendaftaran.status === "perlu_perbaikan" && (
            <div className="verif-perbaikan-banner">
              <div className="verif-perbaikan-icon">
                <LuTriangleAlert size={20} strokeWidth={2} aria-hidden="true" />
              </div>
              <div className="verif-perbaikan-content">
                <div className="verif-perbaikan-title">
                  Pendaftaran Memerlukan Perbaikan Dari Tim Admin &amp; Jamaah
                </div>
                {pendaftaran.catatan_verifikasi_manager && (
                  <div className="verif-perbaikan-text" style={{ marginBottom: "0.75rem" }}>
                    <strong>Catatan Manager:</strong> {pendaftaran.catatan_verifikasi_manager}
                  </div>
                )}
                {data.perbaikan_aktif?.detail && data.perbaikan_aktif.detail.length > 0 && (
                  <div style={{ marginTop: "0.5rem" }}>
                    <div style={{ fontSize: "0.82rem", fontWeight: 700, marginBottom: "0.4rem", color: "#92400e" }}>
                      Item spesifik yang diminta untuk diperbaiki:
                    </div>
                    <div className="verif-history-items-list">
                      {data.perbaikan_aktif.detail.map((item) => (
                        <div key={item.id} className="verif-history-item-row">
                          <div>
                            <div className="verif-history-item-title" style={{ display: "flex", alignItems: "center", gap: "0.35rem" }}>
                              {item.kategori === "dokumen" ? (
                                <LuFileText size={14} strokeWidth={2} aria-hidden="true" />
                              ) : item.kategori === "pembayaran" ? (
                                <LuCreditCard size={14} strokeWidth={2} aria-hidden="true" />
                              ) : (
                                <LuUserRound size={14} strokeWidth={2} aria-hidden="true" />
                              )}
                              <span>{item.nama_item}</span>
                            </div>
                            <div className="verif-history-item-alasan">
                              <strong>Alasan:</strong> {item.alasan}
                            </div>
                          </div>
                          <span
                            className={`verif-history-item-badge ${
                              item.status === "diterima"
                                ? "verif-badge-selesai"
                                : item.status === "sudah_diperbaiki"
                                ? "verif-badge-sudah"
                                : "verif-badge-menunggu"
                            }`}
                            style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem" }}
                          >
                            {item.status === "diterima" ? (
                              <>
                                <LuCheck size={12} strokeWidth={2.4} aria-hidden="true" />
                                <span>Diterima Admin</span>
                              </>
                            ) : item.status === "sudah_diperbaiki" ? (
                              <>
                                <LuRefreshCw size={12} strokeWidth={2.2} aria-hidden="true" />
                                <span>Sudah Diperbaiki Jamaah</span>
                              </>
                            ) : (
                              <>
                                <LuTriangleAlert size={12} strokeWidth={2.2} aria-hidden="true" />
                                <span>Menunggu Perbaikan</span>
                              </>
                            )}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Ringkasan Informasi Pendaftaran */}
          <div className="verif-section">
            <div className="verif-section-title">
              <span style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem" }}>
                <LuClipboardList size={16} strokeWidth={2} style={{ color: "#1a6b43" }} aria-hidden="true" />
                <span>Informasi Pendaftaran &amp; Paket</span>
              </span>
              {pendaftaran.status === "siap_berangkat" ? (
                <span className="status-pill status-selesai" style={{ display: "inline-flex", alignItems: "center", gap: "0.25rem" }}>
                  <LuCheck size={12} strokeWidth={2.4} aria-hidden="true" />
                  <span>Siap Berangkat</span>
                </span>
              ) : pendaftaran.status === "perlu_perbaikan" ? (
                <span className="status-pill status-batal" style={{ display: "inline-flex", alignItems: "center", gap: "0.25rem" }}>
                  <LuTriangleAlert size={12} strokeWidth={2.2} aria-hidden="true" />
                  <span>Perlu Perbaikan</span>
                </span>
              ) : (
                <span className="status-pill status-menunggu">Menunggu Verifikasi Manager</span>
              )}
            </div>
            <div className="verif-grid-3">
              <div className="verif-info-item">
                <span className="verif-info-label">Paket Umrah</span>
                <span className="verif-info-val">{paket.nama_paket} ({paket.jenis_paket})</span>
              </div>
              <div className="verif-info-item">
                <span className="verif-info-label">Tanggal Keberangkatan</span>
                <span className="verif-info-val">{fmtDate(paket.tanggal_berangkat)}</span>
              </div>
              <div className="verif-info-item">
                <span className="verif-info-label">Total Jamaah</span>
                <span className="verif-info-val">{jamaah.length} Orang</span>
              </div>
            </div>
          </div>

          {/* 1. Ringkasan Pembayaran */}
          <div className="verif-section">
            <div className="verif-section-title">
              <span style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem" }}>
                <LuCreditCard size={16} strokeWidth={2} style={{ color: "#1a6b43" }} aria-hidden="true" />
                <span>Ringkasan Pembayaran</span>
              </span>
              {pendaftaran.payment_status === "lunas" || pendaftaran.total_pembayaran >= pendaftaran.total_tagihan ? (
                <span className="status-pill status-lunas" style={{ display: "inline-flex", alignItems: "center", gap: "0.25rem" }}>
                  <LuCheck size={12} strokeWidth={2.4} aria-hidden="true" />
                  <span>Invoice Lunas</span>
                </span>
              ) : (
                <span className="status-pill status-menunggu">
                  {pendaftaran.payment_status ? pendaftaran.payment_status.replace(/_/g, " ") : "Belum Lunas"}
                </span>
              )}
            </div>

            {/* Card Ringkasan Invoice & Progress Bar */}
            {(() => {
              const totalTagihan = pendaftaran.total_tagihan ?? 0;
              const totalPembayaran = pendaftaran.total_pembayaran ?? 0;
              const sisa = Math.max(0, totalTagihan - totalPembayaran);
              const pct = totalTagihan > 0 ? Math.min((totalPembayaran / totalTagihan) * 100, 100) : 0;
              const isGrup = (jamaah || []).length > 1;

              return (
                <div
                  style={{
                    background: "linear-gradient(135deg, #0f172a 0%, #0a2e1c 100%)",
                    borderRadius: 14,
                    padding: "1rem 1.25rem",
                    color: "#ffffff",
                    marginBottom: "1rem",
                    boxShadow: "0 4px 15px rgba(0,0,0,0.12)",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      justifyContent: "space-between",
                      alignItems: "center",
                      marginBottom: "0.85rem",
                      flexWrap: "wrap",
                      gap: "0.5rem",
                    }}
                  >
                    <div
                      style={{
                        fontSize: "0.74rem",
                        fontWeight: 700,
                        color: "#86efac",
                        textTransform: "uppercase",
                        letterSpacing: "0.08em",
                      }}
                    >
                      {isGrup ? `Invoice Grup (${jamaah.length} Jamaah)` : "Invoice Individu"} •{" "}
                      {pendaftaran.nomor_invoice || pendaftaran.nomor_pendaftaran}
                    </div>
                    {pendaftaran.payment_status === "lunas" || totalPembayaran >= totalTagihan ? (
                      <span className="status-pill status-lunas" style={{ display: "inline-flex", alignItems: "center", gap: "0.25rem" }}>
                        <LuCheck size={12} strokeWidth={2.5} /> Lunas
                      </span>
                    ) : (
                      <span className="status-pill status-menunggu">
                        {pendaftaran.payment_status || "Sebagian"}
                      </span>
                    )}
                  </div>
                  <div className="verif-grid-2" style={{ marginBottom: "1rem" }}>
                    <div>
                      <div style={{ fontSize: "0.7rem", color: "#94a3b8", marginBottom: "2px" }}>
                        Total Tagihan
                      </div>
                      <div style={{ fontSize: "1.1rem", fontWeight: 800, color: "#f8fafc" }}>
                        {fmtRupiah(totalTagihan)}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: "0.7rem", color: "#94a3b8", marginBottom: "2px" }}>
                        Total Dibayar
                      </div>
                      <div style={{ fontSize: "1.1rem", fontWeight: 800, color: "#4ade80" }}>
                        {fmtRupiah(totalPembayaran)}
                      </div>
                    </div>
                  </div>
                  {/* Progress Bar */}
                  <div>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        fontSize: "0.75rem",
                        color: "#cbd5e1",
                        marginBottom: "0.4rem",
                      }}
                    >
                      <span>Progress Pembayaran</span>
                      <span>{pct.toFixed(1)}%</span>
                    </div>
                    <div style={{ background: "rgba(255,255,255,0.15)", borderRadius: 999, height: 8 }}>
                      <div
                        style={{
                          background: pct >= 100 ? "#34d399" : "#22c55e",
                          height: 8,
                          borderRadius: 999,
                          width: `${pct}%`,
                          transition: "width 0.4s",
                        }}
                      />
                    </div>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        fontSize: "0.75rem",
                        color: "#94a3b8",
                        marginTop: "0.45rem",
                        flexWrap: "wrap",
                        gap: "0.5rem",
                      }}
                    >
                      <span>
                        Sisa Tagihan: <strong style={{ color: "#f87171" }}>{fmtRupiah(sisa)}</strong>
                      </span>
                      {pendaftaran.nomor_invoice && (
                        <button
                          type="button"
                          onClick={handleOpenInvoice}
                          style={{
                            background: "none",
                            border: "none",
                            color: "#86efac",
                            fontSize: "0.75rem",
                            fontWeight: 700,
                            cursor: "pointer",
                            textDecoration: "underline",
                            padding: 0,
                          }}
                        >
                          Buka Lembar Invoice ↗
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })()}

            {/* Riwayat Pembayaran List */}
            <div style={{ fontSize: "0.78rem", fontWeight: 700, color: "#475569", textTransform: "uppercase", marginBottom: "0.5rem" }}>
              Riwayat Pembayaran ({(pembayaran || []).length})
            </div>
            {(pembayaran || []).length === 0 ? (
              <div style={{ fontSize: "0.82rem", color: "#64748b", fontStyle: "italic", padding: "0.4rem 0" }}>
                Tidak ada riwayat pembayaran.
              </div>
            ) : (
              <div style={{ display: "flex", flexDirection: "column", gap: "0.5rem" }}>
                {(pembayaran || []).map((p, idx) => {
                  const bayarJumlah = p.Jumlah ?? p.jumlah ?? 0;
                  const bayarTanggal = p.TanggalBayar ?? p.tanggal_bayar ?? "";
                  const bayarStatus = p.Status ?? p.status ?? "";
                  const bayarBukti = p.BuktiPembayaran ?? p.bukti_pembayaran ?? "";

                  return (
                    <div
                      key={p.ID ?? p.id ?? idx}
                      style={{
                        background: "#ffffff",
                        border: "1px solid #e2e8f0",
                        borderRadius: 8,
                        padding: "0.75rem 1rem",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                      }}
                    >
                      <div>
                        <div style={{ fontWeight: 700, color: "#0f172a", fontSize: "0.88rem" }}>
                          {fmtRupiah(bayarJumlah)}
                        </div>
                        <div style={{ fontSize: "0.75rem", color: "#64748b", display: "flex", alignItems: "center", gap: "0.35rem" }}>
                          <LuCalendarDays size={12} strokeWidth={2} aria-hidden="true" />
                          <span>{fmtDate(bayarTanggal)} • Status: <strong style={{ color: "#059669" }}>{bayarStatus}</strong></span>
                        </div>
                      </div>
                      {bayarBukti && (
                        <button
                          type="button"
                          className="verif-doc-btn-preview"
                          onClick={() => setPreviewUrl(bayarBukti)}
                          style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}
                        >
                          <LuEye size={13} strokeWidth={2} aria-hidden="true" />
                          <span>Bukti Transfer</span>
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* 2. Data & Dokumen Jamaah (Read-only Dokumen Persyaratan + Dokumen Perjalanan per Jamaah) */}
          <div className="verif-section">
            <div className="verif-section-title">
              <span style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem" }}>
                <LuUsers size={16} strokeWidth={2} style={{ color: "#1a6b43" }} aria-hidden="true" />
                <span>Data &amp; Dokumen Jamaah ({(jamaah || []).length})</span>
              </span>
              <span style={{ fontSize: "0.74rem", color: "#64748b", fontWeight: 500 }}>
                *Dokumen persyaratan dan perjalanan diperiksa per masing-masing jamaah
              </span>
            </div>

            {(jamaah || []).map((j, idx) => (
              <div key={j.nomor_pendaftaran} className="verif-jamaah-card">
                {/* 1. Informasi dan data Jamaah */}
                <div className="verif-jamaah-header">
                  <div>
                    <span style={{ color: "#1a6b43", fontWeight: 700, marginRight: 6 }}>
                      #{idx + 1}
                    </span>
                    <span className="verif-jamaah-name">{j.nama}</span>
                    <span style={{ fontSize: "0.78rem", color: "#64748b", marginLeft: 8 }}>
                      ({j.nomor_pendaftaran})
                    </span>
                  </div>
                  <span className="status-pill status-selesai" style={{ display: "inline-flex", alignItems: "center", gap: "0.25rem" }}>
                    <LuCheck size={12} strokeWidth={2.4} aria-hidden="true" />
                    <span>Dokumen {j.document_status === "lengkap" ? "Lengkap" : j.document_status}</span>
                  </span>
                </div>

                <div className="verif-grid-3">
                  <div className="verif-info-item">
                    <span className="verif-info-label">NIK</span>
                    <span className="verif-info-val" style={{ fontFamily: "monospace" }}>{j.nik}</span>
                  </div>
                  <div className="verif-info-item">
                    <span className="verif-info-label">Tempat / Tanggal Lahir</span>
                    <span className="verif-info-val">{j.tempat_lahir}, {fmtDate(j.tanggal_lahir)}</span>
                  </div>
                  <div className="verif-info-item">
                    <span className="verif-info-label">Jenis Kelamin / No HP</span>
                    <span className="verif-info-val">{j.jenis_kelamin || "-"} • {j.no_hp || "-"}</span>
                  </div>
                </div>

                {/* 2. Dokumen Persyaratan Jamaah */}
                <div style={{ marginTop: "0.85rem" }}>
                  <div style={{ fontSize: "0.76rem", fontWeight: 700, color: "#475569", textTransform: "uppercase", display: "flex", alignItems: "center", gap: "0.35rem" }}>
                    <LuFileText size={13} strokeWidth={2} aria-hidden="true" />
                    <span>Dokumen Persyaratan:</span>
                  </div>
                  <div className="verif-docs-grid">
                    {(j.dokumen_persyaratan || []).length === 0 ? (
                      <div style={{ fontSize: "0.78rem", color: "#94a3b8", fontStyle: "italic", padding: "0.4rem 0" }}>
                        Belum ada dokumen persyaratan yang diunggah
                      </div>
                    ) : (
                      (j.dokumen_persyaratan || []).map((d) => (
                        <div key={d.id} className="verif-doc-item">
                          <div className="verif-doc-info">
                            <span className="verif-doc-name" style={{ display: "flex", alignItems: "center", gap: "0.35rem" }}>
                              <DocTypeIcon jenis={d.jenis} size={15} />
                              <span style={{ textTransform: "capitalize" }}>{getDocLabel(d.jenis)}</span>
                            </span>
                            <span
                              className="verif-doc-status"
                              style={{
                                color: d.status === "perlu_perbaikan" ? "#c2410c" : "#059669",
                                fontWeight: 600,
                                display: "inline-flex",
                                alignItems: "center",
                                gap: "0.25rem",
                              }}
                            >
                              {d.status === "perlu_perbaikan" ? (
                                <>
                                  <LuTriangleAlert size={12} strokeWidth={2.2} aria-hidden="true" />
                                  <span>Perlu Perbaikan</span>
                                </>
                              ) : (
                                <>
                                  <LuCheck size={12} strokeWidth={2.4} aria-hidden="true" />
                                  <span>{d.status}</span>
                                </>
                              )}
                            </span>
                          </div>
                          {d.file && (
                            <button
                              type="button"
                              className="verif-doc-btn-preview"
                              onClick={() => setPreviewUrl(d.file)}
                              style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem" }}
                            >
                              <LuEye size={13} strokeWidth={2} aria-hidden="true" />
                              <span>Lihat</span>
                            </button>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* 3. Dokumen Perjalanan Jamaah (Visa Saudi, Tiket Pesawat, Kartu Nusuk) */}
                <JamaahTravelDocs
                  jamaah={j}
                  token={token}
                  onRefresh={() => fetchDetail(true)}
                  onPreview={(url) => setPreviewUrl(url)}
                />
              </div>
            ))}
          </div>

          {/* Riwayat Permintaan Perbaikan */}
          {data.riwayat_perbaikan && data.riwayat_perbaikan.length > 0 && (
            <div className="verif-history-section">
              <div className="verif-history-header">
                <div className="verif-history-title" style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
                  <LuClipboardList size={16} strokeWidth={2} style={{ color: "#1a6b43" }} aria-hidden="true" />
                  <span>Riwayat Permintaan Perbaikan ({data.riwayat_perbaikan.length} Siklus)</span>
                </div>
              </div>
              <div>
                {data.riwayat_perbaikan.map((hist, idx) => (
                  <div key={hist.id} className="verif-history-card">
                    <div className="verif-history-top">
                      <div className="verif-history-meta">
                        <span><strong>Siklus #{data.riwayat_perbaikan!.length - idx}</strong></span>
                        <span style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem" }}>
                          <LuCalendarDays size={13} strokeWidth={2} aria-hidden="true" />
                          <span>{fmtDateTime(hist.created_at)}</span>
                        </span>
                        {hist.manager?.nama && (
                          <span style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem" }}>
                            <LuUserRound size={13} strokeWidth={2} aria-hidden="true" />
                            <span>Oleh: {hist.manager.nama}</span>
                          </span>
                        )}
                      </div>
                      <span
                        className={`verif-history-badge ${
                          hist.status === "selesai"
                            ? "verif-badge-selesai"
                            : hist.status === "sudah_diperbaiki"
                            ? "verif-badge-sudah"
                            : "verif-badge-menunggu"
                        }`}
                        style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem" }}
                      >
                        {hist.status === "selesai" ? (
                          <>
                            <LuCheck size={12} strokeWidth={2.4} aria-hidden="true" />
                            <span>Selesai Diverifikasi</span>
                          </>
                        ) : hist.status === "sudah_diperbaiki" ? (
                          <>
                            <LuRefreshCw size={12} strokeWidth={2.2} aria-hidden="true" />
                            <span>Sudah Diperbaiki</span>
                          </>
                        ) : (
                          <>
                            <LuTriangleAlert size={12} strokeWidth={2.2} aria-hidden="true" />
                            <span>Menunggu Perbaikan</span>
                          </>
                        )}
                      </span>
                    </div>
                    {hist.catatan && (
                      <div className="verif-history-note">
                        "{hist.catatan}"
                      </div>
                    )}
                    {hist.detail && hist.detail.length > 0 && (
                      <div className="verif-history-items-list">
                        {hist.detail.map((item) => (
                          <div key={item.id} className="verif-history-item-row">
                            <div>
                              <div className="verif-history-item-title" style={{ display: "flex", alignItems: "center", gap: "0.35rem" }}>
                                {item.kategori === "dokumen" ? (
                                  <LuFileText size={14} strokeWidth={2} aria-hidden="true" />
                                ) : item.kategori === "pembayaran" ? (
                                  <LuCreditCard size={14} strokeWidth={2} aria-hidden="true" />
                                ) : (
                                  <LuUserRound size={14} strokeWidth={2} aria-hidden="true" />
                                )}
                                <span>{item.nama_item}</span>
                              </div>
                              <div className="verif-history-item-alasan">
                                <strong>Alasan:</strong> {item.alasan}
                              </div>
                            </div>
                            <span
                              className={`verif-history-item-badge ${
                                item.status === "diterima"
                                  ? "verif-badge-selesai"
                                  : item.status === "sudah_diperbaiki"
                                  ? "verif-badge-sudah"
                                  : "verif-badge-menunggu"
                              }`}
                              style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem" }}
                            >
                              {item.status === "diterima" ? (
                                <>
                                  <LuCheck size={12} strokeWidth={2.4} aria-hidden="true" />
                                  <span>Diterima</span>
                                </>
                              ) : item.status === "sudah_diperbaiki" ? (
                                <>
                                  <LuRefreshCw size={12} strokeWidth={2.2} aria-hidden="true" />
                                  <span>Sudah Diperbaiki</span>
                                </>
                              ) : (
                                <>
                                  <LuTriangleAlert size={12} strokeWidth={2.2} aria-hidden="true" />
                                  <span>Menunggu Perbaikan</span>
                                </>
                              )}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Footer / Actions */}
        <div className="verif-modal-footer">
          <div style={{ display: "flex", alignItems: "center", gap: "0.6rem" }}>
            <button type="button" className="portal-btn-outline" onClick={onClose} style={{ padding: "0.55rem 1rem" }}>
              Tutup
            </button>
            {pendaftaran.nomor_invoice && (
              <button type="button" className="verif-btn-invoice" onClick={handleOpenInvoice}>
                <LuEye size={13} />
                Lihat Invoice
              </button>
            )}
          </div>

          <div className="verif-action-group">
            {pendaftaran.status === "menunggu_verifikasi_manager" && (
              <>
                <button
                  type="button"
                  className="verif-btn-perbaikan"
                  onClick={() => {
                    setCatatan("");
                    setShowNoteModal(true);
                  }}
                  disabled={approving}
                >
                  <LuTriangleAlert size={14} />
                  Minta Perbaikan
                </button>
                <button
                  type="button"
                  className="verif-btn-approve"
                  onClick={handleApprove}
                  disabled={approving}
                >
                  {approving ? (
                    "Memproses..."
                  ) : (
                    <>
                      <LuCheck size={15} />
                      Setujui & Sahkan
                    </>
                  )}
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {/* ── Sub-modal: Minta Perbaikan Spesifik ── */}
      {showNoteModal && (
        <div
          className="verif-modal-overlay"
          style={{ zIndex: 1100 }}
          onClick={(e) => e.target === e.currentTarget && setShowNoteModal(false)}
        >
          <div className="verif-note-modal verif-note-modal-large">
            <div className="verif-note-title" style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
              <LuTriangleAlert size={18} strokeWidth={2.2} style={{ color: "#d97706", flexShrink: 0 }} aria-hidden="true" />
              <span>Pilih Item Spesifik &amp; Masukkan Alasan Perbaikan</span>
            </div>
            <div className="verif-note-desc">
              Pilih dokumen, pembayaran, atau biodata yang perlu diperbaiki oleh Calon Jamaah/Admin, dan sertakan alasan spesifik pada masing-masing item.
            </div>

            <div className="verif-note-modal-body">
              {/* Grup Dokumen Persyaratan */}
              <div className="verif-picker-group">
                <div className="verif-picker-group-title" style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
                  <LuFileText size={15} strokeWidth={2} style={{ color: "#1a6b43" }} aria-hidden="true" />
                  <span>Dokumen Persyaratan Jamaah</span>
                </div>
                <div className="verif-picker-items">
                  {jamaah.flatMap((j) =>
                    (j.dokumen_persyaratan || []).map((doc) => {
                      const key = `dokumen_${doc.id}`;
                      const isSelected = !!selectedItems[key];
                      const label = `${getDocLabel(doc.jenis)} (${j.nama})`;
                      return (
                        <div
                          key={key}
                          className={`verif-picker-item-card ${isSelected ? "selected" : ""}`}
                        >
                          <div
                            className="verif-picker-item-header"
                            onClick={() =>
                              toggleSelectItem(key, {
                                nomor_pendaftaran: j.nomor_pendaftaran,
                                kategori: "dokumen",
                                target_id: doc.id,
                                jenis_dokumen: doc.jenis,
                                nama_item: label,
                              })
                            }
                          >
                            <input
                              type="checkbox"
                              className="verif-picker-checkbox"
                              checked={isSelected}
                              onChange={() => {}}
                            />
                            <div className="verif-picker-item-info">
                              <span className="verif-picker-item-name" style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                                <DocTypeIcon jenis={doc.jenis} size={14} />
                                <span>{label}</span>
                              </span>
                              <span className="verif-picker-item-meta">
                                Status: {doc.status}
                              </span>
                            </div>
                          </div>
                          {isSelected && (
                            <div className="verif-picker-reason-wrap">
                              <label className="verif-picker-reason-label">
                                Alasan Perbaikan untuk {getDocLabel(doc.jenis)}:
                              </label>
                              <textarea
                                className="verif-picker-reason-input"
                                placeholder={`Contoh: Foto ${getDocLabel(doc.jenis)} buram / terpotong, silakan unggah scan yang lebih jelas...`}
                                value={selectedItems[key]?.alasan || ""}
                                onChange={(e) => updateItemAlasan(key, e.target.value)}
                                autoFocus
                              />
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                  {jamaah.every((j) => !j.dokumen_persyaratan || j.dokumen_persyaratan.length === 0) && (
                    <div style={{ fontSize: "0.82rem", color: "#64748b", fontStyle: "italic" }}>
                      Tidak ada dokumen persyaratan.
                    </div>
                  )}
                </div>
              </div>

              {/* Grup Pembayaran */}
              <div className="verif-picker-group">
                <div className="verif-picker-group-title" style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
                  <LuCreditCard size={15} strokeWidth={2} style={{ color: "#1a6b43" }} aria-hidden="true" />
                  <span>Bukti Pembayaran</span>
                </div>
                <div className="verif-picker-items">
                  {(pembayaran || []).map((pay, idx) => {
                    const payId = pay.id || pay.ID || `pay_${idx}`;
                    const key = `pembayaran_${payId}`;
                    const isSelected = !!selectedItems[key];
                    const label = `Bukti Transfer ${fmtRupiah(pay.jumlah || pay.Jumlah)} (${fmtDate(pay.tanggal_bayar || pay.TanggalBayar)})`;
                    return (
                      <div
                        key={key}
                        className={`verif-picker-item-card ${isSelected ? "selected" : ""}`}
                      >
                        <div
                          className="verif-picker-item-header"
                          onClick={() =>
                            toggleSelectItem(key, {
                              kategori: "pembayaran",
                              target_id: payId,
                              nama_item: label,
                            })
                          }
                        >
                          <input
                            type="checkbox"
                            className="verif-picker-checkbox"
                            checked={isSelected}
                            onChange={() => {}}
                          />
                          <div className="verif-picker-item-info">
                            <span className="verif-picker-item-name" style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                              <LuCreditCard size={14} strokeWidth={2} aria-hidden="true" />
                              <span>{label}</span>
                            </span>
                            <span className="verif-picker-item-meta">
                              Status: {pay.status || pay.Status}
                            </span>
                          </div>
                        </div>
                        {isSelected && (
                          <div className="verif-picker-reason-wrap">
                            <label className="verif-picker-reason-label">
                              Alasan Perbaikan Bukti Pembayaran:
                            </label>
                            <textarea
                              className="verif-picker-reason-input"
                              placeholder="Contoh: Bukti transfer tidak menampilkan nomor referensi bank dengan jelas / nominal terpotong..."
                              value={selectedItems[key]?.alasan || ""}
                              onChange={(e) => updateItemAlasan(key, e.target.value)}
                              autoFocus
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                  {(!pembayaran || pembayaran.length === 0) && (
                    <div style={{ fontSize: "0.82rem", color: "#64748b", fontStyle: "italic" }}>
                      Tidak ada riwayat pembayaran.
                    </div>
                  )}
                </div>
              </div>

              {/* Grup Biodata Jamaah */}
              <div className="verif-picker-group">
                <div className="verif-picker-group-title" style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
                  <LuUserRound size={15} strokeWidth={2} style={{ color: "#1a6b43" }} aria-hidden="true" />
                  <span>Biodata Calon Jamaah</span>
                </div>
                <div className="verif-picker-items">
                  {jamaah.map((j) => {
                    const key = `biodata_${j.nomor_pendaftaran || j.nik}`;
                    const isSelected = !!selectedItems[key];
                    const label = `Biodata Jamaah: ${j.nama} (NIK: ${j.nik})`;
                    return (
                      <div
                        key={key}
                        className={`verif-picker-item-card ${isSelected ? "selected" : ""}`}
                      >
                        <div
                          className="verif-picker-item-header"
                          onClick={() =>
                            toggleSelectItem(key, {
                              nomor_pendaftaran: j.nomor_pendaftaran,
                              kategori: "biodata",
                              target_id: j.nomor_pendaftaran,
                              nama_item: label,
                            })
                          }
                        >
                          <input
                            type="checkbox"
                            className="verif-picker-checkbox"
                            checked={isSelected}
                            onChange={() => {}}
                          />
                          <div className="verif-picker-item-info">
                            <span className="verif-picker-item-name" style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                              <LuUserRound size={14} strokeWidth={2} aria-hidden="true" />
                              <span>{label}</span>
                            </span>
                            <span className="verif-picker-item-meta">
                              {j.no_hp}
                            </span>
                          </div>
                        </div>
                        {isSelected && (
                          <div className="verif-picker-reason-wrap">
                            <label className="verif-picker-reason-label">
                              Alasan Perbaikan Biodata:
                            </label>
                            <textarea
                              className="verif-picker-reason-input"
                              placeholder="Contoh: Ejaan nama jamaah berbeda satu huruf dengan paspor / tanggal lahir salah..."
                              value={selectedItems[key]?.alasan || ""}
                              onChange={(e) => updateItemAlasan(key, e.target.value)}
                              autoFocus
                            />
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Catatan Umum Tambahan */}
              <div style={{ marginTop: "1rem" }}>
                <label style={{ display: "block", fontSize: "0.82rem", fontWeight: 700, color: "#334155", marginBottom: "0.4rem" }}>
                  Catatan Umum / Instruksi Tambahan (Opsional):
                </label>
                <textarea
                  className="verif-note-textarea"
                  placeholder="Catatan menyeluruh untuk Admin / Jamaah..."
                  value={catatan}
                  onChange={(e) => setCatatan(e.target.value)}
                  disabled={submittingNote}
                  style={{ minHeight: 65 }}
                />
              </div>
            </div>

            <div className="verif-note-actions">
              <button
                type="button"
                className="portal-btn-outline"
                onClick={() => setShowNoteModal(false)}
                disabled={submittingNote}
              >
                Batal
              </button>
              <button
                type="button"
                className="verif-btn-perbaikan"
                onClick={handleSubmitPerbaikan}
                disabled={submittingNote || (Object.keys(selectedItems).length === 0 && !catatan.trim())}
              >
                {submittingNote ? (
                  "Mengirim..."
                ) : (
                  <>
                    <LuTriangleAlert size={14} />
                    Kirim Permintaan Perbaikan
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── File Preview Modal ── */}
      {previewUrl && (
        <div
          className="verif-modal-overlay"
          style={{ zIndex: 1200 }}
          onClick={() => setPreviewUrl(null)}
        >
          <div
            style={{
              background: "#ffffff",
              borderRadius: 16,
              maxWidth: "85vw",
              maxHeight: "85vh",
              padding: "1rem",
              position: "relative",
              overflow: "auto",
              textAlign: "center",
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              style={{
                position: "absolute",
                top: 10,
                right: 10,
                background: "#0f172a",
                color: "#ffffff",
                border: "none",
                borderRadius: "50%",
                width: 30,
                height: 30,
                cursor: "pointer",
                display: "flex",
                alignItems: "center",
                justifyContent: "center",
              }}
              onClick={() => setPreviewUrl(null)}
              aria-label="Tutup preview"
            >
              <LuX size={16} strokeWidth={2.2} aria-hidden="true" />
            </button>
            {previewUrl.toLowerCase().endsWith(".pdf") ? (
              <iframe
                src={previewUrl}
                title="Preview PDF"
                style={{ width: "80vw", height: "80vh", border: "none" }}
              />
            ) : (
              <img
                src={previewUrl}
                alt="Preview Dokumen"
                style={{ maxWidth: "100%", maxHeight: "80vh", objectFit: "contain", borderRadius: 8 }}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
