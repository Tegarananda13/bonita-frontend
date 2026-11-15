import { useState, useEffect, useCallback, useRef, type FormEvent, type ChangeEvent } from "react";
import { useSearchParams } from "react-router-dom";
import axios from "axios";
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
}

// ── Constants ─────────────────────────────────────────────────────────────────

const API = import.meta.env.VITE_API_BASE_URL || "http://localhost:8080";
const STORAGE_KEY = "customer_session";
const FALLBACK_PAKET_IMG = "https://images.unsplash.com/photo-1564769625905-50e93615e769?w=800&q=80";

const DOK_TYPES = [
  { key: "paspor", label: "Paspor", icon: "🛂", wajib: true },
  { key: "ktp", label: "KTP", icon: "🪪", wajib: true },
  { key: "kartu_keluarga", label: "Kartu Keluarga", icon: "👨‍👩‍👧", wajib: true },
  { key: "akta_lahir", label: "Akta Lahir", icon: "📜", wajib: true },
  { key: "vaksin", label: "Vaksin", icon: "💉", wajib: true },
  { key: "foto", label: "Pas Foto", icon: "🖼️", wajib: true },
  { key: "lainnya", label: "Lainnya", icon: "📄", wajib: false },
];

const TRAVEL_DOC_ITEMS = [
  { key: "visa", label: "Visa", icon: "🛂", desc: "Visa Resmi Kerajaan Arab Saudi" },
  { key: "tiket_pesawat", label: "Tiket Pesawat", icon: "✈️", desc: "E-Ticket Penerbangan Pulang-Pergi" },
  { key: "nusuk", label: "Nusuk", icon: "📱", desc: "Kartu & Izin Masuk Raudhah / Ibadah Nusuk" },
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
        <div className="upload-modal-title">📎 Upload Bukti Pembayaran</div>

        {error && (
          <div className="portal-error" style={{ marginBottom: "1rem" }}>{error}</div>
        )}

        <div className="upload-drop-area">
          <input type="file" accept="image/*,.pdf" onChange={handleFile} ref={fileRef} />
          {preview ? (
            <img src={preview} alt="preview" className="upload-preview" />
          ) : (
            <>
              <div className="upload-drop-icon">📂</div>
              <div className="upload-drop-text">Klik atau drag bukti transfer ke sini</div>
              <div className="upload-drop-sub">JPG, PNG, PDF — maks 5MB</div>
            </>
          )}
        </div>

        {file && (
          <div style={{ fontSize: "0.78rem", color: "#4f46e5", fontWeight: 600, marginBottom: "1rem" }}>
            ✓ {file.name}
          </div>
        )}

        <div className="upload-modal-actions">
          <button className="modal-cancel-btn" onClick={onClose} disabled={uploading}>Batal</button>
          <button className="modal-upload-btn" onClick={handleUpload} disabled={uploading || !file}>
            {uploading ? <><div className="mini-spin" />Mengupload...</> : <>📤 Upload Bukti</>}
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
      <div className="bank-info-title">🏦 Rekening Pembayaran Resmi</div>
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

// ── Selamat Card ─────────────────────────────────────────────────────────────

const SelamatCard = ({
  token,
  nomorInvoice,
}: {
  token: string;
  nomorInvoice: string;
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
        a.download = `invoice-${nomorInvoice}.html`;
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
        {["🎉", "✨", "🌟", "🎊", "⭐", "🎉"].map((e, i) => (
          <span key={i} className={`confetti-dot confetti-dot-${i + 1}`}>{e}</span>
        ))}
      </div>

      <div className="selamat-icon">🎉</div>
      <div className="selamat-title">Selamat!</div>
      <div className="selamat-sub">Seluruh proses administrasi telah selesai.</div>

      <div className="selamat-status-list">
        <div className="selamat-status-item">
          <span className="selamat-check">✅</span>
          <span>Pembayaran Lunas</span>
        </div>
        <div className="selamat-status-item">
          <span className="selamat-check">✅</span>
          <span>Dokumen Lengkap</span>
        </div>
        <div className="selamat-status-item">
          <span className="selamat-check">✅</span>
          <span>Siap Berangkat</span>
        </div>
      </div>

      {nomorInvoice && (
        <div className="selamat-invoice-nomor">
          🧾 {nomorInvoice}
        </div>
      )}

      <button
        className="selamat-download-btn"
        onClick={handleDownloadInvoice}
        disabled={downloading || !nomorInvoice}
      >
        {downloading ? (
          <><div className="mini-spin" />Memuat...</>
        ) : (
          <>⬇️ Download Invoice</>
        )}
      </button>

      <div className="selamat-note">
        Tim Bonita akan menghubungi Anda untuk informasi keberangkatan selanjutnya.
      </div>
    </div>
  );
};

// ── Tab Pembayaran ────────────────────────────────────────────────────────────

const TabPembayaran = ({
  token,
  harga,
  paymentStatus,
  documentStatus,
  onOpenInvoice,
  isBatal = false,
}: {
  token: string;
  harga: number;
  paymentStatus: string;
  documentStatus: string;
  onOpenInvoice?: () => void;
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
      const res = await axios.get(`${API}/customer/pembayaran`, {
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
  const isSelesai = isLunas && documentStatus?.toLowerCase() === "lengkap";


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

      {/* 🎉 Selamat Card — muncul jika lunas + dokumen lengkap */}
      {isSelesai && (
        <SelamatCard token={token} nomorInvoice={nomorInvoice} />
      )}

      {/* Progress bar */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "0.25rem" }}>
        <div className="section-title" style={{ margin: 0 }}>Progress Pembayaran</div>
        {onOpenInvoice && (
          <button
            type="button"
            className="portal-btn-invoice-inline"
            onClick={onOpenInvoice}
            title="Lihat Rincian Tagihan & Invoice"
          >
            🧾 Lihat Invoice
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
          <div style={{ marginTop: "0.6rem", fontSize: "0.8rem", color: "#059669", fontWeight: 700, textAlign: "center" }}>
            ✓ Pembayaran Lunas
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
            <span>🚫</span>
            <span>Pendaftaran Dibatalkan</span>
          </div>
          <div style={{ fontSize: "0.85rem", color: "#b91c1c", lineHeight: 1.5 }}>
            Pendaftaran telah dibatalkan. Pembayaran baru tidak dapat diajukan. Seluruh riwayat transaksi pembayaran dan dokumen invoice resmi di bawah ini tetap tersimpan secara permanen.
          </div>
        </div>
      ) : !isLunas && (
        <form className="bayar-new-form" onSubmit={handleBayar} noValidate>
          <div className="bayar-new-title">💳 Buat Pembayaran</div>
          <div className="bayar-new-sub">Transfer ke rekening berikut, lalu isi form dan upload bukti transfer.</div>

          {formError && <div className="portal-error">{formError}</div>}
          {formSuccess && <div className="portal-success-msg">✓ {formSuccess}</div>}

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
                  🏦 {b.label}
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
                <span style={{ fontSize: "1.5rem" }}>📄</span>
                <span>{buktiFile.name}</span>
              </div>
            ) : (
              <>
                <div className="bayar-bukti-icon">📷</div>
                <div className="bayar-bukti-text">Klik untuk upload foto bukti transfer</div>
                <div className="bayar-bukti-sub">JPG, PNG, PDF — maks 5MB</div>
              </>
            )}
          </div>
          {buktiFile && (
            <div className="bayar-bukti-fname">
              ✓ {buktiFile.name}
              <button
                type="button"
                className="bayar-bukti-clear"
                onClick={() => { setBuktiFile(null); setBuktiPreview(""); if (buktiRef.current) buktiRef.current.value = ""; }}
                disabled={submitting}
              >✕</button>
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
                : <>✅ Kirim Pembayaran &amp; Bukti</>}
            </button>
          </div>
        </form>
      )}


      {/* Riwayat */}
      <div>
        <div className="section-title">
          <span>🧾</span> Riwayat Pembayaran
        </div>
        {riwayat.length === 0 ? (
          <div className="portal-empty">
            <div className="portal-empty-icon">💰</div>
            <p>Belum ada pembayaran.</p>
          </div>
        ) : (
          <div className="riwayat-list">
            {riwayat.map((p) => {
              const metodeLabel = getPortalPayMethodLabel(p);
              const isTunai = (p.metode_pembayaran || "").toLowerCase() === "tunai";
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
                    <span>{isTunai ? "💵" : "🏦"}</span>
                    <span>{metodeLabel}</span>
                  </div>
                  <div className="riwayat-tanggal">{fmtDate(p.tanggal)}</div>
                </div>
                <div className="riwayat-right">
                  <span className={`riwayat-status rs-${p.status?.toLowerCase()}`}>
                    {p.status === "pending" ? "⏳ Menunggu Verifikasi" :
                      p.status === "diterima" ? "✓ Diterima" : "✕ Ditolak"}
                  </span>
                  {p.bukti ? (
                    <a href={p.bukti} target="_blank" rel="noreferrer" className="bukti-link">
                      👁 Lihat
                    </a>
                  ) : p.status === "pending" && !isBatal ? (
                    <button type="button" className="upload-bukti-btn" onClick={() => setUploadModalId(p.id)}>
                      📤 Upload Bukti
                    </button>
                  ) : null}
                  {p.status === "ditolak" && !isBatal && (
                    <button type="button" className="btn-ganti" onClick={() => setUploadModalId(p.id)}>
                      ↻ Ganti
                    </button>
                  )}
                </div>
                {p.status === "ditolak" && p.alasan_penolakan && (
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
          onDone={() => { setUploadModalId(null); fetchPembayaran(); }}
        />
      )}
    </div>
  );
};

// ── Tab Dokumen ───────────────────────────────────────────────────────────────

const TabDokumen = ({
  token,
  onRefreshDashboard,
  isBatal = false,
}: {
  token: string;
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
      const res = await axios.get(`${API}/customer/dokumen`, {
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
      const res = await axios.get(`${API}/customer/pembayaran`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      const riwayat: PembayaranItem[] = res.data?.riwayat ?? [];
      setDpDiterima(riwayat.some((p) => p.status === "diterima" && p.jumlah >= 5_000_000));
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

  // Pisahkan dokumen persyaratan vs dokumen perjalanan
  const persyaratanList = dokumenList.filter((d) => !isTravelDoc(d.jenis));
  const travelDocsMap = new Map(
    dokumenList.filter((d) => isTravelDoc(d.jenis)).map((d) => [d.jenis.toLowerCase(), d])
  );

  // Map uploaded requirement docs
  const uploadedMap = new Map(persyaratanList.map((d) => [d.jenis.toLowerCase(), d]));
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
    return d && d.status !== "ditolak";
  });

  const getDokIcon = (jenis: string) => {
    const t = DOK_TYPES.find((d) => d.key === jenis);
    return t?.icon ?? "📄";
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
          <span>📋</span> Dokumen Persyaratan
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
              <span style={{ fontSize: "1.5rem", flexShrink: 0 }}>🔒</span>
              <div>
                <div style={{ fontWeight: 700, color: "#92400e", fontSize: "0.9rem", marginBottom: "0.3rem" }}>
                  Syarat Upload Dokumen Persyaratan
                </div>
                <div style={{ fontSize: "0.82rem", color: "#78350f", lineHeight: 1.6 }}>
                  Dokumen persyaratan umrah baru dapat diunggah setelah{" "}
                  <strong>pembayaran DP pertama sebesar minimal Rp5.000.000</strong>{" "}
                  telah diverifikasi oleh admin Bonita.
                </div>
                <div style={{ marginTop: "0.6rem", fontSize: "0.78rem", color: "#b45309", fontWeight: 600 }}>
                  ⏳ Menunggu verifikasi pembayaran DP oleh admin...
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
              <span style={{ fontSize: "1.2rem" }}>✅</span>
              Pembayaran DP telah diverifikasi. Anda dapat mengunggah dokumen persyaratan.
            </div>
          )}

          {/* Info dokumen wajib */}
          <div className="dokumen-wajib-info">
            <strong>📋 Dokumen Wajib</strong>
            Upload dokumen berikut untuk melengkapi berkas Anda.
            <div className="dokumen-wajib-list">
              {DOK_TYPES.filter((t) => t.wajib).map((t) => {
                const uploaded = getUploadedDoc(t.key);
                const cls = !uploaded ? "missing" : uploaded.status === "ditolak" ? "missing" : "done";
                return (
                  <span key={t.key} className={`dokumen-wajib-tag ${cls}`}>
                    {t.icon} {t.label}
                    {cls === "done" ? " ✓" : " ✗"}
                  </span>
                );
              })}
            </div>
            {wajibDone && (
              <div style={{ marginTop: "0.5rem", fontWeight: 700, color: "#059669" }}>
                ✓ Semua dokumen wajib telah diupload!
              </div>
            )}
          </div>

          {/* Upload dokumen baru (Hanya jenis dokumen persyaratan) */}
          {isBatal ? (
            <div className="dokumen-upload-card" style={{ background: "#fef2f2", border: "1.5px dashed #fca5a5" }}>
              <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", color: "#991b1b", fontWeight: 700, marginBottom: "0.4rem" }}>
                <span>🚫</span>
                <span>Pendaftaran Telah Dibatalkan</span>
              </div>
              <div style={{ fontSize: "0.85rem", color: "#b91c1c", lineHeight: 1.5 }}>
                Pengunggahan atau pembaruan berkas dokumen telah dinonaktifkan karena pendaftaran telah dibatalkan. Berkas yang sudah diunggah sebelumnya tetap dapat Anda akses dan unduh di bawah ini.
              </div>
            </div>
          ) : (
            <div className="dokumen-upload-card" style={!dpDiterima ? { opacity: 0.85 } : {}}>
              <div className="dokumen-upload-title">📤 Upload Dokumen Persyaratan</div>

              {!dpDiterima && (
                <div style={{
                  background: "#fef9c3", border: "1px solid #fbbf24", borderRadius: "10px",
                  padding: "0.7rem 1rem", fontSize: "0.82rem", color: "#92400e",
                  marginBottom: "1rem", display: "flex", alignItems: "center", gap: "0.5rem",
                }}>
                  🔒 Dokumen baru dapat diunggah setelah pembayaran DP pertama diverifikasi oleh admin.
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
                  <div className="dokumen-file-selected">📎 {file.name}</div>
                ) : (
                  <>
                    <div className="dokumen-drop-icon">📁</div>
                    <div className="dokumen-drop-text">Klik untuk pilih file (JPG, PNG, PDF)</div>
                  </>
                )}
              </div>

              {uploadError && <div className="portal-error" style={{ marginBottom: "0.875rem" }}>{uploadError}</div>}
              {uploadSuccess && <div className="portal-success-msg" style={{ marginBottom: "0.875rem" }}>✓ {uploadSuccess}</div>}

              <button
                className="dokumen-submit-btn"
                onClick={handleUpload}
                disabled={uploading || !file || !dpDiterima}
                style={!dpDiterima ? { opacity: 0.6, cursor: "not-allowed" } : {}}
              >
                {uploading ? <><div className="mini-spin" />Mengupload...</> : <>📤 Upload Dokumen</>}
              </button>
            </div>
          )}

          {/* Daftar dokumen persyaratan */}
          <div>
            <div className="section-title" style={{ fontSize: "0.95rem" }}>
              <span>📂</span> Berkas Persyaratan Terunggah ({persyaratanList.length})
            </div>
            {persyaratanList.length === 0 ? (
              <div className="portal-empty">
                <div className="portal-empty-icon">📁</div>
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
                    <span className={`dokumen-status ds-${d.status?.toLowerCase()}`}>
                      {d.status === "pending" ? "⏳ Menunggu Verifikasi" :
                        d.status === "diterima" ? "✓ Diterima" : "✕ Ditolak"}
                    </span>
                    {d.file && (
                      <a href={d.file} target="_blank" rel="noreferrer" className="dokumen-view-link">
                        👁 Lihat
                      </a>
                    )}
                    {d.status === "ditolak" && !isBatal && (
                      <button
                        type="button"
                        className="btn-ganti"
                        onClick={() => startReplace(d)}
                        disabled={replacingId === d.id}
                      >
                        {replacingId === d.id ? "Mengupload..." : "↻ Ganti"}
                      </button>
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
          <span>✈️</span> Dokumen Perjalanan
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
                  }}>
                    {isAvailable ? "✓ Tersedia" : "Belum Tersedia"}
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
                    <span style={{ flexShrink: 0 }}>ℹ️</span>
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
                      <span>📎</span>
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
                        👁 Lihat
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
                        📥 Download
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
            <div className="invoice-modal-badge-icon">🧾</div>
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
            ✕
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
            <div className="invoice-section-title">
              <span>👤</span> Informasi Jamaah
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
            <div className="invoice-section-title">
              <span>🕋</span> Informasi Paket Umrah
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
            <div className="invoice-section-title">
              <span>💰</span> Rincian Tagihan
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
              <>🖨️ Cetak / Buka Dokumen Resmi</>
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
  const documentStatus = pendaftaran?.document_status || dashData?.document_status || "belum";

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
      {/* ── 1. Ringkasan Pendaftaran ── */}
      <div className="portal-section-card">
        <div className="portal-card-header-bar">
          <div className="portal-card-title">
            <span className="portal-card-icon">📋</span>
            <span>Ringkasan Pendaftaran</span>
          </div>
          <button
            type="button"
            className="portal-btn-invoice-action"
            onClick={onOpenInvoice}
          >
            🧾 Lihat Invoice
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
                {copied ? "✓ Tersalin" : "📋 Salin"}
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
            <span className="portal-card-icon">🕋</span>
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
                <span className="paket-spec-icon">📅</span>
                <div>
                  <div className="paket-spec-label">Keberangkatan</div>
                  <div className="paket-spec-val">{fmtDate(tglBerangkat)}</div>
                </div>
              </div>

              <div className="paket-portal-spec-item">
                <span className="paket-spec-icon">⏳</span>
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
            <span className="portal-card-icon">👤</span>
            <span>Data Diri Jamaah</span>
          </div>
          {!isEditing && statusPendaftaran !== "batal" && (
            <button
              type="button"
              className="portal-btn-invoice-action"
              onClick={handleOpenEdit}
            >
              ✏️ Edit Data Jamaah
            </button>
          )}
        </div>

        {editSuccessMsg && !isEditing && (
          <div className="portal-success-msg" style={{ marginBottom: "1rem" }}>
            <span>✅</span>
            <span>{editSuccessMsg}</span>
          </div>
        )}

        {isEditing ? (
          <form className="portal-edit-jamaah-form" onSubmit={handleSaveEdit} noValidate>
            {editError && (
              <div className="portal-error" style={{ marginBottom: 0 }}>
                <span>⚠️</span>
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
        axios.get(`${API}/customer/dashboard`, {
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
        <div className="portal-container">
          <div className="portal-hero">
            <div className="portal-hero-icon">🕌</div>
            <h1>Portal Jamaah</h1>
            <p>Masukkan nomor pendaftaran Anda untuk melakukan pembayaran dan mengunggah dokumen.</p>
          </div>

          <div className="portal-card">
            <div className="portal-login">
              <div className="portal-login-title">Masuk ke Portal</div>
              <div className="portal-login-sub">
                Nomor pendaftaran akan muncul setelah anda mendaftar Umrah.
                Format: <strong>UMR-YYYYMMDD-XXXX</strong> (contoh: UMR-20261022-A7K2)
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
            </div>
          </div>

          <div style={{ textAlign: "center", marginTop: "1.5rem", fontSize: "0.82rem", color: "#94a3b8" }}>
            Belum punya nomor pendaftaran?{" "}
            <a href="/daftar" style={{ color: "#4f46e5", fontWeight: 600, textDecoration: "none" }}>
              Daftar sekarang →
            </a>
          </div>
        </div>
      </div>
    );
  }

  // ── Render: Input OTP ───────────────────────────────────────────────────────

  if (step === "input-otp") {
    return (
      <div className="portal-page">
        <div className="portal-container">
          <div className="portal-hero">
            <div className="portal-hero-icon">📨</div>
            <h1>Verifikasi OTP</h1>
            <p>OTP 6 digit telah dikirimkan ke email yang Anda daftarkan.</p>
          </div>

          <div className="portal-card">
            <div className="portal-login">
              <div className="portal-login-title">Masukkan Kode OTP</div>
              <div className="portal-login-sub">
                {otpSent && (
                  <>OTP dikirim ke email yang terdaftar pada nomor <strong>{nomor}</strong>. Berlaku 5 menit.</>
                )}
              </div>

              {error && <div className="portal-error">{error}</div>}

              <form onSubmit={handleVerifyOtp} noValidate>
                <div className="portal-form-field">
                  <label className="portal-label">Kode OTP (6 digit)</label>
                  <div className="otp-input-wrap">
                    <input
                      className="portal-input"
                      type="text"
                      maxLength={6}
                      placeholder="000000"
                      value={otpInput}
                      onChange={(e) => setOtpInput(e.target.value.replace(/\D/g, "").slice(0, 6))}
                      disabled={loadingVerify}
                      inputMode="numeric"
                      autoFocus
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
                  {loadingVerify ? <><div className="mini-spin" />Memverifikasi...</> : <>✓ Verifikasi & Masuk</>}
                </button>
              </form>

              <button className="portal-btn-outline" onClick={() => { setStep("input-nomor"); setError(""); setOtpInput(""); }}>
                ← Ganti Nomor Pendaftaran
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── Render: Dashboard ───────────────────────────────────────────────────────

  const harga = dashData?.harga ?? 0;
  const paymentStatus = dashData?.payment_status ?? "belum";
  const documentStatus = dashData?.document_status ?? "belum";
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
      <div className="portal-container">
        <div className="portal-hero" style={{ marginBottom: "1.5rem" }}>
          <div className="portal-hero-icon">🕌</div>
          <h1>Portal Jamaah</h1>
        </div>

        <div className="portal-card">
          {/* Error display (misal: session bermasalah) */}
          {error && (
            <div className="portal-error" style={{ margin: "1rem 1.75rem 0" }}>{error}</div>
          )}
          {/* Dashboard Header */}
          <div className="portal-dash-header portal-header-relative">
            <button className="portal-dash-logout" onClick={handleLogout}>
              <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                <polyline points="16 17 21 12 16 7" />
                <line x1="21" y1="12" x2="9" y2="12" />
              </svg>
              Keluar
            </button>
            <div className="portal-dash-greeting">Selamat datang,</div>
            <div className="portal-dash-name">{displayNama}</div>
            <div className="portal-dash-header-row">
              <div className="portal-dash-nomor">📋 {nomor}</div>
              <div style={{ display: "flex", gap: "0.5rem", flexWrap: "wrap", alignItems: "center" }}>
                {(pendaftaranStatus || "").toLowerCase() === "selesai" && (
                  <button
                    type="button"
                    className="portal-dash-btn-invoice"
                    style={{ background: "#f59e0b", color: "#ffffff", borderColor: "#d97706" }}
                    onClick={() => setShowReviewModal(true)}
                    title="Berikan Ulasan Perjalanan Umrah Anda"
                  >
                    ⭐ Berikan Ulasan
                  </button>
                )}
                <button
                  type="button"
                  className="portal-dash-btn-invoice"
                  onClick={() => setShowInvoiceModal(true)}
                  title="Lihat Invoice Tagihan"
                >
                  🧾 Lihat Invoice
                </button>
              </div>
            </div>
          </div>

          {/* Status bar */}
          {!loadingDash && (
            <div style={{ padding: "1rem 1.75rem", borderBottom: "1px solid #f1f5f9" }}>
              <div className="portal-status-bar">
                <div className="portal-status-item">
                  <div className="portal-status-label">Status Pembayaran</div>
                  <div className={`portal-status-val ${getStatusClass(paymentStatus)}`}>
                    {getStatusLabel(paymentStatus)}
                  </div>
                </div>
                <div className="portal-status-item">
                  <div className="portal-status-label">Status Dokumen</div>
                  <div className={`portal-status-val ${getStatusClass(documentStatus)}`}>
                    {getStatusLabel(documentStatus)}
                  </div>
                </div>
              </div>
            </div>
          )}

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
              <span style={{ fontSize: "1.25rem", lineHeight: 1 }}>⚠️</span>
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
              <span style={{ fontSize: "1.35rem", lineHeight: 1 }}>🚫</span>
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
                <div style={{ fontSize: "0.8rem", color: "#7f1d1d", background: "rgba(254, 226, 226, 0.6)", padding: "0.5rem 0.75rem", borderRadius: 8, border: "1px solid #fecaca" }}>
                  ℹ️ Anda tetap dapat mengakses rincian tagihan invoice dan riwayat transaksi pembayaran Anda melalui tombol <strong>Lihat Invoice</strong> atau tab <strong>Pembayaran</strong> di bawah ini.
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
              <span style={{ fontSize: "1.35rem", lineHeight: 1 }}>⚠️</span>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 800, fontSize: "0.92rem", color: "#991b1b", marginBottom: 3 }}>
                  Perlu Perbaikan
                </div>
                <div style={{ fontSize: "0.85rem", color: "#b91c1c", lineHeight: 1.4 }}>
                  <strong>Catatan:</strong> {dashData?.catatan_verifikasi_manager || dashData?.pendaftaran?.catatan_verifikasi_manager || "-"}
                </div>
                <div style={{ fontSize: "0.78rem", color: "#ef4444", marginTop: 4 }}>
                  Silakan periksa dan perbaiki data dokumen atau pembayaran pada tab di bawah ini menggunakan tombol Ganti.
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
              <span style={{ fontSize: "1.25rem", lineHeight: 1 }}>⏳</span>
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

          {/* Banner Siap Berangkat */}
          {!loadingDash && pendaftaranStatus === "siap_berangkat" && (
            <div style={{
              margin: "0.75rem 1.75rem 0",
              padding: "0.875rem 1.125rem",
              background: "linear-gradient(135deg, #ecfdf5, #d1fae5)",
              border: "1.5px solid #34d399",
              borderRadius: 14,
              display: "flex", alignItems: "flex-start", gap: "0.75rem",
            }}>
              <span style={{ fontSize: "1.25rem", lineHeight: 1 }}>🎉</span>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 800, fontSize: "0.9rem", color: "#065f46", marginBottom: 2 }}>
                  Siap Berangkat!
                </div>
                <div style={{ fontSize: "0.82rem", color: "#047857" }}>
                  Pendaftaran Anda telah disetujui dan disahkan oleh Administration Manager. Silakan cek dokumen perjalanan Anda di tab Dokumen.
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
              <span style={{ fontSize: "1.5rem", lineHeight: 1 }}>🌟</span>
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
                    ⭐ Berikan Ulasan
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
                    📋 Ulasan Saya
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
              👤 Data Jamaah
            </button>
            <button
              className={`portal-tab ${activeTab === "pembayaran" ? "active" : ""}`}
              onClick={() => setActiveTab("pembayaran")}
            >
              💳 Pembayaran
            </button>
            <button
              className={`portal-tab ${activeTab === "dokumen" ? "active" : ""}`}
              onClick={() => setActiveTab("dokumen")}
            >
              📂 Dokumen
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
                          customer: {
                            ...prev.customer,
                            ...updatedCust,
                          },
                        }
                      : prev
                  );
                }}
              />
            ) : activeTab === "pembayaran" ? (
              <TabPembayaran
                token={token}
                harga={harga}
                paymentStatus={paymentStatus}
                documentStatus={documentStatus}
                onOpenInvoice={() => setShowInvoiceModal(true)}
                isBatal={pendaftaranStatus === "batal"}
              />
            ) : (
              <TabDokumen
                token={token}
                onRefreshDashboard={() => fetchDashboard(token)}
                isBatal={pendaftaranStatus === "batal"}
              />
            )}
          </div>
        </div>

        {/* Info waiting */}
        {!loadingDash && paymentStatus === "lunas" && documentStatus === "lengkap" && pendaftaranStatus !== "batal" && (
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
