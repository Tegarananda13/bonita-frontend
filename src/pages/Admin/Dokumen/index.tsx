import { useEffect, useState, useCallback } from "react";
import {
  LuBookOpen,
  LuCheck,
  LuCircleCheck,
  LuEye,
  LuFileText,
  LuFolderOpen,
  LuIdCard,
  LuImage,
  LuPaperclip,
  LuRefreshCw,
  LuSearch,
  LuSyringe,
  LuTrash2,
  LuTriangleAlert,
  LuX,
} from "react-icons/lu";
import axios from "axios";
import { useAuth } from "../../../context/AuthContext";
import { useToast } from "../../../context/ToastContext";
import { AdminPagination } from "../../../components/Pagination";
import "../Pembayaran/AdminPembayaran.css";

interface DokumenItem {
  id: string;
  nomor_pendaftaran: string;
  nama_customer: string;
  jenis_dokumen: string;
  status: string;
  tanggal_upload: string;
}

const fmtDate = (d: string) =>
  new Date(d).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" });

const DokIcon = ({ jenis, size = 14 }: { jenis?: string; size?: number }) => {
  switch ((jenis || "").toLowerCase()) {
    case "paspor":
      return <LuBookOpen size={size} strokeWidth={2} aria-hidden="true" />;
    case "ktp":
      return <LuIdCard size={size} strokeWidth={2} aria-hidden="true" />;
    case "foto":
    case "pas_foto":
      return <LuImage size={size} strokeWidth={2} aria-hidden="true" />;
    case "vaksin":
      return <LuSyringe size={size} strokeWidth={2} aria-hidden="true" />;
    default:
      return <LuFileText size={size} strokeWidth={2} aria-hidden="true" />;
  }
};

const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || "http://localhost:8080";

const AdminDokumen = () => {
  const { token } = useAuth();
  const { showToast } = useToast();
  const [list, setList] = useState<DokumenItem[]>([]);
  const [totalPending, setTotalPending] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [verifying, setVerifying] = useState<string | null>(null);
  const [detailModal, setDetailModal] = useState<string | null>(null);
  const [detailData, setDetailData] = useState<{file?: string; jenis?: string; nama?: string; paket?: string} | null>(null);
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
      const res = await axios.get(`${API_BASE_URL}/admin/dokumen/pending?${params.toString()}`, {
        headers: authH(),
      });
      const items: DokumenItem[] = res.data?.data ?? [];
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
    try {
      const res = await axios.get(`${API_BASE_URL}/admin/dokumen/${id}`, {
        headers: authH(),
      });
      const d = res.data?.dokumen;
      setDetailData({
        file: d?.FilePath ?? d?.file_path,
        jenis: d?.JenisDokumen ?? d?.jenis_dokumen,
        nama: d?.Pendaftaran?.Customer?.Nama ?? d?.Pendaftaran?.Customer?.nama,
        paket: d?.Pendaftaran?.Paket?.NamaPaket ?? d?.Pendaftaran?.Paket?.nama_paket,
      });
    } catch {
      setDetailData(null);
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
      await axios.put(`${API_BASE_URL}/admin/dokumen/${id}/verifikasi`,
        status === "ditolak" ? { status, alasan: reason } : { status }, {
        headers: authH(),
      });
      closeModal();
      await fetchList();
      window.dispatchEvent(new CustomEvent("admin-badge-refresh"));
      if (status === "diterima") {
        showToast("success", "Dokumen berhasil diverifikasi.");
      } else {
        showToast("success", "Dokumen berhasil ditolak.");
      }
    } catch (err: unknown) {
      const errMsg = axios.isAxiosError(err) ? (err.response?.data?.error ?? null) : null;
      if (status === "diterima") {
        showToast("error", errMsg || "Dokumen gagal diverifikasi.");
      } else {
        showToast("error", errMsg || "Dokumen gagal ditolak.");
      }
    } finally {
      setVerifying(null);
    }
  };

  const isImageFile = (url: string = "") =>
    /\.(jpg|jpeg|png|webp|gif)$/i.test(url) || url.includes("storage.googleapis") || url.includes("supabase");

  return (
    <div className="admin-verify-page">
      <div className="page-header">
        <div className="page-header-left">
          <h2>
            Verifikasi Dokumen
            {totalPending > 0 && (
              <span className="verify-badge-header">{totalPending}</span>
            )}
          </h2>
          <p>Tinjau dan verifikasi dokumen yang diupload jamaah.</p>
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
              <LuFolderOpen size={20} strokeWidth={2} aria-hidden="true" />
            </div>
            <div>
              <div className="verify-stat-val">{totalPending}</div>
              <div className="verify-stat-label">Menunggu Verifikasi</div>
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
            placeholder="Cari jamaah, nomor pendaftaran, jenis dokumen..."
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
            {totalItems} dokumen ditemukan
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
              <th>Jenis Dokumen</th>
              <th>Tanggal Upload</th>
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
                    <p>Tidak ada dokumen yang perlu diverifikasi.</p>
                  </div>
                </td>
              </tr>
            ) : (
              list.map((d) => (
                <tr key={d.id}>
                  <td>
                    <div className="customer-cell">
                      <div className="customer-av">
                        {d.nama_customer?.charAt(0)?.toUpperCase() ?? "?"}
                      </div>
                      <span className="customer-nm">{d.nama_customer}</span>
                    </div>
                  </td>
                  <td>
                    <span className="nomor-pill">{d.nomor_pendaftaran}</span>
                  </td>
                  <td>
                    <span className="jenis-badge" style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                      <DokIcon jenis={d.jenis_dokumen} size={13} />
                      <span>{d.jenis_dokumen}</span>
                    </span>
                  </td>
                  <td>
                    <span className="date-text">{fmtDate(d.tanggal_upload)}</span>
                  </td>
                  <td>
                    <button className="detail-open-btn" onClick={() => fetchDetail(d.id)} title="Tinjau berkas dokumen">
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
            itemName="dokumen"
          />
        )}
      </div>

      {/* Modal */}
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
                    <span>Tolak Dokumen</span>
                  </>
                ) : (
                  <>
                    <LuFileText size={16} strokeWidth={2} style={{ color: "#1a6b43" }} aria-hidden="true" />
                    <span>Tinjau Dokumen</span>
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
              {detailData ? (
                <>
                  <div className="verify-detail-grid">
                    <div className="verify-detail-item">
                      <div className="verify-detail-label">Jamaah</div>
                      <div className="verify-detail-val">{detailData.nama ?? "-"}</div>
                    </div>
                    <div className="verify-detail-item">
                      <div className="verify-detail-label">Jenis Dokumen</div>
                      <div className="verify-detail-val" style={{ textTransform: "capitalize", display: "flex", alignItems: "center", gap: "0.35rem" }}>
                        <DokIcon jenis={detailData.jenis} size={15} />
                        <span>{detailData.jenis}</span>
                      </div>
                    </div>
                    <div className="verify-detail-item full">
                      <div className="verify-detail-label">Paket</div>
                      <div className="verify-detail-val">{detailData.paket ?? "-"}</div>
                    </div>
                  </div>

                  {detailData.file ? (
                    <div className="verify-bukti-section">
                      <div className="verify-bukti-label">File Dokumen</div>
                      {isImageFile(detailData.file) ? (
                        <img
                          src={detailData.file}
                          alt="Dokumen"
                          className="verify-bukti-img"
                          onError={(e) => { (e.target as HTMLImageElement).style.display = "none"; }}
                        />
                      ) : (
                        <div style={{ background: "#f1f5f9", borderRadius: 10, padding: "1.5rem", textAlign: "center", marginBottom: "0.75rem", color: "#64748b" }}>
                          <LuFileText size={36} strokeWidth={1.6} style={{ margin: "0 auto", display: "block" }} aria-hidden="true" />
                          <div style={{ fontSize: "0.8rem", marginTop: "0.5rem" }}>File PDF/Dokumen</div>
                        </div>
                      )}
                      <a href={detailData.file} target="_blank" rel="noreferrer" className="verify-bukti-link" style={{ display: "inline-flex", alignItems: "center", gap: "0.35rem" }}>
                        <LuPaperclip size={14} strokeWidth={2} aria-hidden="true" />
                        <span>Buka file dokumen</span>
                      </a>
                    </div>
                  ) : (
                    <div className="verify-no-bukti" style={{ display: "flex", alignItems: "center", gap: "0.45rem" }}>
                      <LuTriangleAlert size={16} strokeWidth={2} style={{ flexShrink: 0 }} aria-hidden="true" />
                      <span>File dokumen tidak tersedia.</span>
                    </div>
                  )}

                  {rejectMode && (
                    <div className="verify-reject-box">
                      <label htmlFor="alasan-tolak-dokumen">Alasan Penolakan <span>*</span></label>
                      <textarea
                        id="alasan-tolak-dokumen"
                        rows={3}
                        value={alasan}
                        onChange={(e) => setAlasan(e.target.value)}
                        placeholder="Contoh: Foto halaman identitas paspor kurang jelas."
                        disabled={!!verifying}
                        autoFocus
                      />
                    </div>
                  )}
                </>
              ) : (
                <div style={{ textAlign: "center", padding: "1.5rem", color: "#94a3b8" }}>
                  Memuat detail...
                </div>
              )}
            </div>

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
                    {verifying === detailModal + "ditolak" ? "Menolak..." : "Tolak Dokumen"}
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
                    {verifying === detailModal + "diterima" ? "Menerima..." : "Terima Dokumen"}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDokumen;
