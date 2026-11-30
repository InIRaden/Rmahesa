"use client";

import { useEffect, useId, useMemo, useState } from "react";
import type { FormEvent } from "react";

type DocumentCategory = "personal" | "work" | "academic" | "certificate";

type PrivateDocument = {
  id: string;
  name: string;
  category: DocumentCategory;
  docType: string;
  notes: string;
  mimeType: string;
  size: number;
  createdAt: string;
  url: string;
};

const categoryMeta: Record<
  DocumentCategory,
  { label: string; description: string; presets: string[] }
> = {
  personal: {
    label: "Dokumen Pribadi",
    description: "Ijazah, KTP, KK, Akta, NPWP, SIM, Paspor, dan identitas penting lainnya",
    presets: ["KTP", "Kartu Keluarga (KK)", "Ijazah", "Transkrip Nilai", "Akta Kelahiran", "NPWP", "SIM", "Paspor", "Lainnya"],
  },
  work: {
    label: "Dokumen Pekerjaan",
    description: "CV, kontrak kerja, surat pengalaman, laporan proyek, dan administrasi kerja",
    presets: ["CV / Resume", "Kontrak Kerja", "Surat Keterangan Kerja", "Laporan Proyek", "Slip / Pajak", "Dokumen Legal", "Lainnya"],
  },
  academic: {
    label: "Dokumen Kuliah",
    description: "KRS, KHS, transkrip sementara, tugas akhir, materi kuliah, dan surat kampus",
    presets: ["KRS", "KHS", "Transkrip Sementara", "Tugas / Makalah", "Skripsi / Tugas Akhir", "Surat Kampus", "Materi Kuliah", "Lainnya"],
  },
  certificate: {
    label: "Arsip Sertifikat",
    description: "Backup privat sertifikat pelatihan, kompetensi, bootcamp, atau penghargaan",
    presets: ["Sertifikat Pelatihan", "Sertifikat Kompetensi", "Sertifikat Magang", "Piagam / Penghargaan", "Lainnya"],
  },
};

function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(iso: string): string {
  try {
    return new Date(iso).toLocaleDateString("id-ID", {
      day: "numeric",
      month: "short",
      year: "numeric",
    });
  } catch {
    return "";
  }
}

function fileBadgeLabel(mimeType: string): string {
  if (mimeType === "application/pdf") return "PDF";
  if (mimeType.startsWith("image/")) return "IMG";
  if (mimeType.includes("word")) return "DOC";
  if (mimeType.includes("excel") || mimeType.includes("spreadsheet")) return "XLS";
  if (mimeType.includes("powerpoint") || mimeType.includes("presentation")) return "PPT";
  if (mimeType.includes("zip")) return "ZIP";
  if (mimeType.includes("csv")) return "CSV";
  return "FILE";
}

export default function DocumentVault() {
  const fileInputId = useId();
  const [documents, setDocuments] = useState<PrivateDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  // Filter & search
  const [activeCategory, setActiveCategory] = useState<"all" | DocumentCategory>("all");
  const [search, setSearch] = useState("");

  // Upload form state
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [docName, setDocName] = useState("");
  const [docCategory, setDocCategory] = useState<DocumentCategory>("personal");
  const [docType, setDocType] = useState("KTP");
  const [docNotes, setDocNotes] = useState("");

  useEffect(() => {
    void loadDocuments();
  }, []);

  async function loadDocuments() {
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/documents");
      const data = (await res.json()) as { documents?: PrivateDocument[]; error?: string };
      if (!res.ok) throw new Error(data.error || "Gagal memuat dokumen.");
      setDocuments(data.documents ?? []);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Gagal memuat dokumen.");
    } finally {
      setLoading(false);
    }
  }

  function handleCategoryChange(nextCategory: DocumentCategory) {
    setDocCategory(nextCategory);
    setDocType(categoryMeta[nextCategory].presets[0] ?? "Lainnya");
  }

  function handleFilePick(file: File | undefined) {
    if (!file) return;
    setError("");
    if (file.size > 15 * 1024 * 1024) {
      setError("Ukuran file maksimal 15 MB.");
      return;
    }
    setSelectedFile(file);
    if (!docName.trim()) {
      setDocName(file.name.replace(/\.[^.]+$/, "").slice(0, 120));
    }
  }

  async function handleUpload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedFile) {
      setError("Pilih file dokumen terlebih dahulu.");
      return;
    }
    setUploading(true);
    setError("");
    setNotice("");
    try {
      const body = new FormData();
      body.append("file", selectedFile);
      body.append("name", docName.trim() || selectedFile.name);
      body.append("category", docCategory);
      body.append("docType", docType.trim());
      body.append("notes", docNotes.trim());

      const res = await fetch("/api/admin/documents", { method: "POST", body });
      const data = (await res.json()) as { document?: PrivateDocument; error?: string };
      if (!res.ok || !data.document) {
        throw new Error(data.error || "Gagal mengunggah dokumen.");
      }

      setDocuments((prev) => [data.document!, ...prev]);
      setSelectedFile(null);
      setDocName("");
      setDocNotes("");
      const inputEl = document.getElementById(fileInputId) as HTMLInputElement | null;
      if (inputEl) inputEl.value = "";
      setNotice(`Dokumen "${data.document.name}" berhasil disimpan secara privat di database.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Gagal mengunggah dokumen.");
    } finally {
      setUploading(false);
    }
  }

  async function handleDelete(doc: PrivateDocument) {
    if (!window.confirm(`Hapus permanen dokumen "${doc.name}" dari brankas admin?`)) return;
    setError("");
    setNotice("");
    try {
      const res = await fetch(`/api/admin/documents?id=${encodeURIComponent(doc.id)}`, { method: "DELETE" });
      const data = (await res.json()) as { ok?: boolean; error?: string };
      if (!res.ok || !data.ok) throw new Error(data.error || "Gagal menghapus dokumen.");
      setDocuments((prev) => prev.filter((item) => item.id !== doc.id));
      setNotice(`Dokumen "${doc.name}" telah dihapus.`);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Gagal menghapus dokumen.");
    }
  }

  const counts = useMemo(() => {
    const map: Record<"all" | DocumentCategory, number> = {
      all: documents.length,
      personal: 0,
      work: 0,
      academic: 0,
      certificate: 0,
    };
    for (const doc of documents) {
      map[doc.category] = (map[doc.category] ?? 0) + 1;
    }
    return map;
  }, [documents]);

  const filteredDocs = useMemo(() => {
    const q = search.trim().toLowerCase();
    return documents.filter((doc) => {
      if (activeCategory !== "all" && doc.category !== activeCategory) return false;
      if (!q) return true;
      return (
        doc.name.toLowerCase().includes(q) ||
        doc.docType.toLowerCase().includes(q) ||
        doc.notes.toLowerCase().includes(q)
      );
    });
  }, [activeCategory, documents, search]);

  return (
    <div className="cms-vault-wrap">
      <div className="cms-vault-banner">
        <span className="cms-vault-lock" aria-hidden="true">🔒</span>
        <div>
          <strong>Brankas Dokumen Privat (Admin Only)</strong>
          <p>
            Semua file di sini (KTP, KK, Ijazah, dokumen kerja, dokumen kuliah) disimpan di PostgreSQL dan hanya dapat diakses saat login admin — tidak pernah muncul di halaman publik.
          </p>
        </div>
      </div>

      {notice && (
        <div className="cms-toast" role="status">
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice("")} aria-label="Tutup notifikasi">×</button>
        </div>
      )}
      {error && (
        <div className="cms-toast is-error" role="alert">
          <span>{error}</span>
          <button type="button" onClick={() => setError("")} aria-label="Tutup error">×</button>
        </div>
      )}

      {/* Upload Form Card */}
      <form className="cms-card cms-form-card cms-vault-upload-card" onSubmit={handleUpload}>
        <div className="cms-eyebrow">UPLOAD DOKUMEN BARU</div>
        <h2 style={{ marginBottom: 4 }}>Simpan file ke brankas pribadi</h2>
        <p style={{ marginTop: 0, marginBottom: 16 }}>
          Mendukung PDF, gambar (PNG/JPG/WEBP), Word, Excel, PowerPoint, TXT, CSV, dan ZIP hingga 15 MB.
        </p>

        <div className="cms-form-grid">
          <label className="cms-field">
            <span>Kategori dokumen</span>
            <select
              value={docCategory}
              onChange={(e) => handleCategoryChange(e.target.value as DocumentCategory)}
            >
              <option value="personal">Dokumen Pribadi (Ijazah, KTP, KK, dll)</option>
              <option value="work">Dokumen Pekerjaan (CV, Kontrak, Laporan)</option>
              <option value="academic">Dokumen Kuliah (KRS, KHS, Tugas, Skripsi)</option>
              <option value="certificate">Arsip Sertifikat (Privat)</option>
            </select>
          </label>

          <label className="cms-field">
            <span>Jenis dokumen</span>
            <select value={docType} onChange={(e) => setDocType(e.target.value)}>
              {categoryMeta[docCategory].presets.map((preset) => (
                <option key={preset} value={preset}>
                  {preset}
                </option>
              ))}
            </select>
          </label>

          <label className="cms-field">
            <span>Nama dokumen</span>
            <input
              type="text"
              value={docName}
              onChange={(e) => setDocName(e.target.value)}
              placeholder="Contoh: Ijazah S1 UPI / KTP Raden Mahesa / KRS Semester 6"
              required
            />
          </label>

          <label className="cms-field">
            <span>Catatan (opsional)</span>
            <input
              type="text"
              value={docNotes}
              onChange={(e) => setDocNotes(e.target.value)}
              placeholder="Nomor arsip, semester, atau keterangan singkat…"
            />
          </label>

          <div className="cms-field cms-field-full">
            <span>File dokumen</span>
            <div className="cms-vault-dropzone">
              <input
                id={fileInputId}
                type="file"
                accept=".pdf,.png,.jpg,.jpeg,.webp,.avif,.gif,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.txt,.csv,.md,.zip"
                style={{ display: "none" }}
                onChange={(e) => handleFilePick(e.target.files?.[0])}
                disabled={uploading}
              />
              <label htmlFor={fileInputId} className="cms-outline-button">
                {selectedFile ? "Ganti file" : "Pilih file dari perangkat"}
              </label>
              <span className="cms-vault-picked">
                {selectedFile
                  ? `${selectedFile.name} (${formatFileSize(selectedFile.size)})`
                  : "Belum ada file dipilih (maks 15 MB)"}
              </span>
              <button type="submit" className="cms-primary-button" disabled={uploading || !selectedFile}>
                {uploading ? "Mengunggah…" : "Simpan Dokumen"}
              </button>
            </div>
          </div>
        </div>
      </form>

      {/* Filter & Document List */}
      <div className="cms-card" style={{ marginTop: 18 }}>
        <div className="cms-vault-toolbar">
          <div className="cms-vault-tabs" role="tablist" aria-label="Filter kategori dokumen">
            {(
              [
                ["all", "Semua"],
                ["personal", "Pribadi"],
                ["work", "Pekerjaan"],
                ["academic", "Kuliah"],
                ["certificate", "Sertifikat"],
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={activeCategory === key}
                className={`cms-vault-tab ${activeCategory === key ? "is-active" : ""}`}
                onClick={() => setActiveCategory(key)}
              >
                {label} <span>{counts[key]}</span>
              </button>
            ))}
          </div>

          <input
            type="search"
            className="cms-vault-search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama, jenis, atau catatan dokumen…"
            aria-label="Cari dokumen"
          />
        </div>

        {loading ? (
          <div className="cms-empty-state">Memuat dokumen dari database…</div>
        ) : filteredDocs.length === 0 ? (
          <div className="cms-empty-state">
            {documents.length === 0
              ? "Belum ada dokumen yang disimpan. Upload KTP, KK, Ijazah, dokumen kerja, atau file kuliah melalui formulir di atas."
              : "Tidak ada dokumen yang sesuai dengan filter atau pencarian."}
          </div>
        ) : (
          <div className="cms-vault-grid">
            {filteredDocs.map((doc) => {
              const isImage = doc.mimeType.startsWith("image/");
              const badge = fileBadgeLabel(doc.mimeType);
              return (
                <article key={doc.id} className="cms-vault-card">
                  <div className="cms-vault-card-head">
                    {isImage ? (
                      <div className="cms-vault-thumb">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={doc.url} alt={doc.name} />
                      </div>
                    ) : (
                      <div className={`cms-vault-badge is-${badge.toLowerCase()}`}>{badge}</div>
                    )}
                    <div className="cms-vault-meta">
                      <span className="cms-vault-cat-pill">{categoryMeta[doc.category].label}</span>
                      {doc.docType && <span className="cms-vault-type-pill">{doc.docType}</span>}
                    </div>
                  </div>

                  <div className="cms-vault-body">
                    <strong title={doc.name}>{doc.name}</strong>
                    {doc.notes && <p>{doc.notes}</p>}
                    <small>
                      {formatFileSize(doc.size)} · Diunggah {formatDate(doc.createdAt)}
                    </small>
                  </div>

                  <div className="cms-vault-actions">
                    <a
                      href={doc.url}
                      target="_blank"
                      rel="noreferrer"
                      className="cms-outline-button cms-vault-btn"
                    >
                      Lihat
                    </a>
                    <a
                      href={`${doc.url}?download=1`}
                      className="cms-outline-button cms-vault-btn"
                    >
                      Unduh
                    </a>
                    <button
                      type="button"
                      className="cms-danger-button cms-vault-btn"
                      onClick={() => void handleDelete(doc)}
                    >
                      Hapus
                    </button>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
