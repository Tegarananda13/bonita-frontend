import { Fragment, useCallback, useEffect, useState, type FormEvent } from "react";
import { useSearchParams, useNavigate, useLocation, Link } from "react-router-dom";
import axios from "axios";
import "./Daftar.css";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8080";

// ── Types ────────────────────────────────────────────────────────────────────

interface PaketPublic {
  id: string;
  nama_paket: string;
  foto_paket: string;
  harga: number;
  tanggal_berangkat: string;
  durasi: number;
  sisa_kuota: number;
}

interface JamaahForm {
  nik: string;
  nama: string;
  tempat_lahir: string;
  tanggal_lahir: string;
  jenis_kelamin: string;
  no_hp: string;
  email: string;
  alamat_lengkap: string;
  provinsi: string;
  kabupaten_kota: string;
  kecamatan: string;
  kelurahan_desa: string;
  kode_pos: string;
  ambil_perlengkapan: boolean;
}

interface PendaftaranResult {
  nomor_pendaftaran: string;
  nama_customer: string;
}

interface SubmitResult {
  nomor_invoice: string;
  jumlah_jamaah: number;
  total_tagihan: number;
  paket: string;
  pendaftaran: PendaftaranResult[];
}

const EMPTY_JAMAAH: JamaahForm = {
  nik: "", nama: "", tempat_lahir: "", tanggal_lahir: "",
  jenis_kelamin: "", no_hp: "", email: "",
  alamat_lengkap: "", provinsi: "", kabupaten_kota: "",
  kecamatan: "", kelurahan_desa: "", kode_pos: "",
  ambil_perlengkapan: false,
};

const MIN_DP_PER_ORANG = 5_000_000;
const HARGA_PERLENGKAPAN = 1_450_000;
const FALLBACK = "https://images.unsplash.com/photo-1564769625905-50e93615e769?w=400&q=70";
const fmtRupiah = (n: number) => "Rp " + n.toLocaleString("id-ID");
const fmtDate = (d: string) => {
  if (!d) return "-";
  const date = new Date(d);
  if (isNaN(date.getTime())) return "-";
  return date.toLocaleDateString("id-ID", {
    weekday: "long", day: "2-digit", month: "long", year: "numeric",
  });
};

const getKuotaClass = (sisa: number) =>
  sisa <= 0 ? "kuota-full" : sisa <= 5 ? "kuota-low" : "kuota-ok";

// ── ErrorBox ─────────────────────────────────────────────────────────────────
const ErrorBox = ({ msg }: { msg: string }) => (
  <div className="daftar-error">
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
      <circle cx="12" cy="12" r="10" />
      <line x1="12" y1="8" x2="12" y2="12" />
      <line x1="12" y1="16" x2="12.01" y2="16" />
    </svg>
    <span>{msg}</span>
  </div>
);

// ── StepBar ──────────────────────────────────────────────────────────────────
interface StepBarProps {
  isStep1Done: boolean;
  isStep2Done: boolean;
  isStep3Done: boolean;
  currentStep: 2 | 3;
}

const StepBar = ({ isStep1Done, isStep2Done, isStep3Done, currentStep }: StepBarProps) => {
  const stepsConfig = [
    {
      n: 1,
      title: "Pilih Paket",
      desc: "Paket Umrah Pilihan",
      isDone: isStep1Done,
      isActive: false,
    },
    {
      n: 2,
      title: "Data Jamaah",
      desc: "Isi Biodata Lengkap",
      isDone: isStep2Done,
      isActive: currentStep === 2,
    },
    {
      n: 3,
      title: "Konfirmasi",
      desc: "Review & Pendaftaran",
      isDone: isStep3Done,
      isActive: currentStep === 3 && !isStep3Done,
    },
  ];

  return (
    <div className="daftar-steps-wrapper">
      <div className="daftar-steps">
        {stepsConfig.map((s, i) => {
          let stepClass = "daftar-step";
          if (s.isDone && s.isActive) {
            stepClass += " done active";
          } else if (s.isDone) {
            stepClass += " done";
          } else if (s.isActive) {
            stepClass += " active";
          }

          const isDividerDone =
            i === 0 ? isStep1Done :
            i === 1 ? isStep2Done : false;

          return (
            <Fragment key={s.n}>
              <div className={stepClass}>
                <div className="step-num">
                  {s.isDone ? (
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  ) : (
                    s.n
                  )}
                </div>
                <div className="step-text-wrap">
                  <span className="step-title">{s.title}</span>
                  <span className="step-desc">{s.desc}</span>
                </div>
              </div>
              {i < 2 && (
                <div className={`step-divider ${isDividerDone ? "done" : ""}`}>
                  <div className="step-divider-fill" />
                </div>
              )}
            </Fragment>
          );
        })}
      </div>
    </div>
  );
};

// ── RingkasanTagihan ─────────────────────────────────────────────────────────
interface RingkasanTagihanProps {
  selectedPaket: PaketPublic | null;
  jamaahCount: number;
  jumlahPerlengkapan: number;
  totalPerlengkapan: number;
  totalTagihan: number;
  dpMinimum: number;
  compact?: boolean;
}

const RingkasanTagihan = ({
  selectedPaket,
  jamaahCount,
  jumlahPerlengkapan,
  totalPerlengkapan,
  totalTagihan,
  dpMinimum,
  compact = false,
}: RingkasanTagihanProps) => (
  <div className={`ringkasan-tagihan ${compact ? "compact" : ""}`}>
    <div className="ringkasan-header">
      <div className="ringkasan-icon">💳</div>
      <div>
        <div className="ringkasan-title">Ringkasan Biaya</div>
        <div className="ringkasan-subtitle">Estimasi total pendaftaran</div>
      </div>
    </div>

    <div className="ringkasan-body">
      <div className="ringkasan-row">
        <span className="ringkasan-label">Paket</span>
        <span className="ringkasan-val font-semibold">{selectedPaket?.nama_paket || "-"}</span>
      </div>
      <div className="ringkasan-row">
        <span className="ringkasan-label">Harga per Jamaah</span>
        <span className="ringkasan-val">{selectedPaket ? fmtRupiah(selectedPaket.harga) : "-"}</span>
      </div>
      <div className="ringkasan-row">
        <span className="ringkasan-label">Jumlah Jamaah</span>
        <span className="ringkasan-val ringkasan-count">{jamaahCount} Orang</span>
      </div>
      <div className="ringkasan-row">
        <span className="ringkasan-label">Subtotal Paket</span>
        <span className="ringkasan-val font-bold">
          {selectedPaket ? fmtRupiah(selectedPaket.harga * jamaahCount) : "-"}
        </span>
      </div>

      {jumlahPerlengkapan > 0 && (
        <div className="ringkasan-addon-box">
          <div className="ringkasan-row">
            <span className="ringkasan-label">
              🧳 Perlengkapan ({jumlahPerlengkapan} orang)
            </span>
            <span className="ringkasan-val font-bold text-emerald">
              {fmtRupiah(totalPerlengkapan)}
            </span>
          </div>
          <div className="ringkasan-addon-detail">
            Koper 22" & 24", Ihram/Mukena, Tas, Buku Doa
          </div>
        </div>
      )}

      <div className="ringkasan-divider" />

      <div className="ringkasan-row ringkasan-total">
        <div>
          <span className="total-title">Total Tagihan</span>
          <span className="total-hint">Sudah termasuk seluruh jamaah</span>
        </div>
        <span className="ringkasan-val ringkasan-total-val">{fmtRupiah(totalTagihan)}</span>
      </div>

      <div className="ringkasan-dp-box">
        <div className="dp-label-row">
          <span className="dp-badge">Minimum DP</span>
          <span className="dp-amount">{fmtRupiah(dpMinimum)}</span>
        </div>
        <div className="dp-info">
          Rp 5.000.000 / jamaah untuk mengamankan kursi & kuota keberangkatan.
        </div>
      </div>
    </div>

    <div className="ringkasan-trust">
      <div className="trust-item">
        <span>🛡️</span>
        <span>Pembayaran Aman & Transparan</span>
      </div>
      <div className="trust-item">
        <span>✅</span>
        <span>Resmi Berizin Kemenag RI</span>
      </div>
    </div>
  </div>
);

// ── JamaahCard ───────────────────────────────────────────────────────────────
interface JamaahCardProps {
  idx: number;
  data: JamaahForm;
  onUpdate: (idx: number, field: keyof JamaahForm, value: string) => void;
  onRemove: (idx: number) => void;
  disabled?: boolean;
}

const JamaahCard = ({ idx, data, onUpdate, onRemove, disabled }: JamaahCardProps) => (
  <div className="jamaah-card" id={`jamaah-card-${idx}`}>
    <div className="jamaah-card-header">
      <div className="jamaah-card-title">
        <div className="jamaah-number">{idx + 1}</div>
        <div>
          <div className="jamaah-header-text">
            <span>Data Jamaah {idx + 1}</span>
            {idx === 0 && <span className="jamaah-utama-badge">Jamaah Utama / Pemohon</span>}
          </div>
          <div className="jamaah-sub">
            {idx === 0 ? "Kontak utama untuk informasi dan konfirmasi pendaftaran" : "Data jamaah tambahan"}
          </div>
        </div>
      </div>
      {idx > 0 && (
        <button
          type="button"
          className="jamaah-remove-btn"
          onClick={() => onRemove(idx)}
          title="Hapus jamaah ini"
          disabled={disabled}
        >
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
            <line x1="18" y1="6" x2="6" y2="18" />
            <line x1="6" y1="6" x2="18" y2="18" />
          </svg>
          Hapus
        </button>
      )}
    </div>

    <div className="jamaah-card-body">
      {/* ── Group 1: Identitas Pribadi ── */}
      <div className="daftar-form-section">
        <div className="daftar-section-header">
          <span className="section-icon">🪪</span>
          <span>Identitas Pribadi</span>
        </div>
        <div className="daftar-form-grid">
          <div className="daftar-form-field">
            <label className="daftar-label" htmlFor={`nik-${idx}`}>
              NIK (Nomor Induk Kependudukan) <span className="req">*</span>
            </label>
            <input
              id={`nik-${idx}`}
              className="daftar-input font-mono"
              type="text"
              inputMode="numeric"
              maxLength={16}
              placeholder="16 digit angka sesuai KTP"
              value={data.nik}
              onChange={e => onUpdate(idx, "nik", e.target.value.replace(/\D/g, ""))}
              disabled={disabled}
            />
            <span className="field-hint">Digunakan sebagai identitas utama jamaah</span>
          </div>

          <div className="daftar-form-field">
            <label className="daftar-label" htmlFor={`nama-${idx}`}>
              Nama Lengkap <span className="req">*</span>
            </label>
            <input
              id={`nama-${idx}`}
              className="daftar-input"
              type="text"
              placeholder="Sesuai KTP / Paspor (tanpa singkatan)"
              value={data.nama}
              onChange={e => onUpdate(idx, "nama", e.target.value)}
              disabled={disabled}
            />
          </div>

          <div className="daftar-form-field">
            <label className="daftar-label" htmlFor={`tempat-${idx}`}>
              Tempat Lahir <span className="req">*</span>
            </label>
            <input
              id={`tempat-${idx}`}
              className="daftar-input"
              type="text"
              placeholder="Contoh: Bukittinggi"
              value={data.tempat_lahir}
              onChange={e => onUpdate(idx, "tempat_lahir", e.target.value)}
              disabled={disabled}
            />
          </div>

          <div className="daftar-form-field">
            <label className="daftar-label" htmlFor={`tgl-${idx}`}>
              Tanggal Lahir <span className="req">*</span>
            </label>
            <input
              id={`tgl-${idx}`}
              className="daftar-input"
              type="date"
              max={new Date().toISOString().split("T")[0]}
              value={data.tanggal_lahir}
              onChange={e => onUpdate(idx, "tanggal_lahir", e.target.value)}
              disabled={disabled}
            />
          </div>

          <div className="daftar-form-field">
            <label className="daftar-label" htmlFor={`jk-${idx}`}>
              Jenis Kelamin <span className="req">*</span>
            </label>
            <select
              id={`jk-${idx}`}
              className="daftar-input"
              value={data.jenis_kelamin}
              onChange={e => onUpdate(idx, "jenis_kelamin", e.target.value)}
              disabled={disabled}
            >
              <option value="">-- Pilih Jenis Kelamin --</option>
              <option value="Laki-laki">Laki-laki</option>
              <option value="Perempuan">Perempuan</option>
            </select>
          </div>
        </div>
      </div>

      {/* ── Group 2: Kontak & Komunikasi ── */}
      <div className="daftar-form-section">
        <div className="daftar-section-header">
          <span className="section-icon">📱</span>
          <span>Kontak & Notifikasi</span>
        </div>
        <div className="daftar-form-grid">
          <div className="daftar-form-field">
            <label className="daftar-label" htmlFor={`hp-${idx}`}>
              Nomor WhatsApp / HP <span className="req">*</span>
            </label>
            <input
              id={`hp-${idx}`}
              className="daftar-input"
              type="tel"
              placeholder="08xxxxxxxxxx"
              value={data.no_hp}
              onChange={e => onUpdate(idx, "no_hp", e.target.value)}
              disabled={disabled}
            />
            <span className="field-hint">Aktif WhatsApp untuk koordinasi keberangkatan</span>
          </div>

          <div className="daftar-form-field">
            <label className="daftar-label" htmlFor={`email-${idx}`}>
              Alamat Email <span className="req">*</span>
            </label>
            <input
              id={`email-${idx}`}
              className="daftar-input"
              type="email"
              placeholder="nama@email.com"
              value={data.email}
              onChange={e => onUpdate(idx, "email", e.target.value)}
              disabled={disabled}
            />
            <span className="field-hint">Digunakan untuk kirim OTP & invoice resmi</span>
          </div>
        </div>
      </div>

      {/* ── Group 3: Alamat Domisili ── */}
      <div className="daftar-form-section">
        <div className="daftar-section-header">
          <span className="section-icon">📍</span>
          <span>Alamat Domisili</span>
        </div>
        <div className="daftar-form-grid">
          <div className="daftar-form-field full">
            <label className="daftar-label" htmlFor={`alamat-${idx}`}>
              Alamat Lengkap (Jalan, RT/RW, No. Rumah) <span className="req">*</span>
            </label>
            <input
              id={`alamat-${idx}`}
              className="daftar-input"
              type="text"
              placeholder="Contoh: Jl. Veteran No. 12, RT 02 / RW 03"
              value={data.alamat_lengkap}
              onChange={e => onUpdate(idx, "alamat_lengkap", e.target.value)}
              disabled={disabled}
            />
          </div>

          <div className="daftar-form-field">
            <label className="daftar-label" htmlFor={`prov-${idx}`}>
              Provinsi <span className="req">*</span>
            </label>
            <input
              id={`prov-${idx}`}
              className="daftar-input"
              type="text"
              placeholder="Contoh: Sumatera Barat"
              value={data.provinsi}
              onChange={e => onUpdate(idx, "provinsi", e.target.value)}
              disabled={disabled}
            />
          </div>

          <div className="daftar-form-field">
            <label className="daftar-label" htmlFor={`kabkota-${idx}`}>
              Kabupaten / Kota <span className="req">*</span>
            </label>
            <input
              id={`kabkota-${idx}`}
              className="daftar-input"
              type="text"
              placeholder="Contoh: Bukittinggi"
              value={data.kabupaten_kota}
              onChange={e => onUpdate(idx, "kabupaten_kota", e.target.value)}
              disabled={disabled}
            />
          </div>

          <div className="daftar-form-field">
            <label className="daftar-label" htmlFor={`kec-${idx}`}>
              Kecamatan <span className="req">*</span>
            </label>
            <input
              id={`kec-${idx}`}
              className="daftar-input"
              type="text"
              placeholder="Contoh: Guguk Panjang"
              value={data.kecamatan}
              onChange={e => onUpdate(idx, "kecamatan", e.target.value)}
              disabled={disabled}
            />
          </div>

          <div className="daftar-form-field">
            <label className="daftar-label" htmlFor={`kel-${idx}`}>
              Kelurahan / Desa <span className="req">*</span>
            </label>
            <input
              id={`kel-${idx}`}
              className="daftar-input"
              type="text"
              placeholder="Contoh: Tarok Dipo"
              value={data.kelurahan_desa}
              onChange={e => onUpdate(idx, "kelurahan_desa", e.target.value)}
              disabled={disabled}
            />
          </div>

          <div className="daftar-form-field">
            <label className="daftar-label" htmlFor={`kodepos-${idx}`}>
              Kode Pos <span className="req">*</span>
            </label>
            <input
              id={`kodepos-${idx}`}
              className="daftar-input font-mono"
              type="text"
              inputMode="numeric"
              maxLength={5}
              placeholder="Contoh: 26136"
              value={data.kode_pos}
              onChange={e => onUpdate(idx, "kode_pos", e.target.value.replace(/\D/g, ""))}
              disabled={disabled}
            />
          </div>
        </div>
      </div>

      {/* ── Group 4: Perlengkapan Tambahan ── */}
      <div className="daftar-form-section">
        <div className="daftar-section-header">
          <span className="section-icon">🧳</span>
          <span>Perlengkapan Umrah Tambahan</span>
        </div>
        <div className="jamaah-perlengkapan">
          <label className={`jamaah-perlengkapan-checkbox ${data.ambil_perlengkapan ? "checked" : ""}`}>
            <input
              type="checkbox"
              checked={data.ambil_perlengkapan}
              onChange={e => onUpdate(idx, "ambil_perlengkapan", e.target.checked ? "true" : "")}
              disabled={disabled}
            />
            <span className="jamaah-perlengkapan-checkmark">
              {data.ambil_perlengkapan ? "✓" : ""}
            </span>
            <div className="jamaah-perlengkapan-text-wrap">
              <span className="jamaah-perlengkapan-text">
                Ambil Paket Perlengkapan Umrah Lengkap
              </span>
              <span className="jamaah-perlengkapan-price">
                +{fmtRupiah(HARGA_PERLENGKAPAN)} / jamaah
              </span>
            </div>
          </label>
          {data.ambil_perlengkapan && (
            <div className="jamaah-perlengkapan-detail">
              <span className="detail-icon">📦</span>
              <span><strong>Paket Termasuk:</strong> Koper 22" • Koper 24" • Kain Ihram (Pria) / Mukena (Wanita) • Sabuk Ihram • Buku Doa & Dzikir • Tas Selempang / Pinggang</span>
            </div>
          )}
        </div>
      </div>
    </div>
  </div>
);

// ── Component ────────────────────────────────────────────────────────────────

const Daftar = () => {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const location = useLocation();
  const preselectedId = searchParams.get("paket");

  // Alur pendaftaran: Tahap 2 (Data Jamaah) -> Tahap 3 (Konfirmasi/Review)
  const [step, setStep] = useState<2 | 3>(2);
  const [loadingPaket, setLoadingPaket] = useState(true);
  const [selectedPaket, setSelectedPaket] = useState<PaketPublic | null>(
    location.state?.paket || null
  );
  const [jamaahList, setJamaahList] = useState<JamaahForm[]>([{ ...EMPTY_JAMAAH }]);
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<SubmitResult | null>(null);

  useEffect(() => {
    const targetId = preselectedId || location.state?.paket?.id;
    if (!targetId) {
      navigate("/paket", { replace: true });
      return;
    }

    let isMounted = true;
    const load = async () => {
      try {
        const res = await axios.get(`${API_BASE_URL}/paket`);
        if (!isMounted) return;
        const list: PaketPublic[] = res.data?.paket ?? [];
        const found = list.find((p) => p.id === targetId);

        if (found && found.sisa_kuota > 0) {
          setSelectedPaket(found);
        } else if (location.state?.paket && location.state.paket.sisa_kuota > 0) {
          setSelectedPaket(location.state.paket);
        } else {
          navigate("/paket", { replace: true });
        }
      } catch {
        if (!isMounted) return;
        if (!location.state?.paket) {
          navigate("/paket", { replace: true });
        }
      } finally {
        if (isMounted) {
          setLoadingPaket(false);
        }
      }
    };

    load();
    return () => {
      isMounted = false;
    };
  }, [preselectedId, location.state, navigate]);

  const updateJamaah = useCallback((idx: number, field: keyof JamaahForm, value: string) => {
    setJamaahList(prev => {
      const next = [...prev];
      if (field === "ambil_perlengkapan") {
        next[idx] = { ...next[idx], ambil_perlengkapan: value === "true" };
      } else {
        next[idx] = { ...next[idx], [field]: value };
      }
      return next;
    });
  }, []);

  const removeJamaah = useCallback((idx: number) => {
    if (idx === 0) return;
    setJamaahList(prev => prev.filter((_, i) => i !== idx));
  }, []);

  const addJamaah = () => {
    if (selectedPaket && jamaahList.length >= selectedPaket.sisa_kuota) {
      setError(`Tidak dapat menambah jamaah — sisa kuota paket hanya ${selectedPaket.sisa_kuota} kursi.`);
      return;
    }
    setJamaahList(prev => [...prev, { ...EMPTY_JAMAAH }]);
    setError("");
  };

  const jumlahPerlengkapan = jamaahList.filter(j => j.ambil_perlengkapan).length;
  const totalPerlengkapan = jumlahPerlengkapan * HARGA_PERLENGKAPAN;
  const totalTagihan = selectedPaket ? selectedPaket.harga * jamaahList.length + totalPerlengkapan : 0;
  const dpMinimum = MIN_DP_PER_ORANG * jamaahList.length;

  const validateJamaah = (j: JamaahForm, idx: number): string => {
    const n = idx + 1;
    if (!j.nik.trim() || !/^\d{16}$/.test(j.nik.trim())) return `Jamaah ${n}: NIK harus 16 digit angka.`;
    if (!j.nama.trim()) return `Jamaah ${n}: Nama lengkap wajib diisi.`;
    if (!j.tempat_lahir.trim()) return `Jamaah ${n}: Tempat lahir wajib diisi.`;
    if (!j.tanggal_lahir) return `Jamaah ${n}: Tanggal lahir wajib diisi.`;
    if (new Date(j.tanggal_lahir) > new Date()) return `Jamaah ${n}: Tanggal lahir tidak valid.`;
    if (!j.jenis_kelamin) return `Jamaah ${n}: Jenis kelamin wajib dipilih.`;
    if (!j.no_hp.trim()) return `Jamaah ${n}: Nomor HP/WhatsApp wajib diisi.`;
    if (!j.email.trim() || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(j.email)) return `Jamaah ${n}: Format email tidak valid.`;
    if (!j.alamat_lengkap.trim()) return `Jamaah ${n}: Alamat lengkap wajib diisi.`;
    if (!j.provinsi.trim()) return `Jamaah ${n}: Provinsi wajib diisi.`;
    if (!j.kabupaten_kota.trim()) return `Jamaah ${n}: Kabupaten/Kota wajib diisi.`;
    if (!j.kecamatan.trim()) return `Jamaah ${n}: Kecamatan wajib diisi.`;
    if (!j.kelurahan_desa.trim()) return `Jamaah ${n}: Kelurahan/Desa wajib diisi.`;
    if (!j.kode_pos.trim() || !/^\d{5}$/.test(j.kode_pos.trim())) return `Jamaah ${n}: Kode Pos harus 5 digit angka.`;
    return "";
  };

  const isDataJamaahValid =
    jamaahList.length > 0 &&
    new Set(jamaahList.map(j => j.nik.trim()).filter(Boolean)).size === jamaahList.length &&
    jamaahList.every((j, i) => validateJamaah(j, i) === "");

  const goToStep3 = () => {
    const niks = jamaahList.map(j => j.nik.trim()).filter(Boolean);
    if (new Set(niks).size !== niks.length) {
      setError("Terdapat NIK yang sama pada lebih dari satu jamaah. NIK harus unik.");
      window.scrollTo({ top: 200, behavior: "smooth" });
      return;
    }
    for (let i = 0; i < jamaahList.length; i++) {
      const err = validateJamaah(jamaahList[i], i);
      if (err) {
        setError(err);
        window.scrollTo({ top: 200, behavior: "smooth" });
        return;
      }
    }
    setError("");
    setStep(3);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError("");
    try {
      setSubmitting(true);
      const res = await axios.post(`${API_BASE_URL}/pendaftaran`, {
        paket_id: selectedPaket!.id,
        jamaah: jamaahList.map(j => ({
          nik: j.nik.trim(),
          nama: j.nama.trim(),
          tempat_lahir: j.tempat_lahir.trim(),
          tanggal_lahir: j.tanggal_lahir,
          jenis_kelamin: j.jenis_kelamin,
          no_hp: j.no_hp.trim(),
          email: j.email.trim(),
          alamat_lengkap: j.alamat_lengkap.trim(),
          provinsi: j.provinsi.trim(),
          kabupaten_kota: j.kabupaten_kota.trim(),
          kecamatan: j.kecamatan.trim(),
          kelurahan_desa: j.kelurahan_desa.trim(),
          kode_pos: j.kode_pos.trim(),
          ambil_perlengkapan: j.ambil_perlengkapan,
        })),
      });
      setResult(res.data as SubmitResult);
      setStep(3);
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err: unknown) {
      setError(axios.isAxiosError(err) ? (err.response?.data?.error ?? "Pendaftaran gagal.") : "Terjadi kesalahan.");
    } finally {
      setSubmitting(false);
    }
  };

  // ── Loading state ──────────────────────────────────────────────────────────
  if (loadingPaket && !selectedPaket) {
    return (
      <div className="daftar-page">
        <div className="daftar-hero">
          <div className="daftar-hero-container">
            <div className="daftar-hero-badge">
              <span /> Pendaftaran Online
            </div>
            <h1>Daftar <span>Umrah</span></h1>
            <p>Memuat rincian paket umrah pilihan Anda...</p>
          </div>
        </div>
        <div className="daftar-container">
          <div className="daftar-loading-card">
            <div className="daftar-spinner" />
            <div>Menyiapkan formulir pendaftaran resmi Bonita Umrah...</div>
          </div>
        </div>
      </div>
    );
  }

  // ── Fallback jika paket tidak ditemukan ────────────────────────────────────
  if (!selectedPaket) {
    return (
      <div className="daftar-page">
        <div className="daftar-hero">
          <div className="daftar-hero-container">
            <div className="daftar-hero-badge">
              <span /> Pendaftaran Online
            </div>
            <h1>Daftar <span>Umrah</span></h1>
            <p>Silakan tentukan paket umrah keberangkatan Anda terlebih dahulu.</p>
          </div>
        </div>
        <div className="daftar-container">
          <div className="daftar-card" style={{ padding: "3.5rem 2rem", textAlign: "center" }}>
            <div style={{ fontSize: "2.5rem", marginBottom: "1rem" }}>🕋</div>
            <h3 style={{ fontSize: "1.2rem", fontWeight: 700, color: "#0f172a", marginBottom: "0.5rem" }}>
              Belum Memilih Paket Umrah
            </h3>
            <p style={{ color: "#64748b", marginBottom: "1.5rem", maxWidth: 460, margin: "0 auto 1.5rem" }}>
              Pilihlah salah satu paket umrah terbaik kami untuk memulai proses pendaftaran secara online.
            </p>
            <Link to="/paket" className="btn-primary" style={{ display: "inline-flex" }}>
              Lihat Pilihan Paket Umrah →
            </Link>
          </div>
        </div>
      </div>
    );
  }

  // ── Step 2: Data Jamaah ─────────────────────────────────────────────────────
  if (step === 2) {
    return (
      <div className="daftar-page">
        {/* Hero Section */}
        <div className="daftar-hero">
          <div className="daftar-hero-container">
            <div className="daftar-hero-badge">
              <span /> Langkah 2 dari 3
            </div>
            <h1>Formulir <span>Data Jamaah</span></h1>
            <p>
              Lengkapi biodata jamaah yang akan diberangkatkan pada paket <strong>{selectedPaket.nama_paket}</strong>.
            </p>
          </div>
        </div>

        <div className="daftar-container">
          {/* Stepper Bar */}
          <StepBar
            isStep1Done={!!selectedPaket}
            isStep2Done={isDataJamaahValid}
            isStep3Done={!!result}
            currentStep={2}
          />

          {/* Main 2-Column Responsive Layout */}
          <div className="daftar-layout-grid">
            {/* Left Column: Jamaah Forms */}
            <div className="daftar-main-col">
              {/* Selected Package Banner on Mobile / Tablet */}
              <div className="daftar-selected-paket-banner">
                <div className="daftar-selected-paket-content">
                  {selectedPaket.foto_paket ? (
                    <img
                      src={selectedPaket.foto_paket}
                      alt={selectedPaket.nama_paket}
                      className="daftar-selected-paket-img"
                      onError={e => { (e.target as HTMLImageElement).src = FALLBACK; }}
                    />
                  ) : (
                    <div className="daftar-selected-paket-placeholder">🕌</div>
                  )}
                  <div className="daftar-selected-paket-info">
                    <div className="daftar-selected-paket-badge">Paket Terpilih</div>
                    <h3 className="daftar-selected-paket-title">{selectedPaket.nama_paket}</h3>
                    <div className="daftar-selected-paket-meta">
                      <span>📅 {fmtDate(selectedPaket.tanggal_berangkat)}</span>
                      <span>⏱ {selectedPaket.durasi} Hari</span>
                      <span className="daftar-selected-paket-harga">
                        {fmtRupiah(selectedPaket.harga)}
                        <span className="per-orang">/orang</span>
                      </span>
                      <span className={`paket-selector-kuota ${getKuotaClass(selectedPaket.sisa_kuota)}`}>
                        {selectedPaket.sisa_kuota <= 5
                          ? `Sisa ${selectedPaket.sisa_kuota} kursi!`
                          : `${selectedPaket.sisa_kuota} kursi tersedia`}
                      </span>
                    </div>
                  </div>
                </div>
                <Link to="/paket" className="daftar-change-paket-btn" title="Ganti pilihan paket umrah">
                  🔄 Ganti Paket
                </Link>
              </div>

              {error && <ErrorBox msg={error} />}

              {/* Jamaah Cards List */}
              {jamaahList.map((data, idx) => (
                <JamaahCard
                  key={idx}
                  idx={idx}
                  data={data}
                  onUpdate={updateJamaah}
                  onRemove={removeJamaah}
                />
              ))}

              {/* Tambah Jamaah Button */}
              <button
                type="button"
                className="btn-tambah-jamaah"
                onClick={addJamaah}
                disabled={jamaahList.length >= selectedPaket.sisa_kuota}
              >
                <span className="btn-tambah-icon">+</span>
                <span>
                  Tambah Jamaah
                  {selectedPaket.sisa_kuota > 0 && (
                    <span className="btn-tambah-quota">
                      (Sisa kuota: {selectedPaket.sisa_kuota - jamaahList.length} orang lagi)
                    </span>
                  )}
                </span>
              </button>

              {/* Bottom Nav Row for Mobile */}
              <div className="daftar-nav-row mobile-only">
                <Link to="/paket" className="btn-back">
                  ← Ganti Paket
                </Link>
                <button className="btn-next" onClick={goToStep3}>
                  Review Pendaftaran →
                </button>
              </div>
            </div>

            {/* Right Column: Sticky Summary & Action */}
            <div className="daftar-side-col">
              <div className="daftar-sticky-box">
                <RingkasanTagihan
                  selectedPaket={selectedPaket}
                  jamaahCount={jamaahList.length}
                  jumlahPerlengkapan={jumlahPerlengkapan}
                  totalPerlengkapan={totalPerlengkapan}
                  totalTagihan={totalTagihan}
                  dpMinimum={dpMinimum}
                />

                <div className="daftar-side-actions">
                  <button className="btn-next full-width" onClick={goToStep3}>
                    <span>Lanjut ke Review</span>
                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                      <line x1="5" y1="12" x2="19" y2="12" />
                      <polyline points="12 5 19 12 12 19" />
                    </svg>
                  </button>
                  <Link to="/paket" className="btn-back full-width">
                    ← Ganti Pilihan Paket
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── Step 3: Hasil Sukses Pendaftaran ─────────────────────────────────────────
  if (result) {
    return (
      <div className="daftar-page">
        <div className="daftar-hero">
          <div className="daftar-hero-container">
            <div className="daftar-hero-badge success-badge">
              <span>✓</span> Pendaftaran Selesai
            </div>
            <h1>Alhamdulillah, <span>Pendaftaran Diterima!</span></h1>
            <p>Invoice tagihan dan kode pendaftaran jamaah telah berhasil diterbitkan.</p>
          </div>
        </div>

        <div className="daftar-container narrow">
          <StepBar
            isStep1Done={!!selectedPaket}
            isStep2Done={true}
            isStep3Done={true}
            currentStep={3}
          />

          <div className="daftar-success-card">
            <div className="success-icon-wrap">🎉</div>
            <h2 className="success-heading">Pendaftaran Berhasil Dibuat</h2>
            <p className="success-sub">
              Terima kasih telah mempercayakan perjalanan ibadah Anda kepada Bonita Umrah. Pendaftaran untuk paket{" "}
              <strong>{result.paket}</strong> telah kami terima.
              {result.jumlah_jamaah > 1 && ` Sebanyak ${result.jumlah_jamaah} jamaah berhasil didaftarkan dalam satu tagihan.`}
            </p>

            <div className="nomor-pendaftaran-box">
              <div className="nomor-pendaftaran-label">Nomor Invoice Tagihan</div>
              <div className="nomor-pendaftaran-value">{result.nomor_invoice}</div>
              <div className="nomor-pendaftaran-copy">
                Total Tagihan: <strong>{fmtRupiah(result.total_tagihan)}</strong> (Termasuk DP Minimum {fmtRupiah(dpMinimum)})
              </div>
            </div>

            <div className="jamaah-hasil-list">
              <div className="jamaah-hasil-title">📋 Nomor Pendaftaran Per Jamaah</div>
              <div className="jamaah-hasil-note">
                Simpan nomor pendaftaran masing-masing jamaah untuk login ke Portal Jamaah.
              </div>
              {result.pendaftaran.map((p, i) => (
                <div key={i} className="jamaah-hasil-item">
                  <div className="jamaah-hasil-info">
                    <span className="jamaah-hasil-badge">Jamaah {i + 1}</span>
                    <span className="jamaah-hasil-nama">{p.nama_customer}</span>
                  </div>
                  <div className="jamaah-hasil-action">
                    <span className="jamaah-hasil-nomor">{p.nomor_pendaftaran}</span>
                  </div>
                </div>
              ))}
            </div>

            <div className="daftar-next-step-box">
              <div className="next-step-header">
                <span>📋</span>
                <strong>Langkah Selanjutnya untuk Jamaah:</strong>
              </div>
              <ol className="next-step-list">
                <li>Buka <strong>Portal Jamaah</strong> menggunakan nomor pendaftaran masing-masing.</li>
                <li>Kode OTP 6-digit akan dikirim otomatis ke alamat email jamaah yang didaftarkan.</li>
                <li>Unggah bukti pembayaran DP (minimal <strong>{fmtRupiah(dpMinimum)}</strong>) untuk mengamankan kursi Anda.</li>
                <li>Unggah dokumen perjalanan yang diperlukan pada tab Dokumen di Portal Jamaah.</li>
              </ol>
            </div>

            <div className="daftar-success-actions">
              <Link
                to={`/portal?nomor=${encodeURIComponent(result.pendaftaran[0].nomor_pendaftaran)}`}
                className="btn-primary btn-portal-cta"
              >
                <span>Masuk ke Portal Jamaah</span>
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
                  <line x1="5" y1="12" x2="19" y2="12" />
                  <polyline points="12 5 19 12 12 19" />
                </svg>
              </Link>
              <Link to="/" className="btn-ghost">
                🏠 Kembali ke Beranda
              </Link>
            </div>
          </div>
        </div>
      </div>
    );
  }

  // ── Step 3: Review / Konfirmasi Pendaftaran ─────────────────────────────────
  return (
    <div className="daftar-page">
      <div className="daftar-hero">
        <div className="daftar-hero-container">
          <div className="daftar-hero-badge">
            <span /> Langkah 3 dari 3
          </div>
          <h1>Konfirmasi & <span>Review Pendaftaran</span></h1>
          <p>Periksa kembali kelengkapan seluruh data jamaah sebelum menyelesaikan pendaftaran.</p>
        </div>
      </div>

      <div className="daftar-container">
        <StepBar
          isStep1Done={!!selectedPaket}
          isStep2Done={true}
          isStep3Done={false}
          currentStep={3}
        />

        <form onSubmit={handleSubmit} noValidate>
          <div className="daftar-layout-grid">
            {/* Left Column: Review Data */}
            <div className="daftar-main-col">
              {error && <ErrorBox msg={error} />}

              {/* Review Paket */}
              <div className="review-card">
                <div className="review-card-header">
                  <div className="review-card-title">
                    <span>🕋</span>
                    <span>Paket Umrah yang Dipilih</span>
                  </div>
                  <Link to="/paket" className="review-edit-link">Ganti Paket</Link>
                </div>
                <div className="review-paket-card">
                  {selectedPaket?.foto_paket ? (
                    <img
                      src={selectedPaket.foto_paket}
                      alt={selectedPaket.nama_paket}
                      className="review-paket-img"
                      onError={e => { (e.target as HTMLImageElement).src = FALLBACK; }}
                    />
                  ) : (
                    <div className="review-paket-img placeholder">🕌</div>
                  )}
                  <div className="review-paket-info">
                    <h4>{selectedPaket?.nama_paket}</h4>
                    <div className="review-paket-details">
                      <span className="review-paket-detail-item">📅 {selectedPaket ? fmtDate(selectedPaket.tanggal_berangkat) : ""}</span>
                      <span className="review-paket-detail-item">⏱ {selectedPaket?.durasi} Hari</span>
                      <span className="review-paket-price">{selectedPaket ? fmtRupiah(selectedPaket.harga) : ""}/orang</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Review Data Per Jamaah */}
              {jamaahList.map((j, i) => (
                <div key={i} className="review-card">
                  <div className="review-card-header">
                    <div className="review-card-title">
                      <span className="jamaah-number sm">{i + 1}</span>
                      <span>Data Jamaah {i + 1} {i === 0 ? "(Pemohon Utama)" : ""}</span>
                    </div>
                    <button
                      type="button"
                      className="review-edit-link"
                      onClick={() => { setStep(2); setError(""); }}
                    >
                      ✏️ Edit Data
                    </button>
                  </div>

                  <div className="review-data-grid">
                    {[
                      { label: "Nama Lengkap", value: j.nama },
                      { label: "NIK (KTP)", value: j.nik, mono: true },
                      { label: "Tempat, Tanggal Lahir", value: `${j.tempat_lahir}, ${fmtDate(j.tanggal_lahir)}` },
                      { label: "Jenis Kelamin", value: j.jenis_kelamin },
                      { label: "Nomor WhatsApp / HP", value: j.no_hp },
                      { label: "Alamat Email", value: j.email },
                      { label: "Alamat Domisili", value: j.alamat_lengkap, full: true },
                      { label: "Kelurahan / Desa", value: j.kelurahan_desa },
                      { label: "Kecamatan", value: j.kecamatan },
                      { label: "Kabupaten / Kota", value: j.kabupaten_kota },
                      { label: "Provinsi", value: j.provinsi },
                      { label: "Kode Pos", value: j.kode_pos, mono: true },
                    ].map(d => (
                      <div className={`review-data-item ${d.full ? "full" : ""}`} key={d.label}>
                        <div className="review-data-label">{d.label}</div>
                        <div className={`review-data-value ${d.mono ? "font-mono" : ""}`}>
                          {d.value || "-"}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Status Perlengkapan */}
                  <div className={`review-perlengkapan ${j.ambil_perlengkapan ? "active" : ""}`}>
                    <span className="review-perlengkapan-icon">
                      {j.ambil_perlengkapan ? "✓" : "—"}
                    </span>
                    <span className="review-perlengkapan-text">
                      {j.ambil_perlengkapan
                        ? <>Perlengkapan Tambahan — <strong>{fmtRupiah(HARGA_PERLENGKAPAN)}</strong> (Koper 22" & 24", Kain Ihram/Mukena, Tas, Buku Doa)</>
                        : <span className="text-muted">Tidak mengambil perlengkapan tambahan</span>
                      }
                    </span>
                  </div>
                </div>
              ))}

              {/* Disclaimer */}
              <div className="review-disclaimer">
                <span className="disclaimer-icon">⚠️</span>
                <div className="disclaimer-text">
                  <strong>Pernyataan Kebenaran Data:</strong> Dengan menekan tombol konfirmasi pendaftaran di bawah ini, Anda menyatakan bahwa seluruh data jamaah yang dimasukkan adalah benar sesuai dokumen resmi yang sah. Tim Bonita Umrah akan menerbitkan invoice resmi dan menghubungi Anda untuk koordinasi pembayaran serta pengurusan berkas perjalanan.
                </div>
              </div>

              {/* Bottom Nav on Mobile */}
              <div className="daftar-nav-row mobile-only">
                <button type="button" className="btn-back" onClick={() => { setStep(2); setError(""); }}>
                  ← Edit Data
                </button>
                <button type="submit" className="btn-submit" disabled={submitting}>
                  {submitting ? (
                    <>
                      <div className="daftar-spinner sm" />
                      Mendaftarkan...
                    </>
                  ) : (
                    <>✓ Konfirmasi Pendaftaran</>
                  )}
                </button>
              </div>
            </div>

            {/* Right Column: Sticky Summary & Final Submit */}
            <div className="daftar-side-col">
              <div className="daftar-sticky-box">
                <RingkasanTagihan
                  selectedPaket={selectedPaket}
                  jamaahCount={jamaahList.length}
                  jumlahPerlengkapan={jumlahPerlengkapan}
                  totalPerlengkapan={totalPerlengkapan}
                  totalTagihan={totalTagihan}
                  dpMinimum={dpMinimum}
                />

                <div className="daftar-side-actions">
                  <button type="submit" className="btn-submit full-width" disabled={submitting}>
                    {submitting ? (
                      <>
                        <div className="daftar-spinner sm" />
                        <span>Mendaftarkan Jamaah...</span>
                      </>
                    ) : (
                      <>
                        <span>✓ Konfirmasi Pendaftaran</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    className="btn-back full-width"
                    onClick={() => { setStep(2); setError(""); }}
                    disabled={submitting}
                  >
                    ← Kembali untuk Edit Data
                  </button>
                </div>
              </div>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

export default Daftar;
