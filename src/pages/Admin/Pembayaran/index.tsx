import { useEffect, useState, useCallback } from "react";
import {
  LuBuilding2,
  LuCheck,
  LuCircleCheck,
  LuCreditCard,
  LuEye,
  LuHourglass,
  LuPaperclip,
  LuRefreshCw,
  LuSearch,
  LuTrash2,
  LuTriangleAlert,
  LuUsers,
  LuX,
} from "react-icons/lu";
import axios from "axios";
import { useAuth } from "../../../context/AuthContext";
import { useToast } from "../../../context/ToastContext";
import { AdminPagination } from "../../../components/Pagination";
import "./AdminPembayaran.css";

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8080";

interface PembayaranItem {
  id: string;
  nomor_pendaftaran: string;
  nama_customer: string;
  jumlah: number;
  status: string;
  tanggal_pembayaran: string;
  bank_tujuan?: string;
  metode_label?: string;
}

interface DetailDataType {
  bukti?: string;
  jumlah?: number;
  paket?: string;
  nomorInvoice?: string;
  jamaah: { nama: string; nik: string }[];
  bank?: string;
}

const formatBankName = (bRaw?: string, mRaw?: string, mLabel?: string) => {
  const m = (mRaw || "transfer").toLowerCase();
  if (m === "tunai") return "Tunai (Kantor)";
  const b = (bRaw || "").toUpperCase();
  if (b === "MANDIRI") return "Bank Mandiri";
  if (b === "BSI") return "Bank BSI";
  if (b === "BCA") return "Bank BCA";
  if (b) return `Bank ${b}`;
  if (mLabel) return mLabel;
  return "-";
};

const fmtRupiah = (n: number) => "Rp " + n.toLocaleString("id-ID");
const fmtDate = (d: string) =>
  new Date(d).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric", hour: "2-digit", minute: "2-digit" });

const AdminPembayaran = () => {
  const { token } = useAuth();
  const { showToast } = useToast();
  const [list, setList] = useState<PembayaranItem[]>([]);
  const [totalPending, setTotalPending] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState<string | null>(null);
  const [detailModal, setDetailModal] = useState<string | null>(null);
  const [detailData, setDetailData] = useState<DetailDataType | null>(null);
  const [rejectMode, setRejectMode] = useState(false);
  const [alasan, setAlasan] = useState("");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);

  const closeModal = () => {
    setDetailModal(null);
    setDetailData(null);
    setRejectMode(false);
    setAlasan("");
  };

  const authH = useCallback(() => ({ Authorization: `Bearer ${token}` }), [token]);

  const fetchList = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.append("page", String(page));
      params.append("limit", "10");
      if (search.trim()) {
        params.append("search", search.trim());
      }
      const res = await axios.get(`${API_BASE_URL}/admin/pembayaran/pending?${params.toString()}`, {
        headers: authH(),
      });
      const items: PembayaranItem[] = res.data?.data ?? [];
      setList(items);
      setTotalPages(res.data?.meta?.total_pages ?? 1);
      setTotalItems(res.data?.meta?.total ?? items.length);
      const count = Number(res.data?.count_menunggu ?? res.data?.total ?? items.length);
      setTotalPending(count);
    } catch {
      setList([]);
      setTotalPages(1);
      setTotalItems(0);
      setTotalPending(0);
    } finally {
      setLoading(false);
    }
  }, [authH, page, search]);

  useEffect(() => { fetchList(); }, [fetchList]);

  const fetchDetail = async (id: string) => {
    setDetailModal(id);
    setDetailData(null);
    try {
      const res = await axios.get(`${API_BASE_URL}/admin/pembayaran/${id}`, {
        headers: authH(),
      });
      const p = res.data?.pembayaran;

      // Ambil daftar jamaah dari Invoice.Pendaftaran[]
      const pendaftaranArr: Record<string, unknown>[] = p?.Invoice?.Pendaftaran ?? [];
      const jamaahList = pendaftaranArr.map((pd) => ({
        nama: String((pd.Nama as string) ?? "-"),
        nik:  String((pd.NIK  as string) ?? "-"),
      }));

      // Nama paket dari Pendaftaran pertama
      const paket =
        (p?.Invoice?.NamaPaket as string) ||
        "-";

      const bankRaw = (p?.BankTujuan ?? p?.bank_tujuan ?? "") as string;
      const metodeRaw = (p?.MetodePembayaran ?? p?.metode_pembayaran ?? "") as string;
      const metodeLabel = (p?.MetodeLabel ?? p?.metode_label ?? "") as string;

      setDetailData({
        bukti:        p?.BuktiPembayaran ?? p?.bukti_pembayaran,
        jumlah:       p?.Jumlah ?? p?.jumlah,
        paket,
        nomorInvoice: p?.Invoice?.NomorInvoice ?? "-",
        jamaah:       jamaahList,
        bank:         formatBankName(bankRaw, metodeRaw, metodeLabel),
      });
    } catch {
      setDetailData({ jamaah: [] });
    }
  };

  const handleVerify = async (id: string, status: "diterima" | "ditolak") => {
    const reason = alasan.trim();
    if (status === "ditolak" && !reason) {
      showToast("error", "Alasan penolakan wajib diisi.");
      return;
    }
    try {
      setVerifying(id + status);
      await axios.put(`${API_BASE_URL}/admin/pembayaran/${id}/verifikasi`,
        status === "ditolak" ? { status, alasan: reason } : { status }, {
        headers: authH(),
      });
      closeModal();
      await fetchList();
      window.dispatchEvent(new CustomEvent("admin-badge-refresh"));
      if (status === "diterima") {
        showToast("success", "Pembayaran berhasil diverifikasi.");
      } else {
        showToast("success", "Pembayaran berhasil ditolak.");
      }
    } catch (err: unknown) {
      const errMsg = axios.isAxiosError(err) ? (err.response?.data?.error ?? null) : null;
      if (status === "diterima") {
        showToast("error", errMsg || "Pembayaran gagal diverifikasi.");
      } else {
        showToast("error", errMsg || "Pembayaran gagal ditolak.");
      }
    } finally {
      setVerifying(null);
    }
  };

  return (
    <div className="admin-verify-page">
      <div className="page-header">
        <div className="page-header-left">
          <h2>
            Verifikasi Pembayaran
            {totalPending > 0 && (
              <span className="verify-badge-header">{totalPending}</span>
            )}
          </h2>
          <p>Tinjau dan verifikasi bukti pembayaran dari jamaah.</p>
        </div>
        <div className="page-header-actions">
          <button className="btn-outline-sm" onClick={fetchList}>
            <LuRefreshCw size={14} className={loading ? "spin" : ""} />
            Refresh
          </button>
        </div>
      </div>

      {/* Stats */}
      {!loading && (
        <div className="verify-stats">
          <div className="verify-stat-card">
            <div className="verify-stat-icon verify-stat-amber">
              <LuHourglass size={20} strokeWidth={2} aria-hidden="true" />
            </div>
            <div>
              <div className="verify-stat-val">{totalPending}</div>
              <div className="verify-stat-label">Menunggu Verifikasi</div>
            </div>
          </div>
          <div className="verify-stat-card">
            <div className="verify-stat-icon verify-stat-green">
              <LuCreditCard size={20} strokeWidth={2} aria-hidden="true" />
            </div>
            <div>
              <div className="verify-stat-val">
                {fmtRupiah(list.reduce((s, p) => s + (p.jumlah ?? 0), 0))}
              </div>
              <div className="verify-stat-label">Total Pending</div>
            </div>
          </div>
        </div>
      )}

      {/* Search Toolbar */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", gap: "1rem", flexWrap: "wrap" }}>
        <div style={{ position: "relative", minWidth: 260, flex: "0 1 360px" }}>
          <LuSearch size={15} style={{ position: "absolute", left: "0.85rem", top: "50%", transform: "translateY(-50%)", color: "#94a3b8" }} />
          <input
            type="text"
            placeholder="Cari jamaah, nomor pendaftaran, invoice..."
            value={search}
            onChange={(e) => {
              setSearch(e.target.value);
              setPage(1);
            }}
            style={{
              width: "100%",
              padding: "0.55rem 0.85rem 0.55rem 2.4rem",
              borderRadius: "10px",
              border: "1.5px solid #e2e8f0",
              fontSize: "0.84rem",
              outline: "none",
            }}
          />
        </div>
        {!loading && (
          <span style={{ fontSize: "0.82rem", color: "#64748b" }}>
            {totalItems} pembayaran ditemukan
          </span>
        )}
      </div>

      {/* Table */}
      <div className="verify-table-card">
        <table className="verify-table">
          <thead>
            <tr>
              <th>Jamaah</th>
              <th>No. Pendaftaran</th>
              <th>Jumlah</th>
              <th>Tanggal</th>
              <th>Aksi</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              Array.from({ length: 5 }).map((_, i) => (
                <tr key={i}>
                  <td colSpan={5}>
                    <div className="skel-row">
                      <div className="skel" style={{ width: 32, height: 32, borderRadius: "50%" }} />
                      <div className="skel" style={{ width: "20%", height: 12 }} />
                      <div className="skel" style={{ width: "25%", height: 12 }} />
                      <div className="skel" style={{ width: "15%", height: 12 }} />
                      <div className="skel" style={{ width: "20%", height: 12 }} />
                      <div className="skel" style={{ width: 90, height: 28, borderRadius: 8 }} />
                    </div>
                  </td>
                </tr>
              ))
            ) : list.length === 0 ? (
              <tr>
                <td colSpan={5}>
                  <div className="verify-empty">
                    <div className="verify-empty-icon-wrap">
                      <LuCircleCheck size={28} strokeWidth={1.85} aria-hidden="true" />
                    </div>
                    <p>Tidak ada pembayaran yang perlu diverifikasi.</p>
                  </div>
                </td>
              </tr>
            ) : (
              list.map((p) => (
                <tr key={p.id}>
                  <td>
                    <div className="customer-cell">
                      <div className="customer-av">
                        {p.nama_customer?.charAt(0)?.toUpperCase() ?? "?"}
                      </div>
                      <span className="customer-nm">{p.nama_customer}</span>
                    </div>
                  </td>
                  <td>
                    <span className="nomor-pill">{p.nomor_pendaftaran}</span>
                  </td>
                  <td>
                    <span className="jumlah-text">{fmtRupiah(p.jumlah)}</span>
                    {(p.metode_label || p.bank_tujuan) && (
                      <div style={{ fontSize: "0.72rem", color: "#64748b", marginTop: "2px", fontWeight: 500 }}>
                        {p.metode_label || (p.bank_tujuan ? `Bank ${p.bank_tujuan}` : "")}
                      </div>
                    )}
                  </td>
                  <td>
                    <span className="date-text">{fmtDate(p.tanggal_pembayaran)}</span>
                  </td>
                  <td>
                    <button className="detail-open-btn" onClick={() => fetchDetail(p.id)} title="Tinjau bukti pembayaran">
                      <LuEye size={13} />
                      Tinjau
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
        {!loading && list.length > 0 && (
          <AdminPagination
            currentPage={page}
            totalPages={totalPages}
            totalItems={totalItems}
            currentCount={list.length}
            onPageChange={setPage}
            itemName="pembayaran"
          />
        )}
      </div>

      {/* Detail / Verifikasi Modal */}
      {detailModal && (
        <div
          className="verify-modal-overlay"
          onClick={(e) => e.target === e.currentTarget && !verifying && closeModal()}
        >
          <div className="verify-modal">
            <div className="verify-modal-header">
              <div className="verify-modal-title" style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
                {rejectMode ? (
                  <>
                    <LuX size={16} strokeWidth={2.2} style={{ color: "#dc2626" }} aria-hidden="true" />
                    <span>Tolak Pembayaran</span>
                  </>
                ) : (
                  <>
                    <LuSearch size={16} strokeWidth={2} style={{ color: "#1a6b43" }} aria-hidden="true" />
                    <span>Tinjau Pembayaran</span>
                  </>
                )}
              </div>
              <button
                className="verify-modal-close"
                onClick={closeModal}
                disabled={!!verifying}
                aria-label="Tutup"
              >
                <LuX size={16} />
              </button>
            </div>

            <div className="verify-modal-body">
              {!detailData ? (
                <div style={{ textAlign: "center", padding: "1.5rem", color: "#94a3b8" }}>
                  Memuat detail...
                </div>
              ) : (
                <>
                  {/* Invoice & Paket */}
                  <div className="verify-detail-grid">
                    <div className="verify-detail-item">
                      <div className="verify-detail-label">Invoice</div>
                      <div className="verify-detail-val" style={{ fontFamily: "monospace", fontSize: "0.85rem" }}>
                        {detailData.nomorInvoice ?? "-"}
                      </div>
                    </div>
                    <div className="verify-detail-item">
                      <div className="verify-detail-label">Paket</div>
                      <div className="verify-detail-val">{detailData.paket ?? "-"}</div>
                    </div>
                    <div className="verify-detail-item">
                      <div className="verify-detail-label">Bank Transfer</div>
                      <div className="verify-detail-val" style={{ display: "flex", alignItems: "center", gap: "0.4rem", fontWeight: 700, color: "#1e293b" }}>
                        <LuBuilding2 size={15} strokeWidth={2} style={{ color: "#1a6b43", flexShrink: 0 }} aria-hidden="true" />
                        <span>{detailData.bank ?? "-"}</span>
                      </div>
                    </div>
                    <div className="verify-detail-item">
                      <div className="verify-detail-label">Jumlah Jamaah</div>
                      <div className="verify-detail-val">
                        <span style={{
                          display: "inline-flex", alignItems: "center", gap: "0.35rem",
                          background: "#f0fdf4", color: "#1a6b43",
                          padding: "2px 10px", borderRadius: 999,
                          fontSize: "0.85rem", fontWeight: 700,
                        }}>
                          <LuUsers size={13} strokeWidth={2.2} aria-hidden="true" />
                          <span>{detailData.jamaah.length} Orang</span>
                        </span>
                      </div>
                    </div>
                    <div className="verify-detail-item full">
                      <div className="verify-detail-label">Jumlah Pembayaran</div>
                      <div className="verify-detail-val" style={{ fontSize: "1.25rem", fontWeight: 800, color: "#1a6b43" }}>
                        {fmtRupiah(detailData.jumlah ?? 0)}
                      </div>
                    </div>
                  </div>

                  {/* Daftar Jamaah */}
                  <div style={{ marginBottom: "1rem" }}>
                    <div className="verify-detail-label" style={{ marginBottom: "0.5rem" }}>Daftar Jamaah</div>
                    {detailData.jamaah.length === 0 ? (
                      <div style={{ fontSize: "0.85rem", color: "#94a3b8", padding: "0.5rem 0" }}>
                        Tidak ada data jamaah
                      </div>
                    ) : (
                      <div style={{ display: "flex", flexDirection: "column", gap: "0.4rem" }}>
                        {detailData.jamaah.map((j, idx) => (
                          <div key={idx} style={{
                            display: "flex", alignItems: "center", gap: "0.75rem",
                            background: "#f8fafc", borderRadius: 10,
                            padding: "0.5rem 0.875rem",
                            border: "1px solid #e8edf5",
                          }}>
                            <span style={{
                              background: "#f0fdf4", color: "#1a6b43",
                              width: 22, height: 22, borderRadius: "50%",
                              display: "flex", alignItems: "center", justifyContent: "center",
                              fontSize: "0.7rem", fontWeight: 700, flexShrink: 0,
                            }}>
                              {idx + 1}
                            </span>
                            <div style={{ flex: 1 }}>
                              <div style={{ fontWeight: 600, fontSize: "0.875rem", color: "#1e293b" }}>
                                {j.nama}
                              </div>
                              {j.nik && j.nik !== "-" && (
                                <div style={{ fontSize: "0.75rem", color: "#64748b", fontFamily: "monospace" }}>
                                  NIK: {j.nik}
                                </div>
                              )}
                            </div>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Bukti Pembayaran */}
                  {detailData.bukti ? (
                    <div className="verify-bukti-section">
                      <div className="verify-bukti-label">Bukti Pembayaran</div>
                      <a href={detailData.bukti} target="_blank" rel="noreferrer">
                        <img
                          src={detailData.bukti}
                          alt="Bukti pembayaran"
                          className="verify-bukti-img"
                          onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                        />
                      </a>
                      <a href={detailData.bukti} target="_blank" rel="noreferrer" className="verify-bukti-link" style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                        <LuPaperclip size={14} strokeWidth={2} aria-hidden="true" />
                        <span>Buka file bukti</span>
                      </a>
                    </div>
                  ) : (
                    <div className="verify-no-bukti" style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
                      <LuTriangleAlert size={16} strokeWidth={2} style={{ flexShrink: 0 }} aria-hidden="true" />
                      <span>Bukti pembayaran belum diupload oleh jamaah.</span>
                    </div>
                  )}

                  {rejectMode && (
                    <div className="verify-reject-box">
                      <label htmlFor="alasan-tolak-pembayaran">Alasan Penolakan <span>*</span></label>
                      <textarea
                        id="alasan-tolak-pembayaran"
                        rows={3}
                        value={alasan}
                        onChange={(e) => setAlasan(e.target.value)}
                        placeholder="Contoh: Bukti transfer tidak menunjukkan nominal pembayaran."
                        disabled={!!verifying}
                        autoFocus
                      />
                    </div>
                  )}
                </>
              )}
            </div>

            {detailData?.bukti && (
              <div className="verify-modal-footer">
                {rejectMode ? (
                  <>
                    <button
                      className="verify-btn-batal"
                      onClick={() => { setRejectMode(false); setAlasan(""); }}
                      disabled={!!verifying}
                    >
                      Batal
                    </button>
                    <button
                      className="verify-btn-tolak"
                      onClick={() => handleVerify(detailModal!, "ditolak")}
                      disabled={!!verifying || !alasan.trim()}
                    >
                      <LuTrash2 size={14} />
                      {verifying === detailModal + "ditolak" ? "Menolak..." : "Tolak Pembayaran"}
                    </button>
                  </>
                ) : (
                  <>
                    <button
                      className="verify-btn-tolak"
                      onClick={() => setRejectMode(true)}
                      disabled={!!verifying}
                    >
                      <LuX size={14} />
                      Tolak
                    </button>
                    <button
                      className="verify-btn-terima"
                      onClick={() => handleVerify(detailModal!, "diterima")}
                      disabled={!!verifying}
                    >
                      <LuCheck size={14} />
                      {verifying === detailModal + "diterima" ? "Menerima..." : "Terima Pembayaran"}
                    </button>
                  </>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminPembayaran;
