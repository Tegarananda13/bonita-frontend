import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import axios from "axios";
import { LuHotel, LuPlane, LuSmartphone, LuUserRoundCheck } from "react-icons/lu";
import bonitaLogo from "../../assets/logo-bonita-official.jpg";
import foto1 from "../../assets/Foto 1.jpg";
import foto2 from "../../assets/Foto 2.jpg";
import foto3 from "../../assets/Foto 3.jpg";
import foto4 from "../../assets/Foto 4.jpg";
import { API_BASE_URL } from "../../config/api";
import "./Home.css";
import {
  LuPhone,
  LuMessageCircle,
  LuMail,
  LuMapPin,
  LuInstagram,
} from "react-icons/lu";

interface PublicTestimonial {
  id: string;
  rating: number;
  komentar: string;
  created_at: string;
  nama_jamaah: string;
  paket_nama?: string;
  lokasi?: string;
}

// ── Data ───────────────────────────────────────────────────────────────────────

const WHY_ITEMS = [
  {
    icon: "🛡️",
    cls: "why-card-icon-1",
    title: "Legal dan Terpercaya",
    text: "Beroperasi secara resmi serta berkomitmen menjalankan layanan sesuai ketentuan yang berlaku.",
  },
  {
    icon: "🤝",
    cls: "why-card-icon-2",
    title: "Pelayanan Profesional",
    text: "Didukung oleh tim yang berpengalaman dan siap mendampingi jamaah mulai dari proses pendaftaran hingga kepulangan.",
  },
  {
    icon: "🕋",
    cls: "why-card-icon-3",
    title: "Pembimbing Ibadah Berpengalaman",
    text: "Jamaah mendapatkan bimbingan manasik dan pendampingan selama menjalankan ibadah di Tanah Suci.",
  },
  {
    icon: "⭐",
    cls: "why-card-icon-4",
    title: "Fasilitas Berkualitas",
    text: "Menyediakan maskapai, hotel, transportasi, dan konsumsi yang dipilih untuk memberikan kenyamanan selama perjalanan.",
  },
  {
    icon: "💎",
    cls: "why-card-icon-5",
    title: "Harga Kompetitif dan Transparan",
    text: "Menawarkan paket umrah dengan biaya yang jelas tanpa mengurangi kualitas pelayanan.",
  },
  {
    icon: "💬",
    cls: "why-card-icon-6",
    title: "Pelayanan Responsif",
    text: "Siap memberikan informasi dan membantu kebutuhan jamaah dengan cepat melalui berbagai saluran komunikasi.",
  },
  {
    icon: "🤲",
    cls: "why-card-icon-7",
    title: "Mengutamakan Kepuasan Jamaah",
    text: "Seluruh layanan dirancang agar jamaah dapat beribadah dengan tenang, nyaman, dan khusyuk.",
  },
];

const PROCESS_STEPS = [
  { icon: "📋", num: 1, name: "Pilih Paket", sub: "Lihat paket sesuai kebutuhan" },
  { icon: "📝", num: 2, name: "Daftar Umrah", sub: "Isi formulir pendaftaran" },
  { icon: "💳", num: 3, name: "Bayar DP", sub: "Transfer minimal Rp 5 juta" },
  { icon: "📄", num: 4, name: "Lengkapi Dokumen", sub: "Upload paspor & dokumen" },
  { icon: "🛫", num: 5, name: "Berangkat!", sub: "Perjalanan suci dimulai" },
];

// ── Component ──────────────────────────────────────────────────────────────────

const ABOUT_SLIDES = [foto1, foto2, foto3, foto4];

const Home = () => {
  const [aboutSlide, setAboutSlide] = useState(0);
  const [testimonials, setTestimonials] = useState<PublicTestimonial[]>([]);
  const [loadingTestimonials, setLoadingTestimonials] = useState(true);

  useEffect(() => {
    const timer = setInterval(() => {
      setAboutSlide((prev) => (prev + 1) % ABOUT_SLIDES.length);
    }, 5000);
    return () => clearInterval(timer);
  }, []);
  const [testimonialsError, setTestimonialsError] = useState(false);

  const fetchTestimonials = useCallback(async (signal?: AbortSignal) => {
    setLoadingTestimonials(true);
    setTestimonialsError(false);
    try {
      const res = await axios.get(`${API_BASE_URL}/ulasan?limit=3&sort=rating_desc`, {
        signal,
      });
      const rawList: PublicTestimonial[] = Array.isArray(res.data?.data) ? res.data.data : [];
      const bestThree = [...rawList]
        .sort((a, b) => {
          const ratingDiff = (Number(b.rating) || 0) - (Number(a.rating) || 0);
          if (ratingDiff !== 0) return ratingDiff;
          return new Date(b.created_at).getTime() - new Date(a.created_at).getTime();
        })
        .slice(0, 3);
      setTestimonials(bestThree);
    } catch (err) {
      if (axios.isCancel(err)) return;
      setTestimonials([]);
      setTestimonialsError(true);
    } finally {
      if (!signal?.aborted) {
        setLoadingTestimonials(false);
      }
    }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetchTestimonials(controller.signal);
    return () => controller.abort();
  }, [fetchTestimonials]);

  const scrollToContact = (e: React.MouseEvent) => {
    e.preventDefault();
    document.getElementById("kontak")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="home-page">

      {/* ════════════════════════════════════════
          1. HERO
         ════════════════════════════════════════ */}
      <section className="hero" id="hero">
        <div className="hero-content">
          {/* Left */}
          <div className="hero-left">
            <div className="hero-badge">
              <div className="hero-badge-dot" />
              Terpercaya Sejak 2006
            </div>

            <h1 className="hero-title">
              Wujudkan{" "}
              <span className="hero-title-gold">Ibadah Umrah</span>
              <br />
              Impian Anda
            </h1>

            <p className="hero-desc">
              Bonita hadir sebagai mitra perjalanan umrah terpercaya Anda.
              Dengan pengalaman lebih dari satu dekade, kami memastikan setiap
              langkah perjalanan suci Anda berjalan lancar, khusyu, dan berkesan.
            </p>

            <div className="hero-cta-row">
              <Link to="/paket" className="btn-hero-primary">
                🕌 Lihat Paket Umrah
              </Link>
              <a href="#kontak" className="btn-hero-outline" onClick={scrollToContact}>
                Hubungi Kami
              </a>
            </div>
          </div>

          {/* Right */}
          <div className="hero-right">
            <div className="hero-card-main">
              <div className="hero-card-header">
                <div className="hero-card-logo-wrap">
                  <img src={bonitaLogo} alt="Logo Bonita Umrah" className="hero-card-logo" />
                </div>
                <div>
                  <div className="hero-card-title">Bonita Umrah</div>
                  <div className="hero-card-sub">Perjalanan Ibadah Terpercaya</div>
                </div>
              </div>
              <div className="hero-features-grid">
                {[
                  {
                    Icon: LuPlane,
                    name: "Pilihan Penerbangan",
                    desc: "Penerbangan yang mendukung perjalanan ibadah jamaah dengan nyaman dan terencana.",
                  },
                  {
                    Icon: LuHotel,
                    name: "Akomodasi Terpilih",
                    desc: "Hotel pilihan untuk kenyamanan selama perjalanan ibadah.",
                  },
                  {
                    Icon: LuUserRoundCheck,
                    name: "Pembimbing Ibadah",
                    desc: "Pendampingan ibadah bersama pembimbing berpengalaman.",
                  },
                  {
                    Icon: LuSmartphone,
                    name: "Portal Jamaah Digital",
                    desc: "Informasi pendaftaran, pembayaran, dan dokumen dalam satu portal.",
                  },
                ].map((f) => (
                  <div className="hero-feature-item" key={f.name}>
                    <div className="hero-feature-icon">
                      <f.Icon size={20} strokeWidth={1.9} aria-hidden="true" />
                    </div>
                    <div className="hero-feature-name">{f.name}</div>
                    <p className="hero-feature-desc">{f.desc}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* Scroll indicator */}
        <div className="hero-scroll">
          <div className="hero-scroll-line" />
          <span>Scroll</span>
        </div>
      </section>

      {/* ════════════════════════════════════════
          2. STATS BAR
         ════════════════════════════════════════ */}
      <div className="stats-bar">
        <div className="stats-bar-inner">
          {[
            { num: "10+", label: "Tahun Pengalaman" },
            { num: "5.000+", label: "Jamaah Diberangkatkan" },
            { num: "98%", label: "Tingkat Kepuasan" },
            { num: "20+", label: "Paket Tersedia" },
          ].map((s) => (
            <div className="stat-item" key={s.label}>
              <div className="stat-number">{s.num}</div>
              <div className="stat-label">{s.label}</div>
            </div>
          ))}
        </div>
      </div>

      {/* ════════════════════════════════════════
          3. TENTANG BONITA
         ════════════════════════════════════════ */}
      <section className="about-section" id="tentang">
        <div className="section-container">
          <div className="about-grid">
            {/* Visual */}
            <div className="about-visual">
              <div className="about-img-frame">
                <div className="about-img-inner">
                  {ABOUT_SLIDES.map((src, idx) => (
                    <img
                      key={idx}
                      src={src}
                      alt={`Bonita Umrah ${idx + 1}`}
                      className={`about-slide-img${aboutSlide === idx ? " is-active" : ""}`}
                    />
                  ))}
                  <div className="about-slide-overlay" />
                  <div className="about-slide-caption">
                    <div className="about-img-text">
                      "Perjalanan terbaik adalah<br />perjalanan menuju Allah"
                    </div>
                    <div className="about-slide-dots" role="tablist" aria-label="Slideshow foto Bonita Umrah">
                      {ABOUT_SLIDES.map((_, idx) => (
                        <button
                          key={idx}
                          type="button"
                          role="tab"
                          aria-selected={aboutSlide === idx}
                          aria-label={`Foto ${idx + 1}`}
                          className={`about-slide-dot${aboutSlide === idx ? " active" : ""}`}
                          onClick={() => setAboutSlide(idx)}
                        />
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Text */}
            <div className="about-text">
              <div className="section-tag">🌙 Tentang Kami</div>
              <h2 className="about-title">
                Lebih dari Sekedar<br />Perjalanan Wisata
              </h2>
              <p className="about-desc">
                Bonita Umrah adalah perusahaan perjalanan umrah yang didirikan dengan
                semangat untuk membantu masyarakat Indonesia menunaikan ibadah umrah
                dengan mudah, nyaman, dan sesuai syariat Islam.
              </p>
              <p className="about-desc">
                Dengan pengalaman lebih dari satu dekade dan ribuan jamaah yang telah
                kami berangkatkan, kami memahami bahwa setiap jamaah memiliki kebutuhan
                yang berbeda. Karena itulah, kami menyediakan berbagai pilihan paket
                dengan fasilitas yang dapat disesuaikan.
              </p>

              <div className="about-highlights">
                {[
                  { text: <><strong>Izin Resmi PPIU</strong> dari Kementerian Agama RI</> },
                  { text: <><strong>Tim profesional</strong> dengan sertifikasi resmi pendamping umrah</> },
                  { text: <><strong>Kemitraan langsung</strong> dengan hotel-hotel premium di Makkah & Madinah</> },
                  { text: <><strong>Sistem digital terintegrasi</strong> untuk kemudahan pendaftaran online</> },
                ].map((h, i) => (
                  <div className="about-highlight-item" key={i}>
                    <div className="about-highlight-dot">✓</div>
                    <div className="about-highlight-text">{h.text}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ════════════════════════════════════════
          4. VISI & MISI
         ════════════════════════════════════════ */}
      <section className="visi-misi-section" id="visi-misi">
        <div className="section-container">
          <div style={{ textAlign: "center", marginBottom: "3rem" }}>
            <div className="section-tag" style={{ background: "rgba(201,168,76,0.12)", color: "#e8c97e" }}>
              🌟 Visi & Misi
            </div>
            <h2 style={{
              fontFamily: "'Playfair Display', serif",
              fontSize: "clamp(1.8rem, 3vw, 2.5rem)",
              fontWeight: 800,
              color: "#fff",
              letterSpacing: "-0.02em",
            }}>
              Fondasi Nilai Kami
            </h2>
          </div>

          <div className="visi-misi-grid">
            {/* Visi */}
            <div className="vm-card">
              <div className="vm-card-header">
                <div className="vm-icon vm-icon-visi">🌙</div>
                <div>
                  <div className="vm-card-label">Visi</div>
                  <div className="vm-card-title">Menjadi Pilihan Utama</div>
                </div>
              </div>
              <p className="vm-card-text">
                Menjadi penyelenggara perjalanan ibadah umrah yang terpercaya, profesional, dan berorientasi pada kepuasan 
                jamaah dengan memberikan pelayanan berkualitas sesuai syariat Islam.
              </p>
              <div style={{
                background: "rgba(201,168,76,0.1)",
                border: "1px solid rgba(201,168,76,0.25)",
                borderRadius: "12px",
                padding: "1rem 1.25rem",
                fontSize: "0.88rem",
                color: "rgba(255,255,255,0.75)",
                fontStyle: "italic",
                lineHeight: 1.6
              }}>
                "Mengantarkan umat menuju Baitullah dengan penuh ketenangan dan kebahagiaan."
              </div>
            </div>

            {/* Misi */}
            <div className="vm-card">
              <div className="vm-card-header">
                <div className="vm-icon vm-icon-misi">🎯</div>
                <div>
                  <div className="vm-card-label">Misi</div>
                  <div className="vm-card-title">Langkah Nyata Kami</div>
                </div>
              </div>
              <div className="vm-misi-list">
                {[
                  "Menyelenggarakan layanan umrah yang aman, nyaman, dan sesuai dengan ketentuan syariat",
                  "Memberikan pelayanan prima melalui sumber daya manusia yang profesional dan berintegritas",
                  "Menghadirkan inovasi layanan untuk memudahkan proses pendaftaran hingga kepulangan jamaah",
                  "Membangun hubungan jangka panjang dengan jamaah berdasarkan kepercayaan, kejujuran, dan tanggung jawab",
                  "Berkontribusi dalam meningkatkan kualitas pelayanan ibadah umrah di Indonesia",
                ].map((m, i) => (
                  <div className="vm-misi-item" key={i}>
                    <div className="vm-misi-check">✓</div>
                    <span>{m}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ════════════════════════════════════════
          5. KENAPA BONITA
         ════════════════════════════════════════ */}
      <section className="why-section" id="kenapa-bonita">
        <div className="section-container">
          <div className="why-header">
            <div className="section-tag">💎 Keunggulan Kami</div>
            <h2 className="why-title">Kenapa Memilih Bonita?</h2>
            <p className="why-desc">
              Kami hadir bukan hanya sebagai penyedia layanan umrah, tapi sebagai
              sahabat perjalanan ibadah Anda yang terpercaya.
            </p>
          </div>

          <div className="why-grid">
            {WHY_ITEMS.map((item) => (
              <div className="why-card" key={item.title}>
                <div className={`why-card-icon ${item.cls}`}>{item.icon}</div>
                <div className="why-card-title">{item.title}</div>
                <div className="why-card-text">{item.text}</div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ════════════════════════════════════════
          6. PROSES IBADAH
         ════════════════════════════════════════ */}
      <section className="process-section">
        <div className="section-container">
          <div className="process-header">
            <div className="section-tag">🚀 Alur Pendaftaran</div>
            <h2 className="process-title">Mudah, Cepat, Terpercaya</h2>
            <p className="process-desc">
              Hanya 5 langkah untuk memulai perjalanan suci Anda bersama Bonita.
            </p>
          </div>

          <div className="process-steps">
            {PROCESS_STEPS.map((step) => (
              <div className="process-step" key={step.num}>
                <div className="process-step-circle">
                  {step.icon}
                  <div className="process-step-num">{step.num}</div>
                </div>
                <div className="process-step-name">{step.name}</div>
                <div className="process-step-sub">{step.sub}</div>
              </div>
            ))}
          </div>

          <div style={{ textAlign: "center", marginTop: "3rem" }}>
            <Link
              to="/daftar"
              style={{
                display: "inline-flex",
                alignItems: "center",
                gap: "0.5rem",
                padding: "1rem 2.5rem",
                background: "linear-gradient(135deg, #0f5132, #1a6b43)",
                color: "#fff",
                borderRadius: "14px",
                fontWeight: 700,
                fontSize: "1rem",
                textDecoration: "none",
                boxShadow: "0 8px 24px rgba(15,81,50,0.3)",
                transition: "all 0.25s",
              }}
              onMouseEnter={(e) => {
                (e.currentTarget as HTMLAnchorElement).style.transform = "translateY(-2px)";
                (e.currentTarget as HTMLAnchorElement).style.boxShadow = "0 12px 32px rgba(15,81,50,0.4)";
              }}
              onMouseLeave={(e) => {
                (e.currentTarget as HTMLAnchorElement).style.transform = "";
                (e.currentTarget as HTMLAnchorElement).style.boxShadow = "0 8px 24px rgba(15,81,50,0.3)";
              }}
            >
              📝 Daftar Sekarang
            </Link>
          </div>
        </div>
      </section>

      {/* ════════════════════════════════════════
          7. TESTIMONIAL
         ════════════════════════════════════════ */}
      <section className="testimonial-section">
        <div className="section-container">
          <div className="testimonial-header">
            <div className="section-tag" style={{ background: "rgba(201,168,76,0.12)", color: "#e8c97e" }}>
              💬 Testimoni
            </div>
            <h2 className="testimonial-title">Kata Jamaah Kami</h2>
            <p className="testimonial-sub">
              Kepuasan jamaah adalah motivasi terbesar kami untuk terus berkembang.
            </p>
          </div>

          {loadingTestimonials ? (
            <div className="testimonial-grid" aria-busy="true" aria-label="Memuat ulasan jamaah">
              {[0, 1, 2].map((idx) => (
                <div className="testimonial-card testimonial-card-skeleton" key={idx}>
                  <div className="testimonial-skel-line" style={{ width: "110px", height: "14px", marginBottom: "1.15rem" }} />
                  <div className="testimonial-skel-line" style={{ width: "100%", height: "12px", marginBottom: "0.6rem" }} />
                  <div className="testimonial-skel-line" style={{ width: "92%", height: "12px", marginBottom: "0.6rem" }} />
                  <div className="testimonial-skel-line" style={{ width: "70%", height: "12px", marginBottom: "1.5rem" }} />
                  <div className="testimonial-author">
                    <div className="testimonial-skel-circle" />
                    <div style={{ flex: 1 }}>
                      <div className="testimonial-skel-line" style={{ width: "55%", height: "13px", marginBottom: "0.45rem" }} />
                      <div className="testimonial-skel-line" style={{ width: "40%", height: "10px" }} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : testimonialsError ? (
            <div className="testimonial-state-card" role="status">
              <div className="testimonial-state-icon">⚠️</div>
              <div className="testimonial-state-title">Ulasan Belum Dapat Dimuat</div>
              <p className="testimonial-state-desc">
                Terjadi kendala saat mengambil ulasan jamaah dari server. Anda tetap dapat melanjutkan menelusuri halaman ini atau mencoba memuat ulang.
              </p>
              <button
                type="button"
                className="testimonial-state-btn"
                onClick={() => fetchTestimonials()}
              >
                ↻ Coba Lagi
              </button>
            </div>
          ) : testimonials.length === 0 ? (
            <div className="testimonial-state-card">
              <div className="testimonial-state-icon">🕌</div>
              <div className="testimonial-state-title">Belum Ada Ulasan Jamaah</div>
              <p className="testimonial-state-desc">
                Ulasan terbaik dari para jamaah yang telah menunaikan ibadah umrah bersama Bonita akan segera tampil di sini.
              </p>
              <Link to="/ulasan" className="testimonial-state-btn">
                Lihat Halaman Ulasan →
              </Link>
            </div>
          ) : (
            <div
              className={`testimonial-grid${
                testimonials.length === 1
                  ? " testimonial-grid--single"
                  : testimonials.length === 2
                  ? " testimonial-grid--double"
                  : ""
              }`}
            >
              {testimonials.map((t) => {
                const stars = Math.max(0, Math.min(5, Math.round(Number(t.rating) || 0)));
                const nama = t.nama_jamaah?.trim() || "Jamaah Bonita Umroh";
                const initial = nama.charAt(0).toUpperCase();
                const lokasi = t.lokasi?.trim();
                const paket = t.paket_nama?.trim();
                const komentar = t.komentar?.trim();

                return (
                  <div className="testimonial-card" key={t.id}>
                    <div className="testimonial-stars" aria-label={`Rating ${stars} dari 5`}>
                      {[1, 2, 3, 4, 5].map((s) => (
                        <span
                          key={s}
                          className={s <= stars ? undefined : "testimonial-star-muted"}
                        >
                          ★
                        </span>
                      ))}
                    </div>
                    <p className="testimonial-text">
                      {komentar ? `“${komentar}”` : "“Ulasan tanpa keterangan.”"}
                    </p>
                    <div className="testimonial-author">
                      <div className="testimonial-avatar">{initial}</div>
                      <div>
                        <div className="testimonial-name">{nama}</div>
                        {lokasi && <div className="testimonial-kota">{lokasi}</div>}
                        {paket && <div className="testimonial-paket">{paket}</div>}
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </section>

   {/* ════════════════════════════════════════
    8. KONTAK
   ════════════════════════════════════════ */}
<section className="contact-section" id="kontak">
  <div className="section-container">
    <div className="contact-grid">
      {/* Left — Info */}
      <div className="contact-left">
        <div
          className="section-tag"
          style={{
            display: "inline-flex",
            alignItems: "center",
            gap: "0.4rem",
          }}
        >
          <LuPhone size={15} strokeWidth={2} />
          Kontak
        </div>

        <h2 className="contact-title">
          Siap Membantu<br />Perjalanan Anda
        </h2>

        <p className="contact-desc">
          Tim kami siap melayani Anda dari Senin–Sabtu, pukul 08.00–17.00 WIB.
          Jangan ragu untuk menghubungi kami untuk konsultasi gratis.
        </p>

        <div className="contact-info-list">
          {/* WhatsApp */}
          <a
            href="https://wa.me/6281234567890"
            target="_blank"
            rel="noreferrer"
            className="contact-info-item"
          >
            <div className="contact-info-icon contact-info-icon-wa">
              <LuMessageCircle size={22} strokeWidth={1.8} />
            </div>
            <div>
              <div className="contact-info-label">WhatsApp</div>
              <div className="contact-info-val">+62 823-1888-3430</div>
            </div>
          </a>

          {/* Email */}
          <a
            href="mailto:info@bonitaumrah.com"
            className="contact-info-item"
          >
            <div className="contact-info-icon contact-info-icon-email">
              <LuMail size={22} strokeWidth={1.8} />
            </div>
            <div>
              <div className="contact-info-label">Email</div>
              <div className="contact-info-val">info@bonitaumrah.com</div>
            </div>
          </a>

          {/* Alamat Kantor */}
          <div
            className="contact-info-item"
            style={{ cursor: "default" }}
          >
            <div className="contact-info-icon contact-info-icon-loc">
              <LuMapPin size={22} strokeWidth={1.8} />
            </div>
            <div>
              <div className="contact-info-label">Alamat Kantor</div>
              <div className="contact-info-val">
                Jalan Raya Kapeh Panji.49b, Jambu Air, Kec. Banuhampu,
                Kabupaten Agam, Sumatera Barat 26181
              </div>
            </div>
          </div>

          {/* Instagram */}
          <a
            href="https://www.instagram.com/bonitaumrahbukittinggi?igsh=MXZnazd0NDRvNm01Mg=="
            target="_blank"
            rel="noreferrer"
            className="contact-info-item"
          >
            <div className="contact-info-icon contact-info-icon-ig">
              <LuInstagram size={22} strokeWidth={1.8} />
            </div>
            <div>
              <div className="contact-info-label">Instagram</div>
              <div className="contact-info-val">
                bonitaumrahbukittinggi
              </div>
            </div>
          </a>
        </div>
      </div>

            {/* Right — CTA Card */}
            <div>
              <div className="contact-cta-card">
                <div className="contact-cta-icon">🕌</div>
                <div className="contact-cta-title">
                  Mulai Perjalanan<br />Umrah Anda Sekarang
                </div>
                <p className="contact-cta-text">
                  Daftarkan diri Anda hari ini dan dapatkan konsultasi gratis
                  dari tim profesional Bonita. Wujudkan impian ibadah umrah
                  Anda bersama kami.
                </p>
                <div style={{ display: "flex", flexDirection: "column", gap: "0" }}>
                  <Link to="/paket" className="contact-cta-btn">
                    🌙 Lihat Paket Umrah
                  </Link>
                  <Link to="/daftar" className="contact-cta-btn-outline">
                    📝 Daftar Sekarang
                  </Link>
                </div>
              </div>

              {/* Office hours */}
              <div style={{
                marginTop: "1.25rem",
                background: "#f8fafc",
                border: "1.5px solid #e8edf5",
                borderRadius: "16px",
                padding: "1.25rem 1.5rem",
              }}>
                <div style={{ fontSize: "0.78rem", fontWeight: 700, color: "#64748b", textTransform: "uppercase", letterSpacing: "0.06em", marginBottom: "0.75rem" }}>
                  🕐 Jam Operasional
                </div>
                {[
                  { hari: "Senin – Sabtu", jam: "08.00 – 17.00 WIB" },
                  { hari: "Minggu", jam: "09.00 – 16.00 WIB" },
                ].map((h) => (
                  <div key={h.hari} style={{
                    display: "flex", justifyContent: "space-between",
                    fontSize: "0.875rem", padding: "0.35rem 0",
                    borderBottom: "1px solid #f1f5f9",
                  }}>
                    <span style={{ color: "#374151" }}>{h.hari}</span>
                    <span style={{ color: h.jam === "Tutup" ? "#ef4444" : "#059669", fontWeight: 600 }}>{h.jam}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* ════════════════════════════════════════
          FOOTER
         ════════════════════════════════════════ */}
      <footer className="home-footer">
        <div className="home-footer-inner">
          <div>
            <div className="footer-brand-name">🕌 Bonita Umrah</div>
            <p className="footer-brand-tagline">
              Mitra perjalanan ibadah umrah terpercaya Anda. Melayani dengan hati,
              memberangkatkan dengan amanah.
            </p>
          </div>

          <div>
            <div className="footer-col-title">Navigasi</div>
            <div className="footer-links">
              <a href="#hero">Beranda</a>
              <a href="#tentang">Tentang Kami</a>
              <a href="#visi-misi">Visi & Misi</a>
              <a href="#kenapa-bonita">Keunggulan</a>
              <a href="#kontak">Kontak</a>
            </div>
          </div>

          <div>
            <div className="footer-col-title">Layanan</div>
            <div className="footer-links">
              <Link to="/paket">Paket Umrah</Link>
              <Link to="/daftar">Pendaftaran</Link>
              <Link to="/portal">Portal Jamaah</Link>
              <Link to="/paket">Cek Status</Link>
            </div>
          </div>

          <div>
            <div className="footer-col-title">Legal</div>
            <div className="footer-links">
              <a href="#">Syarat & Ketentuan</a>
              {/* <a href="#">Kebijakan Privasi</a>
              <a href="#">Kebijakan Refund</a> */}
              <a href="#">FAQ</a>
            </div>
          </div>
        </div>

        <div className="footer-bottom">
          <div className="footer-copy">
            © {new Date().getFullYear()} Bonita Umrah. All rights reserved.
          </div>
          <div className="footer-love">
            Dibuat dengan <span>❤️</span> untuk jamaah Indonesia
          </div>
        </div>
      </footer>

    </div>
  );
};

export default Home;
