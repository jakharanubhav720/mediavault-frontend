"use client";

import Link from "next/link";
import { Layers3, Images, Clapperboard, LayoutGrid, HardDrive, Search, Upload, BrainCircuit, Home as HomeIcon, FolderOpen, Database, ArrowUpRight, Info, Bell, ChevronDown, Code2, PanelsTopLeft, Sparkles, ImagePlus, CloudUpload, RefreshCw, Trash2, RotateCcw } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";

type Media = {
  id: number; filename: string; media_type: string; size_bytes?: number;
  created_at?: string; deleted_at?: string; description?: string; url?: string; similarity?: number; match_percent?: number;
};
const DEFAULT_API = typeof window !== "undefined" && ["localhost", "127.0.0.1"].includes(window.location.hostname)
  ? "http://127.0.0.1:8000"
  : "https://mediavault-mpp4.onrender.com";
const API = (process.env.NEXT_PUBLIC_MEDIAVAULT_API_URL || DEFAULT_API).replace(/\/$/, "");
const pages = ["Home", "Media Library", "Upload Media", "AI Search", "Recycle Bin", "About"] as const;
type Page = typeof pages[number];
type StoragePart = { bytes:number; count?:number };
type StorageUsage = { photos:StoragePart; videos:StoragePart; database:StoragePart; backend:StoragePart; ai_models:StoragePart; cloud_storage?: { enabled:boolean; configured:boolean; bytes:number; count:number; error?:string|null }; backend_total_bytes:number; scope_note:string };

export default function Home() {
  const [page, setPage] = useState<Page>("Home");

  function navigateToPage(nextPage: Page) {
    setPage(nextPage);
    window.scrollTo({ top: 0, behavior: "smooth" });
  }
  const [themeMode, setThemeMode] = useState<"system" | "light" | "dark">("system");
  const [activeHeaderPanel, setActiveHeaderPanel] = useState<"search" | "notifications" | "profile" | null>(null);
  const [profileName, setProfileName] = useState("Anubhav");
  const [nameDraft, setNameDraft] = useState("Anubhav");
  const [editingProfileName, setEditingProfileName] = useState(false);

  useEffect(() => {
    const savedName = window.localStorage.getItem("mediavault-profile-name");
    if (savedName?.trim()) { setProfileName(savedName.trim()); setNameDraft(savedName.trim()); }
    const saved = window.localStorage.getItem("mediavault-theme");
    if (saved === "light" || saved === "dark" || saved === "system") setThemeMode(saved);
  }, []);
  useEffect(() => {
    const root = document.documentElement;
    const applyTheme = () => {
      const resolved = themeMode === "system" ? (window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark") : themeMode;
      root.dataset.theme = resolved;
      root.style.colorScheme = resolved;
    };
    applyTheme();
    window.localStorage.setItem("mediavault-theme", themeMode);
    const media = window.matchMedia("(prefers-color-scheme: light)");
    media.addEventListener("change", applyTheme);
    return () => media.removeEventListener("change", applyTheme);
  }, [themeMode]);
  const cycleTheme = () => setThemeMode(mode => mode === "system" ? "light" : mode === "light" ? "dark" : "system");
  const themeLabel = themeMode === "system" ? "System theme" : themeMode === "light" ? "Light theme" : "Dark theme";
  const themeIcon = themeMode === "system" ? "◐" : themeMode === "light" ? "☀" : "☾";
  const [items, setItems] = useState<Media[]>([]);
  const [trashItems, setTrashItems] = useState<Media[]>([]);
  const [trashFilter, setTrashFilter] = useState<"Image" | "Video">("Image");
  const [trashLoading, setTrashLoading] = useState(false);
  const [status, setStatus] = useState("");
  const [apiOk, setApiOk] = useState<boolean | null>(null);
  const [storageOpen, setStorageOpen] = useState(false);
  const [storageLoading, setStorageLoading] = useState(false);
  const [storageError, setStorageError] = useState("");
  const [storageUsage, setStorageUsage] = useState<StorageUsage | null>(null);
  const [frontendAssetBytes, setFrontendAssetBytes] = useState(0);
  const [search, setSearch] = useState("");

  const searchInputRef = useRef<HTMLInputElement | null>(null);
  const [filter, setFilter] = useState("Image");
  const [sortBySize, setSortBySize] = useState(false);
  const [aiQuery, setAiQuery] = useState("");
  const [aiResults, setAiResults] = useState<Media[]>([]);
  const [searchResultType, setSearchResultType] = useState<"Image" | "Video">("Image");
  const [visualFile, setVisualFile] = useState<File | null>(null);
  const [dragActive, setDragActive] = useState(false);
  const [busy, setBusy] = useState(false);
  const [editorItem, setEditorItem] = useState<Media | null>(null);
  const [editRotation, setEditRotation] = useState(0);
  const [editFlip, setEditFlip] = useState(false);
  const [editBrightness, setEditBrightness] = useState(100);
  const [editContrast, setEditContrast] = useState(100);
  const [editSaturation, setEditSaturation] = useState(100);
  const [editCrop, setEditCrop] = useState("Original");
  const [videoEditorItem, setVideoEditorItem] = useState<Media | null>(null);
  const [videoObjectUrl, setVideoObjectUrl] = useState("");
  const [videoDuration, setVideoDuration] = useState(0);
  const [videoTrimStart, setVideoTrimStart] = useState(0);
  const [videoTrimEnd, setVideoTrimEnd] = useState(0);
  const [videoRotation, setVideoRotation] = useState(0);
  const [videoBrightness, setVideoBrightness] = useState(100);
  const [videoContrast, setVideoContrast] = useState(100);
  const [videoSaturation, setVideoSaturation] = useState(100);
  const [videoMuted, setVideoMuted] = useState(false);
  const [videoExporting, setVideoExporting] = useState(false);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const videoCanvasRef = useRef<HTMLCanvasElement | null>(null);

  async function loadMedia() {
    try {
      const r = await fetch(`${API}/media`, { cache: "no-store" });
      if (!r.ok) throw new Error(`API returned ${r.status}`);
      const data = await r.json();
      setItems(Array.isArray(data.items) ? data.items : []);
      setApiOk(true);
    } catch (e) {
      setApiOk(false);
      setStatus(`Can't reach the backend (${e instanceof Error ? e.message : "connection error"}). Check the Render service and its CORS_ORIGINS setting.`);
    }
  }
  async function loadTrash() {
    setTrashLoading(true);
    try {
      const response = await fetch(`${API}/trash`, { cache: "no-store" });
      const data = await response.json();
      if (!response.ok) throw new Error(data.detail || `HTTP ${response.status}`);
      setTrashItems(Array.isArray(data.items) ? data.items : []);
    } catch (error) { setStatus(`Recycle Bin could not load: ${error instanceof Error ? error.message : "connection error"}`); }
    finally { setTrashLoading(false); }
  }
  useEffect(() => { if (page === "Recycle Bin") void loadTrash(); }, [page]);
  async function restoreItem(item: Media) {
    try {
      const response = await fetch(`${API}/trash/${item.id}/restore`, { method: "POST" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.detail || `HTTP ${response.status}`);
      setStatus(`${item.filename} restored to My Media.`);
      await Promise.all([loadTrash(), loadMedia()]);
    } catch (error) { setStatus(`Restore failed: ${error instanceof Error ? error.message : "error"}`); }
  }
  async function permanentlyDeleteItem(item: Media) {
    if (!confirm(`Permanently delete ${item.filename}? This cannot be undone.`)) return;
    try {
      const response = await fetch(`${API}/trash/${item.id}`, { method: "DELETE" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.detail || `HTTP ${response.status}`);
      setStatus(`${item.filename} permanently deleted.`);
      await loadTrash();
    } catch (error) { setStatus(`Permanent deletion failed: ${error instanceof Error ? error.message : "error"}`); }
  }

  async function openStorageDetails() {
    setStorageOpen(true);
    setStorageLoading(true);
    setStorageError("");
    try {
      const resources = performance.getEntriesByType("resource") as PerformanceResourceTiming[];
      const measured = resources
        .filter((entry) => {
          try {
            const url = new URL(entry.name);
            return url.origin === window.location.origin && !url.pathname.startsWith("/uploads/") && !url.pathname.startsWith("/api/");
          } catch { return false; }
        })
        .reduce((sum, entry) => sum + (entry.transferSize || entry.encodedBodySize || 0), 0);
      setFrontendAssetBytes(measured);
      const response = await fetch(`${API}/storage/usage`, { cache: "no-store" });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.detail || `Storage API returned ${response.status}`);
      setStorageUsage(data as StorageUsage);
    } catch (error) {
      setStorageError(error instanceof Error ? error.message : "Could not load storage details.");
    } finally {
      setStorageLoading(false);
    }
  }
  const formatStorage = (value:number) => {
    if (!value) return "0 B";
    const units = ["B", "KB", "MB", "GB", "TB"];
    const index = Math.min(Math.floor(Math.log(value) / Math.log(1024)), units.length - 1);
    return `${(value / Math.pow(1024, index)).toFixed(index === 0 ? 0 : 2)} ${units[index]}`;
  }
  useEffect(() => { void loadMedia(); }, []);
  useEffect(() => {
    const requestedTab = new URLSearchParams(window.location.search).get("tab");
    if (requestedTab && pages.includes(requestedTab as Page)) {
      setPage(requestedTab as Page);
      window.history.replaceState({}, "", window.location.pathname);
    }
  }, []);
  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPage("Home");
        window.setTimeout(() => searchInputRef.current?.focus(), 0);
      }
      if (event.key === "Escape") setActiveHeaderPanel(null);
    };
    const closeOnOutsideClick = (event: PointerEvent) => {
      const target = event.target as HTMLElement | null;
      if (target && !target.closest(".dashboard-search, .search-suggestions, .notification-wrap, .profile-wrap")) setActiveHeaderPanel(null);
    };
    window.addEventListener("keydown", handleShortcut);
    document.addEventListener("pointerdown", closeOnOutsideClick);
    return () => {
      window.removeEventListener("keydown", handleShortcut);
      document.removeEventListener("pointerdown", closeOnOutsideClick);
    };
  }, []);

  const filtered = useMemo(() => {
    const result = items.filter((item) => {
      const matchesType = filter === "All" || item.media_type === filter;
      const q = search.toLowerCase();
      return matchesType && (!q || `${item.filename} ${item.description || ""}`.toLowerCase().includes(q));
    });
    return sortBySize ? result.sort((a, b) => (b.size_bytes || 0) - (a.size_bytes || 0)) : result;
  }, [items, search, filter, sortBySize]);
  const searchMatches = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return items.slice(0, 4);
    return items.filter((item) => `${item.filename} ${item.description || ""} ${item.media_type}`.toLowerCase().includes(q)).slice(0, 6);
  }, [items, search]);
  const images = items.filter((x) => x.media_type === "Image").length;
  const videos = items.filter((x) => x.media_type === "Video").length;
  const bytes = items.reduce((n, x) => n + (x.size_bytes || 0), 0);
  const photoBytes = items.filter((item) => item.media_type === "Image").reduce((sum, item) => sum + (item.size_bytes || 0), 0);
  const videoBytes = items.filter((item) => item.media_type === "Video").reduce((sum, item) => sum + (item.size_bytes || 0), 0);
  const totalTrackedStorage = photoBytes + videoBytes + (storageUsage?.database.bytes || 0) + (storageUsage?.backend.bytes || 0) + (storageUsage?.ai_models.bytes || 0) + frontendAssetBytes;
  const recentItems = items.slice(0, 4);
  const photoSearchResults = aiResults.filter((item) => item.media_type === "Image");
  const videoSearchResults = aiResults.filter((item) => item.media_type === "Video");
  const mediaUrl = (item: Media) => item.url?.startsWith("http") ? item.url : `${API}${item.url || ""}`;

  async function uploadFiles(fileList: FileList | File[]) {
    const files = Array.from(fileList);
    if (!files.length) return;
    setBusy(true); setStatus("");
    let success = 0; const errors: string[] = [];
    for (const file of files) {
      const form = new FormData(); form.append("file", file);
      try {
        const r = await fetch(`${API}/media`, { method: "POST", body: form });
        if (!r.ok) { const d = await r.json().catch(() => ({})); throw new Error(d.detail || `HTTP ${r.status}`); }
        success++;
      } catch (err) { errors.push(`${file.name}: ${err instanceof Error ? err.message : "upload failed"}`); }
    }
    setStatus(`${success} file(s) uploaded.${errors.length ? ` Errors: ${errors.join("; ")}` : ""}`);
    await loadMedia(); setBusy(false);
  }
  async function runAiSearch() {
    if (!aiQuery.trim()) { setStatus("Enter a description to search."); return; }
    setBusy(true); setStatus("Searching indexed media…");
    try {
      const r = await fetch(`${API}/search/ai?q=${encodeURIComponent(aiQuery.trim())}`);
      const data = await r.json(); if (!r.ok) throw new Error(data.detail || `HTTP ${r.status}`);
      setAiResults(data.items || []); setStatus(`${data.count ?? (data.items || []).length} result(s) found.`);
    } catch (e) { setStatus(`AI search failed: ${e instanceof Error ? e.message : "connection error"}`); }
    setBusy(false);
  }
  async function runVisualSearch() {
    if (!visualFile) { setStatus("Choose a reference image first."); return; }
    setBusy(true); setStatus("Analyzing reference image…");
    const form = new FormData(); form.append("file", visualFile);
    try {
      const r = await fetch(`${API}/search/visual`, { method: "POST", body: form });
      const data = await r.json(); if (!r.ok) throw new Error(data.detail || `HTTP ${r.status}`);
      const list: Media[] = ((data.items || []) as Media[]).filter((item) => {
        const score = Number(item.match_percent ?? ((item.similarity ?? 0) * 100));
        return Number.isFinite(score) && score >= 0.05;
      }).slice().sort((a, b) => Number(b.match_percent ?? ((b.similarity ?? 0) * 100)) - Number(a.match_percent ?? ((a.similarity ?? 0) * 100)));
      setAiResults(list);
      if (!list.length) setStatus(data.not_indexed ? `No comparable images found. ${data.not_indexed} saved image(s) are not indexed yet - press "Re-index saved images".` : "No matching images found. Upload some images first.");
      else setStatus(`${list.length} image(s) ranked by visual similarity (highest match first).${data.not_indexed ? ` ${data.not_indexed} saved image(s) are not indexed yet.` : ""}`);
    } catch (e) { setStatus(`Visual search failed: ${e instanceof Error ? e.message : "connection error"}`); }
    setBusy(false);
  }
  async function runReindex() {
    setBusy(true); setStatus("Re-indexing saved images…");
    try {
      const r = await fetch(`${API}/media/reindex`, { method: "POST" });
      const data = await r.json(); if (!r.ok) throw new Error(data.detail || `HTTP ${r.status}`);
      setStatus(`Re-indexed ${data.updated} image(s).${data.failed_ids?.length ? ` ${data.failed_ids.length} could not be read (missing or invalid files).` : ""}`);
    } catch (e) { setStatus(`Re-index failed: ${e instanceof Error ? e.message : "connection error"}`); }
    setBusy(false);
  }
  function openEditor(item: Media) {
    setEditorItem(item);
    setEditRotation(0); setEditFlip(false);
    setEditBrightness(100); setEditContrast(100); setEditSaturation(100);
    setEditCrop("Original");
  }

  function resetEditor() {
    setEditRotation(0); setEditFlip(false);
    setEditBrightness(100); setEditContrast(100); setEditSaturation(100);
    setEditCrop("Original");
  }

  async function saveEditedImage(downloadOnly = false) {
    if (!editorItem) return;
    setBusy(true); setStatus("Rendering your edited photo…");
    let sourceUrl = "";
    try {
      // Fetch the original into a local blob so canvas export does not taint the canvas.
      const response = await fetch(mediaUrl(editorItem));
      if (!response.ok) throw new Error("Could not load the original image.");
      const sourceBlob = await response.blob();
      sourceUrl = URL.createObjectURL(sourceBlob);
      const image = new Image();
      image.src = sourceUrl;
      await new Promise<void>((resolve, reject) => {
        image.onload = () => resolve();
        image.onerror = () => reject(new Error("The image could not be decoded."));
      });

      const angle = ((editRotation % 360) + 360) % 360;
      const rotatedWidth = angle % 180 === 0 ? image.naturalWidth : image.naturalHeight;
      const rotatedHeight = angle % 180 === 0 ? image.naturalHeight : image.naturalWidth;
      const stage = document.createElement("canvas");
      stage.width = rotatedWidth; stage.height = rotatedHeight;
      const stageContext = stage.getContext("2d");
      if (!stageContext) throw new Error("Your browser could not create an image editor.");
      stageContext.translate(rotatedWidth / 2, rotatedHeight / 2);
      stageContext.rotate(angle * Math.PI / 180);
      stageContext.scale(editFlip ? -1 : 1, 1);
      stageContext.filter = `brightness(${editBrightness}%) contrast(${editContrast}%) saturate(${editSaturation}%)`;
      stageContext.drawImage(image, -image.naturalWidth / 2, -image.naturalHeight / 2);

      // Crop from the centre to the selected aspect ratio.
      let cropWidth = stage.width; let cropHeight = stage.height;
      const ratios: Record<string, number> = { "1:1": 1, "4:3": 4 / 3, "16:9": 16 / 9 };
      const targetRatio = ratios[editCrop];
      if (targetRatio) {
        if (cropWidth / cropHeight > targetRatio) cropWidth = cropHeight * targetRatio;
        else cropHeight = cropWidth / targetRatio;
      }
      const cropX = (stage.width - cropWidth) / 2;
      const cropY = (stage.height - cropHeight) / 2;
      const output = document.createElement("canvas");
      output.width = Math.max(1, Math.round(cropWidth));
      output.height = Math.max(1, Math.round(cropHeight));
      const outputContext = output.getContext("2d");
      if (!outputContext) throw new Error("Could not export the edited image.");
      outputContext.drawImage(stage, cropX, cropY, cropWidth, cropHeight, 0, 0, output.width, output.height);

      const editedBlob = await new Promise<Blob>((resolve, reject) => {
        output.toBlob((blob) => blob ? resolve(blob) : reject(new Error("Image export failed.")), "image/jpeg", .94);
      });
      const editedName = `edited-${editorItem.filename.replace(/\.[^.]+$/, "")}.jpg`;
      if (downloadOnly) {
        const downloadUrl = URL.createObjectURL(editedBlob);
        const link = document.createElement("a");
        link.href = downloadUrl; link.download = editedName; link.click();
        URL.revokeObjectURL(downloadUrl);
        setStatus("Edited photo downloaded. Your original is unchanged.");
      } else {
        // Save the edited result as a new library item; the original is never overwritten.
        const form = new FormData();
        form.append("file", editedBlob, editedName);
        const upload = await fetch(`${API}/media`, { method: "POST", body: form });
        const data = await upload.json().catch(() => ({}));
        if (!upload.ok) throw new Error(data.detail || `Upload failed with status ${upload.status}`);
        setStatus("Edited photo saved as a new item. Your original is unchanged.");
        setEditorItem(null);
        await loadMedia();
      }
    } catch (error) {
      setStatus(`Photo edit failed: ${error instanceof Error ? error.message : "Unknown error"}`);
    } finally {
      if (sourceUrl) URL.revokeObjectURL(sourceUrl);
      setBusy(false);
    }
  }


  async function openVideoEditor(item: Media) {
    setVideoEditorItem(item);
    setVideoDuration(0); setVideoTrimStart(0); setVideoTrimEnd(0);
    setVideoRotation(0); setVideoBrightness(100); setVideoContrast(100);
    setVideoSaturation(100); setVideoMuted(false);
    setVideoObjectUrl("");
    try {
      // Use a local blob URL so canvas-based video export can read the frames.
      const response = await fetch(mediaUrl(item));
      if (!response.ok) throw new Error("Could not load this video.");
      const blob = await response.blob();
      setVideoObjectUrl(URL.createObjectURL(blob));
    } catch (error) {
      setStatus(`Video editor could not load the file: ${error instanceof Error ? error.message : "network error"}`);
      setVideoEditorItem(null);
    }
  }

  function closeVideoEditor() {
    setVideoEditorItem(null);
    if (videoObjectUrl) URL.revokeObjectURL(videoObjectUrl);
    setVideoObjectUrl("");
  }

  async function exportEditedVideo(saveToLibrary: boolean) {
    const video = videoRef.current;
    const canvas = videoCanvasRef.current;
    if (!video || !canvas || !videoObjectUrl) return;
    // captureStream() on HTMLVideoElement is supported by modern browsers,
    // but is not included in every TypeScript DOM library version.
    const captureVideo = video as HTMLVideoElement & { captureStream?: () => MediaStream };
    if (!("MediaRecorder" in window) || typeof canvas.captureStream !== "function" || typeof captureVideo.captureStream !== "function") {
      setStatus("Video export is not supported by this browser. Try the latest Chrome or Edge.");
      return;
    }
    if (videoTrimEnd <= videoTrimStart) {
      setStatus("Choose a valid trim range. End time must be after start time.");
      return;
    }
    setVideoExporting(true); setStatus("Rendering edited video in your browser…");
    let animation = 0;
    try {
      const width = video.videoWidth || 1280;
      const height = video.videoHeight || 720;
      const rotated = videoRotation % 180 !== 0;
      canvas.width = rotated ? height : width;
      canvas.height = rotated ? width : height;
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("Could not initialize the video editor canvas.");

      const drawFrame = () => {
        if (!ctx || !video) return;
        ctx.save();
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.translate(canvas.width / 2, canvas.height / 2);
        ctx.rotate(videoRotation * Math.PI / 180);
        ctx.filter = `brightness(${videoBrightness}%) contrast(${videoContrast}%) saturate(${videoSaturation}%)`;
        ctx.drawImage(video, -width / 2, -height / 2, width, height);
        ctx.restore();
        if (!video.paused && !video.ended) animation = requestAnimationFrame(drawFrame);
      };

      await new Promise<void>((resolve, reject) => {
        const onSeeked = () => { video.removeEventListener("seeked", onSeeked); resolve(); };
        video.addEventListener("seeked", onSeeked);
        video.currentTime = videoTrimStart;
        if (Math.abs(video.currentTime - videoTrimStart) < .05) {
          video.removeEventListener("seeked", onSeeked); resolve();
        }
        window.setTimeout(() => reject(new Error("Video seek timed out.")), 10000);
      });

      const canvasStream = canvas.captureStream(30);
      const sourceStream = captureVideo.captureStream();
      const tracks = [...canvasStream.getVideoTracks(), ...(videoMuted ? [] : sourceStream.getAudioTracks())];
      const outputStream = new MediaStream(tracks);
      const mimeType = MediaRecorder.isTypeSupported("video/webm;codecs=vp9,opus")
        ? "video/webm;codecs=vp9,opus"
        : MediaRecorder.isTypeSupported("video/webm;codecs=vp8,opus") ? "video/webm;codecs=vp8,opus" : "video/webm";
      const recorder = new MediaRecorder(outputStream, { mimeType });
      const chunks: BlobPart[] = [];
      const finished = new Promise<Blob>((resolve, reject) => {
        recorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
        recorder.onerror = () => reject(new Error("Video rendering failed."));
        recorder.onstop = () => resolve(new Blob(chunks, { type: "video/webm" }));
      });
      video.onended = () => { if (recorder.state !== "inactive") recorder.stop(); };
      video.ontimeupdate = () => {
        if (video.currentTime >= videoTrimEnd && recorder.state !== "inactive") {
          video.pause(); recorder.stop();
        }
      };
      recorder.start(250);
      await video.play();
      drawFrame();
      await finished;
      cancelAnimationFrame(animation);
      video.ontimeupdate = null; video.onended = null;
      video.pause();
      tracks.forEach((track) => track.stop());
      sourceStream.getTracks().forEach((track) => track.stop());
      const outputBlob = new Blob(chunks, { type: "video/webm" });
      const baseName = videoEditorItem?.filename.replace(/\.[^.]+$/, "") || "mediavault-video";
      const outputName = `edited-${baseName}.webm`;
      if (saveToLibrary) {
        const form = new FormData();
        form.append("file", outputBlob, outputName);
        const response = await fetch(`${API}/media`, { method: "POST", body: form });
        const data = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(data.detail || `Upload failed with status ${response.status}`);
        setStatus("Edited video saved as a new library item. The original is unchanged.");
        closeVideoEditor();
        await loadMedia();
      } else {
        const url = URL.createObjectURL(outputBlob);
        const link = document.createElement("a");
        link.href = url; link.download = outputName; link.click();
        URL.revokeObjectURL(url);
        setStatus("Edited video downloaded as a WebM copy. The original is unchanged.");
      }
    } catch (error) {
      setStatus(`Video edit failed: ${error instanceof Error ? error.message : "Unknown error"}`);
    } finally {
      cancelAnimationFrame(animation);
      setVideoExporting(false);
    }
  }

  async function deleteItem(item: Media) {
    if (!confirm(`Remove ${item.filename}?`)) return;
    try {
      const r = await fetch(`${API}/media/${item.id}`, { method: "DELETE" });
      const data = await r.json().catch(() => ({})); if (!r.ok) throw new Error(data.detail || `HTTP ${r.status}`);
      setStatus(`${item.filename} moved to Recycle Bin.`); await Promise.all([loadMedia(), loadTrash()]);
    } catch (e) { setStatus(`Delete failed: ${e instanceof Error ? e.message : "error"}`); }
  }

  function cards(list: Media[]) {
    if (!list.length) return <div className="empty">No matching media found. Upload some files to get started.</div>;
    return <div className="media-grid">{list.map((item) => <article className="media-card" key={item.id}>
      {item.media_type === "Image" ? <img className="preview" src={mediaUrl(item)} alt={item.filename} /> : <video className="preview" src={mediaUrl(item)} controls />}
      <div className="card-body"><strong>{item.filename}</strong><p>{item.media_type} · {((item.size_bytes || 0) / 1024).toFixed(1)} KB</p>
      {item.description && item.description !== item.filename && <details><summary>AI description</summary><p>{item.description}</p></details>}
      {Array.isArray((item as any).tags) && (item as any).tags.length > 0 && <div className="mv-tag-list">{(item as any).tags.map((tag: any, index: number) => <span className="mv-tag" key={`${tag.tag}-${index}`}>{tag.tag}</span>)}</div>}

      {item.media_type === "Image" && <button className="button secondary small" onClick={() => openEditor(item)}>✦ Edit photo</button>}
      {item.media_type === "Video" && <button className="button secondary small" onClick={() => void openVideoEditor(item)}>✦ Edit video</button>}
      <button className="button secondary small" onClick={() => void deleteItem(item)}>Remove</button></div>
    </article>)}</div>;
  }

  return <main className={`shell ${page === "Home" ? "home-shell" : ""}`}>
    <header className={`topbar ${page === "Home" ? "dashboard-topbar" : ""}`}>{page === "Home" ? <>
      <div className="brand dashboard-brand"><img className="brand-logo" src="/mediavault-logo.svg" alt="MediaVault gallery logo"/><div className="brand-copy"><div className="brand-title">Media<span>Vault</span></div></div></div>
      <form className="dashboard-search-wrap" onSubmit={(event) => { event.preventDefault(); setFilter("All"); setSortBySize(false); setActiveHeaderPanel(null); navigateToPage("Media Library"); }}>
        <div className="dashboard-search"><Search size={20}/><input ref={searchInputRef} value={search} onFocus={() => setActiveHeaderPanel("search")} onChange={(event) => { setSearch(event.target.value); setActiveHeaderPanel("search"); }} placeholder="Search your media, collections, or tags…" autoComplete="off" aria-label="Search uploaded media"/><button type="button" className="search-clear" aria-label="Clear search" onClick={() => { setSearch(""); setActiveHeaderPanel("search"); searchInputRef.current?.focus(); }} style={{display:search ? "grid" : "none"}}>×</button><kbd>⌘ K</kbd></div>
        {activeHeaderPanel === "search" && <div className="search-suggestions" onMouseDown={(event) => event.preventDefault()}>
          <div className="search-suggestions-heading">{search.trim() ? "MATCHING MEDIA" : "RECENT UPLOADS"}</div>
          {searchMatches.length ? searchMatches.map((item) => <button type="button" className="search-suggestion" key={item.id} onClick={() => { setSearch(item.filename); setFilter("All"); setSortBySize(false); setActiveHeaderPanel(null); navigateToPage("Media Library"); }}><span className="search-suggestion-icon">{item.media_type === "Video" ? <Clapperboard size={17}/> : <Images size={17}/>}</span><span className="search-suggestion-copy"><strong>{item.filename}</strong><small>{item.media_type} · {(item.size_bytes || 0) / (1024 * 1024) < 1 ? `${Math.max(1,Math.round((item.size_bytes || 0)/1024))} KB` : `${((item.size_bytes || 0)/1048576).toFixed(1)} MB`}</small></span><ArrowUpRight size={15}/></button>) : <div className="search-no-results">No matching files found. Try another filename or keyword.</div>}
          <button type="submit" className="search-all-results">View all results for “{search.trim() || "recent uploads"}” <ArrowUpRight size={15}/></button>
        </div>}
      </form>
      <div className="dashboard-account">
        <div className="notification-wrap"><button type="button" className="notification-button" aria-label="Workspace notifications" aria-expanded={activeHeaderPanel === "notifications"} onClick={() => { setActiveHeaderPanel(current => current === "notifications" ? null : "notifications"); setEditingProfileName(false); }}><Bell size={20}/>{apiOk === false && <i className="notification-alert-dot"/>}</button>{activeHeaderPanel === "notifications" && <div className="header-popover notification-popover"><div className="popover-title-row"><strong>Workspace activity</strong><span className={apiOk ? "activity-pill online" : "activity-pill offline"}>{apiOk ? "Online" : "Offline"}</span></div><div className="activity-item"><span className={apiOk ? "activity-icon success" : "activity-icon warning"}><HardDrive size={16}/></span><span><strong>Backend connection</strong><small>{apiOk ? "MediaVault API is connected" : "Can't reach the MediaVault API"}</small></span></div><div className="activity-item"><span className="activity-icon"><Images size={16}/></span><span><strong>Media library</strong><small>{items.length} files · {images} photos · {videos} videos</small></span></div><div className="activity-item"><span className="activity-icon"><Upload size={16}/></span><span><strong>Latest upload</strong><small>{items[0]?.filename || "No uploads yet"}</small></span></div><button type="button" className="popover-action" onClick={() => { setActiveHeaderPanel(null); setFilter("All"); setSearch(""); navigateToPage("Media Library"); }}>Open media library <ArrowUpRight size={14}/></button></div>}</div>
        <div className="profile-wrap"><button type="button" className="profile-button" aria-expanded={activeHeaderPanel === "profile"} onClick={() => setActiveHeaderPanel(current => current === "profile" ? null : "profile")}><span className="profile-avatar">{profileName.trim().charAt(0).toUpperCase() || "A"}</span><strong>{profileName}</strong><ChevronDown size={16}/></button>{activeHeaderPanel === "profile" && <div className="header-popover profile-popover"><div className="profile-popover-name">Profile</div>{editingProfileName ? <form className="profile-edit-form" onSubmit={(event) => { event.preventDefault(); const next = nameDraft.trim(); if (!next) return; setProfileName(next); window.localStorage.setItem("mediavault-profile-name", next); setEditingProfileName(false); }}><label htmlFor="profile-owner-name">Display name</label><input id="profile-owner-name" value={nameDraft} maxLength={32} onChange={(event) => setNameDraft(event.target.value)} autoFocus/><div className="profile-edit-actions"><button type="button" onClick={() => { setNameDraft(profileName); setEditingProfileName(false); }}>Cancel</button><button type="submit" disabled={!nameDraft.trim()}>Save name</button></div></form> : <><div className="profile-owner-card"><span className="profile-avatar">{profileName.trim().charAt(0).toUpperCase() || "A"}</span><span><strong>{profileName}</strong><small>Local workspace owner</small></span></div><button type="button" onClick={() => { setNameDraft(profileName); setEditingProfileName(true); }}>Edit display name</button></>}<button type="button" onClick={cycleTheme}><span>{themeIcon}</span> Appearance: {themeMode === "system" ? "Auto" : themeMode === "light" ? "Light" : "Dark"}</button><button type="button" onClick={() => { setActiveHeaderPanel(null); navigateToPage("About"); }}>About MediaVault</button></div>}</div>
      </div>
    </> : <>
      <div className="brand"><img className="brand-logo" src="/mediavault-logo.svg" alt="MediaVault gallery logo"/><div className="brand-copy"><div className="brand-title">Media<span>Vault</span></div><div className="brand-caption">MULTIMEDIA DATABASE SYSTEM</div></div></div>
      <nav aria-label="Main navigation">{pages.map((p) => <button key={p} onClick={() => { navigateToPage(p); setStatus(""); }} className={`nav-button ${page === p ? "active" : ""}`}>{p}</button>)}<Link className="nav-button organize-nav" href="/organize" prefetch>✨ Organize</Link></nav>
      <button type="button" className="theme-toggle" onClick={cycleTheme} aria-label={`Change appearance. Current setting: ${themeLabel}`} title={themeLabel}><span aria-hidden="true">{themeIcon}</span><span className="theme-toggle-label">{themeMode === "system" ? "Auto" : themeMode === "light" ? "Light" : "Dark"}</span></button>
    </>}</header>
    {page !== "Home" && <div className="rule" />}
    {page === "Home" && <div className="home-dashboard-layout">
      <aside className="dashboard-sidebar">
        <div className="sidebar-brand"><img src="/mediavault-logo.svg" alt=""/><span>Media<span>Vault</span></span></div>
        <div className="sidebar-label">WORKSPACE</div>
        <button className="sidebar-link active" onClick={() => window.scrollTo({top:0,behavior:"smooth"})}><HomeIcon size={18}/>Home</button>
        <button className="sidebar-link" onClick={() => { setFilter("All"); setSortBySize(false); navigateToPage("Media Library"); }}><FolderOpen size={18}/>My Media</button>
        <button className="sidebar-link" onClick={() => navigateToPage("Upload Media")}><Upload size={18}/>Upload</button>
        <button className="sidebar-link" onClick={() => navigateToPage("AI Search")}><Search size={18}/>AI Search</button>
        <Link className="sidebar-link" href="/organize"><Database size={18}/>Organize</Link>
        <button className={`sidebar-link ${page === "Recycle Bin" ? "active" : ""}`} onClick={() => navigateToPage("Recycle Bin")}><Trash2 size={18}/>Recycle Bin{trashItems.length > 0 && <span className="sidebar-count">{trashItems.length}</span>}</button>
        <button className="sidebar-link" onClick={() => navigateToPage("About")}><Info size={18}/>About</button>
        <div className="sidebar-spacer"/>
        <div className="sidebar-storage"><div className="storage-heading"><HardDrive size={17}/><strong>Storage Used</strong></div><strong className="storage-value">{(bytes / (1024 * 1024)).toFixed(2)} MB</strong><span>{items.length} files in your library</span></div>
        <div className="sidebar-footer"><span className={apiOk ? "status-dot online" : "status-dot"}/>{apiOk ? "Backend connected" : "Checking connection"}</div>
      </aside>
      <div className="dashboard-main">
      <section className="home-hero"><div className="hero-copy"><div className="eyebrow">YOUR DIGITAL ASSET HUB</div><h1>Your Media.<br/><span>Organized Smarter.</span></h1><p>Upload, discover, preview and organize images and videos in a persistent multimedia workspace powered by SQLite and AI search.</p>
        <div className="actions"><button className="button primary" onClick={() => navigateToPage("Media Library")}>Explore Media →</button><button className="button secondary" onClick={() => navigateToPage("Upload Media")}>＋ Upload Your Files</button><button className="button secondary" onClick={() => navigateToPage("AI Search")}>✨ Try AI Search</button></div></div>
        <div className="hero-art-card"><img className="hero-brand-art" src="/mediavault-logo.svg" alt="MediaVault gallery logo"/><h2>MediaVault</h2><div className="eyebrow">STORE · DISCOVER · ORGANIZE</div></div></section>
      <section><h2 className="section-title">Dashboard Overview</h2><p className="section-sub">A live snapshot of your saved media collection.</p>
        <div className="metrics"><Metric icon={<Layers3/>} tone="assets" label="Total Assets" value={items.length} note="View all uploaded files" onClick={() => { setFilter("All"); setSortBySize(false); setSearch(""); navigateToPage("Media Library"); }}/><Metric icon={<Images/>} tone="images" label="Images" value={images} note="Browse your photos" onClick={() => { setFilter("Image"); setSortBySize(false); setSearch(""); navigateToPage("Media Library"); }}/><Metric icon={<Clapperboard/>} tone="videos" label="Videos" value={videos} note="Browse your videos" onClick={() => { setFilter("Video"); setSortBySize(false); setSearch(""); navigateToPage("Media Library"); }}/><Metric icon={<HardDrive/>} tone="storage" label="Storage Used" value={`${(bytes / (1024 * 1024)).toFixed(2)} MB`} note="View detailed storage breakdown" onClick={() => void openStorageDetails()}/></div></section>
      <section className="workspace-overview"><div className="workspace-actions"><h2 className="section-title">Your Workspace</h2><p className="section-sub">Quick actions to manage and discover your media.</p><div className="feature-grid"><Feature icon={<Search/>} tone="explore" title="Explore Your Media" text="Browse all your files" action="Open Library →" onClick={() => { setFilter("All"); navigateToPage("Media Library"); }}/><Feature icon={<Upload/>} tone="upload" title="Upload Center" text="Add images or videos" action="Upload Media →" onClick={() => navigateToPage("Upload Media")}/><Feature icon={<BrainCircuit/>} tone="ai" title="AI Search" text="Find media using text or visuals" action="Search with AI →" onClick={() => navigateToPage("AI Search")}/></div></div>
        <section className="recent-uploads"><div className="recent-heading"><div><h2>Recent Uploads</h2><p>Your latest added media files.</p></div><button className="recent-view-all" onClick={() => { setFilter("All"); setSortBySize(false); navigateToPage("Media Library"); }}>View All <ArrowUpRight size={16}/></button></div>
          {recentItems.length ? <div className="recent-grid">{recentItems.map((item) => <button className="recent-thumb" key={item.id} title={item.filename} onClick={() => { setFilter(item.media_type); navigateToPage("Media Library"); }} aria-label={`Open ${item.filename} in Media Library`}>{item.media_type === "Image" ? <img src={mediaUrl(item)} alt={item.filename}/> : <video src={mediaUrl(item)} muted preload="metadata"/>}{item.media_type === "Video" && <span className="recent-play">▶</span>}</button>)}</div> : <div className="recent-empty"><Images size={24}/><span>Your uploaded photos and videos will appear here.</span></div>}
        </section>
      </section>
      </div>
    </div>}
    {page !== "Home" && <div className="workspace-layout">
      <aside className="dashboard-sidebar workspace-sidebar">
        <div className="sidebar-brand"><img src="/mediavault-logo.svg" alt=""/><span>Media<span>Vault</span></span></div>
        <div className="sidebar-label">WORKSPACE</div>
        <button className="sidebar-link" onClick={() => navigateToPage("Home")}><HomeIcon size={18}/>Home</button>
        <button className={`sidebar-link ${page === "Media Library" ? "active" : ""}`} onClick={() => { setFilter("All"); setSortBySize(false); navigateToPage("Media Library"); }}><FolderOpen size={18}/>My Media</button>
        <button className={`sidebar-link ${page === "Upload Media" ? "active" : ""}`} onClick={() => navigateToPage("Upload Media")}><Upload size={18}/>Upload</button>
        <button className={`sidebar-link ${page === "AI Search" ? "active" : ""}`} onClick={() => navigateToPage("AI Search")}><Search size={18}/>AI Search</button>
        <Link className="sidebar-link" href="/organize"><Database size={18}/>Organize</Link>
        <button className={`sidebar-link ${page === "Recycle Bin" ? "active" : ""}`} onClick={() => navigateToPage("Recycle Bin")}><Trash2 size={18}/>Recycle Bin{trashItems.length > 0 && <span className="sidebar-count">{trashItems.length}</span>}</button>
        <button className={`sidebar-link ${page === "About" ? "active" : ""}`} onClick={() => navigateToPage("About")}><Info size={18}/>About</button>
        <div className="sidebar-spacer"/>
        <div className="sidebar-storage"><div className="storage-heading"><HardDrive size={17}/><strong>Storage Used</strong></div><strong className="storage-value">{(bytes / (1024 * 1024)).toFixed(2)} MB</strong><span>{items.length} files in your library</span></div>
        <div className="sidebar-footer"><span className={apiOk ? "status-dot online" : "status-dot"}/>{apiOk ? "Backend connected" : "Checking connection"}</div>
      </aside>
      <div className="workspace-page-content">
    {apiOk === false && <div className="notice error">Backend connection issue: {status || "Render API is not responding."}</div>}
    {status && page !== "Home" && !status.includes("ranked by visual similarity") && <div className={`notice ${status.toLowerCase().includes("failed") || status.toLowerCase().includes("can't") ? "error" : ""}`}>{status}</div>}

    {page === "Media Library" && <><Hero eyebrow="YOUR DIGITAL COLLECTION" title={<>Explore Your <span>Media.</span></>} text="Browse your saved photos and videos in separate, organized libraries."/>
      <div className="library-switcher" role="tablist" aria-label="Media library type">
        <button type="button" role="tab" aria-selected={filter === "All"} className={`library-tab ${filter === "All" ? "active" : ""}`} onClick={() => { setFilter("All"); setSortBySize(false); }}><span className="library-tab-icon"><LayoutGrid size={34} strokeWidth={1.7}/></span><span className="library-tab-copy"><strong>All Media</strong><small><span className="library-tab-count">{items.length}</span> assets</small></span></button>
        <button type="button" role="tab" aria-selected={filter === "Image"} className={`library-tab ${filter === "Image" ? "active" : ""}`} onClick={() => { setFilter("Image"); setSortBySize(false); }}>
          <span className="library-tab-icon"><Images size={34} strokeWidth={1.7}/></span><span className="library-tab-copy"><strong>Photo Library</strong><small><span className="library-tab-count">{images}</span> {images === 1 ? "photo" : "photos"}</small></span>
        </button>
        <button type="button" role="tab" aria-selected={filter === "Video"} className={`library-tab ${filter === "Video" ? "active" : ""}`} onClick={() => { setFilter("Video"); setSortBySize(false); }}>
          <span className="library-tab-icon"><Clapperboard size={34} strokeWidth={1.7}/></span><span className="library-tab-copy"><strong>Video Library</strong><small><span className="library-tab-count">{videos}</span> {videos === 1 ? "video" : "videos"}</small></span>
        </button>
      </div>
      <div className="toolbar"><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder={filter === "Video" ? "Search video filename or description…" : filter === "All" ? "Search all media…" : "Search photo filename or description…"}/><button className="button secondary" onClick={() => void loadMedia()}>Refresh</button></div>
      <div className="library-heading"><div><h2>{filter === "Video" ? "Your Videos" : filter === "All" ? "All Your Media" : "Your Photos"}</h2><p className="section-sub">{filtered.length} {filter === "Video" ? "video" : filter === "All" ? "media" : "photo"} asset(s){sortBySize ? " · Largest files first" : ""}</p></div><span className="library-count">{filter === "Video" ? "VIDEO COLLECTION" : filter === "All" ? "ALL MEDIA" : "PHOTO COLLECTION"}</span></div>
      {cards(filtered)}
    </>}

    {page === "Upload Media" && <><Hero eyebrow="UPLOAD CENTER" title={<>Add Your <span>Media.</span></>} text="Upload images and videos to your MediaVault library. Supported formats: PNG, JPG, JPEG, WEBP, GIF, MP4, MOV, WEBM and AVI."/><div className="panel upload-panel"><label className={`upload-box premium-dropzone ${dragActive ? "drag-active" : ""} ${busy ? "is-busy" : ""}`} onDragOver={(e) => { e.preventDefault(); if (!busy) setDragActive(true); }} onDragLeave={(e) => { e.preventDefault(); setDragActive(false); }} onDrop={(e) => { e.preventDefault(); setDragActive(false); if (!busy && e.dataTransfer.files.length) void uploadFiles(e.dataTransfer.files); }}><span className="upload-icon premium-upload-icon">↥</span><strong>{busy ? "Uploading your media…" : dragActive ? "Drop your files here" : "Drag & drop your media"}</strong><span>or <span className="upload-browse">browse files</span> from your device</span><small>JPG · PNG · WEBP · GIF · MP4 · MOV · WEBM · up to 50 MB each</small><input type="file" multiple accept="image/png,image/jpeg,image/webp,image/gif,video/mp4,video/quicktime,video/webm,video/x-msvideo" onChange={(e) => { if (e.target.files?.length) void uploadFiles(e.target.files); e.target.value = ""; }} disabled={busy}/></label>{status && <p className="status-text">{status}</p>}</div></>}

    {page === "AI Search" && <>
      <section className="ai-hero">
        <div className="ai-hero-glow ai-hero-glow-one"/>
        <div className="ai-hero-glow ai-hero-glow-two"/>
        <div className="ai-hero-copy">
          <span className="ai-eyebrow"><Sparkles size={14}/> AI-POWERED DISCOVERY</span>
          <h1>Search Your Media <span>with AI.</span></h1>
          <p>Find images with natural-language descriptions or discover visually similar photos using SigLIP 2 embeddings.</p>
          <div className="ai-hero-note"><span className="ai-note-dot"/> Smart discovery across your personal media library</div>
        </div>
        <div className="ai-hero-art" aria-hidden="true">
          <div className="ai-orbit ai-orbit-one"/><div className="ai-orbit ai-orbit-two"/>
          <div className="ai-art-icon"><Sparkles size={52}/></div>
          <span className="ai-float-chip ai-chip-one"><Search size={15}/> Semantic search</span>
          <span className="ai-float-chip ai-chip-two"><Images size={15}/> Visual matching</span>
        </div>
      </section>

      <section className="ai-search-card ai-text-search">
        <div className="ai-card-heading">
          <span className="ai-card-icon"><Search size={25}/></span>
          <div><h2>Search media by description</h2><p>Search indexed photos and video scene descriptions using natural-language text.</p></div>
        </div>
        <div className="ai-query-row">
          <div className="ai-query-field"><Search size={20}/><input aria-label="Describe the media you want to find" value={aiQuery} onChange={(e) => setAiQuery(e.target.value)} onKeyDown={(e) => { if (e.key === "Enter") void runAiSearch(); }} placeholder="Describe the media you want to find…"/></div>
          <button className="button primary ai-action-button" disabled={busy} onClick={() => void runAiSearch()}><Sparkles size={17}/>{busy ? "Searching…" : "Search Media"}</button>
        </div>
      </section>

      <section className="ai-search-card ai-visual-search">
        <div className="ai-card-heading">
          <span className="ai-card-icon"><ImagePlus size={25}/></span>
          <div><h2>Find visually similar photos</h2><p>Upload a reference photo and discover visually related images in your MediaVault.</p></div>
        </div>
        <label className="ai-upload-zone">
          <span className="ai-upload-icon"><CloudUpload size={30}/></span>
          <strong>{visualFile ? visualFile.name : "Upload a reference photo"}</strong>
          <span>{visualFile ? "Ready to compare with your saved photos" : "Choose a file from your device"}</span>
          <small>JPG · PNG · WEBP · GIF</small>
          <input type="file" accept="image/png,image/jpeg,image/webp,image/gif" onChange={(e) => setVisualFile(e.target.files?.[0] || null)}/>
        </label>
        <div className="ai-visual-actions">
          <button className="button primary ai-action-button" disabled={busy || !visualFile} onClick={() => void runVisualSearch()}><Images size={17}/>{busy ? "Searching…" : "Find Similar Photos"}</button>
          <button className="button secondary ai-action-button" disabled={busy} onClick={() => void runReindex()}><RefreshCw size={16}/>Re-index Saved Media</button>
        </div>
        <p className="ai-method-note">Results are ranked by cosine similarity. Similarity scores are ranking signals, not probabilities, confidence values, or percentages of visual identity.</p>
        {status && status.includes("ranked by visual similarity") && <div className="visual-search-feedback" role="status"><Images size={17}/><span>{status}</span></div>}
      </section>
      {aiResults.length > 0 && <section className="ai-search-results"><h2 className="section-title">Search Results</h2><div className="library-switcher search-result-switcher" role="tablist" aria-label="Search result type"><button type="button" role="tab" aria-selected={searchResultType === "Image"} className={`library-tab ${searchResultType === "Image" ? "active" : ""}`} onClick={() => setSearchResultType("Image")}><span className="library-tab-icon">▧</span><span className="library-tab-copy"><strong>Photos</strong><small>{photoSearchResults.length} result(s)</small></span></button><button type="button" role="tab" aria-selected={searchResultType === "Video"} className={`library-tab ${searchResultType === "Video" ? "active" : ""}`} onClick={() => setSearchResultType("Video")}><span className="library-tab-icon">▷</span><span className="library-tab-copy"><strong>Videos</strong><small>{videoSearchResults.length} result(s)</small></span></button></div><section className="search-result-section"><div className="library-heading"><div><h2>{searchResultType === "Image" ? "🖼️ Photo Results" : "🎬 Video Results"}</h2><p className="section-sub">{searchResultType === "Image" ? photoSearchResults.length : videoSearchResults.length} matching {searchResultType === "Image" ? "photo(s)" : "video(s)"}</p></div><span className="library-count">{searchResultType === "Image" ? "PHOTOS" : "VIDEOS"}</span></div>{searchResultType === "Image" ? (photoSearchResults.length ? cards(photoSearchResults) : <div className="empty">No matching photos found.</div>) : (videoSearchResults.length ? cards(videoSearchResults) : <div className="empty">No matching videos found.</div>)}</section></section>}</>}

    {page === "Recycle Bin" && <><Hero eyebrow="RECENTLY DELETED" title={<>Your <span>Recycle Bin.</span></>} text="Deleted photos and videos stay here until you restore them or permanently delete them."/>
      <div className="library-switcher" role="tablist" aria-label="Recycle Bin media type">
        <button type="button" role="tab" aria-selected={trashFilter === "Image"} className={`library-tab ${trashFilter === "Image" ? "active" : ""}`} onClick={() => setTrashFilter("Image")}><span className="library-tab-icon"><Images size={32}/></span><span className="library-tab-copy"><strong>Photos</strong><small><span className="library-tab-count">{trashItems.filter(item => item.media_type === "Image").length}</span> deleted</small></span></button>
        <button type="button" role="tab" aria-selected={trashFilter === "Video"} className={`library-tab ${trashFilter === "Video" ? "active" : ""}`} onClick={() => setTrashFilter("Video")}><span className="library-tab-icon"><Clapperboard size={32}/></span><span className="library-tab-copy"><strong>Videos</strong><small><span className="library-tab-count">{trashItems.filter(item => item.media_type === "Video").length}</span> deleted</small></span></button>
      </div>
      {trashLoading ? <div className="empty">Loading deleted media…</div> : <div className="media-grid">{trashItems.filter(item => item.media_type === trashFilter).map(item => <article className="media-card" key={item.id}>
        {item.media_type === "Image" ? <img className="preview" src={mediaUrl(item)} alt={item.filename}/> : <video className="preview" src={mediaUrl(item)} controls/>}
        <div className="card-body"><strong>{item.filename}</strong><p>{item.media_type} · {((item.size_bytes || 0) / 1024).toFixed(1)} KB</p>
          <p className="trash-deleted-time"><strong>Deleted:</strong> {item.deleted_at ? new Date(`${item.deleted_at.replace(" ", "T")}Z`).toLocaleString() : "Date unavailable"}</p>
          <div className="trash-actions"><button className="button secondary small" onClick={() => void restoreItem(item)}><RotateCcw size={14}/> Restore</button><button className="button secondary small" onClick={() => void permanentlyDeleteItem(item)}><Trash2 size={14}/> Delete forever</button></div>
        </div></article>)}{!trashItems.some(item => item.media_type === trashFilter) && <div className="empty">No deleted {trashFilter === "Image" ? "photos" : "videos"}.</div>}</div>}
    </>}

    {page === "About" && <><Hero eyebrow="ABOUT THE PROJECT" title={<>Multimedia Database<br/><span>Management System</span></>} text="A multimedia management platform combining database storage with AI-assisted discovery."/><div className="panel about"><h2>Project Overview</h2><p>MediaVault stores uploaded images and videos, records their metadata in SQLite, and exposes a FastAPI backend. Optional AI features generate image descriptions and embeddings for natural-language and reference-image search.</p><h2>Main Features</h2><ul><li>Persistent SQLite metadata storage</li><li>Upload, preview, browse and delete media</li><li>Search and filter by filename, description and media type</li><li>AI-generated image descriptions</li><li>Semantic search using natural-language queries</li><li>Reference-image visual similarity search</li></ul><h2>Technology Stack</h2><p>Next.js frontend · FastAPI backend · SQLite database · file storage · local image-similarity matching with optional Gemini text search</p></div></>}
      </div>
    </div>}
    {videoEditorItem && <div className="editor-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget && !videoExporting) closeVideoEditor(); }}>
      <section className="photo-editor video-editor" role="dialog" aria-modal="true" aria-label="Video editor">
        <header className="editor-header"><div><span className="editor-kicker">MEDIAVAULT STUDIO</span><h2>Edit video</h2><p>{videoEditorItem.filename} · Original file stays untouched</p></div><button className="editor-close" onClick={closeVideoEditor} aria-label="Close editor" disabled={videoExporting}>×</button></header>
        <div className="editor-layout">
          <div className="video-editor-preview-column">
            {videoObjectUrl ? <video ref={videoRef} className="video-editor-preview" src={videoObjectUrl} controls playsInline onLoadedMetadata={(event) => { const duration = event.currentTarget.duration; setVideoDuration(duration); setVideoTrimEnd(duration); }} style={{ filter: `brightness(${videoBrightness}%) contrast(${videoContrast}%) saturate(${videoSaturation}%)`, transform: `rotate(${videoRotation}deg)` }}/> : <div className="editor-preview-wrap">Loading video…</div>}
            <canvas ref={videoCanvasRef} className="video-export-canvas"/>
            <div className="video-trim-panel">
              <h3><span>✂</span> Trim video</h3>
              <div className="video-time-inputs">
                <label>Start (seconds)<input type="number" min="0" max={Math.max(0, videoDuration)} step=".1" value={videoTrimStart} onChange={(e) => setVideoTrimStart(Math.max(0, Math.min(Number(e.target.value), videoDuration)))}/></label>
                <label>End (seconds)<input type="number" min="0" max={Math.max(0, videoDuration)} step=".1" value={videoTrimEnd} onChange={(e) => setVideoTrimEnd(Math.max(0, Math.min(Number(e.target.value), videoDuration)))}/></label>
              </div>
              <div className="video-trim-range"><input aria-label="Trim start" type="range" min="0" max={Math.max(0, videoDuration)} step=".1" value={Math.min(videoTrimStart, videoDuration)} onChange={(e) => setVideoTrimStart(Math.min(Number(e.target.value), videoTrimEnd))}/><input aria-label="Trim end" type="range" min="0" max={Math.max(0, videoDuration)} step=".1" value={Math.min(videoTrimEnd, videoDuration)} onChange={(e) => setVideoTrimEnd(Math.max(Number(e.target.value), videoTrimStart))}/></div>
              <p className="video-duration-note">Selected duration: {Math.max(0, videoTrimEnd - videoTrimStart).toFixed(1)}s · Total: {videoDuration.toFixed(1)}s</p>
            </div>
          </div>
          <div className="editor-controls">
            <div className="editor-group"><h3>Quick tools</h3><div className="editor-tool-row">
              <button className="editor-tool" onClick={() => setVideoRotation((v) => (v - 90 + 360) % 360)}>↶<span>Rotate left</span></button>
              <button className="editor-tool" onClick={() => setVideoRotation((v) => (v + 90) % 360)}>↷<span>Rotate right</span></button>
              <button className={`editor-tool ${videoMuted ? "selected" : ""}`} onClick={() => setVideoMuted((v) => !v)}>{videoMuted ? "×" : "♪"}<span>{videoMuted ? "Muted" : "Mute audio"}</span></button>
            </div></div>
            <div className="editor-group"><h3>Adjust video</h3>
              <label className="editor-slider">Brightness <output>{videoBrightness}%</output><input type="range" min="50" max="150" value={videoBrightness} onChange={(e) => setVideoBrightness(Number(e.target.value))}/></label>
              <label className="editor-slider">Contrast <output>{videoContrast}%</output><input type="range" min="50" max="150" value={videoContrast} onChange={(e) => setVideoContrast(Number(e.target.value))}/></label>
              <label className="editor-slider">Saturation <output>{videoSaturation}%</output><input type="range" min="0" max="200" value={videoSaturation} onChange={(e) => setVideoSaturation(Number(e.target.value))}/></label>
            </div>
            <div className="editor-actions">
              <button className="button secondary" disabled={videoExporting} onClick={() => { setVideoTrimStart(0); setVideoTrimEnd(videoDuration); setVideoRotation(0); setVideoBrightness(100); setVideoContrast(100); setVideoSaturation(100); setVideoMuted(false); }}>Reset edits</button>
              <button className="button secondary" disabled={videoExporting || !videoObjectUrl} onClick={() => void exportEditedVideo(false)}>{videoExporting ? "Rendering…" : "Download edited video"}</button>
              <button className="button primary" disabled={videoExporting || !videoObjectUrl} onClick={() => void exportEditedVideo(true)}>{videoExporting ? "Rendering…" : "Save as new video"}</button>
            </div>
          </div>
        </div>
      </section>
    </div>}
    {editorItem && <div className="editor-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setEditorItem(null); }}>
      <section className="photo-editor" role="dialog" aria-modal="true" aria-label="Photo editor">
        <header className="editor-header"><div><span className="editor-kicker">MEDIAVAULT STUDIO</span><h2>Edit photo</h2><p>{editorItem.filename} · Original file stays untouched</p></div><button className="editor-close" onClick={() => setEditorItem(null)} aria-label="Close editor">×</button></header>
        <div className="editor-layout">
          <div className="editor-preview-wrap"><img className="editor-preview" src={mediaUrl(editorItem)} alt="Photo editing preview" style={{ filter: `brightness(${editBrightness}%) contrast(${editContrast}%) saturate(${editSaturation}%)`, transform: `rotate(${editRotation}deg) scaleX(${editFlip ? -1 : 1})` }}/></div>
          <div className="editor-controls">
            <div className="editor-group"><h3>Quick tools</h3><div className="editor-tool-row">
              <button className="editor-tool" onClick={() => setEditRotation((v) => (v - 90 + 360) % 360)}>↶<span>Rotate left</span></button>
              <button className="editor-tool" onClick={() => setEditRotation((v) => (v + 90) % 360)}>↷<span>Rotate right</span></button>
              <button className={`editor-tool ${editFlip ? "selected" : ""}`} onClick={() => setEditFlip((v) => !v)}>⇋<span>Flip</span></button>
            </div></div>
            <div className="editor-group"><h3>Crop ratio</h3><div className="editor-presets">{["Original","1:1","4:3","16:9"].map((ratio) => <button key={ratio} className={`editor-chip ${editCrop === ratio ? "selected" : ""}`} onClick={() => setEditCrop(ratio)}>{ratio}</button>)}</div></div>
            <div className="editor-group"><h3>Adjust</h3>
              <label className="editor-slider">Brightness <output>{editBrightness}%</output><input type="range" min="50" max="150" value={editBrightness} onChange={(e) => setEditBrightness(Number(e.target.value))}/></label>
              <label className="editor-slider">Contrast <output>{editContrast}%</output><input type="range" min="50" max="150" value={editContrast} onChange={(e) => setEditContrast(Number(e.target.value))}/></label>
              <label className="editor-slider">Saturation <output>{editSaturation}%</output><input type="range" min="0" max="200" value={editSaturation} onChange={(e) => setEditSaturation(Number(e.target.value))}/></label>
            </div>
            <div className="editor-actions"><button className="button secondary" onClick={resetEditor}>Reset edits</button><button className="button secondary" disabled={busy} onClick={() => void saveEditedImage(true)}>Download copy</button><button className="button primary" disabled={busy} onClick={() => void saveEditedImage(false)}>{busy ? "Saving…" : "Save as new photo"}</button></div>
          </div>
        </div>
      </section>
    </div>}
    {storageOpen && <div className="storage-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setStorageOpen(false); }}>
      <section className="storage-dialog" role="dialog" aria-modal="true" aria-labelledby="storage-dialog-title">
        <header className="storage-dialog-header"><div><span className="eyebrow">STORAGE ANALYTICS</span><h2 id="storage-dialog-title">Storage breakdown</h2><p>Space used by your MediaVault library and its application components.</p></div><button type="button" className="editor-close" aria-label="Close storage details" onClick={() => setStorageOpen(false)}>×</button></header>
        {storageLoading && <div className="storage-loading">Measuring storage usage…</div>}
        {storageError && <div className="notice error">{storageError}</div>}
        {storageUsage && <><div className="storage-breakdown-grid">
          <div className="storage-breakdown-item"><span className="storage-breakdown-icon photo"><Images size={21} strokeWidth={1.9} /></span><span><strong>Photos</strong><small>{images} photos in your library</small></span><b>{formatStorage(photoBytes)}</b></div>
          <div className="storage-breakdown-item"><span className="storage-breakdown-icon video"><Clapperboard size={21} strokeWidth={1.9} /></span><span><strong>Videos</strong><small>{videos} videos in your library</small></span><b>{formatStorage(videoBytes)}</b></div>
          <div className="storage-breakdown-item"><span className="storage-breakdown-icon database"><Database size={21} strokeWidth={1.9} /></span><span><strong>Database storage</strong><small>SQLite database and journal files</small></span><b>{formatStorage(storageUsage.database.bytes)}</b></div>
          <div className="storage-breakdown-item"><span className="storage-breakdown-icon backend"><Code2 size={21} strokeWidth={1.9} /></span><span><strong>Backend storage</strong><small>API code and configuration</small></span><b>{formatStorage(storageUsage.backend.bytes)}</b></div>
          <div className="storage-breakdown-item"><span className="storage-breakdown-icon model"><BrainCircuit size={21} strokeWidth={1.9} /></span><span><strong>AI model storage</strong><small>Model files available to the API host</small></span><b>{formatStorage(storageUsage.ai_models.bytes)}</b></div>
          {storageUsage.cloud_storage?.enabled && <div className="storage-breakdown-item"><span className="storage-breakdown-icon backend"><CloudUpload size={21} strokeWidth={1.9} /></span><span><strong>Backblaze B2 cloud storage</strong><small>{storageUsage.cloud_storage.configured ? `${storageUsage.cloud_storage.count} objects in your B2 bucket` : `B2 measurement unavailable${storageUsage.cloud_storage.error ? ` · ${storageUsage.cloud_storage.error}` : ""}`}</small></span><b>{formatStorage(storageUsage.cloud_storage.bytes)}</b></div>}
          <div className="storage-breakdown-item"><span className="storage-breakdown-icon frontend"><PanelsTopLeft size={21} strokeWidth={1.9} /></span><span><strong>Frontend storage</strong><small>Loaded app assets · estimated</small></span><b>{formatStorage(frontendAssetBytes)}</b></div>
        </div><div className="storage-total-row"><span>Total MediaVault storage</span><strong>{formatStorage(totalTrackedStorage)}</strong></div><p className="storage-scope-note">Photos and videos are calculated from files currently listed in your library. Backend and database figures are measured on the API host. Frontend storage is an estimate of assets loaded in this browser session.</p></>}
        <div className="storage-dialog-actions"><button className="button secondary" onClick={() => void openStorageDetails()} disabled={storageLoading}>Refresh measurements</button><button className="button primary" onClick={() => setStorageOpen(false)}>Done</button></div>
      </section>
    </div>}
    <footer className="footer"><img className="footer-logo" src="/mediavault-logo.svg" alt=""/> MediaVault · Multimedia Database Management System <span>Store · Discover · Organize</span></footer>
  </main>;
}
function Metric({icon,tone,label,value,note,onClick}:{icon:React.ReactNode;tone:"assets"|"images"|"videos"|"storage";label:string;value:string|number;note:string;onClick:()=>void}) { return <button type="button" className={`metric metric-${tone}`} onClick={onClick} aria-label={`${label}: ${value}. ${note}`}><span className="metric-icon">{icon}</span><span className="metric-label">{label}</span><span className="metric-number">{value}</span><span className="metric-note">{note}</span></button>; }
function Feature({icon,tone,title,text,action,onClick}:{icon:React.ReactNode;tone:"explore"|"upload"|"ai";title:string;text:string;action:string;onClick:()=>void}) { return <div className={`feature-card feature-${tone}`}><div className="feature-icon">{icon}</div><div className="feature-name">{title}</div><p>{text}</p><button className="button secondary small" onClick={onClick}>{action}</button></div>; }
function Hero({eyebrow,title,text}:{eyebrow:string;title:React.ReactNode;text:string}) { return <section className="page-hero"><div className="eyebrow">{eyebrow}</div><h1>{title}</h1><p>{text}</p></section>; }
