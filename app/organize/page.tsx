"use client";

import Link from "next/link";
import { Home, FolderOpen, Upload, Search, Database, Info, HardDrive } from "lucide-react";

import { useEffect, useState } from "react";

const API = (process.env.NEXT_PUBLIC_MEDIAVAULT_API_URL || "https://mediavault-mpp4.onrender.com").replace(/\/$/, "");
type Media = { id:number; filename:string; stored_filename?:string; media_type:string; url?:string; size_bytes?:number; tags?:{tag:string;album:string;score:number}[] };
type Album = { name:string; slug:string; count:number; items:Media[] };
type DuplicateGroup = { kind:string; distance:number; items:Media[] };

export default function OrganizePage() {
  const [albums,setAlbums]=useState<Album[]>([]);
  const [groups,setGroups]=useState<DuplicateGroup[]>([]);
  const [tab,setTab]=useState<"albums"|"duplicates">("albums");
  const [busy,setBusy]=useState(false);
  const [status,setStatus]=useState("");
  const [themeMode,setThemeMode]=useState<"system"|"light"|"dark">("system");
  useEffect(()=>{
    const saved=window.localStorage.getItem("mediavault-theme");
    const mode=saved==="light"||saved==="dark"||saved==="system"?saved:"system";
    setThemeMode(mode);
    const apply=()=>{
      const resolved=mode==="system"?(window.matchMedia("(prefers-color-scheme: light)").matches?"light":"dark"):mode;
      document.documentElement.dataset.theme=resolved;
      document.documentElement.style.colorScheme=resolved;
    };
    apply();
  },[]);
  const cycleTheme=()=>{
    const next=themeMode==="system"?"light":themeMode==="light"?"dark":"system";
    setThemeMode(next);
    window.localStorage.setItem("mediavault-theme",next);
    const resolved=next==="system"?(window.matchMedia("(prefers-color-scheme: light)").matches?"light":"dark"):next;
    document.documentElement.dataset.theme=resolved;
    document.documentElement.style.colorScheme=resolved;
  };

  // The /duplicates endpoint currently returns stored_filename but not url.
  // Build the same public upload URL used by the /media endpoint.
  const mediaUrl=(item:Media)=>{
    if(item.url?.startsWith("http")) return item.url;
    if(item.url) return `${API}${item.url.startsWith("/")?"":"/"}${item.url}`;
    if(item.stored_filename) return `${API}/uploads/${encodeURIComponent(item.stored_filename)}`;
    return "";
  };

  async function loadAlbums() {
    const r=await fetch(`${API}/albums`,{cache:"no-store"});
    const d=await r.json(); if(!r.ok) throw new Error(d.detail||"Could not load smart albums");
    setAlbums(d.albums||[]);
  }
  async function loadDuplicates() {
    const r=await fetch(`${API}/duplicates`,{cache:"no-store"});
    const d=await r.json(); if(!r.ok) throw new Error(d.detail||"Could not load duplicates");
    setGroups(d.groups||[]);
  }
  useEffect(()=>{ void Promise.all([loadAlbums(),loadDuplicates()]).catch(e=>setStatus(e.message)); },[]);

  async function scanDuplicates() {
    setBusy(true);setStatus("Scanning images for exact and visual duplicates…");
    try {
      const r=await fetch(`${API}/duplicates/scan`,{method:"POST"});
      const d=await r.json();if(!r.ok)throw new Error(d.detail||"Duplicate scan failed");
      setGroups(d.groups||[]);
      setStatus(`Scanned ${d.scanned} images. Found ${d.group_count} duplicate group(s).${d.failed_ids?.length? ` ${d.failed_ids.length} image(s) could not be scanned.`:""}`);
    } catch(e){setStatus(e instanceof Error?e.message:"Duplicate scan failed");}
    finally{setBusy(false);}
  }
  async function reindexTags() {
    setBusy(true);setStatus("Generating AI tags and refreshing image indexes…");
    try {
      const r=await fetch(`${API}/media/reindex`,{method:"POST"});
      const d=await r.json();if(!r.ok)throw new Error(d.detail||"Re-index failed");
      await loadAlbums();
      setStatus(`Updated ${d.updated} media item(s). AI tags and smart albums refreshed.${d.failed_ids?.length? ` ${d.failed_ids.length} failed.`:""}`);
    } catch(e){setStatus(e instanceof Error?e.message:"Re-index failed");}
    finally{setBusy(false);}
  }
  async function removeItem(item:Media) {
    if(!window.confirm(`Permanently remove ${item.filename}?`))return;
    const r=await fetch(`${API}/media/${item.id}`,{method:"DELETE"});
    const d=await r.json().catch(()=>({}));
    if(!r.ok){setStatus(d.detail||"Could not remove file");return;}
    setStatus(`${item.filename} removed.`);
    await Promise.all([loadAlbums(),loadDuplicates()]);
  }

  return <main className="shell mv-organize">
    <header className="topbar"><Link className="brand" href="/" prefetch><img className="brand-logo" src="/mediavault-logo.svg" alt="MediaVault gallery logo"/><span className="brand-copy"><span className="brand-title">Media<span>Vault</span></span><span className="brand-caption">SMART ORGANIZATION</span></span></Link><nav><Link className="nav-button" href="/" prefetch>Home</Link><Link className="nav-button active" href="/organize" prefetch>Organize</Link></nav><button type="button" className="theme-toggle" onClick={cycleTheme} aria-label="Change appearance" title={themeMode+" theme"}><span aria-hidden="true">{themeMode==="system"?"◐":themeMode==="light"?"☀":"☾"}</span><span className="theme-toggle-label">{themeMode==="system"?"Auto":themeMode==="light"?"Light":"Dark"}</span></button></header>
    <div className="rule"/>
    <div className="workspace-layout">
    <aside className="dashboard-sidebar workspace-sidebar">
      <Link className="sidebar-brand" href="/"><img src="/mediavault-logo.svg" alt=""/><span>Media<span>Vault</span></span></Link>
      <div className="sidebar-label">WORKSPACE</div>
      <Link className="sidebar-link" href="/?tab=Home"><Home size={18}/>Home</Link>
      <Link className="sidebar-link" href="/?tab=Media%20Library"><FolderOpen size={18}/>My Media</Link>
      <Link className="sidebar-link" href="/?tab=Upload%20Media"><Upload size={18}/>Upload</Link>
      <Link className="sidebar-link" href="/?tab=AI%20Search"><Search size={18}/>AI Search</Link>
      <Link className="sidebar-link active" href="/organize"><Database size={18}/>Organize</Link>
      <Link className="sidebar-link" href="/?tab=About"><Info size={18}/>About</Link>
      <div className="sidebar-spacer"/>
      <div className="sidebar-storage"><div className="storage-heading"><HardDrive size={17}/><strong>Smart organization</strong></div><span>AI albums and duplicate review</span></div>
    </aside>
    <div className="workspace-page-content">

    <section className="page-hero"><div className="eyebrow">AI-POWERED ORGANIZATION</div><h1>Your memories,<br/><span>beautifully sorted.</span></h1><p>MediaVault uses local SigLIP 2 tags and image fingerprints to organize your library. Review duplicate groups before removing anything.</p></section>
    {status&&<div className="notice">{status}</div>}
    <div className="mv-org-toolbar"><div className="mv-org-tabs"><button className={tab==="albums"?"selected":""} onClick={()=>setTab("albums")}>✦ Smart Albums</button><button className={tab==="duplicates"?"selected":""} onClick={()=>setTab("duplicates")}>⧉ Duplicate Finder</button></div><div className="mv-org-actions"><button className="button secondary" disabled={busy} onClick={()=>void reindexTags()}>{busy?"Working…":"Refresh AI tags"}</button><button className="button primary" disabled={busy} onClick={()=>void scanDuplicates()}>{busy?"Scanning…":"Scan duplicates"}</button></div></div>
    {tab==="albums"&&<section><div className="mv-org-heading"><div><h2>Smart Albums</h2><p>Albums are created automatically from image tags.</p></div><span>{albums.length} ALBUMS</span></div>
      {!albums.length?<div className="empty">No smart albums yet. Select “Refresh AI tags” to analyze your saved photos.</div>:<div className="mv-album-grid">{albums.map(album=><article className="mv-album-card" key={album.slug} onClick={()=>document.getElementById(`album-${album.slug}`)?.scrollIntoView({behavior:"smooth"})}><div className="mv-album-cover">{album.items[0]&&<img src={mediaUrl(album.items[0])} alt=""/>}<span>✦</span></div><div><strong>{album.name}</strong><small>{album.count} {album.count===1?"photo":"photos"}</small></div></article>)}</div>}
      {albums.map(album=><section className="mv-album-section" id={`album-${album.slug}`} key={album.slug}><div className="mv-org-heading"><div><h2>{album.name}</h2><p>Automatically grouped by AI</p></div><span>{album.count} ITEMS</span></div><div className="media-grid">{album.items.map(item=><article className="media-card" key={item.id}><img className="preview" src={mediaUrl(item)} alt={item.filename}/><div className="card-body"><strong>{item.filename}</strong><div className="mv-tag-list">{(item.tags||[]).filter(t=>t.album===album.name).map(t=><span className="mv-tag" key={t.tag}>{t.tag}</span>)}</div><button className="button secondary small" onClick={()=>void removeItem(item)}>Remove</button></div></article>)}</div></section>)}
    </section>}
    {tab==="duplicates"&&<section><div className="mv-org-heading"><div><h2>Duplicate Finder</h2><p>Exact matches use SHA-256. Similar photos use a perceptual image hash.</p></div><span>{groups.length} GROUPS</span></div>
      <div className="notice">Nothing is deleted automatically. Review each group and remove only the copies you no longer need.</div>
      {!groups.length?<div className="empty">No duplicate groups found. Run “Scan duplicates” to analyze your saved images.</div>:groups.map((group,index)=><article className="mv-duplicate-group" key={index}><header><div><strong>{group.kind}</strong><p>{group.items.length} images · {group.distance===0?"Exact file match":`Visual hash distance: ${group.distance}/64`}</p></div><span>REVIEW</span></header><div className="media-grid">{group.items.map((item,i)=><article className="media-card" key={item.id}><img className="preview" src={mediaUrl(item)} alt={item.filename}/><div className="card-body"><strong>{item.filename}</strong><p>{i===0?"Suggested original to keep":"Possible duplicate"}</p><button className="button secondary small" onClick={()=>void removeItem(item)}>Remove this copy</button></div></article>)}</div></article>)}
    </section>}
    <footer className="footer"><img className="footer-logo" src="/mediavault-logo.svg" alt=""/> MediaVault · Store · Discover · Organize <a href="/">Back to library →</a></footer>
    </div>
    </div>
  </main>;
}
