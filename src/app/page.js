"use client";

import { useEffect, useMemo, useState } from "react";
import axios from "axios";
import clsx from "clsx";
import dynamic from "next/dynamic";
import { AnimatePresence, motion } from "framer-motion";
import toast from "react-hot-toast";
import {
  ArrowRight,
  CheckCircle2,
  Download,
  FileText,
  Gauge,
  Globe2,
  Layers,
  Lock,
  ShieldCheck,
  Sparkles,
  Trash2,
  UploadCloud,
  Users,
  WandSparkles,
} from "lucide-react";

const ScreenshotEditor = dynamic(() => import("./components/ScreenshotEditor"), {
  ssr: false,
});

const ACCEPTED_TYPES = ["image/png", "image/jpeg", "image/webp"];
const ACCEPTED_EXTENSIONS = ["png", "jpg", "jpeg", "webp"];
const TARGET_FORMATS = ["webp", "jpeg", "png"];

const HIGHLIGHTS = [
  { label: "Supported formats", value: "PNG, JPEG, WebP" },
  { label: "Batch export", value: "ZIP download for multiple files" },
  { label: "Privacy mode", value: "Screenshot editing runs in your browser" },
];

const FEATURES = [
  {
    title: "High-speed conversion",
    description: "Batch convert PNG, JPEG, and WebP with production-tuned output settings.",
    icon: Gauge,
  },
  {
    title: "Privacy-first screenshot editing",
    description: "Clipboard edits run directly in your browser with no upload required.",
    icon: Lock,
  },
  {
    title: "Built for global teams",
    description: "Consistent outputs for engineering, product, support, and marketing workflows.",
    icon: Globe2,
  },
  {
    title: "Simple adoption",
    description: "No account friction. Open, drop files, export, and continue your workflow.",
    icon: Users,
  },
];

const STEPS = [
  {
    title: "Drop images or paste a screenshot",
    body: "Start with file upload for batch conversion or use clipboard mode for quick edits.",
  },
  {
    title: "Choose output settings",
    body: "Select target format and optimization profile based on quality or file-size priority.",
  },
  {
    title: "Export instantly",
    body: "Single files download directly. Multi-file jobs are packaged into a ready ZIP archive.",
  },
];

const cardAnimation = {
  initial: { opacity: 0, y: 12 },
  animate: { opacity: 1, y: 0 },
  exit: { opacity: 0, y: -8 },
  transition: { duration: 0.25, ease: "easeOut" },
};

function formatBytes(bytes) {
  if (!bytes) {
    return "0 B";
  }

  const units = ["B", "KB", "MB", "GB"];
  const power = Math.min(Math.floor(Math.log(bytes) / Math.log(1024)), units.length - 1);
  const value = bytes / 1024 ** power;
  return `${value.toFixed(power === 0 ? 0 : 1)} ${units[power]}`;
}

function filenameFromDisposition(header) {
  if (!header) {
    return null;
  }

  const utfMatch = header.match(/filename\*=UTF-8''([^;]+)/i);
  if (utfMatch?.[1]) {
    return decodeURIComponent(utfMatch[1]);
  }

  const simpleMatch = header.match(/filename="?([^";]+)"?/i);
  return simpleMatch?.[1] || null;
}

function isAcceptedFile(file) {
  if (ACCEPTED_TYPES.includes(file.type)) {
    return true;
  }

  const extension = file.name?.split(".")?.pop()?.toLowerCase();
  return extension ? ACCEPTED_EXTENSIONS.includes(extension) : false;
}

async function getAxiosErrorMessage(error) {
  const fallback = "Conversion failed";
  const data = error?.response?.data;

  if (!data) {
    return fallback;
  }

  if (typeof data === "string") {
    return data;
  }

  if (typeof Blob !== "undefined" && data instanceof Blob) {
    const mimeType = data.type || "";
    if (mimeType.includes("application/json") || mimeType.includes("text/")) {
      try {
        const parsed = JSON.parse(await data.text());
        return parsed?.error || fallback;
      } catch {
        return fallback;
      }
    }
  }

  if (typeof data === "object" && data?.error) {
    return data.error;
  }

  return fallback;
}

export default function Home() {
  const [tab, setTab] = useState("convert");
  const [files, setFiles] = useState([]);
  const [targetFormat, setTargetFormat] = useState("webp");
  const [compress, setCompress] = useState(true);
  const [loading, setLoading] = useState(false);
  const [progress, setProgress] = useState(0);
  const [pastedImage, setPastedImage] = useState(null);
  const [pastedFormat, setPastedFormat] = useState("png");
  const [pastedName, setPastedName] = useState("capture");
  const [isDragOver, setIsDragOver] = useState(false);

  const currentFormat = useMemo(() => {
    if (!files.length) {
      return "-";
    }

    const first = files[0]?.type?.split("/")?.[1];
    return first ? first.toUpperCase() : "IMAGE";
  }, [files]);

  const downloadText = useMemo(() => {
    if (loading) {
      return "Processing";
    }

    if (!files.length) {
      return "Select files";
    }

    if (files.length > 1) {
      return `Download ZIP (${files.length})`;
    }

    const base = files[0].name.replace(/\.[^/.]+$/, "");
    return `Download ${base}.${targetFormat}`;
  }, [files, loading, targetFormat]);

  const totalSize = useMemo(
    () => files.reduce((sum, file) => sum + (file.size || 0), 0),
    [files]
  );

  const setIncomingFiles = (incomingFiles) => {
    const list = incomingFiles instanceof FileList ? Array.from(incomingFiles) : incomingFiles;
    const valid = list.filter((file) => isAcceptedFile(file));

    if (!valid.length) {
      toast.error("Use PNG, JPEG, or WebP files.");
      return;
    }

    if (valid.length !== list.length) {
      toast("Some files were skipped due to unsupported format.", { icon: "!" });
    }

    setFiles(valid);
  };

  const clearFiles = () => setFiles([]);

  useEffect(() => {
    const handlePaste = (event) => {
      const items = event.clipboardData?.items;
      if (!items) {
        return;
      }

      for (const item of items) {
        if (item.type.startsWith("image/")) {
          const blob = item.getAsFile();
          if (blob) {
            setPastedImage(blob);
            toast.success("Screenshot pasted");
            setTab("paste");
          }
          break;
        }
      }
    };

    window.addEventListener("paste", handlePaste);
    return () => window.removeEventListener("paste", handlePaste);
  }, []);

  const handleConvert = async () => {
    if (!files.length) return;

    setLoading(true);
    setProgress(10);

    try {
      const formData = new FormData();
      files.forEach((file) => formData.append("files", file));
      formData.append("targetFormat", targetFormat);
      formData.append("compress", String(compress));

      const response = await axios.post("/api/convert", formData, {
        responseType: "blob",
        onUploadProgress: (progressEvent) => {
          if (progressEvent.total) {
            const percentCompleted = Math.round((progressEvent.loaded * 100) / progressEvent.total);
            setProgress(percentCompleted);
          }
        }
      });

      const filename = filenameFromDisposition(response.headers["content-disposition"])
        || (files.length > 1 ? "converted.zip" : `converted.${targetFormat}`);

      const url = window.URL.createObjectURL(new Blob([response.data]));
      const link = document.createElement("a");
      link.href = url;
      link.setAttribute("download", filename);
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.URL.revokeObjectURL(url);

      toast.success("Conversion complete");
    } catch (error) {
      const msg = await getAxiosErrorMessage(error);
      toast.error(msg);
    } finally {
      setLoading(false);
      setProgress(0);
    }
  };

  return (
    <div className="min-h-screen bg-[#050505] text-zinc-300 font-sans selection:bg-cyan-500/30 flex flex-col relative overflow-hidden">
      {/* Dynamic Ambient Background */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden">
        <motion.div
          animate={{
            scale: [1, 1.1, 1],
            opacity: [0.15, 0.25, 0.15],
          }}
          transition={{ duration: 8, repeat: Infinity, ease: "easeInOut" }}
          className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-cyan-600/20 rounded-full blur-[120px]"
        />
        <motion.div
          animate={{
            scale: [1, 1.2, 1],
            opacity: [0.1, 0.2, 0.1],
          }}
          transition={{ duration: 10, repeat: Infinity, ease: "easeInOut", delay: 2 }}
          className="absolute bottom-[-10%] right-[-10%] w-[60%] h-[60%] bg-emerald-600/10 rounded-full blur-[120px]"
        />
        <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-[0.03] mix-blend-overlay"></div>
      </div>

      {/* Navbar */}
      <nav className="flex items-center justify-between px-6 py-4 border-b border-white/5 bg-[#050505]/60 backdrop-blur-xl sticky top-0 z-50">
        <div className="flex items-center gap-3 text-zinc-100 font-medium tracking-wide">
          <div className="flex items-center justify-center p-1.5 rounded-xl bg-white/5 border border-white/10 shadow-[0_0_20px_rgba(34,211,238,0.15)] relative overflow-hidden group">
            <div className="absolute inset-0 bg-gradient-to-br from-cyan-500/10 to-emerald-500/10 opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
            <svg width="22" height="22" viewBox="0 0 100 100" fill="none" className="drop-shadow-md relative z-10 transition-transform duration-300 group-hover:scale-110">
              <defs>
                <linearGradient id="magicGradient" x1="10%" y1="10%" x2="90%" y2="90%">
                  <stop offset="0%" stopColor="#22d3ee" />
                  <stop offset="100%" stopColor="#10b981" />
                </linearGradient>
              </defs>
              <path d="M50 10 C50 32, 68 50, 90 50 C68 50, 50 68, 50 90 C50 68, 32 50, 10 50 C32 50, 50 32, 50 10 Z" fill="url(#magicGradient)" />
              <circle cx="50" cy="50" r="8" fill="#ffffff" opacity="0.9" />
              <path d="M75 25 C75 32, 82 35, 90 35 C82 35, 75 38, 75 45 C75 38, 68 35, 60 35 C68 35, 75 32, 75 25 Z" fill="#22d3ee" opacity="0.8" />
              <path d="M25 75 C25 80, 30 82, 35 82 C30 82, 25 84, 25 89 C25 84, 20 82, 15 82 C20 82, 25 80, 25 75 Z" fill="#10b981" opacity="0.8" />
            </svg>
          </div>
          <span className="text-lg tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-zinc-100 to-zinc-400 font-bold">Image Magic Pro</span>
        </div>
        <a href="https://github.com/vardhan12178/image-magic-pro" target="_blank" rel="noreferrer" className="text-zinc-500 hover:text-zinc-200 transition-colors bg-white/5 hover:bg-white/10 p-2 rounded-full backdrop-blur-md border border-white/5">
          <svg viewBox="0 0 24 24" width="20" height="20" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round"><path d="M9 19c-5 1.5-5-2.5-7-3m14 6v-3.87a3.37 3.37 0 0 0-.94-2.61c3.14-.35 6.44-1.54 6.44-7A5.44 5.44 0 0 0 20 4.77 5.07 5.07 0 0 0 19.91 1S18.73.65 16 2.48a13.38 13.38 0 0 0-7 0C6.27.65 5.09 1 5.09 1A5.07 5.07 0 0 0 5 4.77a5.44 5.44 0 0 0-1.5 3.78c0 5.42 3.3 6.61 6.44 7A3.37 3.37 0 0 0 9 18.13V22"></path></svg>
        </a>
      </nav>

      <main className="flex-1 flex flex-col items-center justify-center p-4 sm:p-8 relative z-10 w-full">
        <div className="w-full max-w-3xl">
          <div className="text-center mb-10">
            <h1 className="text-4xl sm:text-5xl font-bold tracking-tight mb-4 text-transparent bg-clip-text bg-gradient-to-br from-white via-zinc-200 to-zinc-500 pb-1">
              Image Conversion & Editing
            </h1>
            <p className="text-zinc-400 text-sm sm:text-base max-w-xl mx-auto font-medium">
              A fast, local-first utility for converting image formats and quick screenshot annotations.
            </p>
          </div>

          <div className="bg-black/40 backdrop-blur-2xl border border-white/10 shadow-2xl shadow-black/50 rounded-2xl overflow-hidden flex flex-col ring-1 ring-white/5">
            {/* Tabs */}
            <div className="flex p-2 border-b border-white/5 bg-white/[0.02]">
              <button
                onClick={() => setTab("convert")}
                className={clsx(
                  "relative flex-1 flex items-center justify-center gap-2 py-3 text-sm font-medium rounded-xl transition-all",
                  tab === "convert" ? "text-white" : "text-zinc-500 hover:text-zinc-300"
                )}
              >
                {tab === "convert" && (
                  <motion.div
                    layoutId="activeTab"
                    className="absolute inset-0 bg-white/10 rounded-xl"
                    transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                  />
                )}
                <Layers size={16} className="relative z-10" />
                <span className="relative z-10">Batch Convert</span>
              </button>
              <button
                onClick={() => setTab("paste")}
                className={clsx(
                  "relative flex-1 flex items-center justify-center gap-2 py-3 text-sm font-medium rounded-xl transition-all",
                  tab === "paste" ? "text-white" : "text-zinc-500 hover:text-zinc-300"
                )}
              >
                {tab === "paste" && (
                  <motion.div
                    layoutId="activeTab"
                    className="absolute inset-0 bg-white/10 rounded-xl"
                    transition={{ type: "spring", bounce: 0.2, duration: 0.6 }}
                  />
                )}
                <WandSparkles size={16} className="relative z-10" />
                <span className="relative z-10">Screenshot Editor</span>
              </button>
            </div>

            {/* Content */}
            <div className="p-6 sm:p-10 bg-transparent min-h-[420px] flex flex-col">
              <AnimatePresence mode="wait">
                {tab === "convert" ? (
                  <motion.div
                    key="convert"
                    initial={{ opacity: 0, y: 15, filter: "blur(4px)" }}
                    animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                    exit={{ opacity: 0, y: -15, filter: "blur(4px)" }}
                    transition={{ duration: 0.25, ease: "easeOut" }}
                    className="flex-1 flex flex-col"
                  >
                    <div
                      onDragOver={(e) => { e.preventDefault(); setIsDragOver(true); }}
                      onDragLeave={(e) => { e.preventDefault(); setIsDragOver(false); }}
                      onDrop={(e) => {
                        e.preventDefault();
                        setIsDragOver(false);
                        if (e.dataTransfer.files?.length) {
                          setIncomingFiles(e.dataTransfer.files);
                        }
                      }}
                      className={clsx(
                        "group relative flex-1 rounded-2xl border border-dashed transition-all duration-300 flex flex-col items-center justify-center text-center p-8 overflow-hidden",
                        isDragOver ? "border-cyan-400 bg-cyan-400/10 scale-[1.02]" : "border-white/20 bg-white/[0.02] hover:border-white/40 hover:bg-white/[0.04]"
                      )}
                    >
                      <input
                        type="file"
                        multiple
                        accept={ACCEPTED_TYPES.join(",")}
                        onChange={(e) => setIncomingFiles(e.target.files)}
                        className="absolute inset-0 cursor-pointer opacity-0 z-10"
                      />
                      <div className={clsx(
                        "mb-5 rounded-full p-4 transition-transform duration-500",
                        isDragOver ? "bg-cyan-500/20 text-cyan-400 scale-110" : "bg-white/5 text-zinc-400 group-hover:scale-110 group-hover:bg-white/10 group-hover:text-zinc-200"
                      )}>
                        <UploadCloud size={28} />
                      </div>
                      <p className="text-zinc-200 font-medium mb-1.5 text-lg">Click to upload or drag and drop</p>
                      <p className="text-zinc-500 text-sm">Supports PNG, JPEG, and WebP natively</p>

                      {/* Decorative ambient light inside the drop zone */}
                      <div className="absolute top-0 right-0 w-32 h-32 bg-cyan-500/10 rounded-full blur-[50px] pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-700" />
                    </div>

                    {files.length > 0 && (
                      <div className="mt-8 space-y-5">
                        <motion.div
                          initial={{ opacity: 0, y: 10 }}
                          animate={{ opacity: 1, y: 0 }}
                          className="flex items-center justify-between gap-3 bg-white/5 border border-white/10 rounded-xl w-full p-3 shadow-inner"
                        >
                          <div className="flex items-center gap-3 text-sm text-zinc-200 font-medium">
                            <div className="bg-emerald-500/20 p-1.5 rounded-md">
                              <CheckCircle2 size={16} className="text-emerald-400" />
                            </div>
                            {files.length} file(s) selected
                          </div>
                          <button
                            type="button"
                            onClick={clearFiles}
                            className="text-xs font-medium text-red-400 hover:text-red-300 flex items-center gap-1.5 transition-colors bg-red-500/10 hover:bg-red-500/20 px-3 py-1.5 rounded-lg"
                          >
                            <Trash2 size={14} /> Clear
                          </button>
                        </motion.div>

                        <div className="grid grid-cols-2 gap-5">
                          <div className="flex flex-col gap-2">
                            <label className="text-xs font-semibold tracking-wide text-zinc-500 uppercase">Target Format</label>
                            <div className="relative">
                              <select
                                value={targetFormat}
                                onChange={(e) => setTargetFormat(e.target.value)}
                                className="w-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 text-sm text-zinc-200 focus:outline-none focus:ring-1 focus:ring-cyan-500 focus:border-cyan-500 transition-all appearance-none cursor-pointer shadow-inner"
                              >
                                {TARGET_FORMATS.map((fmt) => (
                                  <option key={fmt} value={fmt} className="bg-zinc-900">{fmt.toUpperCase()}</option>
                                ))}
                              </select>
                              <div className="absolute right-4 top-1/2 -translate-y-1/2 pointer-events-none text-zinc-500">
                                <svg width="12" height="8" viewBox="0 0 12 8" fill="none" xmlns="http://www.w3.org/2000/svg">
                                  <path d="M1 1.5L6 6.5L11 1.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
                                </svg>
                              </div>
                            </div>
                          </div>
                          <div className="flex flex-col gap-2">
                            <label className="text-xs font-semibold tracking-wide text-zinc-500 uppercase">Optimization</label>
                            <label className="flex items-center gap-3 h-full bg-black/40 border border-white/10 rounded-xl px-4 py-3 cursor-pointer transition-all hover:bg-white/5 hover:border-white/20 shadow-inner group">
                              <input
                                type="checkbox"
                                checked={compress}
                                onChange={(e) => setCompress(e.target.checked)}
                                className="rounded-[4px] w-4 h-4 bg-zinc-800 border-white/20 text-cyan-500 focus:ring-cyan-500/30 transition-all cursor-pointer"
                              />
                              <span className="text-sm text-zinc-300 group-hover:text-zinc-100 transition-colors font-medium">Compress output</span>
                            </label>
                          </div>
                        </div>

                        <button
                          type="button"
                          onClick={handleConvert}
                          disabled={loading || files.length === 0}
                          className={clsx(
                            "w-full flex items-center justify-center gap-2 py-3.5 rounded-xl font-medium text-sm transition-all shadow-lg overflow-hidden relative",
                            loading || files.length === 0
                              ? "bg-white/5 text-zinc-500 cursor-not-allowed border border-white/5"
                              : "bg-gradient-to-r from-zinc-100 to-zinc-300 text-black hover:from-white hover:to-white hover:shadow-cyan-500/20 active:scale-[0.98] border border-transparent shadow-xl"
                          )}
                        >
                          <span className="relative z-10 flex items-center gap-2">
                            <Download size={18} />
                            {downloadText}
                          </span>
                          {/* Shiny overlay effect on hover */}
                          {!(loading || files.length === 0) && (
                            <div className="absolute inset-0 -translate-x-full hover:animate-[shimmer_1.5s_infinite] bg-gradient-to-r from-transparent via-white/40 to-transparent z-0" />
                          )}
                        </button>

                        {loading && (
                          <motion.div
                            initial={{ opacity: 0, height: 0 }}
                            animate={{ opacity: 1, height: "auto" }}
                            className="h-1.5 w-full bg-white/5 rounded-full overflow-hidden border border-white/5 p-px"
                          >
                            <div
                              className="h-full bg-gradient-to-r from-cyan-400 to-emerald-400 rounded-full transition-all duration-300 ease-out shadow-[0_0_10px_rgba(34,211,238,0.5)]"
                              style={{ width: Math.max(1, Math.min(100, progress)) + '%' }}
                            />
                          </motion.div>
                        )}
                      </div>
                    )}
                  </motion.div>
                ) : (
                  <motion.div
                    key="paste"
                    initial={{ opacity: 0, y: 15, filter: "blur(4px)" }}
                    animate={{ opacity: 1, y: 0, filter: "blur(0px)" }}
                    exit={{ opacity: 0, y: -15, filter: "blur(4px)" }}
                    transition={{ duration: 0.25, ease: "easeOut" }}
                    className="flex-1 flex flex-col"
                  >
                    {pastedImage ? (
                      <ScreenshotEditor
                        image={pastedImage}
                        name={pastedName}
                        format={pastedFormat}
                        setFormat={setPastedFormat}
                        setName={setPastedName}
                      />
                    ) : (
                      <div className="flex-1 flex flex-col items-center justify-center text-center p-8 bg-black/20 border border-white/5 rounded-2xl shadow-inner relative overflow-hidden group">
                        <div className="absolute inset-0 bg-gradient-to-b from-white/[0.03] to-transparent pointer-events-none" />
                        <div className="mb-6 rounded-2xl bg-gradient-to-br from-zinc-800/80 to-zinc-900/80 p-5 text-zinc-300 shadow-xl border border-white/10 transition-transform duration-500 group-hover:scale-110 group-hover:shadow-cyan-500/10 group-hover:border-white/20">
                          <WandSparkles size={32} />
                        </div>
                        <h3 className="text-xl text-zinc-100 font-semibold mb-3 tracking-tight">Ready for Clipboard</h3>
                        <p className="text-zinc-400 text-sm max-w-[280px] leading-relaxed">
                          Press <kbd className="px-2 py-1 rounded-md bg-zinc-800 border border-zinc-700 shadow-sm text-xs font-mono text-zinc-200 mx-1">Ctrl+V</kbd> to paste a screenshot and open the rapid editor.
                        </p>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
