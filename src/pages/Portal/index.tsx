import { useState, useEffect, useCallback, useRef, type FormEvent, type ChangeEvent } from "react";
import { useSearchParams } from "react-router-dom";
import axios from "axios";
import {
  LuPaperclip,
  LuFolderOpen,
  LuCheck,
  LuUpload,
  LuLandmark,
  LuSparkles,
  LuStar,
  LuPartyPopper,
  LuCircleCheck,
  LuBuilding2,
  LuReceipt,
  LuCompass,
  LuTriangleAlert,
  LuBan,
  LuCreditCard,
  LuFileText,
  LuCamera,
  LuX,
  LuBanknote,
  LuEye,
  LuClipboardList,
  LuLock,
  LuInfo,
  LuPlane,
  LuDownload,
  LuUserRound,
  LuPrinter,
  LuCalendarDays,
  LuPencil,
  LuCopy,
  LuBell,
  LuMail,
  LuRefreshCw,
  LuShieldCheck,
  LuBookOpen,
  LuIdCard,
  LuUsers,
  LuScrollText,
  LuSyringe,
  LuImage,
  LuSmartphone,
} from "react-icons/lu";
import "./Portal.css";
import { PortalReviewModal, PortalMyReviewsModal } from "./PortalReviewModal";
import { BsiLogo, MandiriLogo, BcaLogo } from "./BankLogos";

// ── Types ────────────────────────────────────────────────────────────────────

interface PembayaranItem {
  id: string;
  jumlah: number;
  status: string;
  tanggal: string;
  bukti: string;
  alasan_penolakan?: string;
  metode_pembayaran?: string;
  bank_tujuan?: string;
  sumber_pembayaran?: string;
  metode_label?: string;
  status_admin?: string;
  status_perbaikan?: string;
  alasan_perbaikan?: string;
  perlu_perbaikan?: boolean;
}

const getPortalPayMethodLabel = (p: PembayaranItem): string => {
  if (p.metode_label) return p.metode_label;
  const m = (p.metode_pembayaran || "transfer").toLowerCase();
  if (m === "tunai") return "Tunai (Pembayaran di Kantor)";
  const b = (p.bank_tujuan || "").toUpperCase();
  if (b === "BSI") return "Transfer Bank BSI";
  if (b === "MANDIRI") return "Transfer Bank Mandiri";
  if (b === "BCA") return "Transfer Bank BCA";
  return "Transfer Bank";
};

interface DokumenItem {
  id: string;
  jenis: string;
  status: string;
  file: string;
  uploaded_at: string;
  alasan_penolakan?: string;
  status_admin?: string;
  status_perbaikan?: string;
  alasan_perbaikan?: string;
  perlu_perbaikan?: boolean;
}

interface CustomerData {
  nik: string;
  nama: string;
  tempat_lahir?: string;
  tanggal_lahir?: string;
  jenis_kelamin?: string;
  no_hp?: string;
  email?: string;
  alamat_lengkap?: string;
  provinsi?: string;
  kabupaten_kota?: string;
  kecamatan?: string;
  kelurahan_desa?: string;
  kode_pos?: string;
}

interface PaketUmrohData {
  id?: string;
  nama_paket: string;
  jenis_paket?: string;
  foto_paket?: string;
  harga: number;
  tanggal_berangkat?: string;
  durasi?: number;
  deskripsi?: string;
}

interface PendaftaranData {
  nomor_pendaftaran: string;
  tanggal_daftar?: string;
  status: string;
  payment_status: string;
  document_status: string;
  batas_waktu_dp?: string;
  total_orang?: number;
  catatan_verifikasi_manager?: string;
  alasan_pembatalan?: string;
  dibatalkan_pada?: string;
}

interface InvoiceData {
  nomor_invoice: string;
  tanggal_invoice?: string;
  status_pembayaran: string;
  total_orang?: number;
  total_tagihan: number;
  total_pembayaran: number;
  sisa_tagihan: number;
}

interface DashboardData {
  nama: string;
  nomor: string;
  paket: string;
  harga: number;
  total_tagihan?: number;
  total_pembayaran?: number;
  sisa_tagihan?: number;
  total_orang?: number;
  nomor_invoice?: string;
  payment_status: string;
  document_status: string;
  status: string;
  catatan_verifikasi_manager?: string;
  alasan_pembatalan?: string;
  dibatalkan_pada?: string;
  batas_waktu_dp?: string;
  tanggal_daftar?: string;
  customer?: CustomerData;
  paket_umroh?: PaketUmrohData;
  pendaftaran?: PendaftaranData;
  invoice?: InvoiceData;
  biodata_perlu_perbaikan?: boolean;
  alasan_perbaikan_biodata?: string;
  items_perbaikan?: {
    id: string;
    kategori: string;
    target_id?: string;
    jenis_dokumen?: string;
    nama_item: string;
    alasan: string;
    status: string;
  }[];
}

// ── Constants ─────────────────────────────────────────────────────────────────

const API = import.meta.env.VITE_API_BASE_URL || "http://localhost:8080";
const STORAGE_KEY = "customer_session";
const FALLBACK_PAKET_IMG = "https://images.unsplash.com/photo-1564769625905-50e93615e769?w=800&q=80";

const DOK_TYPES = [
  { key: "paspor", label: "Paspor", icon: <LuBookOpen size={16} strokeWidth={1.9} />, wajib: true },
  { key: "ktp", label: "KTP", icon: <LuIdCard size={16} strokeWidth={1.9} />, wajib: true },
  { key: "kartu_keluarga", label: "Kartu Keluarga", icon: <LuUsers size={16} strokeWidth={1.9} />, wajib: true },
  { key: "akta_lahir", label: "Akta Lahir", icon: <LuScrollText size={16} strokeWidth={1.9} />, wajib: true },
  { key: "vaksin", label: "Vaksin", icon: <LuSyringe size={16} strokeWidth={1.9} />, wajib: true },
  { key: "foto", label: "Pas Foto", icon: <LuImage size={16} strokeWidth={1.9} />, wajib: true },
  { key: "lainnya", label: "Lainnya", icon: <LuFileText size={16} strokeWidth={1.9} />, wajib: false },
];

const TRAVEL_DOC_ITEMS = [
  { key: "visa", label: "Visa", icon: <LuBookOpen size={18} strokeWidth={1.9} />, desc: "Visa Resmi Kerajaan Arab Saudi" },
  { key: "tiket_pesawat", label: "Tiket Pesawat", icon: <LuPlane size={18} strokeWidth={1.9} />, desc: "E-Ticket Penerbangan Pulang-Pergi" },
  { key: "nusuk", label: "Nusuk", icon: <LuSmartphone size={18} strokeWidth={1.9} />, desc: "Kartu & Izin Masuk Raudhah / Ibadah Nusuk" },
];

const isTravelDoc = (jenis: string) => ["visa", "tiket_pesawat", "nusuk"].includes(jenis?.toLowerCase());

const getFileName = (url: string = ""): string => {
  try {
    const cleanUrl = url.split("?")[0];
    const rawName = cleanUrl.substring(cleanUrl.lastIndexOf("/") + 1);
    const decoded = decodeURIComponent(rawName);
    return decoded.replace(/^\d+_/, "") || decoded || "Dokumen";
  } catch {
    return "Dokumen";
  }
};

const getFileExt = (url: string = ""): string => {
  try {
    const cleanUrl = url.split("?")[0];
    const ext = cleanUrl.split(".").pop();
    if (ext && ext.length <= 5) return ext;
    return "pdf";
  } catch {
    return "pdf";
  }
};

const downloadFile = async (url: string, filename: string) => {
  try {
    const res = await fetch(url);
    const blob = await res.blob();
    const blobUrl = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = blobUrl;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(blobUrl);
    document.body.removeChild(a);
  } catch {
    window.open(url, "_blank");
  }
};

// ── Helpers ──────────────────────────────────────────────────────────────────

const fmtRupiah = (n: number) => "Rp " + n.toLocaleString("id-ID");

const fmtDate = (d?: string | null) => {
  if (!d || d.startsWith("0001-01-01")) return "-";
  const date = new Date(d);
  if (isNaN(date.getTime())) return "-";
  return date.toLocaleDateString("id-ID", { day: "2-digit", month: "long", year: "numeric" });
};

const getStatusClass = (v: string) => {
  const map: Record<string, string> = {
    proses: "sval-proses",
    sedang_diproses: "sval-proses",
    menunggu_verifikasi_manager: "sval-pending",
    perlu_perbaikan: "sval-revisi",
    siap_berangkat: "sval-selesai",
    selesai: "sval-selesai",
    batal: "sval-batal",
    kadaluarsa: "sval-kadaluarsa",
    belum: "sval-belum",
    pending: "sval-pending",
    lunas: "sval-lunas",
    dp: "sval-dp",
    diterima: "sval-verified",
    ditolak: "sval-ditolak",
    lengkap: "sval-lengkap",
    revisi: "sval-revisi",
    belum_lengkap: "sval-belum_lengkap",
  };
  return map[v?.toLowerCase()] ?? "sval-belum";
};

const getStatusLabel = (v: string) => {
  const map: Record<string, string> = {
    proses: "Sedang Diproses",
    sedang_diproses: "Sedang Diproses",
    menunggu_verifikasi_manager: "Menunggu Verifikasi Administration Manager",
    perlu_perbaikan: "Perlu Perbaikan",
    siap_berangkat: "Siap Berangkat",
    selesai: "Selesai",
    batal: "Batal",
    kadaluarsa: "Kadaluarsa",
    belum: "Belum",
    pending: "Pending",
    lunas: "Lunas",
    dp: "DP",
    diterima: "Diterima",
    ditolak: "Ditolak",
    lengkap: "Lengkap",
    revisi: "Revisi",
    belum_lengkap: "Belum Lengkap",
  };
  return map[v?.toLowerCase()] ?? v;
};

// ── Upload Bukti Modal ────────────────────────────────────────────────────────

const UploadBuktiModal = ({
  pembayaranId,
  token,
  onClose,
  onDone,
}: {
  pembayaranId: string;
  token: string;
  onClose: () => void;
  onDone: () => void;
}) => {
  const [file, setFile] = useState<File | null>(null);
  const [preview, setPreview] = useState("");
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const handleFile = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setFile(f);
    setPreview(URL.createObjectURL(f));
  };

  const handleUpload = async () => {
    if (!file) { setError("Pilih file terlebih dahulu."); return; }
    setError("");
    try {
      setUploading(true);
      const fd = new FormData();
      fd.append("bukti", file);
      await axios.post(`${API}/customer/pembayaran/${pembayaranId}/upload`, fd, {
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "multipart/form-data" },
      });
      onDone();
    } catch (err: unknown) {
      setError(axios.isAxiosError(err) ? (err.response?.data?.error ?? "Upload gagal.") : "Upload gagal.");
    } finally {
      setUploading(false);
    }
  };

  return (
    <div className="upload-modal-overlay" onClick={(e) => e.target === e.currentTarget && !uploading && onClose()}>
      <div className="upload-modal">
        <div className="upload-modal-title" style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
          <LuPaperclip size={18} strokeWidth={2} /> Upload Bukti Pembayaran
        </div>

        {error && (
          <div className="portal-error" style={{ marginBottom: "1rem" }}>{error}</div>
        )}

        <div className="upload-drop-area">
          <input type="file" accept="image/*,.pdf" onChange={handleFile} ref={fileRef} />
          {preview ? (
            <img src={preview} alt="preview" className="upload-preview" />
          ) : (
            <>
              <div className="upload-drop-icon" style={{ display: "flex", justifyContent: "center", color: "#1a6b43" }}>
                <LuFolderOpen size={28} strokeWidth={1.75} />
              </div>
              <div className="upload-drop-text">Klik atau drag bukti transfer ke sini</div>
              <div className="upload-drop-sub">JPG, PNG, PDF — maks 5MB</div>
            </>
          )}
        </div>

        {file && (
          <div style={{ fontSize: "0.78rem", color: "#4f46e5", fontWeight: 600, marginBottom: "1rem", display: "flex", alignItems: "center", gap: "0.35rem" }}>
            <LuCheck size={14} strokeWidth={2.5} /> {file.name}
          </div>
        )}

        <div className="upload-modal-actions">
          <button className="modal-cancel-btn" onClick={onClose} disabled={uploading}>Batal</button>
          <button className="modal-upload-btn" onClick={handleUpload} disabled={uploading || !file}>
            {uploading ? <><div className="mini-spin" />Mengupload...</> : <span style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}><LuUpload size={14} strokeWidth={2} /> Upload Bukti</span>}
          </button>
        </div>
      </div>
    </div>
  );
};

// ── Bank Info Card ────────────────────────────────────────────────────────────

const BANK_INFO = [
  { bank: "BSI", logo: <BsiLogo />, noRek: "6117119007", atasNama: "PT. BONITA ANUGRAH PRATAMA" },
  { bank: "MANDIRI", logo: <MandiriLogo />, noRek: "121-000-662-5606", atasNama: "PT. BONITA ANUGRAH PRATAMA" },
  { bank: "BCA", logo: <BcaLogo />, noRek: "336 300 7488", atasNama: "PT. BONITA ANUGRAH PRATAMA" },
];

const BankInfoCard = () => {
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text.replace(/[-\s]/g, "")).then(() => {
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 2000);
    });
  };

  return (
    <div className="bank-info-wrap">
      <div className="bank-info-title" style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
        <LuLandmark size={16} strokeWidth={2} color="#1a6b43" /> Rekening Pembayaran Resmi
      </div>
      {BANK_INFO.map((b) => (
        <div className="bank-info-card" key={b.bank}>
          <div className="bank-info-left">
            <div className="bank-logo">{b.logo}</div>
            <div>
              <div className="bank-name">{b.bank}</div>
              <div className="bank-atas-nama">{b.atasNama}</div>
            </div>
          </div>
          <div className="bank-info-right">
            <div className="bank-norek">{b.noRek}</div>
            <button
              type="button"
              className={`bank-copy-btn ${copiedKey === b.bank ? "copied" : ""}`}
              onClick={() => handleCopy(b.noRek, b.bank)}
            >
              {copiedKey === b.bank ? (
                <><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><path d="M20 6L9 17l-5-5" /></svg> Tersalin!</>
              ) : (
                <><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2"><rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></svg> Salin</>
              )}
            </button>
          </div>
        </div>
      ))}
    </div>
  );
};

// ── Tab Pembayaran ────────────────────────────────────────────────────────────

// ── Selamat Card (Siap Berangkat Celebration) ─────────────────────────────────

const SelamatCard = ({
  token,
  nomorInvoice,
}: {
  token: string;
  nomorInvoice?: string;
  onOpenInvoice?: () => void;
}) => {
  const [downloading, setDownloading] = useState(false);

  const handleDownloadInvoice = async () => {
    setDownloading(true);
    try {
      const res = await fetch(`${API}/customer/invoice`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("Gagal mengambil invoice");
      const html = await res.text();
      // Buka di tab baru
      const blob = new Blob([html], { type: "text/html" });
      const url = URL.createObjectURL(blob);
      const w = window.open(url, "_blank");
      if (!w) {
        // Jika popup diblokir, download langsung
        const a = document.createElement("a");
        a.href = url;
        a.download = `invoice-${nomorInvoice || "tagihan"}.html`;
        a.click();
      }
    } catch {
      alert("Gagal mengunduh invoice. Coba lagi.");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="selamat-card">
      {/* Confetti dots */}
      <div className="selamat-confetti" aria-hidden>
        {[LuPartyPopper, LuSparkles, LuStar, LuPartyPopper, LuStar, LuSparkles].map((Icon, i) => (
          <span key={i} className={`confetti-dot confetti-dot-${i + 1}`} style={{ color: "#e8c97e" }}>
            <Icon size={16} strokeWidth={2} />
          </span>
        ))}
      </div>

      <div className="selamat-icon" style={{ display: "flex", justifyContent: "center", color: "#e8c97e" }}>
        <LuPartyPopper size={34} strokeWidth={1.8} />
      </div>
      <div className="selamat-title">Selamat! Anda Siap Berangkat</div>
      <div className="selamat-sub">
        Seluruh proses administrasi, pembayaran lunas, dan verifikasi dokumen pendaftaran umrah Anda telah disahkan oleh Administration Manager.
      </div>

      <div className="selamat-status-list">
        <div className="selamat-status-item">
          <span className="selamat-check" style={{ display: "inline-flex", alignItems: "center", color: "#4ade80" }}><LuCircleCheck size={16} strokeWidth={2.2} /></span>
          <span>Pembayaran Lunas</span>
        </div>
        <div className="selamat-status-item">
          <span className="selamat-check" style={{ display: "inline-flex", alignItems: "center", color: "#4ade80" }}><LuCircleCheck size={16} strokeWidth={2.2} /></span>
          <span>Dokumen Lengkap & Terverifikasi</span>
        </div>
        <div className="selamat-status-item">
          <span className="selamat-check" style={{ display: "inline-flex", alignItems: "center", color: "#4ade80" }}><LuCircleCheck size={16} strokeWidth={2.2} /></span>
          <span>Disetujui Administration Manager</span>
        </div>
        <div className="selamat-status-item highlight">
          <span className="selamat-check" style={{ display: "inline-flex", alignItems: "center", color: "#e8c97e" }}><LuBuilding2 size={16} strokeWidth={2.2} /></span>
          <span>Siap Berangkat</span>
        </div>
      </div>

      {nomorInvoice && (
        <div className="selamat-invoice-nomor" style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem" }}>
          <LuReceipt size={15} strokeWidth={2} /> Nomor Invoice: <strong>{nomorInvoice}</strong>
        </div>
      )}

      <div className="selamat-actions">
        <button
          type="button"
          className="selamat-download-btn"
          onClick={handleDownloadInvoice}
          disabled={downloading}
        >
          {downloading ? (
            <><div className="mini-spin" />Mengunduh Invoice...</>
          ) : (
            <>⬇️ Unduh Invoice Resmi</>
          )}
        </button>
      </div>

      <div className="selamat-note">
        ℹ️ Silakan periksa dokumen perjalanan Anda (Visa, Tiket Pesawat, Nusuk) pada tab <strong>Dokumen</strong>. Tim Bonita Umrah akan segera menghubungi Anda untuk koordinasi keberangkatan.
      </div>
    </div>
  );
};

// ── RegistrationJourneyCard ──────────────────────────────────────────────────

const RegistrationJourneyCard = ({
  statusPendaftaran,
  paymentStatus,
  documentStatus,
}: {
  statusPendaftaran: string;
  paymentStatus: string;
  documentStatus: string;
}) => {
  const isBayarDone = paymentStatus === "lunas";
  const isBayarActive = paymentStatus === "dp" || paymentStatus === "belum";
  const isDokDone = documentStatus === "lengkap";
  const isDokActive = !isDokDone && (documentStatus === "pending" || documentStatus === "revisi" || documentStatus === "belum");
  const isManagerDone = statusPendaftaran === "siap_berangkat" || statusPendaftaran === "selesai";
  const isManagerActive = statusPendaftaran === "menunggu_verifikasi_manager";

  return (
    <div className="portal-journey-card">
      <div className="portal-journey-header">
        <div className="portal-journey-icon" style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
          <LuCompass size={22} strokeWidth={2} />
        </div>
        <div>
          <div className="portal-journey-title">Tahapan Perjalanan Pendaftaran</div>
          <div className="portal-journey-desc">Pantau status proses administrasi pendaftaran umrah Anda secara langsung</div>
        </div>
      </div>

      <div className="portal-journey-steps">
        <div className="journey-step done">
          <div className="journey-step-circle"><LuCheck size={14} strokeWidth={2.5} /></div>
          <div className="journey-step-label">Pendaftaran Online</div>
          <div className="journey-step-status">Terdaftar</div>
        </div>

        <div className="journey-step-line done" />

        <div className={`journey-step ${isBayarDone ? "done" : isBayarActive ? "active" : ""}`}>
          <div className="journey-step-circle">{isBayarDone ? <LuCheck size={14} strokeWidth={2.5} /> : "2"}</div>
          <div className="journey-step-label">Pembayaran</div>
          <div className="journey-step-status">
            {paymentStatus === "lunas" ? "Lunas" : paymentStatus === "dp" ? "DP Terbayar" : "Menunggu Pembayaran"}
          </div>
        </div>

        <div className={`journey-step-line ${isBayarDone ? "done" : ""}`} />

        <div className={`journey-step ${isDokDone ? "done" : isDokActive ? "active" : ""}`}>
          <div className="journey-step-circle">{isDokDone ? <LuCheck size={14} strokeWidth={2.5} /> : "3"}</div>
          <div className="journey-step-label">Verifikasi Dokumen</div>
          <div className="journey-step-status">
            {documentStatus === "lengkap" ? "Lengkap" : documentStatus === "revisi" ? "Perlu Revisi" : documentStatus === "pending" ? "Sedang Diperiksa" : "Belum Lengkap"}
          </div>
        </div>

        <div className={`journey-step-line ${isDokDone ? "done" : ""}`} />

        <div className={`journey-step ${isManagerDone ? "done" : isManagerActive ? "active" : ""}`}>
          <div className="journey-step-circle">{isManagerDone ? <LuCheck size={14} strokeWidth={2.5} /> : "4"}</div>
          <div className="journey-step-label">Verifikasi Akhir</div>
          <div className="journey-step-status">
            {isManagerDone ? "Disetujui" : isManagerActive ? "Sedang Diverifikasi" : "Menunggu Berkas"}
          </div>
        </div>

        <div className={`journey-step-line ${isManagerDone ? "done" : ""}`} />

        <div className={`journey-step ${isManagerDone ? "done" : ""}`}>
          <div className="journey-step-circle"><LuBuilding2 size={15} strokeWidth={2} /></div>
          <div className="journey-step-label">Siap Berangkat</div>
          <div className="journey-step-status">
            {isManagerDone ? "Siap Berangkat" : "Tahap Akhir"}
          </div>
        </div>
      </div>
    </div>
  );
};

// ── Tab Pembayaran ────────────────────────────────────────────────────────────

const TabPembayaran = ({
  token,
  harga,
  paymentStatus,
  documentStatus: _documentStatus,
  pendaftaranStatus: _pendaftaranStatus = "",
  itemsPerbaikan = [],
  onOpenInvoice,
  onRefreshDashboard,
  isBatal = false,
}: {
  token: string;
  harga: number;
  paymentStatus: string;
  documentStatus: string;
  pendaftaranStatus?: string;
  itemsPerbaikan?: DashboardData["items_perbaikan"];
  onOpenInvoice?: () => void;
  onRefreshDashboard?: () => void;
  isBatal?: boolean;
}) => {
  const [riwayat, setRiwayat] = useState<PembayaranItem[]>([]);
  const [totalDibayar, setTotalDibayar] = useState(0);
  const [hargaPaket, setHargaPaket] = useState(0);
  const [totalTagihan, setTotalTagihan] = useState(0);
  const [statusBayar, setStatusBayar] = useState("belum");
  const [nomorInvoice, setNomorInvoice] = useState("");
  const [loading, setLoading] = useState(true);

  // Form state — all-in-one: bank tujuan + nominal + bukti (khusus transfer)
  const [selectedBank, setSelectedBank] = useState<"BSI" | "MANDIRI" | "BCA">("BSI");
  const [jumlah, setJumlah] = useState("");
  const [buktiFile, setBuktiFile] = useState<File | null>(null);
  const [buktiPreview, setBuktiPreview] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");
  const [formSuccess, setFormSuccess] = useState("");
  const buktiRef = useRef<HTMLInputElement>(null);

  // Upload bukti untuk riwayat yg belum ada buktinya
  const [uploadModalId, setUploadModalId] = useState<string | null>(null);

  const fetchPembayaran = useCallback(async () => {
    try {
      const res = await axios.get(`${API}/customer/pembayaran?with_perbaikan=1`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setRiwayat(res.data?.riwayat ?? []);
      setTotalDibayar(res.data?.total_dibayar ?? 0);
      if (res.data?.harga_paket) setHargaPaket(res.data.harga_paket);
      // Gunakan total_tagihan dari Invoice (untuk grup: harga × jumlah jamaah)
      if (res.data?.total_tagihan) setTotalTagihan(res.data.total_tagihan);
      if (res.data?.payment_status) setStatusBayar(res.data.payment_status);
      if (res.data?.nomor_invoice) setNomorInvoice(res.data.nomor_invoice);
    } catch {
      setRiwayat([]);
    } finally {
      setLoading(false);
    }
  }, [token]);

  useEffect(() => { fetchPembayaran(); }, [fetchPembayaran]);

  // Gunakan total_tagihan Invoice jika tersedia, fallback ke harga paket
  const hargaEfektif = totalTagihan > 0 ? totalTagihan : hargaPaket > 0 ? hargaPaket : harga;
  const statusEfektif = statusBayar !== "belum" ? statusBayar : paymentStatus;
  const sisaBayar = hargaEfektif - totalDibayar;
  const pct = hargaEfektif > 0 ? Math.min((totalDibayar / hargaEfektif) * 100, 100) : 0;
  // isLunas berdasarkan status Invoice atau perbandingan jumlah
  const isLunas =
    statusEfektif?.toLowerCase() === "lunas" ||
    (hargaEfektif > 0 && totalDibayar > 0 && totalDibayar >= hargaEfektif);
  const hasActivePayPerbaikan = riwayat.some(
    (r) => r.perlu_perbaikan || r.status === "perlu_perbaikan" || r.status_perbaikan === "perlu_perbaikan"
  );

  const handleBuktiChange = (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    if (!f) return;
    setBuktiFile(f);
    if (f.type.startsWith("image/")) {
      setBuktiPreview(URL.createObjectURL(f));
    } else {
      setBuktiPreview("");
    }
    setFormError("");
  };

  // All-in-one: buat pembayaran + langsung upload bukti
  const handleBayar = async (e: FormEvent) => {
    e.preventDefault();
    setFormError("");
    setFormSuccess("");

    const nominal = parseFloat(jumlah.replace(/\./g, ""));
    if (!nominal || isNaN(nominal)) { setFormError("Masukkan nominal pembayaran."); return; }
    if (totalDibayar === 0 && nominal < 5000000) { setFormError("Pembayaran pertama minimal Rp 5.000.000."); return; }
    if (nominal > sisaBayar) { setFormError(`Melebihi sisa tagihan ${fmtRupiah(sisaBayar)}.`); return; }
    if (!buktiFile) { setFormError("Upload foto bukti transfer terlebih dahulu."); return; }

    try {
      setSubmitting(true);

      // Step 1: Buat record pembayaran (transfer ke rekening resmi Bonita Umroh)
      const createRes = await axios.post(
        `${API}/customer/pembayaran`,
        {
          jumlah: nominal,
          metode_pembayaran: "transfer",
          bank_tujuan: selectedBank,
        },
        { headers: { Authorization: `Bearer ${token}` } },
      );

      // Step 2: Upload bukti ke record baru
      const pembayaranId = createRes.data?.id ?? createRes.data?.data?.id;
      if (pembayaranId && buktiFile) {
        const fd = new FormData();
        fd.append("bukti", buktiFile);
        await axios.post(
          `${API}/customer/pembayaran/${pembayaranId}/upload`,
          fd,
          { headers: { Authorization: `Bearer ${token}`, "Content-Type": "multipart/form-data" } },
        );
      }

      setFormSuccess("Pembayaran berhasil dikirim! Menunggu verifikasi dari admin.");
      setJumlah("");
      setBuktiFile(null);
      setBuktiPreview("");
      if (buktiRef.current) buktiRef.current.value = "";
      fetchPembayaran();
    } catch (err: unknown) {
      setFormError(axios.isAxiosError(err) ? (err.response?.data?.error ?? "Gagal membuat pembayaran.") : "Gagal membuat pembayaran.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) return (
    <div style={{ textAlign: "center", padding: "2rem", color: "#94a3b8" }}>
      <div className="mini-spin-dark" style={{ margin: "0 auto 0.75rem" }} />
      Memuat data pembayaran...
    </div>
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
      {hasActivePayPerbaikan && (
        <div className="portal-error" style={{ marginBottom: "0.25rem", display: "flex", alignItems: "center", gap: "0.45rem" }}>
          <LuTriangleAlert size={16} strokeWidth={2} style={{ flexShrink: 0 }} />
          <span>Terdapat bukti pembayaran yang memerlukan perbaikan dari Anda. Silakan lihat riwayat transaksi di bawah untuk mengunggah ulang bukti pembayaran.</span>
        </div>
      )}

      {/* Progress bar */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.25rem" }}>
        <div className="section-title" style={{ margin: 0 }}>
          <span>Progress Pembayaran</span>
          {nomorInvoice && (
            <span style={{ marginLeft: "0.5rem", fontSize: "0.75rem", fontWeight: 700, color: "#1a6b43", background: "#f0fdf4", padding: "0.15rem 0.5rem", borderRadius: 6, border: "1px solid #bbf7d0", fontFamily: "monospace" }}>
              {nomorInvoice}
            </span>
          )}
        </div>
        {onOpenInvoice && (
          <button
            type="button"
            className="portal-btn-invoice-inline"
            onClick={onOpenInvoice}
            title="Lihat Rincian Tagihan & Invoice"
            style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}
          >
            <LuReceipt size={14} strokeWidth={2} /> Lihat Invoice
          </button>
        )}
      </div>
      <div className="bayar-progress-wrap">
        <div className="bayar-progress-nums">
          <div>
            <div className="bayar-terbayar">{fmtRupiah(totalDibayar)}</div>
            <div className="bayar-total-label">dari {fmtRupiah(hargaEfektif)}</div>
          </div>
          {!isLunas && (
            <div className="bayar-sisa-label">
              <div style={{ fontSize: "0.72rem", color: "#94a3b8" }}>Sisa</div>
              <div className="bayar-sisa-val">{fmtRupiah(sisaBayar)}</div>
            </div>
          )}
        </div>
        <div className="bayar-bar-bg">
          <div className={`bayar-bar-fill ${isLunas ? "bayar-bar-full" : ""}`} style={{ width: `${pct}%` }} />
        </div>
        {isLunas && (
          <div style={{ marginTop: "0.6rem", fontSize: "0.8rem", color: "#059669", fontWeight: 700, textAlign: "center", display: "flex", alignItems: "center", justifyContent: "center", gap: "0.3rem" }}>
            <LuCheck size={14} strokeWidth={2.5} /> Pembayaran Lunas
          </div>
        )}
      </div>


      {/* ─── Form All-in-One / Notifikasi Pembatalan ─── */}
      {isBatal ? (
        <div style={{
          background: "#fef2f2",
          border: "1.5px dashed #fca5a5",
          borderRadius: 14,
          padding: "1.25rem",
          marginBottom: "1.5rem"
        }}>
          <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", color: "#991b1b", fontWeight: 700, marginBottom: "0.4rem" }}>
            <LuBan size={16} strokeWidth={2} />
            <span>Pendaftaran Dibatalkan</span>
          </div>
          <div style={{ fontSize: "0.85rem", color: "#b91c1c", lineHeight: 1.5 }}>
            Pendaftaran telah dibatalkan. Pembayaran baru tidak dapat diajukan. Seluruh riwayat transaksi pembayaran dan dokumen invoice resmi di bawah ini tetap tersimpan secara permanen.
          </div>
        </div>
      ) : !isLunas && (
        <form className="bayar-new-form" onSubmit={handleBayar} noValidate>
          <div className="bayar-new-title" style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
            <LuCreditCard size={18} strokeWidth={2} color="#1a6b43" /> Buat Pembayaran
          </div>
          <div className="bayar-new-sub">Transfer ke rekening berikut, lalu isi form dan upload bukti transfer.</div>

          {formError && <div className="portal-error">{formError}</div>}
          {formSuccess && (
            <div className="portal-success-msg" style={{ display: "flex", alignItems: "center", gap: "0.35rem" }}>
              <LuCheck size={15} strokeWidth={2.5} /> {formSuccess}
            </div>
          )}

          {/* Info Rekening Bank */}
          <BankInfoCard />

          {/* Pilihan Rekening Tujuan Transfer (Hanya BSI, Mandiri, BCA) */}
          <div className="bayar-field-label">Rekening Tujuan Transfer <span style={{ color: '#ef4444' }}>*</span></div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: "0.5rem", marginBottom: "0.9rem" }}>
            {([
              { code: "BSI" as const, label: "Bank BSI" },
              { code: "MANDIRI" as const, label: "Bank Mandiri" },
              { code: "BCA" as const, label: "Bank BCA" },
            ]).map((b) => {
              const active = selectedBank === b.code;
              return (
                <button
                  key={b.code}
                  type="button"
                  disabled={submitting}
                  onClick={() => setSelectedBank(b.code)}
                  style={{
                    padding: "0.6rem 0.5rem",
                    borderRadius: "10px",
                    border: active ? "2px solid #1a6b43" : "1.5px solid #cbd5e1",
                    background: active ? "#f0fdf4" : "#ffffff",
                    color: active ? "#15803d" : "#334155",
                    fontWeight: active ? 700 : 600,
                    fontSize: "0.82rem",
                    cursor: submitting ? "not-allowed" : "pointer",
                    fontFamily: "inherit",
                    transition: "all 0.15s ease",
                  }}
                >
                  <span style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", gap: "0.35rem" }}>
                    <LuLandmark size={14} strokeWidth={2} /> {b.label}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Nominal */}
          <div className="bayar-field-label">Jumlah yang Ditransfer <span style={{ color: '#ef4444' }}>*</span></div>
          <div className="bayar-jumlah-wrap">
            <span className="bayar-prefix">Rp</span>
            <input
              className="bayar-input"
              type="text"
              placeholder="5.000.000"
              value={jumlah}
              onChange={(e) => {
                const raw = e.target.value.replace(/\D/g, "");
                setJumlah(raw ? Number(raw).toLocaleString("id-ID") : "");
              }}
              disabled={submitting}
            />
          </div>
          <div className="bayar-hint">{totalDibayar === 0 ? "DP minimal Rp 5.000.000" : `Sisa tagihan: ${fmtRupiah(sisaBayar)}`} </div>

          {/* Upload bukti */}
          <div className="bayar-field-label" style={{ marginTop: "1rem" }}>Foto Bukti Transfer <span style={{ color: '#ef4444' }}>*</span></div>
          <div
            className="bayar-bukti-drop"
            onClick={() => !submitting && buktiRef.current?.click()}
            style={{ cursor: submitting ? "not-allowed" : "pointer" }}
          >
            <input
              ref={buktiRef}
              type="file"
              accept="image/*,.pdf"
              onChange={handleBuktiChange}
              disabled={submitting}
              style={{ display: "none" }}
            />
            {buktiPreview ? (
              <img src={buktiPreview} alt="preview" className="bayar-bukti-preview" />
            ) : buktiFile ? (
              <div className="bayar-bukti-file-info">
                <LuFileText size={22} strokeWidth={1.8} color="#1a6b43" />
                <span>{buktiFile.name}</span>
              </div>
            ) : (
              <>
                <div className="bayar-bukti-icon" style={{ display: "flex", justifyContent: "center", color: "#1a6b43" }}>
                  <LuCamera size={26} strokeWidth={1.8} />
                </div>
                <div className="bayar-bukti-text">Klik untuk upload foto bukti transfer</div>
                <div className="bayar-bukti-sub">JPG, PNG, PDF — maks 5MB</div>
              </>
            )}
          </div>
          {buktiFile && (
            <div className="bayar-bukti-fname" style={{ display: "flex", alignItems: "center", gap: "0.35rem" }}>
              <LuCheck size={14} strokeWidth={2.5} /> {buktiFile.name}
              <button
                type="button"
                className="bayar-bukti-clear"
                onClick={() => { setBuktiFile(null); setBuktiPreview(""); if (buktiRef.current) buktiRef.current.value = ""; }}
                disabled={submitting}
                style={{ display: "inline-flex", alignItems: "center", justifyContent: "center" }}
              ><LuX size={13} strokeWidth={2.5} /></button>
            </div>
          )}

          <div className="bayar-btn-row" style={{ marginTop: "1.25rem" }}>
            <button
              type="submit"
              className="bayar-submit-btn"
              disabled={submitting || !jumlah || !buktiFile}
            >
              {submitting
                ? <><div className="mini-spin" />Memproses...</>
                : <span style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}><LuCircleCheck size={15} strokeWidth={2.2} /> Kirim Pembayaran &amp; Bukti</span>}
            </button>
          </div>
        </form>
      )}


      {/* Riwayat */}
      <div>
        <div className="section-title" style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
          <LuReceipt size={17} strokeWidth={2} color="#1a6b43" /> Riwayat Pembayaran
        </div>
        {riwayat.length === 0 ? (
          <div className="portal-empty">
            <div className="portal-empty-icon" style={{ display: "flex", justifyContent: "center", color: "#94a3b8" }}>
              <LuBanknote size={32} strokeWidth={1.6} />
            </div>
            <p>Belum ada pembayaran.</p>
          </div>
        ) : (
          <div className="riwayat-list">
            {riwayat.map((p, idx) => {
              const metodeLabel = getPortalPayMethodLabel(p);
              const isTunai = (p.metode_pembayaran || "").toLowerCase() === "tunai";
              const fallbackPerbaikan = (itemsPerbaikan || []).find((it) => {
                if (it.kategori?.toLowerCase() !== "pembayaran" || it.status === "diterima") return false;
                if (it.target_id && it.target_id.toLowerCase() === p.id?.toLowerCase()) return true;
                if (!it.target_id) {
                  const hint = (it.nama_item || "").toLowerCase();
                  if (hint.includes("dp") && idx === 0) return true;
                  if (hint.includes("pelunasan") && idx > 0) return true;
                  if (riwayat.length === 1 && idx === 0) return true;
                }
                return false;
              });
              const effStatusPerbaikan = p.status_perbaikan || fallbackPerbaikan?.status || "";
              const effAlasanPerbaikan = p.alasan_perbaikan || fallbackPerbaikan?.alasan || "";
              const isPerluPerbaikan =
                Boolean(p.perlu_perbaikan) ||
                p.status?.toLowerCase() === "perlu_perbaikan" ||
                effStatusPerbaikan === "perlu_perbaikan";
              const isSudahDiperbaiki = !isPerluPerbaikan && effStatusPerbaikan === "sudah_diperbaiki";
              const effStatus = isPerluPerbaikan
                ? "perlu_perbaikan"
                : isSudahDiperbaiki
                ? "pending"
                : (p.status || "pending").toLowerCase();

              return (
              <div className="riwayat-item" key={p.id}>
                <div className="riwayat-left">
                  <div className="riwayat-jumlah">{fmtRupiah(p.jumlah)}</div>
                  <div
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "0.3rem",
                      fontSize: "0.75rem",
                      fontWeight: 600,
                      color: isTunai ? "#15803d" : "#0f5132",
                      background: isTunai ? "#dcfce7" : "#f0fdf4",
                      border: "1px solid #bbf7d0",
                      borderRadius: "6px",
                      padding: "0.12rem 0.5rem",
                      marginTop: "0.2rem",
                      marginBottom: "0.15rem",
                      width: "fit-content",
                    }}
                  >
                    <span style={{ display: "inline-flex", alignItems: "center" }}>{isTunai ? <LuBanknote size={13} strokeWidth={2} /> : <LuLandmark size={13} strokeWidth={2} />}</span>
                    <span>{metodeLabel}</span>
                  </div>
                  <div className="riwayat-tanggal">{fmtDate(p.tanggal)}</div>
                </div>
                <div className="riwayat-right">
                  <span className={`riwayat-status rs-${effStatus}`} style={{ display: "inline-flex", alignItems: "center", gap: "0.25rem" }}>
                    {isPerluPerbaikan ? (
                      <><LuTriangleAlert size={12} strokeWidth={2.2} /> Perlu Perbaikan</>
                    ) : isSudahDiperbaiki ? (
                      <><LuRefreshCw size={12} strokeWidth={2.2} /> Sudah Diperbaiki (Menunggu Verifikasi)</>
                    ) : effStatus === "pending" ? (
                      <><LuRefreshCw size={12} strokeWidth={2.2} /> Menunggu Verifikasi</>
                    ) : effStatus === "diterima" ? (
                      <><LuCheck size={12} strokeWidth={2.5} /> Diterima</>
                    ) : (
                      <><LuX size={12} strokeWidth={2.5} /> Ditolak</>
                    )}
                  </span>
                  {p.bukti ? (
                    <a href={p.bukti} target="_blank" rel="noreferrer" className="bukti-link" style={{ display: "inline-flex", alignItems: "center", gap: "0.25rem" }}>
                      <LuEye size={13} strokeWidth={2} /> Lihat
                    </a>
                  ) : effStatus === "pending" && !isBatal ? (
                    <button type="button" className="upload-bukti-btn" onClick={() => setUploadModalId(p.id)} style={{ display: "inline-flex", alignItems: "center", gap: "0.25rem" }}>
                      <LuUpload size={13} strokeWidth={2} /> Upload Bukti
                    </button>
                  ) : null}
                  {(effStatus === "ditolak" || isPerluPerbaikan) && !isBatal && (
                    <button type="button" className="btn-ganti" onClick={() => setUploadModalId(p.id)}>
                      {isPerluPerbaikan ? "↻ Perbaiki Bukti" : "↻ Ganti"}
                    </button>
                  )}
                </div>
                {isPerluPerbaikan && effAlasanPerbaikan && (
                  <div className="alasan-perbaikan-box">
                    <strong>Alasan Perbaikan (Administration Manager):</strong>
                    <span>{effAlasanPerbaikan}</span>
                  </div>
                )}
                {effStatus === "ditolak" && p.alasan_penolakan && (
                  <div className="alasan-penolakan">
                    <strong>Alasan penolakan:</strong>
                    <span>{p.alasan_penolakan}</span>
                  </div>
                )}
              </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Upload Modal (untuk riwayat yg belum ada buktinya) */}
      {uploadModalId && (
        <UploadBuktiModal
          pembayaranId={uploadModalId}
          token={token}
          onClose={() => setUploadModalId(null)}
          onDone={() => { setUploadModalId(null); fetchPembayaran(); onRefreshDashboard?.(); }}
        />
      )}
    </div>
  );
};

// ── Tab Dokumen ───────────────────────────────────────────────────────────────

const normalizePortalDocCanonical = (jenis?: string): string => {
  const k = (jenis || "").trim().toLowerCase().replace(/[-\s]+/g, "_");
  if (k === "paspor" || k === "passport") return "paspor";
  if (k === "ktp") return "ktp";
  if (k === "kartu_keluarga" || k === "kk") return "kartu_keluarga";
  if (k === "akta_lahir" || k === "akte_kelahiran" || k === "akta" || k === "akte") return "akta_lahir";
  if (k === "vaksin" || k === "vaksinasi") return "vaksin";
  if (k === "foto" || k === "pas_foto" || k === "pasfoto") return "pas_foto";
  return k;
};

const TabDokumen = ({
  token,
  itemsPerbaikan = [],
  onRefreshDashboard,
  isBatal = false,
}: {
  token: string;
  itemsPerbaikan?: DashboardData["items_perbaikan"];
  onRefreshDashboard?: () => void;
  isBatal?: boolean;
}) => {
  const [dokumenList, setDokumenList] = useState<DokumenItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [dpDiterima, setDpDiterima] = useState(false);
  const [selectedType, setSelectedType] = useState("paspor");
  const [file, setFile] = useState<File | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState("");
  const [uploadSuccess, setUploadSuccess] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  const fetchDokumen = useCallback(async () => {
    try {
      const res = await axios.get(`${API}/customer/dokumen?with_perbaikan=1`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      setDokumenList(res.data?.dokumen ?? []);
    } catch {
      setDokumenList([]);
    } finally {
      setLoading(false);
    }
  }, [token]);

  const checkDpStatus = useCallback(async () => {
    try {
      const res = await axios.get(`${API}/customer/pembayaran?with_perbaikan=1`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const riwayat: PembayaranItem[] = res.data?.riwayat ?? [];
      const payStatus = (res.data?.payment_status || "").toLowerCase();
      const hasValidDp =
        payStatus === "dp" ||
        payStatus === "lunas" ||
        riwayat.some(
          (p) =>
            (p.status === "diterima" ||
              p.status_admin === "diterima" ||
              p.status === "perlu_perbaikan" ||
              p.status_perbaikan === "sudah_diperbaiki") &&
            p.jumlah >= 5_000_000
        );
      setDpDiterima(hasValidDp);
    } catch {
      setDpDiterima(false);
    }
  }, [token]);

  useEffect(() => {
    checkDpStatus();
    fetchDokumen();
  }, [checkDpStatus, fetchDokumen]);

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    setFile(e.target.files?.[0] ?? null);
    setUploadError("");
    setUploadSuccess("");
  };

  const handleUpload = async () => {
    if (!file) { setUploadError("Pilih file terlebih dahulu."); return; }
    if (!selectedType) { setUploadError("Pilih jenis dokumen."); return; }
    setUploadError("");
    setUploadSuccess("");
    try {
      setUploading(true);
      const fd = new FormData();
      fd.append("file", file);
      fd.append("jenis", selectedType);
      await axios.post(`${API}/customer/dokumen/upload`, fd, {
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "multipart/form-data" },
      });
      setUploadSuccess(`${selectedType.charAt(0).toUpperCase() + selectedType.slice(1)} berhasil diupload!`);
      setFile(null);
      if (fileRef.current) fileRef.current.value = "";
      fetchDokumen();
      onRefreshDashboard?.();
    } catch (err: unknown) {
      setUploadError(axios.isAxiosError(err) ? (err.response?.data?.error ?? "Upload gagal.") : "Upload gagal.");
    } finally {
      setUploading(false);
    }
  };

  // Ganti dokumen yang ditolak (memakai endpoint upload yang sama + dokumen_id)
  const replaceInputRef = useRef<HTMLInputElement>(null);
  const replaceTargetRef = useRef<DokumenItem | null>(null);
  const [replacingId, setReplacingId] = useState<string | null>(null);

  const startReplace = (d: DokumenItem) => {
    replaceTargetRef.current = d;
    replaceInputRef.current?.click();
  };

  const handleReplaceFile = async (e: ChangeEvent<HTMLInputElement>) => {
    const f = e.target.files?.[0];
    const target = replaceTargetRef.current;
    e.target.value = "";
    if (!f || !target) return;
    setUploadError("");
    setUploadSuccess("");
    try {
      setReplacingId(target.id);
      const fd = new FormData();
      fd.append("file", f);
      fd.append("jenis", target.jenis);
      fd.append("dokumen_id", target.id);
      await axios.post(`${API}/customer/dokumen/upload`, fd, {
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "multipart/form-data" },
      });
      setUploadSuccess(`${target.jenis.replace(/_/g, " ")} berhasil diganti, menunggu verifikasi admin.`);
      fetchDokumen();
      onRefreshDashboard?.();
    } catch (err: unknown) {
      setUploadError(axios.isAxiosError(err) ? (err.response?.data?.error ?? "Penggantian gagal.") : "Penggantian gagal.");
    } finally {
      setReplacingId(null);
      replaceTargetRef.current = null;
    }
  };

  // Pisahkan dokumen persyaratan vs dokumen perjalanan dan sinkronkan status perbaikan
  const persyaratanList = dokumenList
    .filter((d) => !isTravelDoc(d.jenis))
    .map((d) => {
      const fallbackPerbaikan = (itemsPerbaikan || []).find((it) => {
        if (it.kategori?.toLowerCase() !== "dokumen" || it.status === "diterima") return false;
        if (it.target_id && it.target_id.toLowerCase() === d.id?.toLowerCase()) return true;
        const itemCanonical = normalizePortalDocCanonical(it.jenis_dokumen || it.nama_item);
        const docCanonical = normalizePortalDocCanonical(d.jenis);
        return Boolean(itemCanonical && docCanonical && itemCanonical === docCanonical);
      });
      const effStatusPerbaikan = d.status_perbaikan || fallbackPerbaikan?.status || "";
      const effAlasanPerbaikan = d.alasan_perbaikan || fallbackPerbaikan?.alasan || "";
      const isPerluPerbaikan =
        Boolean(d.perlu_perbaikan) ||
        d.status?.toLowerCase() === "perlu_perbaikan" ||
        effStatusPerbaikan === "perlu_perbaikan";
      const isSudahDiperbaiki = !isPerluPerbaikan && effStatusPerbaikan === "sudah_diperbaiki";
      const effStatus = isPerluPerbaikan
        ? "perlu_perbaikan"
        : isSudahDiperbaiki
        ? "pending"
        : (d.status || "pending").toLowerCase();

      return {
        ...d,
        status: effStatus,
        status_perbaikan: effStatusPerbaikan,
        alasan_perbaikan: effAlasanPerbaikan,
        perlu_perbaikan: isPerluPerbaikan,
      };
    });
  const travelDocsMap = new Map(
    dokumenList.filter((d) => isTravelDoc(d.jenis)).map((d) => [d.jenis.toLowerCase(), d])
  );

  // Map uploaded requirement docs (pertahankan dokumen paling baru untuk setiap jenis)
  const uploadedMap = new Map<string, DokumenItem>();
  for (const d of persyaratanList) {
    const k = d.jenis.toLowerCase();
    if (!uploadedMap.has(k)) {
      uploadedMap.set(k, d);
    }
  }
  const getUploadedDoc = (key: string) => {
    const k = key.toLowerCase();
    return uploadedMap.get(k)
      || (k === "akta_lahir" ? uploadedMap.get("akte_kelahiran") : undefined)
      || (k === "akte_kelahiran" ? uploadedMap.get("akta_lahir") : undefined)
      || (k === "foto" ? uploadedMap.get("pas_foto") : undefined)
      || (k === "pas_foto" ? uploadedMap.get("foto") : undefined)
      || (k === "kartu_keluarga" ? uploadedMap.get("kk") : undefined);
  };
  const wajibDone = DOK_TYPES.filter((t) => t.wajib).every((t) => {
    const d = getUploadedDoc(t.key);
    return Boolean(d && d.status !== "ditolak" && d.status !== "perlu_perbaikan" && !d.perlu_perbaikan);
  });

  const getDokIcon = (jenis: string) => {
    const t = DOK_TYPES.find((d) => d.key === jenis);
    return t?.icon ?? <LuFileText size={16} strokeWidth={1.9} />;
  };

  // Label display untuk jenis dokumen (backward-compat: "foto" lama → "Pas Foto")
  const PORTAL_DOC_LABEL: Record<string, string> = {
    paspor: "Paspor",
    ktp: "KTP",
    kartu_keluarga: "Kartu Keluarga",
    akta_lahir: "Akta Lahir",
    akte_kelahiran: "Akta Lahir",
    vaksin: "Vaksin",
    foto: "Pas Foto",
    pas_foto: "Pas Foto",
    lainnya: "Lainnya",
  };
  const getPortalDocLabel = (jenis: string) =>
    PORTAL_DOC_LABEL[jenis] ?? jenis.replace(/_/g, " ");

  if (loading) return (
    <div style={{ textAlign: "center", padding: "2rem", color: "#94a3b8" }}>
      <div className="mini-spin-dark" style={{ margin: "0 auto 0.75rem" }} />
      Memuat dokumen...
    </div>
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: "2rem" }}>

      {/* ═════════════════════════════════════════════════════════════ */}
      {/* BAGIAN A: DOKUMEN PERSYARATAN                                */}
      {/* ═════════════════════════════════════════════════════════════ */}
      <div>
        <div style={{
          display: "flex",
          alignItems: "center",
          gap: "0.5rem",
          fontSize: "1.05rem",
          fontWeight: 800,
          color: "#0f172a",
          marginBottom: "1rem",
          paddingBottom: "0.5rem",
          borderBottom: "2px solid #e2e8f0",
        }}>
          <LuClipboardList size={18} strokeWidth={2} color="#1a6b43" /> Dokumen Persyaratan
        </div>

        <div style={{ display: "flex", flexDirection: "column", gap: "1.25rem" }}>
          {/* ── Banner Syarat Upload DP ── */}
          {!dpDiterima ? (
            <div style={{
              background: "linear-gradient(135deg, #fffbeb, #fef3c7)",
              border: "1.5px solid #f59e0b",
              borderRadius: "14px",
              padding: "1.125rem 1.375rem",
              display: "flex",
              gap: "0.875rem",
              alignItems: "flex-start",
            }}>
              <span style={{ flexShrink: 0, color: "#d97706", marginTop: 2 }}><LuLock size={20} strokeWidth={2} /></span>
              <div>
                <div style={{ fontWeight: 700, color: "#92400e", fontSize: "0.9rem", marginBottom: "0.3rem" }}>
                  Syarat Upload Dokumen Persyaratan
                </div>
                <div style={{ fontSize: "0.82rem", color: "#78350f", lineHeight: 1.6 }}>
                  Dokumen persyaratan umrah baru dapat diunggah setelah{" "}
                  <strong>pembayaran DP pertama sebesar minimal Rp5.000.000</strong>{" "}
                  telah diverifikasi oleh admin Bonita.
                </div>
                <div style={{ marginTop: "0.6rem", fontSize: "0.78rem", color: "#b45309", fontWeight: 600, display: "flex", alignItems: "center", gap: "0.35rem" }}>
                  <LuRefreshCw size={13} strokeWidth={2} /> Menunggu verifikasi pembayaran DP oleh admin...
                </div>
              </div>
            </div>
          ) : (
            <div style={{
              background: "linear-gradient(135deg, #ecfdf5, #d1fae5)",
              border: "1.5px solid #6ee7b7",
              borderRadius: "14px",
              padding: "0.875rem 1.25rem",
              display: "flex",
              gap: "0.75rem",
              alignItems: "center",
              fontSize: "0.85rem",
              color: "#065f46",
              fontWeight: 600,
            }}>
              <LuCircleCheck size={18} strokeWidth={2.2} color="#059669" style={{ flexShrink: 0 }} />
              Pembayaran DP telah diverifikasi. Anda dapat mengunggah dokumen persyaratan.
            </div>
          )}

          {/* Info dokumen wajib */}
          <div className="dokumen-wajib-info">
            <strong style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
              <LuClipboardList size={15} strokeWidth={2} color="#1a6b43" /> Dokumen Wajib
            </strong>
            Upload dokumen berikut untuk melengkapi berkas Anda.
            <div className="dokumen-wajib-list">
              {DOK_TYPES.filter((t) => t.wajib).map((t) => {
                const uploaded = getUploadedDoc(t.key);
                const isRev = Boolean(
                  uploaded && (uploaded.status === "perlu_perbaikan" || uploaded.perlu_perbaikan)
                );
                const cls = !uploaded
                  ? "missing"
                  : isRev
                  ? "revisi"
                  : uploaded.status === "ditolak"
                  ? "missing"
                  : "done";
                return (
                  <span key={t.key} className={`dokumen-wajib-tag ${cls}`} style={{ display: "inline-flex", alignItems: "center", gap: "0.3rem" }}>
                    {t.icon} {t.label}
                    {cls === "done" ? <LuCheck size={12} strokeWidth={2.5} /> : cls === "revisi" ? <><LuTriangleAlert size={12} strokeWidth={2.2} /> Perlu Perbaikan</> : <LuX size={12} strokeWidth={2.5} />}
                  </span>
                );
              })}
            </div>
            {wajibDone && (
              <div style={{ marginTop: "0.5rem", fontWeight: 700, color: "#059669", display: "flex", alignItems: "center", gap: "0.35rem" }}>
                <LuCheck size={15} strokeWidth={2.5} /> Semua dokumen wajib telah diupload!
              </div>
            )}
          </div>

          {/* Upload dokumen baru (Hanya jenis dokumen persyaratan) */}
          {isBatal ? (
            <div className="dokumen-upload-card" style={{ background: "#fef2f2", border: "1.5px dashed #fca5a5" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", color: "#991b1b", fontWeight: 700, marginBottom: "0.4rem" }}>
                <LuBan size={16} strokeWidth={2} />
                <span>Pendaftaran Telah Dibatalkan</span>
              </div>
              <div style={{ fontSize: "0.85rem", color: "#b91c1c", lineHeight: 1.5 }}>
                Pengunggahan atau pembaruan berkas dokumen telah dinonaktifkan karena pendaftaran telah dibatalkan. Berkas yang sudah diunggah sebelumnya tetap dapat Anda akses dan unduh di bawah ini.
              </div>
            </div>
          ) : (
            <div className="dokumen-upload-card" style={!dpDiterima ? { opacity: 0.85 } : {}}>
              <div className="dokumen-upload-title" style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
                <LuUpload size={17} strokeWidth={2} color="#1a6b43" /> Upload Dokumen Persyaratan
              </div>

              {!dpDiterima && (
                <div style={{
                  background: "#fef9c3", border: "1px solid #fbbf24", borderRadius: "10px",
                  padding: "0.7rem 1rem", fontSize: "0.82rem", color: "#92400e",
                  marginBottom: "1rem", display: "flex", alignItems: "center", gap: "0.5rem",
                }}>
                  <LuLock size={15} strokeWidth={2} style={{ flexShrink: 0 }} />
                  <span>Dokumen baru dapat diunggah setelah pembayaran DP pertama diverifikasi oleh admin.</span>
                </div>
              )}

              <div className="section-title" style={{ marginBottom: "0.5rem" }}>Jenis Dokumen</div>
              <div className="dokumen-type-selector">
                {DOK_TYPES.map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    className={`dok-type-btn ${selectedType === t.key ? "selected" : ""}`}
                    onClick={() => setSelectedType(t.key)}
                    disabled={!dpDiterima}
                  >
                    {t.icon} {t.label}
                    {t.wajib && <span style={{ color: "#ef4444", marginLeft: 2 }}>*</span>}
                  </button>
                ))}
              </div>

              <div className="dokumen-drop-area" style={!dpDiterima ? { pointerEvents: "none", opacity: 0.5 } : {}}>
                <input type="file" accept="image/*,.pdf" onChange={handleFileChange} ref={fileRef} disabled={!dpDiterima} />
                {file ? (
                  <div className="dokumen-file-selected" style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                    <LuPaperclip size={14} strokeWidth={2} /> {file.name}
                  </div>
                ) : (
                  <>
                    <div className="dokumen-drop-icon" style={{ display: "flex", justifyContent: "center", color: "#1a6b43" }}>
                      <LuFolderOpen size={26} strokeWidth={1.8} />
                    </div>
                    <div className="dokumen-drop-text">Klik untuk pilih file (JPG, PNG, PDF)</div>
                  </>
                )}
              </div>

              {uploadError && <div className="portal-error" style={{ marginBottom: "0.875rem" }}>{uploadError}</div>}
              {uploadSuccess && (
                <div className="portal-success-msg" style={{ marginBottom: "0.875rem", display: "flex", alignItems: "center", gap: "0.35rem" }}>
                  <LuCheck size={15} strokeWidth={2.5} /> {uploadSuccess}
                </div>
              )}

              <button
                className="dokumen-submit-btn"
                onClick={handleUpload}
                disabled={uploading || !file || !dpDiterima}
                style={!dpDiterima ? { opacity: 0.6, cursor: "not-allowed" } : {}}
              >
                {uploading ? <><div className="mini-spin" />Mengupload...</> : <span style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}><LuUpload size={14} strokeWidth={2} /> Upload Dokumen</span>}
              </button>
            </div>
          )}

          {/* Daftar dokumen persyaratan */}
          <div>
            <div className="section-title" style={{ fontSize: "0.95rem", display: "flex", alignItems: "center", gap: "0.4rem" }}>
              <LuFolderOpen size={16} strokeWidth={2} color="#1a6b43" /> Berkas Persyaratan Terunggah ({persyaratanList.length})
            </div>
            {persyaratanList.length === 0 ? (
              <div className="portal-empty">
                <div className="portal-empty-icon" style={{ display: "flex", justifyContent: "center", color: "#94a3b8" }}>
                  <LuFolderOpen size={30} strokeWidth={1.6} />
                </div>
                <p>Belum ada dokumen persyaratan diupload.</p>
              </div>
            ) : (
              <div className="dokumen-riwayat">
                <input
                  type="file"
                  accept="image/*,.pdf"
                  ref={replaceInputRef}
                  onChange={handleReplaceFile}
                  style={{ display: "none" }}
                />
                {persyaratanList.map((d) => (
                  <div className="dokumen-item" key={d.id}>
                    <div className="dokumen-item-left">
                      <div className="dokumen-icon">{getDokIcon(d.jenis)}</div>
                      <div>
                        <div className="dokumen-jenis" style={{ textTransform: "capitalize" }}>
                          {getPortalDocLabel(d.jenis)}
                        </div>
                        <div className="dokumen-tanggal">{fmtDate(d.uploaded_at)}</div>
                      </div>
                    </div>
                    <span className={`dokumen-status ds-${d.status?.toLowerCase()}`} style={{ display: "inline-flex", alignItems: "center", gap: "0.25rem" }}>
                      {d.status === "perlu_perbaikan" || d.perlu_perbaikan ? (
                        <><LuTriangleAlert size={12} strokeWidth={2.2} /> Perlu Perbaikan</>
                      ) : d.status_perbaikan === "sudah_diperbaiki" ? (
                        <><LuRefreshCw size={12} strokeWidth={2.2} /> Sudah Diperbaiki (Menunggu Verifikasi)</>
                      ) : d.status === "pending" ? (
                        <><LuRefreshCw size={12} strokeWidth={2.2} /> Menunggu Verifikasi</>
                      ) : d.status === "diterima" ? (
                        <><LuCheck size={12} strokeWidth={2.5} /> Diterima</>
                      ) : (
                        <><LuX size={12} strokeWidth={2.5} /> Ditolak</>
                      )}
                    </span>
                    {d.file && (
                      <a href={d.file} target="_blank" rel="noreferrer" className="dokumen-view-link" style={{ display: "inline-flex", alignItems: "center", gap: "0.25rem" }}>
                        <LuEye size={13} strokeWidth={2} /> Lihat
                      </a>
                    )}
                    {(d.status === "ditolak" || d.status === "perlu_perbaikan" || d.perlu_perbaikan) && !isBatal && (
                      <button
                        type="button"
                        className="btn-ganti"
                        onClick={() => startReplace(d)}
                        disabled={replacingId === d.id}
                      >
                        {replacingId === d.id
                          ? "Mengupload..."
                          : d.status === "perlu_perbaikan" || d.perlu_perbaikan
                          ? "↻ Perbaiki Dokumen"
                          : "↻ Ganti"}
                      </button>
                    )}
                    {(d.status === "perlu_perbaikan" || d.perlu_perbaikan) && d.alasan_perbaikan && (
                      <div className="alasan-perbaikan-box">
                        <strong>Alasan Perbaikan (Administration Manager):</strong>
                        <span>{d.alasan_perbaikan}</span>
                      </div>
                    )}
                    {d.status === "ditolak" && d.alasan_penolakan && (
                      <div className="alasan-penolakan">
                        <strong>Alasan penolakan:</strong>
                        <span>{d.alasan_penolakan}</span>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ═════════════════════════════════════════════════════════════ */}
      {/* BAGIAN B: DOKUMEN PERJALANAN (READ-ONLY BAGI JAMAAH)          */}
      {/* ═════════════════════════════════════════════════════════════ */}
      <div>
        <div style={{
          display: "flex",
          alignItems: "center",
          gap: "0.5rem",
          fontSize: "1.05rem",
          fontWeight: 800,
          color: "#0f172a",
          marginBottom: "0.35rem",
          paddingBottom: "0.5rem",
          borderBottom: "2px solid #e2e8f0",
        }}>
          <LuPlane size={18} strokeWidth={2} color="#1a6b43" /> Dokumen Perjalanan
        </div>
        <p style={{ fontSize: "0.82rem", color: "#64748b", margin: "0 0 1rem 0", lineHeight: 1.5 }}>
          Dokumen perjalanan (Visa, Tiket Pesawat, dan Nusuk) diterbitkan dan disediakan oleh pihak Bonita Umrah.
        </p>

        <div style={{ display: "flex", flexDirection: "column", gap: "0.875rem" }}>
          {TRAVEL_DOC_ITEMS.map((td) => {
            const doc = travelDocsMap.get(td.key);
            const isAvailable = !!(doc && doc.file);
            const fileName = isAvailable ? getFileName(doc.file) : "";

            return (
              <div
                key={td.key}
                style={{
                  background: isAvailable ? "#ffffff" : "#f8fafc",
                  border: isAvailable ? "1.5px solid #86efac" : "1.5px dashed #cbd5e1",
                  borderRadius: "14px",
                  padding: "1rem 1.25rem",
                  display: "flex",
                  flexDirection: "column",
                  gap: "0.75rem",
                  boxShadow: isAvailable ? "0 2px 10px rgba(34, 197, 94, 0.08)" : "none",
                }}
              >
                <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: "0.5rem" }}>
                  <div style={{ display: "flex", alignItems: "center", gap: "0.75rem" }}>
                    <div style={{
                      width: 42,
                      height: 42,
                      borderRadius: "10px",
                      background: isAvailable ? "#dcfce7" : "#f1f5f9",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "center",
                      fontSize: "1.35rem",
                      flexShrink: 0,
                    }}>
                      {td.icon}
                    </div>
                    <div>
                      <div style={{ fontWeight: 700, fontSize: "0.95rem", color: "#1e293b" }}>{td.label}</div>
                      <div style={{ fontSize: "0.78rem", color: "#64748b" }}>{td.desc}</div>
                    </div>
                  </div>

                  <span style={{
                    fontSize: "0.75rem",
                    fontWeight: 700,
                    padding: "0.25rem 0.65rem",
                    borderRadius: "999px",
                    background: isAvailable ? "#dcfce7" : "#f1f5f9",
                    color: isAvailable ? "#15803d" : "#64748b",
                    border: isAvailable ? "1px solid #bbf7d0" : "1px solid #e2e8f0",
                    display: "inline-flex",
                    alignItems: "center",
                    gap: "0.25rem",
                  }}>
                    {isAvailable ? <><LuCheck size={12} strokeWidth={2.5} /> Tersedia</> : "Belum Tersedia"}
                  </span>
                </div>

                {!isAvailable ? (
                  <div style={{
                    background: "#f1f5f9",
                    borderRadius: "8px",
                    padding: "0.75rem 1rem",
                    fontSize: "0.82rem",
                    color: "#64748b",
                    display: "flex",
                    alignItems: "center",
                    gap: "0.5rem",
                    lineHeight: 1.5,
                  }}>
                    <span style={{ flexShrink: 0, display: "inline-flex", color: "#64748b" }}><LuInfo size={15} strokeWidth={2} /></span>
                    <span>Dokumen belum tersedia. Dokumen akan tersedia setelah disediakan oleh pihak Bonita Umrah.</span>
                  </div>
                ) : (
                  <div style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    flexWrap: "wrap",
                    gap: "0.75rem",
                    paddingTop: "0.5rem",
                    borderTop: "1px solid #f1f5f9",
                  }}>
                    <div style={{ fontSize: "0.8rem", color: "#475569", display: "flex", alignItems: "center", gap: "0.4rem", flexWrap: "wrap" }}>
                      <LuPaperclip size={14} strokeWidth={2} color="#64748b" />
                      <strong style={{ color: "#1e293b", wordBreak: "break-all" }}>{fileName}</strong>
                      {doc.uploaded_at && (
                        <span style={{ color: "#94a3b8", fontSize: "0.75rem" }}>
                          • Diperbarui {fmtDate(doc.uploaded_at)}
                        </span>
                      )}
                    </div>

                    <div style={{ display: "flex", alignItems: "center", gap: "0.5rem" }}>
                      <a
                        href={doc.file}
                        target="_blank"
                        rel="noreferrer"
                        className="dokumen-view-link"
                        style={{
                          padding: "0.45rem 0.85rem",
                          background: "#eff6ff",
                          color: "#1d4ed8",
                          border: "1px solid #bfdbfe",
                          fontSize: "0.78rem",
                          fontWeight: 700,
                        }}
                      >
                        <LuEye size={13} strokeWidth={2} /> Lihat
                      </a>
                      <button
                        type="button"
                        onClick={() => downloadFile(doc.file, `${td.key}.${getFileExt(doc.file)}`)}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "0.3rem",
                          padding: "0.45rem 0.85rem",
                          borderRadius: "7px",
                          fontSize: "0.78rem",
                          fontWeight: 700,
                          cursor: "pointer",
                          background: "#059669",
                          color: "#ffffff",
                          border: "none",
                          transition: "all 0.15s",
                        }}
                      >
                        <LuDownload size={13} strokeWidth={2} /> Download
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
};

// ── Invoice Modal ─────────────────────────────────────────────────────────────

interface InvoiceModalProps {
  dashData: DashboardData | null;
  token: string;
  onClose: () => void;
}

const InvoiceModal = ({ dashData, token, onClose }: InvoiceModalProps) => {
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [onClose]);

  const customer = dashData?.customer;
  const paket = dashData?.paket_umroh;
  const pendaftaran = dashData?.pendaftaran;
  const invoice = dashData?.invoice;

  const namaJamaah = customer?.nama || dashData?.nama || "-";
  const nik = customer?.nik || "-";
  const noHp = customer?.no_hp || "-";
  const email = customer?.email || "-";
  const alamat = customer?.alamat_lengkap || "-";

  const namaPaket = paket?.nama_paket || dashData?.paket || "-";
  const jenisPaket = paket?.jenis_paket || "Reguler";
  const tanggalBerangkat = paket?.tanggal_berangkat;
  const durasi = paket?.durasi ? `${paket.durasi} Hari` : "-";

  const nomorInvoice = invoice?.nomor_invoice || dashData?.nomor_invoice || `INV-${dashData?.nomor || ""}`;
  const tanggalInvoice = invoice?.tanggal_invoice || pendaftaran?.tanggal_daftar || dashData?.tanggal_daftar;
  const paymentStatus = invoice?.status_pembayaran || dashData?.payment_status || "belum";

  const totalTagihan = invoice?.total_tagihan ?? dashData?.total_tagihan ?? dashData?.harga ?? 0;
  const totalPembayaran = invoice?.total_pembayaran ?? dashData?.total_pembayaran ?? 0;
  const sisaTagihan = invoice?.sisa_tagihan ?? dashData?.sisa_tagihan ?? Math.max(0, totalTagihan - totalPembayaran);

  const handlePrintOfficial = async () => {
    setDownloading(true);
    try {
      const res = await fetch(`${API}/customer/invoice`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) throw new Error("Gagal mengambil invoice resmi");
      const html = await res.text();
      const blob = new Blob([html], { type: "text/html" });
      const url = URL.createObjectURL(blob);
      const w = window.open(url, "_blank");
      if (!w) {
        const a = document.createElement("a");
        a.href = url;
        a.download = `invoice-${nomorInvoice}.html`;
        a.click();
      }
    } catch {
      alert("Gagal membuka dokumen invoice resmi. Coba lagi.");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div
      className="invoice-modal-overlay"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="invoice-modal-card">
        {/* Modal Header */}
        <div className="invoice-modal-header">
          <div className="invoice-modal-header-left">
            <div className="invoice-modal-badge-icon" style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
              <LuReceipt size={20} strokeWidth={2} />
            </div>
            <div>
              <div className="invoice-modal-title">Invoice Pendaftaran</div>
              <div className="invoice-modal-subtitle">
                Tagihan resmi pendaftaran ibadah umrah
              </div>
            </div>
          </div>
          <button
            type="button"
            className="invoice-modal-close"
            onClick={onClose}
            aria-label="Tutup"
          >
            <LuX size={16} strokeWidth={2.2} />
          </button>
        </div>

        {/* Modal Body */}
        <div className="invoice-modal-body">
          {/* Metadata Banner */}
          <div className="invoice-meta-banner">
            <div className="invoice-meta-item">
              <span className="invoice-meta-label">Nomor Invoice</span>
              <span className="invoice-meta-val monospace">{nomorInvoice}</span>
            </div>
            <div className="invoice-meta-item">
              <span className="invoice-meta-label">Tanggal Terbit</span>
              <span className="invoice-meta-val">{fmtDate(tanggalInvoice)}</span>
            </div>
            <div className="invoice-meta-item">
              <span className="invoice-meta-label">Status Pembayaran</span>
              <div>
                <span className={`portal-status-val ${getStatusClass(paymentStatus)}`}>
                  {getStatusLabel(paymentStatus)}
                </span>
              </div>
            </div>
          </div>

          {/* Section: Data Jamaah */}
          <div className="invoice-section">
            <div className="invoice-section-title" style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
              <LuUserRound size={15} strokeWidth={2} color="#1a6b43" /> Informasi Jamaah
            </div>
            <div className="invoice-grid-2">
              <div className="invoice-data-item">
                <span className="invoice-data-label">Nama Lengkap</span>
                <span className="invoice-data-val bold">{namaJamaah}</span>
              </div>
              <div className="invoice-data-item">
                <span className="invoice-data-label">NIK</span>
                <span className="invoice-data-val monospace">{nik}</span>
              </div>
              <div className="invoice-data-item">
                <span className="invoice-data-label">Nomor WhatsApp / HP</span>
                <span className="invoice-data-val">{noHp}</span>
              </div>
              <div className="invoice-data-item">
                <span className="invoice-data-label">Email</span>
                <span className="invoice-data-val">{email}</span>
              </div>
              <div className="invoice-data-item invoice-col-full">
                <span className="invoice-data-label">Alamat Lengkap</span>
                <span className="invoice-data-val">{alamat}</span>
              </div>
            </div>
          </div>

          {/* Section: Data Paket */}
          <div className="invoice-section">
            <div className="invoice-section-title" style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
              <LuBuilding2 size={15} strokeWidth={2} color="#1a6b43" /> Informasi Paket Umrah
            </div>
            <div className="invoice-grid-2">
              <div className="invoice-data-item">
                <span className="invoice-data-label">Nama Paket</span>
                <span className="invoice-data-val bold">{namaPaket}</span>
              </div>
              <div className="invoice-data-item">
                <span className="invoice-data-label">Jenis Paket</span>
                <span className="invoice-data-val">{jenisPaket}</span>
              </div>
              <div className="invoice-data-item">
                <span className="invoice-data-label">Tanggal Keberangkatan</span>
                <span className="invoice-data-val">{fmtDate(tanggalBerangkat)}</span>
              </div>
              <div className="invoice-data-item">
                <span className="invoice-data-label">Durasi Perjalanan</span>
                <span className="invoice-data-val">{durasi}</span>
              </div>
            </div>
          </div>

          {/* Section: Rincian Tagihan */}
          <div className="invoice-section">
            <div className="invoice-section-title" style={{ display: "flex", alignItems: "center", gap: "0.4rem" }}>
              <LuBanknote size={15} strokeWidth={2} color="#1a6b43" /> Rincian Tagihan
            </div>
            <div className="invoice-bill-box">
              <div className="invoice-bill-row">
                <span className="invoice-bill-label">Harga Paket / Total Tagihan</span>
                <span className="invoice-bill-val">{fmtRupiah(totalTagihan)}</span>
              </div>
              <div className="invoice-bill-row">
                <span className="invoice-bill-label">Total Pembayaran Diterima</span>
                <span className="invoice-bill-val green">
                  - {fmtRupiah(totalPembayaran)}
                </span>
              </div>
              <div className="invoice-bill-divider" />
              <div className="invoice-bill-row invoice-bill-total">
                <span className="invoice-bill-label">Sisa Tagihan</span>
                <span className={`invoice-bill-val ${sisaTagihan === 0 ? "lunas-text" : "sisa-text"}`}>
                  {fmtRupiah(sisaTagihan)}
                </span>
              </div>
            </div>
          </div>
        </div>

        {/* Modal Footer */}
        <div className="invoice-modal-footer">
          <button
            type="button"
            className="invoice-btn-print"
            onClick={handlePrintOfficial}
            disabled={downloading}
          >
            {downloading ? (
              <><div className="mini-spin" /> Membuka Dokumen...</>
            ) : (
              <span style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                <LuPrinter size={15} strokeWidth={2} /> Cetak / Buka Dokumen Resmi
              </span>
            )}
          </button>
          <button
            type="button"
            className="invoice-btn-close"
            onClick={onClose}
          >
            Tutup
          </button>
        </div>
      </div>
    </div>
  );
};

// ── Tab Data Jamaah ───────────────────────────────────────────────────────────

interface TabDataJamaahProps {
  dashData: DashboardData | null;
  token: string;
  onOpenInvoice: () => void;
  onCustomerUpdated?: (updatedCustomer: CustomerData) => void;
}

const toDateInputVal = (raw?: string) => {
  if (!raw) return "";
  const match = raw.match(/^(\d{4}-\d{2}-\d{2})/);
  if (match) return match[1];
  const d = new Date(raw);
  if (isNaN(d.getTime())) return "";
  return d.toISOString().split("T")[0];
};

const normalizeGenderSelect = (jk?: string) => {
  const val = (jk || "").trim().toLowerCase();
  if (val === "p" || val === "perempuan") return "Perempuan";
  return "Laki-laki";
};

const TabDataJamaah = ({ dashData, token, onOpenInvoice, onCustomerUpdated }: TabDataJamaahProps) => {
  const customer = dashData?.customer;
  const paket = dashData?.paket_umroh;
  const pendaftaran = dashData?.pendaftaran;

  const nomorPendaftaran = pendaftaran?.nomor_pendaftaran || dashData?.nomor || "-";
  const tanggalDaftar = pendaftaran?.tanggal_daftar || dashData?.tanggal_daftar;
  const statusPendaftaran = pendaftaran?.status || dashData?.status || "proses";
  const paymentStatus = pendaftaran?.payment_status || dashData?.payment_status || "belum";
  const hasActiveDocPerbaikan = (dashData?.items_perbaikan ?? []).some(
    (it) => it.kategori?.toLowerCase() === "dokumen" && it.status === "perlu_perbaikan"
  );
  const documentStatus = hasActiveDocPerbaikan
    ? "revisi"
    : pendaftaran?.document_status || dashData?.document_status || "belum";
  const isSiapBerangkat = (statusPendaftaran || "").toLowerCase() === "siap_berangkat";
  const nomorInvoice = dashData?.nomor_invoice || dashData?.invoice?.nomor_invoice || "";

  // Data Jamaah
  const nama = customer?.nama || dashData?.nama || "-";
  const nik = customer?.nik || "-";
  const tempatLahir = customer?.tempat_lahir || "";
  const tanggalLahir = customer?.tanggal_lahir ? fmtDate(customer.tanggal_lahir) : "";
  const tempatTglLahir = tempatLahir && tanggalLahir
    ? `${tempatLahir}, ${tanggalLahir}`
    : tempatLahir || tanggalLahir || "-";
  const jenisKelamin = customer?.jenis_kelamin || "-";
  const noHp = customer?.no_hp || "-";
  const email = customer?.email || "-";
  const alamat = customer?.alamat_lengkap || "-";
  const provinsi = customer?.provinsi || "";
  const kabupatenKota = customer?.kabupaten_kota || "";
  const kecamatan = customer?.kecamatan || "";
  const kelurahanDesa = customer?.kelurahan_desa || "";
  const kodePos = customer?.kode_pos || "";

  // State Edit Data Jamaah
  const [isEditing, setIsEditing] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editError, setEditError] = useState("");
  const [editSuccessMsg, setEditSuccessMsg] = useState("");
  const [editForm, setEditForm] = useState({
    nama: "",
    tempat_lahir: "",
    tanggal_lahir: "",
    jenis_kelamin: "Laki-laki",
    no_hp: "",
    email: "",
    alamat_lengkap: "",
    provinsi: "",
    kabupaten_kota: "",
    kecamatan: "",
    kelurahan_desa: "",
    kode_pos: "",
  });

  const handleOpenEdit = () => {
    setEditForm({
      nama: customer?.nama || dashData?.nama || "",
      tempat_lahir: customer?.tempat_lahir || "",
      tanggal_lahir: toDateInputVal(customer?.tanggal_lahir),
      jenis_kelamin: normalizeGenderSelect(customer?.jenis_kelamin),
      no_hp: customer?.no_hp || "",
      email: customer?.email || "",
      alamat_lengkap: customer?.alamat_lengkap || "",
      provinsi: customer?.provinsi || "",
      kabupaten_kota: customer?.kabupaten_kota || "",
      kecamatan: customer?.kecamatan || "",
      kelurahan_desa: customer?.kelurahan_desa || "",
      kode_pos: customer?.kode_pos || "",
    });
    setEditError("");
    setEditSuccessMsg("");
    setIsEditing(true);
  };

  const handleCancelEdit = () => {
    if (savingEdit) return;
    setIsEditing(false);
    setEditError("");
  };

  const handleSaveEdit = async (e: FormEvent) => {
    e.preventDefault();
    if (savingEdit) return;

    setEditError("");
    setEditSuccessMsg("");

    const trimmedNama = editForm.nama.trim();
    const trimmedTempatLahir = editForm.tempat_lahir.trim();
    const trimmedTanggalLahir = editForm.tanggal_lahir.trim();
    const trimmedJenisKelamin = editForm.jenis_kelamin.trim();
    const trimmedNoHp = editForm.no_hp.trim();
    const trimmedEmail = editForm.email.trim();
    const trimmedAlamat = editForm.alamat_lengkap.trim();
    const trimmedProvinsi = editForm.provinsi.trim();
    const trimmedKabupaten = editForm.kabupaten_kota.trim();
    const trimmedKecamatan = editForm.kecamatan.trim();
    const trimmedKelurahan = editForm.kelurahan_desa.trim();
    const trimmedKodePos = editForm.kode_pos.trim();

    if (
      !trimmedNama ||
      !trimmedTempatLahir ||
      !trimmedTanggalLahir ||
      !trimmedJenisKelamin ||
      !trimmedNoHp ||
      !trimmedEmail ||
      !trimmedAlamat
    ) {
      setEditError("Semua field biodata wajib diisi.");
      return;
    }

    if (trimmedNama.length < 2) {
      setEditError("Nama lengkap minimal 2 karakter.");
      return;
    }

    if (!/^\+?\d{9,15}$/.test(trimmedNoHp)) {
      setEditError("Nomor HP tidak valid (gunakan 10–15 digit angka).");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      setEditError("Format alamat email tidak valid.");
      return;
    }

    if (trimmedKodePos && !/^\d{5}$/.test(trimmedKodePos)) {
      setEditError("Kode pos harus terdiri dari 5 digit angka.");
      return;
    }

    setSavingEdit(true);
    try {
      const res = await axios.put(
        `${API}/customer/jamaah`,
        {
          nama: trimmedNama,
          tempat_lahir: trimmedTempatLahir,
          tanggal_lahir: trimmedTanggalLahir,
          jenis_kelamin: trimmedJenisKelamin,
          no_hp: trimmedNoHp,
          email: trimmedEmail,
          alamat_lengkap: trimmedAlamat,
          provinsi: trimmedProvinsi,
          kabupaten_kota: trimmedKabupaten,
          kecamatan: trimmedKecamatan,
          kelurahan_desa: trimmedKelurahan,
          kode_pos: trimmedKodePos,
        },
        {
          headers: { Authorization: `Bearer ${token}` },
        }
      );

      const updatedCust: CustomerData = res.data?.customer || {
        nik: customer?.nik || "",
        nama: trimmedNama,
        tempat_lahir: trimmedTempatLahir,
        tanggal_lahir: trimmedTanggalLahir,
        jenis_kelamin: trimmedJenisKelamin,
        no_hp: trimmedNoHp,
        email: trimmedEmail,
        alamat_lengkap: trimmedAlamat,
        provinsi: trimmedProvinsi,
        kabupaten_kota: trimmedKabupaten,
        kecamatan: trimmedKecamatan,
        kelurahan_desa: trimmedKelurahan,
        kode_pos: trimmedKodePos,
      };

      onCustomerUpdated?.(updatedCust);
      setIsEditing(false);
      setEditSuccessMsg(res.data?.message || "Data jamaah berhasil diperbarui.");
    } catch (err: unknown) {
      const msg = axios.isAxiosError(err)
        ? err.response?.data?.error || "Gagal menyimpan perubahan data jamaah."
        : "Gagal menyimpan perubahan data jamaah.";
      setEditError(msg);
    } finally {
      setSavingEdit(false);
    }
  };

  // Data Paket
  const namaPaket = paket?.nama_paket || dashData?.paket || "Paket Umrah";
  const jenisPaket = paket?.jenis_paket || "Reguler";
  const hargaPaket = paket?.harga || dashData?.harga || 0;
  const tglBerangkat = paket?.tanggal_berangkat;
  const durasi = paket?.durasi ? `${paket.durasi} Hari` : "-";
  const deskripsi = paket?.deskripsi || "";
  const fotoPaket = paket?.foto_paket || FALLBACK_PAKET_IMG;

  // Data Grup & Total Harga
  const rawTotalOrang = dashData?.invoice?.total_orang ?? dashData?.pendaftaran?.total_orang ?? dashData?.total_orang;
  const jumlahJamaah = typeof rawTotalOrang === "number" && rawTotalOrang > 0 ? rawTotalOrang : 1;
  const totalHargaPaket = hargaPaket * jumlahJamaah;
  const labelHargaPaket = namaPaket.toLowerCase().startsWith("paket")
    ? `Harga ${namaPaket}`
    : `Harga paket ${namaPaket}`;

  const [copied, setCopied] = useState(false);
  const handleCopyNomor = () => {
    if (nomorPendaftaran && nomorPendaftaran !== "-") {
      navigator.clipboard.writeText(nomorPendaftaran);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <div className="tab-jamaah-container">
      {/* ── Banner Sukses (Jika Siap Berangkat) atau Journey Card ── */}
      {isSiapBerangkat ? (
        <SelamatCard
          token={token}
          nomorInvoice={nomorInvoice}
          onOpenInvoice={onOpenInvoice}
        />
      ) : statusPendaftaran !== "batal" && statusPendaftaran !== "kadaluarsa" ? (
        <RegistrationJourneyCard
          statusPendaftaran={statusPendaftaran}
          paymentStatus={paymentStatus}
          documentStatus={documentStatus}
        />
      ) : null}

      {/* ── 1. Ringkasan Pendaftaran ── */}
      <div className="portal-section-card">
        <div className="portal-card-header-bar">
          <div className="portal-card-title">
            <span className="portal-card-icon" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", color: "#1a6b43" }}>
              <LuClipboardList size={18} strokeWidth={2} />
            </span>
            <span>Ringkasan Pendaftaran</span>
          </div>
          <button
            type="button"
            className="portal-btn-invoice-action"
            onClick={onOpenInvoice}
            style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}
          >
            <LuReceipt size={14} strokeWidth={2} /> Lihat Invoice
          </button>
        </div>

        <div className="portal-pendaftaran-grid">
          <div className="pendaftaran-info-box">
            <span className="pendaftaran-info-label">Nomor Pendaftaran</span>
            <div className="pendaftaran-nomor-wrap">
              <span className="pendaftaran-nomor-val">{nomorPendaftaran}</span>
              <button
                type="button"
                className="pendaftaran-copy-btn"
                onClick={handleCopyNomor}
                title="Salin Nomor"
              >
                {copied ? (
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "0.25rem" }}>
                    <LuCheck size={12} strokeWidth={2.5} /> Tersalin
                  </span>
                ) : (
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "0.25rem" }}>
                    <LuCopy size={12} strokeWidth={2} /> Salin
                  </span>
                )}
              </button>
            </div>
          </div>

          <div className="pendaftaran-info-box">
            <span className="pendaftaran-info-label">Tanggal Pendaftaran</span>
            <span className="pendaftaran-info-val bold">{fmtDate(tanggalDaftar)}</span>
          </div>

          <div className="pendaftaran-info-box">
            <span className="pendaftaran-info-label">Status Pendaftaran</span>
            <div>
              <span className={`portal-status-val ${getStatusClass(statusPendaftaran)}`}>
                {getStatusLabel(statusPendaftaran)}
              </span>
            </div>
          </div>

          <div className="pendaftaran-info-box">
            <span className="pendaftaran-info-label">Status Pembayaran</span>
            <div>
              <span className={`portal-status-val ${getStatusClass(paymentStatus)}`}>
                {getStatusLabel(paymentStatus)}
              </span>
            </div>
          </div>

          <div className="pendaftaran-info-box">
            <span className="pendaftaran-info-label">Status Dokumen</span>
            <div>
              <span className={`portal-status-val ${getStatusClass(documentStatus)}`}>
                {getStatusLabel(documentStatus)}
              </span>
            </div>
          </div>
        </div>

        {statusPendaftaran === "batal" && (
          <div style={{
            margin: "0 1.25rem 1.25rem",
            padding: "0.85rem 1rem",
            background: "#fef2f2",
            border: "1px solid #fecaca",
            borderRadius: 10,
            fontSize: "0.82rem",
            color: "#991b1b"
          }}>
            <strong>Alasan Pembatalan:</strong> {dashData?.alasan_pembatalan || dashData?.pendaftaran?.alasan_pembatalan || "Pendaftaran dibatalkan oleh pihak administrasi."}
          </div>
        )}
      </div>

      {/* ── 2. Paket Umrah yang Diambil ── */}
      <div className="portal-section-card">
        <div className="portal-card-header-bar">
          <div className="portal-card-title">
            <span className="portal-card-icon" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", color: "#1a6b43" }}>
              <LuBuilding2 size={18} strokeWidth={2} />
            </span>
            <span>Paket Umrah yang Diambil</span>
          </div>
        </div>

        <div className="paket-portal-card">
          <div className="paket-portal-img-wrap">
            <img
              src={fotoPaket}
              alt={namaPaket}
              className="paket-portal-img"
              onError={(e) => {
                (e.target as HTMLImageElement).src = FALLBACK_PAKET_IMG;
              }}
            />
            {jenisPaket && (
              <span className="paket-portal-tag">{jenisPaket}</span>
            )}
          </div>

          <div className="paket-portal-body">
            <div className="paket-portal-title">{namaPaket}</div>

            <div className="paket-portal-price-section">
              <div className="paket-portal-price-total">{fmtRupiah(totalHargaPaket)}</div>
              <div className="paket-portal-group-note">Total untuk {jumlahJamaah} jamaah</div>
              <div className="paket-portal-price-unit-block">
                <div className="paket-portal-price-per-person">{fmtRupiah(hargaPaket)} / jamaah</div>
                <div className="paket-portal-price-pkg-name">{labelHargaPaket}</div>
              </div>
            </div>

            <div className="paket-portal-specs">
              <div className="paket-portal-spec-item">
                <span className="paket-spec-icon" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", color: "#1a6b43" }}>
                  <LuCalendarDays size={16} strokeWidth={2} />
                </span>
                <div>
                  <div className="paket-spec-label">Keberangkatan</div>
                  <div className="paket-spec-val">{fmtDate(tglBerangkat)}</div>
                </div>
              </div>

              <div className="paket-portal-spec-item">
                <span className="paket-spec-icon" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", color: "#1a6b43" }}>
                  <LuRefreshCw size={16} strokeWidth={2} />
                </span>
                <div>
                  <div className="paket-spec-label">Durasi</div>
                  <div className="paket-spec-val">{durasi}</div>
                </div>
              </div>
            </div>

            {deskripsi && (
              <div className="paket-portal-desc">{deskripsi}</div>
            )}
          </div>
        </div>
      </div>

      {/* ── 3. Data Diri Jamaah ── */}
      <div className="portal-section-card">
        <div className="portal-card-header-bar">
          <div className="portal-card-title">
            <span className="portal-card-icon" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", color: "#1a6b43" }}>
              <LuUserRound size={18} strokeWidth={2} />
            </span>
            <span>Data Diri Jamaah</span>
          </div>
          {!isEditing && statusPendaftaran !== "batal" && (
            <button
              type="button"
              className={dashData?.biodata_perlu_perbaikan ? "portal-btn-perbaikan-action" : "portal-btn-invoice-action"}
              onClick={handleOpenEdit}
              style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}
            >
              <LuPencil size={13} strokeWidth={2} />
              {dashData?.biodata_perlu_perbaikan ? "Perbaiki Data Jamaah" : "Edit Data Jamaah"}
            </button>
          )}
        </div>

        {dashData?.biodata_perlu_perbaikan && (
          <div
            style={{
              margin: "0 1.25rem 1rem",
              padding: "0.85rem 1.1rem",
              background: "#fffbeb",
              border: "1.5px solid #f59e0b",
              borderRadius: 10,
              fontSize: "0.84rem",
              color: "#92400e",
            }}
          >
            <div style={{ display: "flex", alignItems: "center", gap: "0.4rem", fontWeight: 700, fontSize: "0.88rem", marginBottom: 3 }}>
              <LuTriangleAlert size={16} strokeWidth={2} />
              <span>Permintaan Perbaikan Biodata oleh Administration Manager</span>
            </div>
            <div style={{ color: "#78350f", lineHeight: 1.5 }}>
              <strong>Alasan Perbaikan:</strong> {dashData.alasan_perbaikan_biodata || "Silakan periksa dan perbarui data diri Anda sesuai instruksi manager."}
            </div>
          </div>
        )}

        {editSuccessMsg && !isEditing && (
          <div className="portal-success-msg" style={{ marginBottom: "1rem", display: "flex", alignItems: "center", gap: "0.4rem" }}>
            <LuCircleCheck size={16} strokeWidth={2} />
            <span>{editSuccessMsg}</span>
          </div>
        )}

        {isEditing ? (
          <form className="portal-edit-jamaah-form" onSubmit={handleSaveEdit} noValidate>
            {editError && (
              <div className="portal-error" style={{ marginBottom: 0, display: "flex", alignItems: "center", gap: "0.4rem" }}>
                <LuTriangleAlert size={15} strokeWidth={2} />
                <span>{editError}</span>
              </div>
            )}

            <div className="portal-edit-grid">
              <div className="portal-edit-field">
                <label className="portal-edit-label" htmlFor="portal-edit-nama">
                  Nama Lengkap <span className="portal-edit-req">*</span>
                </label>
                <input
                  id="portal-edit-nama"
                  type="text"
                  className="portal-edit-input"
                  value={editForm.nama}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, nama: e.target.value }))}
                  disabled={savingEdit}
                  placeholder="Nama lengkap sesuai KTP"
                  required
                />
              </div>

              <div className="portal-edit-field">
                <label className="portal-edit-label" htmlFor="portal-edit-nik">
                  NIK (Nomor Induk Kependudukan)
                </label>
                <input
                  id="portal-edit-nik"
                  type="text"
                  className="portal-edit-input"
                  style={{ fontFamily: "monospace" }}
                  value={nik}
                  disabled
                  readOnly
                />
                <span className="portal-edit-hint">Identitas utama pendaftaran (tidak dapat diubah).</span>
              </div>

              <div className="portal-edit-field">
                <label className="portal-edit-label" htmlFor="portal-edit-tempat-lahir">
                  Tempat Lahir <span className="portal-edit-req">*</span>
                </label>
                <input
                  id="portal-edit-tempat-lahir"
                  type="text"
                  className="portal-edit-input"
                  value={editForm.tempat_lahir}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, tempat_lahir: e.target.value }))}
                  disabled={savingEdit}
                  placeholder="Contoh: Jakarta"
                  required
                />
              </div>

              <div className="portal-edit-field">
                <label className="portal-edit-label" htmlFor="portal-edit-tanggal-lahir">
                  Tanggal Lahir <span className="portal-edit-req">*</span>
                </label>
                <input
                  id="portal-edit-tanggal-lahir"
                  type="date"
                  className="portal-edit-input"
                  max={new Date().toISOString().split("T")[0]}
                  value={editForm.tanggal_lahir}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, tanggal_lahir: e.target.value }))}
                  disabled={savingEdit}
                  required
                />
              </div>

              <div className="portal-edit-field">
                <label className="portal-edit-label" htmlFor="portal-edit-jenis-kelamin">
                  Jenis Kelamin <span className="portal-edit-req">*</span>
                </label>
                <select
                  id="portal-edit-jenis-kelamin"
                  className="portal-edit-select"
                  value={editForm.jenis_kelamin}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, jenis_kelamin: e.target.value }))}
                  disabled={savingEdit}
                >
                  <option value="Laki-laki">Laki-laki</option>
                  <option value="Perempuan">Perempuan</option>
                </select>
              </div>

              <div className="portal-edit-field">
                <label className="portal-edit-label" htmlFor="portal-edit-no-hp">
                  Nomor WhatsApp / HP <span className="portal-edit-req">*</span>
                </label>
                <input
                  id="portal-edit-no-hp"
                  type="tel"
                  className="portal-edit-input"
                  value={editForm.no_hp}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, no_hp: e.target.value }))}
                  disabled={savingEdit}
                  placeholder="Contoh: 081234567890"
                  required
                />
              </div>

              <div className="portal-edit-field col-span-2">
                <label className="portal-edit-label" htmlFor="portal-edit-email">
                  Alamat Email <span className="portal-edit-req">*</span>
                </label>
                <input
                  id="portal-edit-email"
                  type="email"
                  className="portal-edit-input"
                  value={editForm.email}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, email: e.target.value }))}
                  disabled={savingEdit}
                  placeholder="Contoh: nama@email.com"
                  required
                />
              </div>

              <div className="portal-edit-field col-span-2">
                <label className="portal-edit-label" htmlFor="portal-edit-alamat">
                  Alamat Lengkap <span className="portal-edit-req">*</span>
                </label>
                <textarea
                  id="portal-edit-alamat"
                  className="portal-edit-textarea"
                  rows={2}
                  value={editForm.alamat_lengkap}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, alamat_lengkap: e.target.value }))}
                  disabled={savingEdit}
                  placeholder="Nama jalan, nomor rumah, RT/RW"
                  required
                />
              </div>

              <div className="portal-edit-field">
                <label className="portal-edit-label" htmlFor="portal-edit-provinsi">
                  Provinsi
                </label>
                <input
                  id="portal-edit-provinsi"
                  type="text"
                  className="portal-edit-input"
                  value={editForm.provinsi}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, provinsi: e.target.value }))}
                  disabled={savingEdit}
                  placeholder="Provinsi"
                />
              </div>

              <div className="portal-edit-field">
                <label className="portal-edit-label" htmlFor="portal-edit-kabupaten">
                  Kabupaten / Kota
                </label>
                <input
                  id="portal-edit-kabupaten"
                  type="text"
                  className="portal-edit-input"
                  value={editForm.kabupaten_kota}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, kabupaten_kota: e.target.value }))}
                  disabled={savingEdit}
                  placeholder="Kabupaten / Kota"
                />
              </div>

              <div className="portal-edit-field">
                <label className="portal-edit-label" htmlFor="portal-edit-kecamatan">
                  Kecamatan
                </label>
                <input
                  id="portal-edit-kecamatan"
                  type="text"
                  className="portal-edit-input"
                  value={editForm.kecamatan}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, kecamatan: e.target.value }))}
                  disabled={savingEdit}
                  placeholder="Kecamatan"
                />
              </div>

              <div className="portal-edit-field">
                <label className="portal-edit-label" htmlFor="portal-edit-kelurahan">
                  Kelurahan / Desa
                </label>
                <input
                  id="portal-edit-kelurahan"
                  type="text"
                  className="portal-edit-input"
                  value={editForm.kelurahan_desa}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, kelurahan_desa: e.target.value }))}
                  disabled={savingEdit}
                  placeholder="Kelurahan / Desa"
                />
              </div>

              <div className="portal-edit-field">
                <label className="portal-edit-label" htmlFor="portal-edit-kodepos">
                  Kode Pos
                </label>
                <input
                  id="portal-edit-kodepos"
                  type="text"
                  maxLength={5}
                  className="portal-edit-input"
                  value={editForm.kode_pos}
                  onChange={(e) => setEditForm((prev) => ({ ...prev, kode_pos: e.target.value }))}
                  disabled={savingEdit}
                  placeholder="5 digit angka"
                />
              </div>
            </div>

            <div className="portal-edit-actions">
              <button
                type="button"
                className="portal-btn-cancel-edit"
                onClick={handleCancelEdit}
                disabled={savingEdit}
              >
                Batal
              </button>
              <button
                type="submit"
                className="portal-btn-save-edit"
                disabled={savingEdit}
              >
                {savingEdit ? (
                  <>
                    <span className="mini-spin" />
                    <span>Menyimpan...</span>
                  </>
                ) : (
                  <span>Simpan</span>
                )}
              </button>
            </div>
          </form>
        ) : (
          <div className="jamaah-grid">
            <div className="jamaah-item">
              <span className="jamaah-item-label">Nama Lengkap</span>
              <span className="jamaah-item-val bold">{nama}</span>
            </div>

            <div className="jamaah-item">
              <span className="jamaah-item-label">NIK (Nomor Induk Kependudukan)</span>
              <span className="jamaah-item-val monospace">{nik}</span>
            </div>

            <div className="jamaah-item">
              <span className="jamaah-item-label">Tempat & Tanggal Lahir</span>
              <span className="jamaah-item-val">{tempatTglLahir}</span>
            </div>

            <div className="jamaah-item">
              <span className="jamaah-item-label">Jenis Kelamin</span>
              <span className="jamaah-item-val">{jenisKelamin}</span>
            </div>

            <div className="jamaah-item">
              <span className="jamaah-item-label">Nomor WhatsApp / HP</span>
              <span className="jamaah-item-val">{noHp}</span>
            </div>

            <div className="jamaah-item">
              <span className="jamaah-item-label">Alamat Email</span>
              <span className="jamaah-item-val">{email}</span>
            </div>

            <div className="jamaah-item jamaah-col-span-2">
              <span className="jamaah-item-label">Alamat Lengkap</span>
              <span className="jamaah-item-val">{alamat}</span>
            </div>

            {(kelurahanDesa || kecamatan || kabupatenKota || provinsi || kodePos) && (
              <div className="jamaah-address-breakdown jamaah-col-span-2">
                <div className="address-chip">
                  <span className="address-chip-label">Kelurahan / Desa:</span>
                  <span className="address-chip-val">{kelurahanDesa || "-"}</span>
                </div>
                <div className="address-chip">
                  <span className="address-chip-label">Kecamatan:</span>
                  <span className="address-chip-val">{kecamatan || "-"}</span>
                </div>
                <div className="address-chip">
                  <span className="address-chip-label">Kabupaten / Kota:</span>
                  <span className="address-chip-val">{kabupatenKota || "-"}</span>
                </div>
                <div className="address-chip">
                  <span className="address-chip-label">Provinsi:</span>
                  <span className="address-chip-val">{provinsi || "-"}</span>
                </div>
                {kodePos && (
                  <div className="address-chip">
                    <span className="address-chip-label">Kode Pos:</span>
                    <span className="address-chip-val">{kodePos}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

// ── Main Portal Component ─────────────────────────────────────────────────────

type Step = "input-nomor" | "input-otp" | "dashboard";
type TabType = "data-jamaah" | "pembayaran" | "dokumen";

const Portal = () => {
  const [searchParams] = useSearchParams();
  const urlNomor = searchParams.get("nomor") ?? "";

  // ── Auth State ──
  const [step, setStep] = useState<Step>(() => {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      try {
        const { token, nomor } = JSON.parse(saved);
        // Jika nomor dari URL berbeda, paksa ulang login
        if (token && nomor && (!urlNomor || urlNomor === nomor)) return "dashboard";
      } catch { /* ignore */ }
    }
    return "input-nomor";
  });

  const [nomor, setNomor] = useState(() => {
    // Pre-fill dari URL params atau dari localStorage
    if (urlNomor) return urlNomor;
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}").nomor ?? ""; } catch { return ""; }
  });
  const [token, setToken] = useState(() => {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}").token ?? ""; } catch { return ""; }
  });
  const [dashData, setDashData] = useState<DashboardData | null>(null);

  const [otpInput, setOtpInput] = useState("");
  const [loadingOtp, setLoadingOtp] = useState(false);
  const [loadingVerify, setLoadingVerify] = useState(false);
  const [error, setError] = useState("");
  const [otpSent, setOtpSent] = useState(false);
  const [countdown, setCountdown] = useState(0);
  const [activeTab, setActiveTab] = useState<TabType>("data-jamaah");
  const [showInvoiceModal, setShowInvoiceModal] = useState(false);
  const [showReviewModal, setShowReviewModal] = useState(false);
  const [showMyReviewsModal, setShowMyReviewsModal] = useState(false);
  const [loadingDash, setLoadingDash] = useState(false);
  const [headerCopied, setHeaderCopied] = useState(false);

  const handleCopyHeaderNomor = () => {
    if (nomor) {
      navigator.clipboard.writeText(nomor);
      setHeaderCopied(true);
      setTimeout(() => setHeaderCopied(false), 2000);
    }
  };

  // ── Countdown for resend ──
  useEffect(() => {
    if (countdown <= 0) return;
    const t = setTimeout(() => setCountdown((c) => c - 1), 1000);
    return () => clearTimeout(t);
  }, [countdown]);

  // ── Fetch dashboard info ──
  const fetchDashboard = useCallback(async (t: string) => {
    setLoadingDash(true);
    try {
      // GET /customer/pembayaran untuk ambil info paket via pendaftaran
      const [dashRes] = await Promise.all([
        axios.get(`${API}/customer/dashboard?with_perbaikan=1`, {
          headers: { Authorization: `Bearer ${t}` },
        }),
      ]);
      setDashData(dashRes.data);
    } catch (err: unknown) {
      if (axios.isAxiosError(err) && (err.response?.status === 401 || err.response?.status === 403)) {
        // Session expired atau tidak valid — logout otomatis
        localStorage.removeItem(STORAGE_KEY);
        setToken("");
        setNomor("");
        setStep("input-nomor");
        setError(err.response?.data?.error ?? "Sesi Anda telah berakhir. Silakan login kembali.");
      } else if (axios.isAxiosError(err) && err.response?.data?.error) {
        setError(err.response.data.error);
      }
      // else: network error, biarkan loading selesai tanpa data
    } finally {
      setLoadingDash(false);
    }
  }, []);

  useEffect(() => {
    if (step === "dashboard" && token) {
      fetchDashboard(token);
    }
  }, [step, token, fetchDashboard]);

  // ── Step 1: Request OTP ──
  const handleRequestOtp = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (!nomor.trim()) { setError("Nomor pendaftaran wajib diisi."); return; }
    try {
      setLoadingOtp(true);
      await axios.post(`${API}/otp/request`, { nomor: nomor.trim() });
      setOtpSent(true);
      setStep("input-otp");
      setCountdown(60);
    } catch (err: unknown) {
      setError(axios.isAxiosError(err) ? (err.response?.data?.error ?? "Gagal mengirim OTP.") : "Gagal mengirim OTP.");
    } finally {
      setLoadingOtp(false);
    }
  };

  // ── Resend OTP ──
  const handleResend = async () => {
    if (countdown > 0) return;
    setError("");
    try {
      setLoadingOtp(true);
      await axios.post(`${API}/otp/request`, { nomor: nomor.trim() });
      setCountdown(60);
      setOtpInput("");
    } catch (err: unknown) {
      setError(axios.isAxiosError(err) ? (err.response?.data?.error ?? "Gagal mengirim ulang.") : "Gagal mengirim ulang.");
    } finally {
      setLoadingOtp(false);
    }
  };

  // ── Step 2: Verify OTP ──
  const handleVerifyOtp = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    if (otpInput.length !== 6) { setError("Masukkan 6 digit OTP."); return; }
    try {
      setLoadingVerify(true);
      const res = await axios.post(`${API}/otp/verify`, { nomor: nomor.trim(), otp: otpInput });
      const newToken = res.data.token;

      // Simpan ke localStorage
      const session = {
        token: newToken,
        nomor: nomor.trim(),
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(session));
      setToken(newToken);
      setStep("dashboard");
    } catch (err: unknown) {
      setError(axios.isAxiosError(err) ? (err.response?.data?.error ?? "OTP salah atau expired.") : "Verifikasi gagal.");
    } finally {
      setLoadingVerify(false);
    }
  };

  const handleLogout = () => {
    localStorage.removeItem(STORAGE_KEY);
    setToken("");
    setNomor("");
    setOtpInput("");
    setStep("input-nomor");
    setDashData(null);
    setError("");
    setOtpSent(false);
  };

  // ── Render: Input Nomor ──────────────────────────────────────────────────────

  if (step === "input-nomor") {
    return (
      <div className="portal-page">
        <div className="portal-hero-banner">
          <div className="portal-hero-container">
            <div className="portal-hero-badge">
              <span /> Layanan Jamaah
            </div>
            <h1>Portal Resmi <span>Jamaah Bonita Umrah</span></h1>
            <p>Masukkan nomor pendaftaran Anda untuk melakukan pembayaran dan mengunggah dokumen perjalanan.</p>
          </div>
        </div>

        <div className="portal-container login-container">
          <div className="portal-card">
            <div className="portal-login">
              {/* ── Sisi Kiri: Branding ── */}
              <div className="portal-login-left">
                <div className="portal-login-brand">
                  <span className="portal-login-kaaba" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", color: "#e8c97e" }}>
                    <LuBuilding2 size={32} strokeWidth={1.8} />
                  </span>
                  <div className="portal-login-brand-title">
                    Portal Resmi<br /><span>Jamaah Bonita Umrah</span>
                  </div>
                  <div className="portal-login-brand-desc">
                    Pantau status pendaftaran, lakukan pembayaran, dan kelola dokumen perjalanan umrah Anda dengan mudah.
                  </div>
                </div>
                <div className="portal-login-features">
                  <div className="portal-login-feature-item">
                    <div className="portal-login-feature-icon" style={{ display: "flex", alignItems: "center", justifyContent: "center" }}><LuCreditCard size={16} strokeWidth={2} /></div>
                    <span>Pembayaran DP &amp; Pelunasan Online</span>
                  </div>
                  <div className="portal-login-feature-item">
                    <div className="portal-login-feature-icon" style={{ display: "flex", alignItems: "center", justifyContent: "center" }}><LuFileText size={16} strokeWidth={2} /></div>
                    <span>Unggah &amp; Pantau Dokumen Perjalanan</span>
                  </div>
                  <div className="portal-login-feature-item">
                    <div className="portal-login-feature-icon" style={{ display: "flex", alignItems: "center", justifyContent: "center" }}><LuBell size={16} strokeWidth={2} /></div>
                    <span>Notifikasi Status Pendaftaran Real-time</span>
                  </div>
                  <div className="portal-login-feature-item">
                    <div className="portal-login-feature-icon" style={{ display: "flex", alignItems: "center", justifyContent: "center" }}><LuLock size={16} strokeWidth={2} /></div>
                    <span>Akses Aman Melalui Verifikasi OTP Email</span>
                  </div>
                </div>
              </div>

              {/* ── Sisi Kanan: Form ── */}
              <div className="portal-login-right">
                <div className="portal-login-title">Masuk ke Portal Jamaah</div>
                <div className="portal-login-sub">
                  Masukkan nomor pendaftaran yang Anda terima setelah mendaftar paket Umrah.
                  <div className="portal-login-format-hint" style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                    <LuClipboardList size={14} strokeWidth={2} /> Format: UMR-YYYYMMDD-XXXX
                  </div>
                </div>

                {error && <div className="portal-error">{error}</div>}

                <form onSubmit={handleRequestOtp} noValidate>
                  <div className="portal-form-field">
                    <label className="portal-label" htmlFor="nomor-daftar">Nomor Pendaftaran</label>
                    <input
                      id="nomor-daftar"
                      className="portal-input"
                      type="text"
                      placeholder="Contoh: UMR-20261022-A7K2"
                      value={nomor}
                      onChange={(e) => setNomor(e.target.value.toUpperCase())}
                      disabled={loadingOtp}
                      style={{ textTransform: "uppercase" }}
                    />
                  </div>
                  <button type="submit" className="portal-btn-primary" disabled={loadingOtp || !nomor.trim()}>
                    {loadingOtp ? <><div className="mini-spin" />Mengirim OTP...</> : <>Kirim OTP ke Email →</>}
                  </button>
                </form>

                <div style={{ textAlign: "center", marginTop: "1.5rem", fontSize: "0.82rem", color: "#94a3b8" }}>
                  Belum memiliki nomor pendaftaran?{" "}
                  <a href="/daftar" style={{ color: "#1a6b43", fontWeight: 700, textDecoration: "none" }}>
                    Daftar Umrah Sekarang →
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── Render: Input OTP ───────────────────────────────────────────────────────

  if (step === "input-otp") {
    return (
      <div className="portal-page">
        <div className="portal-hero-banner">
          <div className="portal-hero-container">
            <div className="portal-hero-badge">
              <span /> Verifikasi Keamanan
            </div>
            <h1>Verifikasi <span>Kode OTP</span></h1>
            <p>Kode OTP 6-digit telah dikirimkan ke alamat email resmi yang Anda daftarkan.</p>
          </div>
        </div>

        <div className="portal-container login-container">
          <div className="portal-card">
            <div className="portal-otp-form">
              {/* ── Sisi Kiri: Info ── */}
              <div className="portal-login-left">
                <div className="portal-login-brand">
                  <span className="portal-login-kaaba" style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", color: "#e8c97e" }}>
                    <LuLock size={30} strokeWidth={1.8} />
                  </span>
                  <div className="portal-login-brand-title">
                    Verifikasi <span>Keamanan OTP</span>
                  </div>
                  <div className="portal-login-brand-desc">
                    Kami mengirimkan kode rahasia 6-digit ke email Anda untuk memastikan keamanan akses portal jamaah.
                  </div>
                </div>
                <div className="portal-login-features">
                  <div className="portal-login-feature-item">
                    <div className="portal-login-feature-icon" style={{ display: "flex", alignItems: "center", justifyContent: "center" }}><LuMail size={16} strokeWidth={2} /></div>
                    <span>Kode dikirim ke email terdaftar</span>
                  </div>
                  <div className="portal-login-feature-item">
                    <div className="portal-login-feature-icon" style={{ display: "flex", alignItems: "center", justifyContent: "center" }}><LuRefreshCw size={16} strokeWidth={2} /></div>
                    <span>Kode berlaku selama 5 menit</span>
                  </div>
                  <div className="portal-login-feature-item">
                    <div className="portal-login-feature-icon" style={{ display: "flex", alignItems: "center", justifyContent: "center" }}><LuRefreshCw size={16} strokeWidth={2} /></div>
                    <span>Dapat dikirim ulang jika tidak diterima</span>
                  </div>
                  <div className="portal-login-feature-item">
                    <div className="portal-login-feature-icon" style={{ display: "flex", alignItems: "center", justifyContent: "center" }}><LuShieldCheck size={16} strokeWidth={2} /></div>
                    <span>Satu kode untuk satu sesi login</span>
                  </div>
                </div>
              </div>

              {/* ── Sisi Kanan: OTP Form ── */}
              <div className="portal-login-right">
                <div className="portal-login-title">Masukkan Kode OTP</div>
                <div className="portal-login-sub">
                  {otpSent && (
                    <>
                      OTP dikirim ke email yang terdaftar pada nomor{" "}
                      <strong style={{ color: "#1a6b43", fontFamily: "monospace" }}>{nomor}</strong>.{" "}
                      Kode berlaku selama 5 menit.
                    </>
                  )}
                </div>

                {error && <div className="portal-error">{error}</div>}

                <form onSubmit={handleVerifyOtp} noValidate>
                  <div className="portal-form-field">
                    <label className="portal-label">Kode OTP (6 digit)</label>
                    <div className="otp-input-wrap">
                      <input
                        className="portal-input font-mono"
                        type="text"
                        maxLength={6}
                        placeholder="· · · · · ·"
                        value={otpInput}
                        onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, "").slice(0, 6))}
                        disabled={loadingVerify}
                        inputMode="numeric"
                        autoFocus
                        style={{ textAlign: "center", fontSize: "1.6rem", letterSpacing: "0.6em", fontWeight: 800 }}
                      />
                    </div>
                    <div className="otp-resend">
                      Tidak menerima email?{" "}
                      <button type="button" onClick={handleResend} disabled={countdown > 0 || loadingOtp}>
                        {countdown > 0 ? `Kirim ulang (${countdown}s)` : "Kirim ulang"}
                      </button>
                    </div>
                  </div>
                  <button type="submit" className="portal-btn-primary" disabled={loadingVerify || otpInput.length !== 6}>
                    {loadingVerify ? <><div className="mini-spin" />Memverifikasi...</> : <span style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}><LuCheck size={15} strokeWidth={2.5} /> Verifikasi &amp; Masuk</span>}
                  </button>
                </form>

                <button
                  className="portal-btn-outline"
                  style={{ marginTop: "0.75rem" }}
                  onClick={() => { setStep("input-nomor"); setError(""); setOtpInput(""); }}
                >
                  ← Ganti Nomor Pendaftaran
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── Render: Dashboard ───────────────────────────────────────────────────────

  const harga = dashData?.harga ?? 0;
  const paymentStatus = dashData?.payment_status ?? "belum";
  const hasActiveDocPerbaikan = (dashData?.items_perbaikan ?? []).some(
    (it) => it.kategori?.toLowerCase() === "dokumen" && it.status === "perlu_perbaikan"
  );
  const documentStatus = hasActiveDocPerbaikan
    ? "revisi"
    : dashData?.document_status ?? "belum";
  const displayNama = dashData?.nama ?? "Jamaah";
  const pendaftaranStatus = dashData?.status ?? "";
  const batasWaktuDP = dashData?.batas_waktu_dp ?? null;

  // Apakah perlu tampilkan timer DP?
  // Tampil jika: status proses + belum ada DP yang valid (payment_status === "belum")
  const showDPTimer = pendaftaranStatus === "proses" && paymentStatus === "belum" && !!batasWaktuDP;
  const isKadaluarsa = pendaftaranStatus === "kadaluarsa";

  // Format batas waktu DP untuk tampilan
  const batasDPFormatted = batasWaktuDP
    ? new Date(batasWaktuDP).toLocaleString("id-ID", {
      day: "2-digit", month: "long", year: "numeric",
      hour: "2-digit", minute: "2-digit",
      timeZone: "Asia/Jakarta",
    }) + " WIB"
    : "";

  // Cek apakah sudah kadaluarsa berdasarkan waktu (meski status belum diupdate backend)
  const sudahLewatDeadline = batasWaktuDP ? new Date(batasWaktuDP) < new Date() : false;

  return (
    <div className="portal-page">
      {/* ── Top Hero Banner matching Bonita visual identity ── */}
      <div className="portal-hero-banner">
        <div className="portal-hero-container">
          <div className="portal-hero-badge">
            <span /> Portal Layanan Jamaah
          </div>
          <h1>Portal Resmi <span>Jamaah Bonita Umrah</span></h1>
          <p>Pantau status pendaftaran, verifikasi berkas dokumen, dan lakukan transaksi pembayaran secara aman dan transparan.</p>
        </div>
      </div>

      <div className="portal-container">
        {/* Error display (misal: session bermasalah) */}
        {error && (
          <div className="portal-error" style={{ marginBottom: "1.25rem" }}>{error}</div>
        )}

        <div className="portal-card">
          {/* ── Modern Dashboard Header ── */}
          <div className="portal-dash-header">
            <div className="portal-dash-header-top">
              <div className="portal-dash-tag">
                <span className="dot" /> Akun Jamaah Terverifikasi
              </div>
              <div className="portal-dash-header-actions">
                {(pendaftaranStatus || "").toLowerCase() === "selesai" && (
                  <button
                    type="button"
                    className="portal-btn-header-action ulasan"
                    onClick={() => setShowReviewModal(true)}
                    title="Berikan Ulasan Perjalanan Umrah Anda"
                  >
                    <span style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                      <LuStar size={14} strokeWidth={2} /> Berikan Ulasan
                    </span>
                  </button>
                )}
                <button
                  type="button"
                  className="portal-btn-header-action invoice"
                  onClick={() => setShowInvoiceModal(true)}
                  title="Lihat Invoice Tagihan"
                >
                  <span style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                    <LuReceipt size={14} strokeWidth={2} /> Lihat Invoice
                  </span>
                </button>
                <button
                  type="button"
                  className="portal-btn-header-action logout"
                  onClick={handleLogout}
                  title="Keluar dari Portal"
                >
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                    <polyline points="16 17 21 12 16 7" />
                    <line x1="21" y1="12" x2="9" y2="12" />
                  </svg>
                  <span>Keluar</span>
                </button>
              </div>
            </div>

            <div className="portal-dash-header-main">
              <div className="portal-dash-avatar" style={{ display: "flex", alignItems: "center", justifyContent: "center" }}>
                <LuBuilding2 size={24} strokeWidth={1.8} />
              </div>
              <div className="portal-dash-identity">
                <div className="portal-dash-greeting">Assalamu’alaikum, Jamaah</div>
                <h2 className="portal-dash-name">{displayNama}</h2>
                <div className="portal-dash-meta">
                  <div className="portal-dash-nomor-wrap">
                    <span className="nomor-tag">No. Pendaftaran</span>
                    <span className="nomor-code font-mono">{nomor}</span>
                    <button
                      type="button"
                      className={`portal-dash-copy-btn${headerCopied ? " copied" : ""}`}
                      onClick={handleCopyHeaderNomor}
                      title="Salin Nomor Pendaftaran"
                    >
                      {headerCopied ? (
                        <span style={{ display: "inline-flex", alignItems: "center", gap: "0.25rem" }}>
                          <LuCheck size={12} strokeWidth={2.5} /> Tersalin
                        </span>
                      ) : (
                        <span style={{ display: "inline-flex", alignItems: "center", gap: "0.25rem" }}>
                          <LuCopy size={12} strokeWidth={2} /> Salin
                        </span>
                      )}
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Status Pills Strip */}
            {!loadingDash && (
              <div className="portal-dash-status-strip">
                <div className="portal-status-chip">
                  <span className="chip-label">Pendaftaran:</span>
                  <span className={`portal-status-val ${getStatusClass(pendaftaranStatus)}`}>
                    {getStatusLabel(pendaftaranStatus)}
                  </span>
                </div>
                <div className="portal-status-chip">
                  <span className="chip-label">Pembayaran:</span>
                  <span className={`portal-status-val ${getStatusClass(paymentStatus)}`}>
                    {getStatusLabel(paymentStatus)}
                  </span>
                </div>
                <div className="portal-status-chip">
                  <span className="chip-label">Dokumen:</span>
                  <span className={`portal-status-val ${getStatusClass(documentStatus)}`}>
                    {getStatusLabel(documentStatus)}
                  </span>
                </div>
              </div>
            )}
          </div>

          {/* DP Deadline Timer Banner */}
          {!loadingDash && showDPTimer && !sudahLewatDeadline && (
            <div style={{
              margin: "0 1.75rem 0",
              padding: "0.875rem 1.125rem",
              background: "linear-gradient(135deg, #fffbeb, #fef3c7)",
              border: "1.5px solid #fcd34d",
              borderRadius: 14,
              display: "flex", alignItems: "flex-start", gap: "0.75rem",
              marginTop: "0.75rem",
            }}>
              <span style={{ fontSize: "1.25rem", lineHeight: 1 }}>⏰</span>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 700, fontSize: "0.875rem", color: "#92400e", marginBottom: 2 }}>
                  Batas Waktu Pembayaran DP
                </div>
                <div style={{ fontSize: "0.82rem", color: "#b45309" }}>
                  Selesaikan pembayaran DP paling lambat:
                  <strong> {batasDPFormatted}</strong>
                </div>
                <div style={{ fontSize: "0.75rem", color: "#b45309", marginTop: 4 }}>
                  Jika tidak membayar DP sebelum batas waktu, pendaftaran akan otomatis kadaluarsa.
                </div>
              </div>
            </div>
          )}

          {/* Banner Kadaluarsa */}
          {!loadingDash && isKadaluarsa && (
            <div style={{
              margin: "0.75rem 1.75rem 0",
              padding: "1rem 1.125rem",
              background: "linear-gradient(135deg, #f9fafb, #f3f4f6)",
              border: "1.5px solid #d1d5db",
              borderRadius: 14,
              display: "flex", alignItems: "flex-start", gap: "0.75rem",
            }}>
              <span style={{ color: "#6b7280", display: "inline-flex", marginTop: 1 }}><LuTriangleAlert size={18} strokeWidth={2} /></span>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 700, fontSize: "0.875rem", color: "#374151", marginBottom: 2 }}>
                  Pendaftaran Kadaluarsa
                </div>
                <div style={{ fontSize: "0.82rem", color: "#6b7280" }}>
                  Pendaftaran ini sudah kadaluarsa karena pembayaran DP tidak dilakukan dalam batas waktu.
                  Silakan <a href="/daftar" style={{ color: "#4f46e5", fontWeight: 600 }}>daftar ulang</a> jika masih ingin mengikuti paket umrah.
                </div>
              </div>
            </div>
          )}

          {/* Banner Pendaftaran Dibatalkan */}
          {!loadingDash && pendaftaranStatus === "batal" && (
            <div style={{
              margin: "0.75rem 1.75rem 0",
              padding: "1.1rem 1.25rem",
              background: "linear-gradient(135deg, #fef2f2, #fff1f2)",
              border: "1.5px solid #fca5a5",
              borderRadius: 14,
              display: "flex", alignItems: "flex-start", gap: "0.75rem",
            }}>
              <span style={{ color: "#dc2626", display: "inline-flex", marginTop: 1 }}><LuBan size={19} strokeWidth={2} /></span>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 800, fontSize: "0.95rem", color: "#991b1b", marginBottom: 3 }}>
                  Pendaftaran Dibatalkan
                </div>
                <div style={{ fontSize: "0.85rem", color: "#b91c1c", lineHeight: 1.5, marginBottom: 6 }}>
                  <strong>Alasan Pembatalan:</strong> {dashData?.alasan_pembatalan || dashData?.pendaftaran?.alasan_pembatalan || "Pendaftaran telah dibatalkan oleh pihak administrasi."}
                </div>
                {dashData?.dibatalkan_pada && (
                  <div style={{ fontSize: "0.78rem", color: "#dc2626", marginBottom: 6 }}>
                    Dibatalkan pada: {new Date(dashData.dibatalkan_pada).toLocaleString("id-ID", {
                      day: "2-digit", month: "long", year: "numeric",
                      hour: "2-digit", minute: "2-digit",
                      timeZone: "Asia/Jakarta",
                    })} WIB
                  </div>
                )}
                <div style={{ fontSize: "0.8rem", color: "#7f1d1d", background: "rgba(254, 226, 226, 0.6)", padding: "0.5rem 0.75rem", borderRadius: 8, border: "1px solid #fecaca", display: "flex", alignItems: "flex-start", gap: "0.4rem" }}>
                  <LuInfo size={14} strokeWidth={2} style={{ flexShrink: 0, marginTop: 2 }} />
                  <span>Anda tetap dapat mengakses rincian tagihan invoice dan riwayat transaksi pembayaran Anda melalui tombol <strong>Lihat Invoice</strong> atau tab <strong>Pembayaran</strong> di bawah ini.</span>
                </div>
              </div>
            </div>
          )}

          {/* Banner Perlu Perbaikan */}
          {!loadingDash && pendaftaranStatus === "perlu_perbaikan" && (
            <div style={{
              margin: "0.75rem 1.75rem 0",
              padding: "1rem 1.25rem",
              background: "linear-gradient(135deg, #fef2f2, #fff1f2)",
              border: "1.5px solid #fca5a5",
              borderRadius: 14,
              display: "flex", alignItems: "flex-start", gap: "0.75rem",
            }}>
              <span style={{ color: "#dc2626", display: "inline-flex", marginTop: 1 }}><LuTriangleAlert size={19} strokeWidth={2} /></span>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 800, fontSize: "0.95rem", color: "#991b1b", marginBottom: 4 }}>
                  Perlu Perbaikan dari Administration Manager
                </div>
                {(dashData?.catatan_verifikasi_manager || dashData?.pendaftaran?.catatan_verifikasi_manager) && (
                  <div style={{ fontSize: "0.85rem", color: "#b91c1c", lineHeight: 1.4, marginBottom: 8 }}>
                    <strong>Catatan Manager:</strong> {dashData?.catatan_verifikasi_manager || dashData?.pendaftaran?.catatan_verifikasi_manager}
                  </div>
                )}
                {dashData?.items_perbaikan && dashData.items_perbaikan.length > 0 && (
                  <div style={{ marginTop: 6, marginBottom: 8 }}>
                    <div style={{ fontSize: "0.82rem", fontWeight: 700, color: "#991b1b", marginBottom: 4 }}>
                      Daftar Bagian yang Harus Diperbaiki:
                    </div>
                    <ul style={{ margin: 0, paddingLeft: "1.2rem", fontSize: "0.82rem", color: "#7f1d1d" }}>
                      {dashData.items_perbaikan.map((it) => (
                        <li key={it.id} style={{ marginBottom: 4 }}>
                          <strong>{it.nama_item}:</strong> {it.alasan}
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
                <div style={{ fontSize: "0.8rem", color: "#ef4444", marginTop: 4 }}>
                  Silakan buka tab terkait (<strong>Dokumen</strong>, <strong>Pembayaran</strong>, atau <strong>Data Jamaah</strong>) untuk mengunggah ulang berkas atau memperbaiki data yang diminta.
                </div>
              </div>
            </div>
          )}

          {/* Banner Menunggu Verifikasi Manager */}
          {!loadingDash && pendaftaranStatus === "menunggu_verifikasi_manager" && (
            <div style={{
              margin: "0.75rem 1.75rem 0",
              padding: "0.875rem 1.125rem",
              background: "linear-gradient(135deg, #f0fdf4, #ecfdf5)",
              border: "1.5px solid #86efac",
              borderRadius: 14,
              display: "flex", alignItems: "flex-start", gap: "0.75rem",
            }}>
              <span style={{ color: "#166534", display: "inline-flex", marginTop: 1 }}><LuRefreshCw size={18} strokeWidth={2} /></span>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 700, fontSize: "0.88rem", color: "#166534", marginBottom: 2 }}>
                  Menunggu Verifikasi Administration Manager
                </div>
                <div style={{ fontSize: "0.82rem", color: "#15803d" }}>
                  Seluruh dokumen dan pembayaran telah lengkap. Berkas pendaftaran Anda sedang dalam tahap pemeriksaan akhir oleh Administration Manager.
                </div>
              </div>
            </div>
          )}

          {/* Banner Selesai & Ulasan Jamaah */}
          {!loadingDash && (pendaftaranStatus || "").toLowerCase() === "selesai" && (
            <div style={{
              margin: "0.75rem 1.75rem 0",
              padding: "1.1rem 1.25rem",
              background: "linear-gradient(135deg, #f0fdf4, #ecfdf5)",
              border: "1.5px solid #86efac",
              borderRadius: 14,
              display: "flex", alignItems: "flex-start", gap: "0.85rem",
            }}>
              <span style={{ color: "#0d9488", display: "inline-flex", marginTop: 1 }}><LuSparkles size={20} strokeWidth={2} /></span>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 800, fontSize: "0.95rem", color: "#065f46", marginBottom: 3 }}>
                  Alhamdulillah, Ibadah Umrah Anda Telah Selesai!
                </div>
                <div style={{ fontSize: "0.84rem", color: "#047857", lineHeight: 1.5, marginBottom: 8 }}>
                  Semoga menjadi ibadah umrah yang mabrur dan penuh keberkahan. Kami sangat mengapresiasi jika Anda berkenan memberikan ulasan dan testimoni pengalaman ibadah bersama Bonita Umrah.
                </div>
                <div style={{ display: "flex", gap: "0.6rem", flexWrap: "wrap" }}>
                  <button
                    type="button"
                    onClick={() => setShowReviewModal(true)}
                    style={{
                      background: "#0d9488",
                      color: "#ffffff",
                      border: "none",
                      borderRadius: 8,
                      padding: "0.45rem 0.95rem",
                      fontSize: "0.82rem",
                      fontWeight: 700,
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "0.35rem",
                    }}
                  >
                    <LuStar size={14} strokeWidth={2} /> Berikan Ulasan
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowMyReviewsModal(true)}
                    style={{
                      background: "#ffffff",
                      color: "#0f766e",
                      border: "1.5px solid #99f6e4",
                      borderRadius: 8,
                      padding: "0.45rem 0.95rem",
                      fontSize: "0.82rem",
                      fontWeight: 700,
                      cursor: "pointer",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "0.35rem",
                    }}
                  >
                    <LuClipboardList size={14} strokeWidth={2} /> Ulasan Saya
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Tabs */}
          <div className="portal-tabs">
            <button
              className={`portal-tab ${activeTab === "data-jamaah" ? "active" : ""}`}
              onClick={() => setActiveTab("data-jamaah")}
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem" }}>
                <LuUserRound size={15} strokeWidth={2} /> Data Jamaah
              </span>
            </button>
            <button
              className={`portal-tab ${activeTab === "pembayaran" ? "active" : ""}`}
              onClick={() => setActiveTab("pembayaran")}
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem" }}>
                <LuCreditCard size={15} strokeWidth={2} /> Pembayaran
              </span>
            </button>
            <button
              className={`portal-tab ${activeTab === "dokumen" ? "active" : ""}`}
              onClick={() => setActiveTab("dokumen")}
            >
              <span style={{ display: "inline-flex", alignItems: "center", gap: "0.4rem" }}>
                <LuFolderOpen size={15} strokeWidth={2} /> Dokumen
              </span>
            </button>
          </div>

          {/* Tab Content */}
          <div className="portal-tab-content">
            {loadingDash ? (
              <div style={{ textAlign: "center", padding: "2rem", color: "#94a3b8" }}>
                <div className="mini-spin-dark" style={{ margin: "0 auto 0.75rem" }} />
                Memuat data...
              </div>
            ) : activeTab === "data-jamaah" ? (
              <TabDataJamaah
                dashData={dashData}
                token={token}
                onOpenInvoice={() => setShowInvoiceModal(true)}
                onCustomerUpdated={(updatedCust) => {
                  setDashData((prev) =>
                    prev
                      ? {
                          ...prev,
                          nama: updatedCust.nama || prev.nama,
                          biodata_perlu_perbaikan: false,
                          customer: {
                            ...prev.customer,
                            ...updatedCust,
                          },
                        }
                      : prev
                  );
                  fetchDashboard(token);
                }}
              />
            ) : activeTab === "pembayaran" ? (
              <TabPembayaran
                token={token}
                harga={harga}
                paymentStatus={paymentStatus}
                documentStatus={documentStatus}
                pendaftaranStatus={pendaftaranStatus}
                itemsPerbaikan={dashData?.items_perbaikan}
                onOpenInvoice={() => setShowInvoiceModal(true)}
                onRefreshDashboard={() => fetchDashboard(token)}
                isBatal={pendaftaranStatus === "batal"}
              />
            ) : (
              <TabDokumen
                token={token}
                itemsPerbaikan={dashData?.items_perbaikan}
                onRefreshDashboard={() => fetchDashboard(token)}
                isBatal={pendaftaranStatus === "batal"}
              />
            )}
          </div>
        </div>

        {/* Info waiting */}
        {!loadingDash && paymentStatus === "lunas" && documentStatus === "lengkap" && pendaftaranStatus !== "batal" && pendaftaranStatus !== "perlu_perbaikan" && pendaftaranStatus !== "siap_berangkat" && (pendaftaranStatus || "").toLowerCase() !== "selesai" && (
          <div className="portal-waiting-card" style={{ marginTop: "1.5rem" }}>
            <div className="portal-waiting-icon">⏳</div>
            <div className="portal-waiting-title">Sedang dalam Proses Verifikasi</div>
            <div className="portal-waiting-sub">
              Pembayaran dan dokumen Anda sudah lengkap. Tim kami sedang memverifikasi berkas Anda.
              Kami akan menghubungi Anda jika ada informasi lebih lanjut.
            </div>
          </div>
        )}
      </div>

      {showInvoiceModal && (
        <InvoiceModal
          dashData={dashData}
          token={token}
          onClose={() => setShowInvoiceModal(false)}
        />
      )}

      {showReviewModal && (
        <PortalReviewModal
          token={token}
          namaPaket={dashData?.paket_umroh?.nama_paket || dashData?.paket || "Paket Umrah"}
          onClose={() => setShowReviewModal(false)}
          onSuccess={() => {
            setShowReviewModal(false);
            setShowMyReviewsModal(true);
          }}
        />
      )}

      {showMyReviewsModal && (
        <PortalMyReviewsModal
          token={token}
          onClose={() => setShowMyReviewsModal(false)}
          onWriteNewReview={() => {
            setShowMyReviewsModal(false);
            setShowReviewModal(true);
          }}
        />
      )}

      {/* Unused variable suppressor */}

    </div>
  );
};

export default Portal;
