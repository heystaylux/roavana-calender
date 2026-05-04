"use client";
import { useState, useEffect, useMemo } from "react";
import { useRouter } from "next/navigation";
import { signOut } from "next-auth/react";

// ─── Types ────────────────────────────────────────────────────────────────────

interface Property {
  id: string;
  name: string;
  address: string;
  city?: string | null;
  country?: string | null;
  emoji: string;
}

interface Booking {
  id: string;
  propertyId: string;
  platform: string;
  guestName: string | null;
  checkIn: string;
  checkOut: string;
  guests: number;
  revenue: number | null;
  status: string;
  property?: { name: string; emoji: string };
}

interface IcalFeed {
  id: string;
  propertyId: string;
  name: string;
  url: string;
  platform: string;
  status: string;
  lastSynced: string | null;
  lastError: string | null;
  property?: { name: string; emoji: string };
}

interface User {
  name: string | null;
  email: string | null;
  image?: string | null;
}

interface Conflict {
  a: Booking;
  b: Booking;
}

// ─── Constants ────────────────────────────────────────────────────────────────

const PLAT: Record<string, { name: string; icon: string; color: string; bg: string }> = {
  AIRBNB:             { name: "Airbnb",             icon: "🏠", color: "#FF385C", bg: "rgba(255,56,92,0.12)"  },
  BOOKING:            { name: "Booking.com",         icon: "🏨", color: "#003580", bg: "rgba(30,80,200,0.14)" },
  TRAUMFERIENWOHNUNG: { name: "Traumferienwohnung",  icon: "🌿", color: "#00A651", bg: "rgba(0,166,81,0.12)"  },
  MANUAL:             { name: "Manuell",             icon: "✍️", color: "#C9A96E", bg: "rgba(201,169,110,0.12)"},
  OTHER:              { name: "Andere",              icon: "📅", color: "#6B9FD4", bg: "rgba(107,159,212,0.12)"},
};

const MONTHS = ["Januar","Februar","März","April","Mai","Juni","Juli","August","September","Oktober","November","Dezember"];
const WD = ["Mo","Di","Mi","Do","Fr","Sa","So"];
const fmtDE = (s: string) => new Date(s).toLocaleDateString("de-DE", { day: "2-digit", month: "2-digit", year: "2-digit" });

// ─── Helpers ──────────────────────────────────────────────────────────────────

function getTodayStr() {
  return new Date().toISOString().split("T")[0];
}

function detectConflicts(bookings: Booking[]): Conflict[] {
  const conflicts: Conflict[] = [];
  const byProp: Record<string, Booking[]> = {};
  bookings.forEach((b) => { (byProp[b.propertyId] ??= []).push(b); });
  Object.values(byProp).forEach((arr) => {
    for (let i = 0; i < arr.length; i++) {
      for (let j = i + 1; j < arr.length; j++) {
        const a = arr[i], b = arr[j];
        if (new Date(a.checkIn) < new Date(b.checkOut) && new Date(b.checkIn) < new Date(a.checkOut)) {
          conflicts.push({ a, b });
        }
      }
    }
  });
  return conflicts;
}

// ─── CSS ──────────────────────────────────────────────────────────────────────

const CSS = `
.app{display:grid;grid-template-columns:232px 1fr;min-height:100vh}
.sb{background:#0F1009;border-right:1px solid rgba(255,255,255,0.055);display:flex;flex-direction:column;position:sticky;top:0;height:100vh;overflow-y:auto}
.logo-b{padding:22px 18px 18px;border-bottom:1px solid rgba(255,255,255,0.055)}
.logo-w{font-family:'Playfair Display',serif;font-size:18px;color:#EBE6DC}
.logo-w em{color:#C9A96E;font-style:italic}
.logo-t{font-size:9px;letter-spacing:2px;text-transform:uppercase;color:rgba(255,255,255,0.18);margin-top:3px}
.nsec{padding:14px 12px 4px;font-size:9px;text-transform:uppercase;letter-spacing:1.8px;color:rgba(255,255,255,0.18);font-weight:600}
.ni{display:flex;align-items:center;gap:9px;padding:9px 12px;margin:1px 6px;border-radius:7px;cursor:pointer;color:#A09B94;font-size:12.5px;border:none;background:none;width:calc(100% - 12px);text-align:left;font-family:'Sora',sans-serif;transition:all .15s}
.ni:hover{background:#181A14;color:#EBE6DC}
.ni.on{background:rgba(201,169,110,0.09);color:#C9A96E}
.pb{display:flex;align-items:center;gap:9px;padding:9px 12px;margin:1px 6px;border-radius:7px;cursor:pointer;color:#A09B94;font-size:12px;border:none;background:none;width:calc(100% - 12px);text-align:left;font-family:'Sora',sans-serif;transition:all .15s}
.pb:hover{background:#181A14;color:#EBE6DC}
.pb.on{background:rgba(201,169,110,0.06);color:#EBE6DC}
.pn{font-size:12.5px;font-weight:500;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.pl{font-size:10px;color:rgba(255,255,255,0.22);margin-top:1px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.sb-bot{margin-top:auto;padding:12px 14px 16px;border-top:1px solid rgba(255,255,255,0.055)}
.so-btn{display:flex;align-items:center;gap:8px;padding:8px 12px;border-radius:7px;border:1px solid rgba(255,255,255,0.06);background:none;cursor:pointer;color:rgba(255,255,255,0.3);font-size:12px;font-family:'Sora',sans-serif;width:100%;transition:all .15s}
.so-btn:hover{background:rgba(217,107,91,0.08);color:#D96B5B;border-color:rgba(217,107,91,0.15)}
.main{display:flex;flex-direction:column}
.topbar{background:#0F1009;border-bottom:1px solid rgba(255,255,255,0.055);padding:13px 24px;display:flex;align-items:center;gap:12px;position:sticky;top:0;z-index:20}
.tt{font-family:'Playfair Display',serif;font-size:19px;font-weight:500;color:#EBE6DC;flex:1}
.tt em{color:#C9A96E;font-style:italic}
.uc{display:flex;align-items:center;gap:8px;background:#181A14;border:1px solid rgba(255,255,255,0.07);border-radius:99px;padding:5px 12px 5px 6px}
.ua{width:24px;height:24px;border-radius:50%;background:rgba(201,169,110,0.2);display:flex;align-items:center;justify-content:center;font-size:12px;overflow:hidden;flex-shrink:0}
.btn{display:inline-flex;align-items:center;gap:7px;padding:8px 16px;border-radius:8px;font-size:12.5px;font-weight:500;cursor:pointer;border:none;font-family:'Sora',sans-serif;transition:all .18s;white-space:nowrap}
.btn:disabled{opacity:0.55;cursor:not-allowed;transform:none!important}
.btn-s{background:#C9A96E;color:#0A0B09}
.btn-s:hover:not(:disabled){background:#D4B578;transform:translateY(-1px)}
.btn-g{background:#181A14;color:#A09B94;border:1px solid rgba(255,255,255,0.09)}
.btn-g:hover:not(:disabled){background:#1E2019;color:#EBE6DC}
.btn-gr{background:rgba(112,196,138,0.09);color:#70C48A;border:1px solid rgba(112,196,138,0.18)}
.btn-r{background:rgba(217,107,91,0.09);color:#D96B5B;border:1px solid rgba(217,107,91,0.18)}
.content{padding:20px 24px;flex:1;background:#0A0B09}
.stats{display:grid;grid-template-columns:repeat(4,1fr);gap:12px;margin-bottom:18px}
.stat{background:#0F1009;border:1px solid rgba(255,255,255,0.055);border-radius:11px;padding:16px 18px;position:relative;overflow:hidden}
.ss{position:absolute;top:0;left:0;right:0;height:2px}
.sl{font-size:9.5px;text-transform:uppercase;letter-spacing:1.2px;color:rgba(255,255,255,0.25);margin-bottom:9px;font-weight:500}
.sv{font-family:'Playfair Display',serif;font-size:28px;font-weight:400;color:#EBE6DC;line-height:1}
.sh{font-size:10.5px;color:rgba(255,255,255,0.28);margin-top:6px}
.chip{display:inline-flex;align-items:center;gap:3px;font-size:10px;padding:2px 7px;border-radius:99px;margin-top:7px;font-weight:500}
.cg{background:rgba(112,196,138,0.09);color:#70C48A}
.cr{background:rgba(217,107,91,0.09);color:#D96B5B}
.cs{background:rgba(201,169,110,0.09);color:#C9A96E}
.cd{background:rgba(255,255,255,0.05);color:rgba(255,255,255,0.35)}
.cb{background:rgba(217,107,91,0.09);border:1px solid rgba(217,107,91,0.2);border-radius:10px;padding:12px 16px;display:flex;align-items:center;gap:12px;margin-bottom:16px}
.cb-t{font-size:13px;font-weight:600;color:#D96B5B}
.cb-d{font-size:11.5px;color:rgba(217,107,91,0.7);margin-top:2px}
.cb-b{padding:6px 12px;border-radius:6px;background:#D96B5B;color:#fff;font-size:11.5px;font-weight:600;cursor:pointer;border:none;font-family:'Sora',sans-serif}
.two{display:grid;grid-template-columns:1fr 290px;gap:16px}
.rc{display:flex;flex-direction:column;gap:14px}
.card{background:#0F1009;border:1px solid rgba(255,255,255,0.055);border-radius:11px;overflow:hidden;margin-bottom:16px}
.card:last-child{margin-bottom:0}
.ch{padding:14px 18px;border-bottom:1px solid rgba(255,255,255,0.055);display:flex;align-items:center;gap:10px}
.chr{margin-left:auto;display:flex;gap:8px;align-items:center}
.ct{font-family:'Playfair Display',serif;font-size:15px;font-weight:500;color:#EBE6DC}
.cs2{font-size:11px;color:rgba(255,255,255,0.28);margin-top:1px}
.cal-w{padding:14px 16px}
.nb{width:26px;height:26px;border-radius:6px;border:1px solid rgba(255,255,255,0.09);background:none;cursor:pointer;color:#A09B94;font-size:13px;display:flex;align-items:center;justify-content:center;transition:all .15s}
.nb:hover{background:#181A14;color:#EBE6DC}
.nl{font-size:13px;font-weight:500;color:#EBE6DC;min-width:110px;text-align:center}
.wds{display:grid;grid-template-columns:repeat(7,1fr);margin:12px 0 4px}
.wd{text-align:center;font-size:9.5px;font-weight:600;color:rgba(255,255,255,0.2);text-transform:uppercase;padding:3px}
.dg{display:grid;grid-template-columns:repeat(7,1fr);gap:2px}
.dc{position:relative;aspect-ratio:1;border-radius:5px;display:flex;flex-direction:column;align-items:center;justify-content:center;font-size:12px;color:#A09B94;cursor:pointer;transition:all .12s}
.dc:hover{background:#181A14}
.dc.oth{color:rgba(255,255,255,0.12)}
.dc.tod{background:rgba(201,169,110,0.09);color:#C9A96E;font-weight:600}
.dots{position:absolute;bottom:2px;left:50%;transform:translateX(-50%);display:flex;gap:2px}
.dot{width:4px;height:4px;border-radius:50%}
.bl{padding:2px 0}
.bi{display:flex;align-items:flex-start;gap:11px;padding:12px 18px;border-bottom:1px solid rgba(255,255,255,0.055);transition:background .12s}
.bi:last-child{border-bottom:none}
.bi:hover{background:#131509}
.bp{width:30px;height:30px;border-radius:8px;flex-shrink:0;display:flex;align-items:center;justify-content:center;font-size:14px}
.bg{font-size:13px;font-weight:500;color:#EBE6DC}
.bd{font-size:11px;color:rgba(255,255,255,0.28);margin-top:2px}
.bpr{font-size:10px;color:rgba(255,255,255,0.2);margin-top:1px}
.bm{text-align:right;flex-shrink:0;display:flex;flex-direction:column;align-items:flex-end;gap:3px}
.br{font-family:'Playfair Display',serif;font-size:15px;color:#EBE6DC}
.bst{font-size:10px;padding:2px 6px;border-radius:99px;display:inline-block}
.bc{background:rgba(112,196,138,0.09);color:#70C48A}
.bp2{background:rgba(201,169,110,0.09);color:#C9A96E}
.bdel{width:22px;height:22px;border-radius:5px;border:1px solid rgba(255,255,255,0.07);background:none;cursor:pointer;color:rgba(255,255,255,0.2);font-size:11px;display:flex;align-items:center;justify-content:center;transition:all .15s;margin-top:2px}
.bdel:hover{background:rgba(217,107,91,0.09);color:#D96B5B;border-color:rgba(217,107,91,0.2)}
.ir{display:flex;align-items:center;gap:12px;padding:13px 18px;border-bottom:1px solid rgba(255,255,255,0.055)}
.ir:last-child{border-bottom:none}
.in{font-size:13px;font-weight:500;color:#EBE6DC}
.iu{font-size:10.5px;color:rgba(255,255,255,0.22);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:200px}
.iok{background:rgba(112,196,138,0.09);color:#70C48A;font-size:10.5px;padding:2px 7px;border-radius:99px}
.ierr{background:rgba(217,107,91,0.09);color:#D96B5B;font-size:10.5px;padding:2px 7px;border-radius:99px}
.ib{width:26px;height:26px;border-radius:6px;border:1px solid rgba(255,255,255,0.09);background:none;cursor:pointer;color:#A09B94;font-size:12px;display:flex;align-items:center;justify-content:center;transition:all .15s;flex-shrink:0}
.ib:hover:not(:disabled){background:#181A14;color:#EBE6DC}
.ib:disabled{opacity:0.4;cursor:not-allowed}
.idel:hover{background:rgba(217,107,91,0.09);color:#D96B5B}
.rev{background:linear-gradient(140deg,#141609 0%,#0A0B09 100%);border:1px solid rgba(255,255,255,0.09);border-radius:11px;padding:18px}
.rl{font-size:9.5px;text-transform:uppercase;letter-spacing:1.4px;color:rgba(255,255,255,0.22);margin-bottom:6px}
.rv{font-family:'Playfair Display',serif;font-size:34px;font-weight:400;color:#EBE6DC;letter-spacing:-.5px}
.rh{font-size:10.5px;color:rgba(255,255,255,0.22);margin-top:4px}
.rbs{margin-top:16px;display:flex;flex-direction:column;gap:8px}
.rbr{display:flex;align-items:center;gap:9px}
.rbl{font-size:10.5px;color:rgba(255,255,255,0.35);width:52px;flex-shrink:0}
.rbt{flex:1;height:3px;background:rgba(255,255,255,0.06);border-radius:99px;overflow:hidden}
.rbf{height:100%;border-radius:99px}
.rbv{font-size:10.5px;color:rgba(255,255,255,0.3);width:44px;text-align:right;flex-shrink:0}
.plr{display:flex;align-items:center;gap:11px;padding:11px 16px;border-bottom:1px solid rgba(255,255,255,0.055)}
.plr:last-child{border-bottom:none}
.pli{width:32px;height:32px;border-radius:8px;display:flex;align-items:center;justify-content:center;font-size:15px;flex-shrink:0}
.pln{font-size:12.5px;font-weight:500;color:#EBE6DC}
.plc{font-size:10.5px;color:rgba(255,255,255,0.28);margin-top:1px}
.tgl{width:32px;height:17px;border-radius:99px;border:none;cursor:pointer;position:relative;transition:background .2s;flex-shrink:0}
.ton{background:#70C48A}
.toff{background:rgba(255,255,255,0.1)}
.tgl::after{content:'';position:absolute;top:2px;left:2px;width:13px;height:13px;border-radius:50%;background:#fff;transition:transform .2s;box-shadow:0 1px 3px rgba(0,0,0,0.4)}
.ton::after{transform:translateX(15px)}
.ov{position:fixed;inset:0;background:rgba(0,0,0,0.65);display:flex;align-items:center;justify-content:center;z-index:100;padding:20px;backdrop-filter:blur(5px)}
.modal{background:#0F1009;border:1px solid rgba(255,255,255,0.1);border-radius:14px;width:100%;max-width:460px;box-shadow:0 24px 60px rgba(0,0,0,0.7)}
.mh{padding:20px 22px 15px;border-bottom:1px solid rgba(255,255,255,0.055);display:flex;align-items:center;justify-content:space-between}
.mt{font-family:'Playfair Display',serif;font-size:17px;font-weight:500;color:#EBE6DC}
.mc{width:27px;height:27px;border-radius:6px;border:1px solid rgba(255,255,255,0.09);background:none;cursor:pointer;color:rgba(255,255,255,0.35);font-size:13px;display:flex;align-items:center;justify-content:center}
.mc:hover{background:#181A14;color:#EBE6DC}
.mb{padding:20px 22px}
.mf{padding:13px 22px;border-top:1px solid rgba(255,255,255,0.055);display:flex;gap:9px;justify-content:flex-end}
.fg{margin-bottom:14px}
.lbl{font-size:10px;font-weight:600;text-transform:uppercase;letter-spacing:.9px;color:rgba(255,255,255,0.28);margin-bottom:5px;display:block}
.inp,.sel{width:100%;padding:10px 12px;border-radius:8px;border:1px solid rgba(255,255,255,0.09);background:#181A14;color:#EBE6DC;font-size:13px;font-family:'Sora',sans-serif;outline:none;transition:border-color .15s}
.inp::placeholder{color:rgba(255,255,255,0.18)}
.inp:focus,.sel:focus{border-color:#A8844E}
.frow{display:grid;grid-template-columns:1fr 1fr;gap:11px}
.ibox{background:rgba(201,169,110,0.07);border:1px solid rgba(201,169,110,0.14);border-radius:8px;padding:11px 14px;font-size:12.5px;color:rgba(201,169,110,0.8);line-height:1.6;margin-bottom:14px}
.toast{position:fixed;bottom:20px;right:20px;background:#181A14;border:1px solid rgba(255,255,255,0.09);color:#EBE6DC;padding:11px 16px;border-radius:9px;font-size:13px;font-weight:500;box-shadow:0 8px 32px rgba(0,0,0,0.5);z-index:200;display:flex;align-items:center;gap:8px}
.sr{width:11px;height:11px;border-radius:50%;border:2px solid rgba(255,255,255,0.15);border-top-color:#EBE6DC;animation:spin .7s linear infinite;display:inline-block}
@keyframes spin{to{transform:rotate(360deg)}}
.empty{padding:36px 20px;text-align:center;color:rgba(255,255,255,0.18);font-size:13px}
.emjrow{display:flex;gap:6px;flex-wrap:wrap}
.emj{width:36px;height:36px;border-radius:8px;border:1px solid rgba(255,255,255,0.07);background:none;font-size:18px;cursor:pointer}
.emj.sel{border-color:#C9A96E;background:rgba(201,169,110,0.1)}
`;

// ─── Component ────────────────────────────────────────────────────────────────

export default function DashboardClient({
  user,
  initialProperties,
  initialBookings,
  initialFeeds,
}: {
  user: User;
  initialProperties: Property[];
  initialBookings: Booking[];
  initialFeeds: IcalFeed[];
}) {
  const router = useRouter();

  const [nav, setNav] = useState("dashboard");
  const [propF, setPropF] = useState("all");
  const [bookings, setBookings] = useState<Booking[]>(initialBookings);
  const [properties, setProperties] = useState<Property[]>(initialProperties);
  const [feeds, setFeeds] = useState<IcalFeed[]>(initialFeeds);
  const [syncing, setSyncing] = useState(false);
  const [syncingFeeds, setSyncingFeeds] = useState<Set<string>>(new Set());
  const [toggles, setToggles] = useState<Record<string, boolean>>({ AIRBNB: true, BOOKING: true, TRAUMFERIENWOHNUNG: true });
  const [toast, setToast] = useState<{ msg: string; icon: string } | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [showIcal, setShowIcal] = useState(false);
  const [showProp, setShowProp] = useState(false);
  const [viewDate, setViewDate] = useState(new Date());

  const firstPropId = properties[0]?.id ?? "";
  const [newB, setNewB] = useState({ propertyId: firstPropId, platform: "MANUAL", guestName: "", checkIn: "", checkOut: "", guests: 2, revenue: "" });
  const [newF, setNewF] = useState({ propertyId: firstPropId, platform: "AIRBNB", name: "", url: "" });
  const [newP, setNewP] = useState({ name: "", address: "", city: "", country: "Deutschland", emoji: "🏠" });

  // Keep default propertyId in sync when properties load/change
  useEffect(() => {
    if (properties.length > 0) {
      setNewB((p) => p.propertyId ? p : { ...p, propertyId: properties[0].id });
      setNewF((p) => p.propertyId ? p : { ...p, propertyId: properties[0].id });
    }
  }, [properties]);

  // Refresh todayStr every minute so the calendar stays accurate across midnight
  const [todayStr, setTodayStr] = useState(getTodayStr);
  useEffect(() => {
    const t = setInterval(() => setTodayStr(getTodayStr()), 60_000);
    return () => clearInterval(t);
  }, []);

  const showToast = (msg: string, icon = "✅") => {
    setToast({ msg, icon });
    setTimeout(() => setToast(null), 3000);
  };

  // Filtered bookings: by property + by platform toggles
  const filt = useMemo(() => {
    return bookings.filter((b) => {
      if (propF !== "all" && b.propertyId !== propF) return false;
      if (b.platform in toggles && !toggles[b.platform]) return false;
      return true;
    });
  }, [bookings, propF, toggles]);

  const conflicts = useMemo(() => detectConflicts(filt), [filt]);
  const totalRev = useMemo(() => filt.reduce((s, b) => s + (b.revenue ?? 0), 0), [filt]);

  const revByPlat = useMemo(() => {
    const m: Record<string, number> = {};
    filt.forEach((b) => { m[b.platform] = (m[b.platform] ?? 0) + (b.revenue ?? 0); });
    return m;
  }, [filt]);

  const maxRev = useMemo(() => Math.max(...Object.values(revByPlat), 1), [revByPlat]);

  const upcoming = useMemo(
    () => [...filt]
      .filter((b) => new Date(b.checkIn) >= new Date(todayStr))
      .sort((a, b) => new Date(a.checkIn).getTime() - new Date(b.checkIn).getTime())
      .slice(0, 6),
    [filt, todayStr]
  );

  // Calendar grid
  const yr = viewDate.getFullYear();
  const mo = viewDate.getMonth();
  const dim = new Date(yr, mo + 1, 0).getDate();
  const off = (new Date(yr, mo, 1).getDay() || 7) - 1;
  const prevDim = new Date(yr, mo, 0).getDate();

  const getForDay = (day: number) => {
    const ds = `${yr}-${String(mo + 1).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    return filt.filter((b) => new Date(ds) >= new Date(b.checkIn) && new Date(ds) < new Date(b.checkOut));
  };

  const cells: { day: number; cur: boolean }[] = [];
  for (let i = 0; i < off; i++) cells.push({ day: prevDim - off + i + 1, cur: false });
  for (let d = 1; d <= dim; d++) cells.push({ day: d, cur: true });
  while (cells.length % 7 !== 0) cells.push({ day: cells.length - off - dim + 1, cur: false });

  // ── Actions ──────────────────────────────────────────────────────────────────

  const handleSync = async () => {
    setSyncing(true);
    try {
      const res = await fetch("/api/sync-ical", { method: "POST" });
      const data = await res.json();
      showToast(`Sync: +${data.added ?? 0} neu`, "🔄");
      router.refresh();
    } catch {
      showToast("Sync fehlgeschlagen", "❌");
    } finally {
      setSyncing(false);
    }
  };

  const syncFeed = async (feedId: string) => {
    setSyncingFeeds((s) => new Set([...s, feedId]));
    try {
      const res = await fetch(`/api/sync-ical?feedId=${feedId}`, { method: "POST" });
      const data = await res.json();
      showToast(`Sync: +${data.added ?? 0} neu`, "🔄");
      router.refresh();
    } catch {
      showToast("Sync fehlgeschlagen", "❌");
    } finally {
      setSyncingFeeds((s) => { const n = new Set(s); n.delete(feedId); return n; });
    }
  };

  const resolveConflict = async (conflict: Conflict) => {
    const toDelete = (conflict.a.revenue ?? 0) <= (conflict.b.revenue ?? 0) ? conflict.a : conflict.b;
    try {
      await fetch(`/api/bookings?id=${toDelete.id}`, { method: "DELETE" });
      setBookings((p) => p.filter((b) => b.id !== toDelete.id));
      showToast("Konflikt gelöst!");
    } catch {
      showToast("Fehler beim Lösen", "❌");
    }
  };

  const deleteBooking = async (id: string) => {
    try {
      await fetch(`/api/bookings?id=${id}`, { method: "DELETE" });
      setBookings((p) => p.filter((b) => b.id !== id));
      showToast("Buchung gelöscht", "🗑️");
    } catch {
      showToast("Fehler beim Löschen", "❌");
    }
  };

  const addBooking = async () => {
    if (!newB.guestName || !newB.checkIn || !newB.checkOut || !newB.propertyId) return;
    const res = await fetch("/api/bookings", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...newB, guests: Number(newB.guests), revenue: Number(newB.revenue) || undefined }),
    });
    const data = await res.json();
    if (!res.ok) { showToast(data.message || data.error || "Fehler", "❌"); setShowAdd(false); return; }
    setBookings((p) => [...p, { ...data, checkIn: data.checkIn.split("T")[0], checkOut: data.checkOut.split("T")[0] }]);
    setShowAdd(false);
    setNewB({ propertyId: properties[0]?.id ?? "", platform: "MANUAL", guestName: "", checkIn: "", checkOut: "", guests: 2, revenue: "" });
    showToast("Buchung hinzugefügt!");
  };

  const addFeed = async () => {
    if (!newF.url || !newF.name || !newF.propertyId) return;
    const res = await fetch("/api/ical-feeds", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newF),
    });
    const data = await res.json();
    if (!res.ok) { showToast(data.error || "Fehler", "❌"); return; }
    setFeeds((p) => [...p, data]);
    setShowIcal(false);
    setNewF({ propertyId: properties[0]?.id ?? "", platform: "AIRBNB", name: "", url: "" });
    showToast("Feed hinzugefügt!", "📅");
  };

  const deleteFeed = async (id: string) => {
    await fetch(`/api/ical-feeds?id=${id}`, { method: "DELETE" });
    setFeeds((p) => p.filter((f) => f.id !== id));
    showToast("Feed entfernt", "🗑️");
  };

  const addProperty = async () => {
    if (!newP.name || !newP.address) return;
    const res = await fetch("/api/properties", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(newP),
    });
    const data = await res.json();
    if (!res.ok) { showToast(data.error || "Fehler", "❌"); return; }
    setProperties((p) => [...p, data]);
    setShowProp(false);
    setNewP({ name: "", address: "", city: "", country: "Deutschland", emoji: "🏠" });
    showToast("Objekt hinzugefügt!");
  };

  const deleteProperty = async (id: string, name: string) => {
    if (!confirm(`"${name}" wirklich löschen?`)) return;
    await fetch(`/api/properties?id=${id}`, { method: "DELETE" });
    setProperties((p) => p.filter((x) => x.id !== id));
    if (propF === id) setPropF("all");
    showToast("Objekt gelöscht", "🗑️");
  };

  const filtFeeds = propF === "all" ? feeds : feeds.filter((f) => f.propertyId === propF);

  // ── Render ────────────────────────────────────────────────────────────────────

  return (
    <>
      <style suppressHydrationWarning>{CSS}</style>
      <div className="app">
        <aside className="sb">
          <div className="logo-b">
            <div className="logo-w">Roavana<em>.Kalender</em></div>
            <div className="logo-t">Buchungsmanagement</div>
          </div>
          <div className="nsec">Navigation</div>
          {[
            { id: "dashboard", ic: "▦", lb: "Dashboard" },
            { id: "ical",      ic: "📅", lb: "iCal Feeds" },
            { id: "bookings",  ic: "📋", lb: "Buchungen" },
            { id: "objekte",   ic: "🏠", lb: "Objekte" },
          ].map((n) => (
            <button key={n.id} className={`ni ${nav === n.id ? "on" : ""}`} onClick={() => setNav(n.id)}>
              <span style={{ fontSize: 14 }}>{n.ic}</span>{n.lb}
            </button>
          ))}
          <div className="nsec">Objekte</div>
          <button className={`pb ${propF === "all" ? "on" : ""}`} onClick={() => setPropF("all")}>
            <span style={{ fontSize: 16 }}>🌍</span>
            <div>
              <div className="pn">Alle Objekte</div>
              <div className="pl">{properties.length} Ferienwohnungen</div>
            </div>
          </button>
          {properties.map((p) => (
            <button key={p.id} className={`pb ${propF === p.id ? "on" : ""}`} onClick={() => setPropF(p.id)}>
              <span style={{ fontSize: 16 }}>{p.emoji}</span>
              <div>
                <div className="pn">{p.name}</div>
                <div className="pl">{p.address}</div>
              </div>
            </button>
          ))}
          <div className="sb-bot">
            <button className="so-btn" onClick={() => signOut({ callbackUrl: "/auth" })}>
              <span>↩</span> Abmelden ({user?.name?.split(" ")[0] || "User"})
            </button>
          </div>
        </aside>

        <main className="main">
          <div className="topbar">
            <div className="tt">
              {propF === "all" ? "Alle Objekte" : properties.find((p) => p.id === propF)?.name}{" "}
              <em>Übersicht</em>
            </div>
            <div className="uc">
              <div className="ua">
                {user?.image
                  ? <img src={user.image} width={24} height={24} style={{ objectFit: "cover" }} alt="" />
                  : "👤"}
              </div>
              <span style={{ fontSize: 12, color: "#A09B94" }}>{user?.name?.split(" ")[0] || user?.email}</span>
            </div>
            <button className="btn btn-g" onClick={handleSync} disabled={syncing}>
              {syncing ? <span className="sr" /> : "↻"} {syncing ? "Sync…" : "iCal Sync"}
            </button>
            <button className="btn btn-gr" onClick={() => setShowIcal(true)}>+ Feed</button>
            <button className="btn btn-s" onClick={() => setShowAdd(true)}>+ Buchung</button>
          </div>

          <div className="content">
            {conflicts.map((c, i) => (
              <div key={i} className="cb">
                <span style={{ fontSize: 18 }}>⚠️</span>
                <div style={{ flex: 1 }}>
                  <div className="cb-t">Doppelbuchung erkannt</div>
                  <div className="cb-d">
                    {c.a.guestName} & {c.b.guestName} – {properties.find((p) => p.id === c.a.propertyId)?.name}
                  </div>
                </div>
                <button className="cb-b" onClick={() => resolveConflict(c)}>Lösen</button>
              </div>
            ))}

            <div className="stats">
              <div className="stat">
                <div className="ss" style={{ background: "#C9A96E" }} />
                <div className="sl">Buchungen</div>
                <div className="sv">{filt.length}</div>
                <div className="sh">Alle Plattformen</div>
                <div className="chip cg">✓ Aktiv</div>
              </div>
              <div className="stat">
                <div className="ss" style={{ background: "#70C48A" }} />
                <div className="sl">Umsatz</div>
                <div className="sv">€{totalRev.toLocaleString("de-DE")}</div>
                <div className="sh">Aktuelle Buchungen</div>
                <div className="chip cs">💰</div>
              </div>
              <div className="stat">
                <div className="ss" style={{ background: conflicts.length ? "#D96B5B" : "#70C48A" }} />
                <div className="sl">Konflikte</div>
                <div className="sv" style={{ color: conflicts.length ? "#D96B5B" : "#70C48A" }}>{conflicts.length}</div>
                <div className="sh">Doppelbuchungen</div>
                {conflicts.length === 0 ? <div className="chip cg">✓ Sauber</div> : <div className="chip cr">! Aktion</div>}
              </div>
              <div className="stat">
                <div className="ss" style={{ background: "#6B9FD4" }} />
                <div className="sl">iCal Feeds</div>
                <div className="sv">{feeds.length}</div>
                <div className="sh">{feeds.filter((f) => f.status === "OK").length} aktiv</div>
                <div className="chip cd">⏰ Sync</div>
              </div>
            </div>

            {nav === "ical" && (
              <div className="card">
                <div className="ch">
                  <div><div className="ct">iCal Feeds</div><div className="cs2">Kalender-Verbindungen</div></div>
                  <div className="chr">
                    <button className="btn btn-gr" style={{ fontSize: 11, padding: "6px 11px" }} onClick={() => setShowIcal(true)}>+ Feed</button>
                  </div>
                </div>
                {filtFeeds.length === 0
                  ? <div className="empty">Noch keine Feeds</div>
                  : filtFeeds.map((f) => {
                      const pl = PLAT[f.platform] || PLAT.OTHER;
                      const isSyncing = syncingFeeds.has(f.id);
                      return (
                        <div key={f.id} className="ir">
                          <div className="bp" style={{ background: pl.bg }}>{pl.icon}</div>
                          <div style={{ flex: 1, minWidth: 0 }}>
                            <div className="in">{f.name}</div>
                            <div className="iu">{f.url}</div>
                            <div style={{ fontSize: 10, color: "rgba(255,255,255,0.2)", marginTop: 1 }}>
                              {f.property?.emoji} {f.property?.name}
                            </div>
                          </div>
                          <div style={{ textAlign: "right", flexShrink: 0 }}>
                            <div className={f.status === "OK" ? "iok" : "ierr"}>{f.status === "OK" ? "✓ Aktiv" : "✕ Fehler"}</div>
                            {f.lastError && f.status !== "OK" && (
                              <div style={{ fontSize: 9.5, color: "#D96B5B", marginTop: 2, maxWidth: 120 }}>{f.lastError.slice(0, 60)}</div>
                            )}
                            <div style={{ fontSize: 10, color: "rgba(255,255,255,0.2)", marginTop: 3 }}>
                              {f.lastSynced
                                ? new Date(f.lastSynced).toLocaleTimeString("de-DE", { hour: "2-digit", minute: "2-digit" })
                                : "Noch nie"}
                            </div>
                          </div>
                          <div style={{ display: "flex", gap: 5 }}>
                            <button className="ib" onClick={() => syncFeed(f.id)} disabled={isSyncing} title="Jetzt synchronisieren">
                              {isSyncing ? <span className="sr" /> : "↻"}
                            </button>
                            <button className="ib idel" onClick={() => deleteFeed(f.id)} title="Feed löschen">✕</button>
                          </div>
                        </div>
                      );
                    })}
              </div>
            )}

            {nav === "objekte" && (
              <div className="card">
                <div className="ch">
                  <div><div className="ct">Objekte verwalten</div><div className="cs2">Ferienwohnungen</div></div>
                  <div className="chr">
                    <button className="btn btn-s" style={{ fontSize: 11, padding: "6px 12px" }} onClick={() => setShowProp(true)}>+ Objekt</button>
                  </div>
                </div>
                {properties.length === 0
                  ? <div className="empty">Noch keine Objekte</div>
                  : properties.map((p) => (
                      <div key={p.id} style={{ display: "flex", alignItems: "center", gap: 12, padding: "14px 18px", borderBottom: "1px solid rgba(255,255,255,0.055)" }}>
                        <span style={{ fontSize: 24 }}>{p.emoji}</span>
                        <div style={{ flex: 1 }}>
                          <div style={{ fontSize: 13.5, fontWeight: 500, color: "#EBE6DC" }}>{p.name}</div>
                          <div style={{ fontSize: 11, color: "rgba(255,255,255,0.28)", marginTop: 2 }}>{p.address}</div>
                        </div>
                        <button className="btn btn-r" style={{ fontSize: 11, padding: "6px 12px" }} onClick={() => deleteProperty(p.id, p.name)}>
                          🗑️ Löschen
                        </button>
                      </div>
                    ))}
              </div>
            )}

            {(nav === "dashboard" || nav === "bookings") && (
              <div className="two">
                <div>
                  {nav === "dashboard" && (
                    <div className="card">
                      <div className="ch">
                        <div><div className="ct">Kalender</div><div className="cs2">Alle Buchungen</div></div>
                        <div className="chr">
                          <button className="nb" onClick={() => setViewDate(new Date(yr, mo - 1, 1))}>‹</button>
                          <span style={{ fontSize: 13, fontWeight: 500, color: "#EBE6DC", minWidth: 110, textAlign: "center" }}>{MONTHS[mo]} {yr}</span>
                          <button className="nb" onClick={() => setViewDate(new Date(yr, mo + 1, 1))}>›</button>
                        </div>
                      </div>
                      <div className="cal-w">
                        <div className="wds">{WD.map((w) => <div key={w} className="wd">{w}</div>)}</div>
                        <div className="dg">
                          {cells.map((c, i) => {
                            const bks = c.cur ? getForDay(c.day) : [];
                            const ds = c.cur ? `${yr}-${String(mo + 1).padStart(2, "0")}-${String(c.day).padStart(2, "0")}` : "";
                            return (
                              <div key={i} className={`dc ${!c.cur ? "oth" : ""} ${ds === todayStr ? "tod" : ""}`}>
                                {c.day}
                                {bks.length > 0 && (
                                  <div className="dots">
                                    {bks.slice(0, 3).map((b) => (
                                      <div key={b.id} className="dot" style={{ background: PLAT[b.platform]?.color || "#C9A96E" }} />
                                    ))}
                                  </div>
                                )}
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}
                  <div className="card">
                    <div className="ch">
                      <div>
                        <div className="ct">{nav === "bookings" ? "Alle Buchungen" : "Bevorstehende"}</div>
                        <div className="cs2">Chronologisch</div>
                      </div>
                    </div>
                    <div className="bl">
                      {(nav === "bookings" ? filt : upcoming).length === 0
                        ? <div className="empty">Keine Buchungen</div>
                        : (nav === "bookings" ? filt : upcoming).map((b) => {
                            const pl = PLAT[b.platform] || PLAT.OTHER;
                            const pr = properties.find((p) => p.id === b.propertyId);
                            return (
                              <div key={b.id} className="bi">
                                <div className="bp" style={{ background: pl.bg }}>{pl.icon}</div>
                                <div style={{ flex: 1, minWidth: 0 }}>
                                  <div className="bg">{b.guestName || "Gast"}</div>
                                  <div className="bd">{fmtDE(b.checkIn)} → {fmtDE(b.checkOut)} · {b.guests} Gäste</div>
                                  <div className="bpr">{pr?.emoji} {pr?.name}</div>
                                </div>
                                <div className="bm">
                                  <div className="br">{b.revenue ? `€${b.revenue}` : "–"}</div>
                                  <div className={`bst ${b.status === "CONFIRMED" ? "bc" : "bp2"}`}>
                                    {b.status === "CONFIRMED" ? "Bestätigt" : "Ausstehend"}
                                  </div>
                                  <div style={{ fontSize: 10, color: "rgba(255,255,255,0.2)" }}>{pl.name}</div>
                                  <button
                                    className="bdel"
                                    onClick={() => deleteBooking(b.id)}
                                    title="Buchung löschen"
                                  >✕</button>
                                </div>
                              </div>
                            );
                          })}
                    </div>
                  </div>
                </div>

                <div className="rc">
                  <div className="rev">
                    <div className="rl">Umsatz nach Plattform</div>
                    <div className="rv">€{totalRev.toLocaleString("de-DE")}</div>
                    <div className="rh">Alle aktiven Buchungen</div>
                    <div className="rbs">
                      {Object.entries(revByPlat).map(([k, v]) => (
                        <div key={k} className="rbr">
                          <span className="rbl">{PLAT[k]?.name?.split(".")[0] || k}</span>
                          <div className="rbt">
                            <div className="rbf" style={{ width: `${(v / maxRev) * 100}%`, background: PLAT[k]?.color || "#C9A96E" }} />
                          </div>
                          <span className="rbv">€{v}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div className="card">
                    <div style={{ padding: "12px 16px", borderBottom: "1px solid rgba(255,255,255,0.055)" }}>
                      <div className="ct" style={{ fontSize: 13 }}>Plattformen</div>
                    </div>
                    {Object.entries(PLAT).filter(([k]) => k !== "OTHER" && k !== "MANUAL").map(([k, p]) => (
                      <div key={k} className="plr">
                        <div className="pli" style={{ background: p.bg }}>{p.icon}</div>
                        <div>
                          <div className="pln">{p.name}</div>
                          <div className="plc">{bookings.filter((b) => b.platform === k).length} Buchungen</div>
                        </div>
                        <button
                          className={`tgl ${toggles[k] ? "ton" : "toff"}`}
                          style={{ marginLeft: "auto" }}
                          onClick={() => setToggles((t) => ({ ...t, [k]: !t[k] }))}
                          title={toggles[k] ? "Ausblenden" : "Einblenden"}
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* Add Booking Modal */}
      {showAdd && (
        <div className="ov" onClick={(e) => e.target === e.currentTarget && setShowAdd(false)}>
          <div className="modal">
            <div className="mh"><div className="mt">Neue Buchung</div><button className="mc" onClick={() => setShowAdd(false)}>✕</button></div>
            <div className="mb">
              <div className="fg">
                <label className="lbl">Objekt</label>
                <select className="sel" value={newB.propertyId} onChange={(e) => setNewB((p) => ({ ...p, propertyId: e.target.value }))}>
                  {properties.map((p) => <option key={p.id} value={p.id}>{p.emoji} {p.name}</option>)}
                </select>
              </div>
              <div className="frow">
                <div className="fg">
                  <label className="lbl">Plattform</label>
                  <select className="sel" value={newB.platform} onChange={(e) => setNewB((p) => ({ ...p, platform: e.target.value }))}>
                    {Object.entries(PLAT).map(([k, v]) => <option key={k} value={k}>{v.icon} {v.name}</option>)}
                  </select>
                </div>
                <div className="fg">
                  <label className="lbl">Gastname</label>
                  <input className="inp" placeholder="Max Mustermann" value={newB.guestName} onChange={(e) => setNewB((p) => ({ ...p, guestName: e.target.value }))} />
                </div>
              </div>
              <div className="frow">
                <div className="fg"><label className="lbl">Check-in</label><input className="inp" type="date" value={newB.checkIn} onChange={(e) => setNewB((p) => ({ ...p, checkIn: e.target.value }))} /></div>
                <div className="fg"><label className="lbl">Check-out</label><input className="inp" type="date" value={newB.checkOut} onChange={(e) => setNewB((p) => ({ ...p, checkOut: e.target.value }))} /></div>
              </div>
              <div className="frow">
                <div className="fg"><label className="lbl">Gäste</label><input className="inp" type="number" min="1" value={newB.guests} onChange={(e) => setNewB((p) => ({ ...p, guests: Number(e.target.value) }))} /></div>
                <div className="fg"><label className="lbl">Umsatz €</label><input className="inp" type="number" placeholder="0" value={newB.revenue} onChange={(e) => setNewB((p) => ({ ...p, revenue: e.target.value }))} /></div>
              </div>
            </div>
            <div className="mf">
              <button className="btn btn-g" onClick={() => setShowAdd(false)}>Abbrechen</button>
              <button className="btn btn-s" onClick={addBooking}>Prüfen & Speichern</button>
            </div>
          </div>
        </div>
      )}

      {/* Add iCal Feed Modal */}
      {showIcal && (
        <div className="ov" onClick={(e) => e.target === e.currentTarget && setShowIcal(false)}>
          <div className="modal">
            <div className="mh"><div className="mt">iCal Feed hinzufügen</div><button className="mc" onClick={() => setShowIcal(false)}>✕</button></div>
            <div className="mb">
              <div className="ibox">
                📌 <strong>Airbnb:</strong> Inserate → Verfügbarkeit → Kalender exportieren<br />
                📌 <strong>Booking:</strong> Extranet → Kalender → iCal exportieren<br />
                📌 <strong>Traumferienwohnung:</strong> Konto → Buchungskalender → iCal-Export
              </div>
              <div className="fg">
                <label className="lbl">Objekt</label>
                <select className="sel" value={newF.propertyId} onChange={(e) => setNewF((p) => ({ ...p, propertyId: e.target.value }))}>
                  {properties.map((p) => <option key={p.id} value={p.id}>{p.emoji} {p.name}</option>)}
                </select>
              </div>
              <div className="fg">
                <label className="lbl">Plattform</label>
                <select className="sel" value={newF.platform} onChange={(e) => setNewF((p) => ({ ...p, platform: e.target.value }))}>
                  {Object.entries(PLAT).filter(([k]) => k !== "MANUAL" && k !== "OTHER").map(([k, v]) => (
                    <option key={k} value={k}>{v.icon} {v.name}</option>
                  ))}
                </select>
              </div>
              <div className="fg"><label className="lbl">Bezeichnung</label><input className="inp" placeholder="Strandhaus – Airbnb" value={newF.name} onChange={(e) => setNewF((p) => ({ ...p, name: e.target.value }))} /></div>
              <div className="fg"><label className="lbl">iCal-URL (.ics)</label><input className="inp" placeholder="https://…/calendar/ical/….ics" value={newF.url} onChange={(e) => setNewF((p) => ({ ...p, url: e.target.value }))} /></div>
            </div>
            <div className="mf">
              <button className="btn btn-g" onClick={() => setShowIcal(false)}>Abbrechen</button>
              <button className="btn btn-s" onClick={addFeed}>Hinzufügen</button>
            </div>
          </div>
        </div>
      )}

      {/* Add Property Modal */}
      {showProp && (
        <div className="ov" onClick={(e) => e.target === e.currentTarget && setShowProp(false)}>
          <div className="modal">
            <div className="mh"><div className="mt">Neues Objekt</div><button className="mc" onClick={() => setShowProp(false)}>✕</button></div>
            <div className="mb">
              <div className="fg">
                <label className="lbl">Emoji</label>
                <div className="emjrow">
                  {["🏠","🏖️","🏔️","🌻","🏡","🌊","🌿","🏰"].map((e) => (
                    <button key={e} className={`emj ${newP.emoji === e ? "sel" : ""}`} onClick={() => setNewP((p) => ({ ...p, emoji: e }))}>{e}</button>
                  ))}
                </div>
              </div>
              <div className="fg"><label className="lbl">Name *</label><input className="inp" placeholder="Strandhaus Sylt" value={newP.name} onChange={(e) => setNewP((p) => ({ ...p, name: e.target.value }))} /></div>
              <div className="fg"><label className="lbl">Adresse *</label><input className="inp" placeholder="Strandweg 12" value={newP.address} onChange={(e) => setNewP((p) => ({ ...p, address: e.target.value }))} /></div>
              <div className="frow">
                <div className="fg"><label className="lbl">Stadt</label><input className="inp" placeholder="Sylt" value={newP.city} onChange={(e) => setNewP((p) => ({ ...p, city: e.target.value }))} /></div>
                <div className="fg">
                  <label className="lbl">Land</label>
                  <select className="sel" value={newP.country} onChange={(e) => setNewP((p) => ({ ...p, country: e.target.value }))}>
                    {["Deutschland","Österreich","Schweiz","Italien","Spanien","Portugal"].map((c) => <option key={c}>{c}</option>)}
                  </select>
                </div>
              </div>
            </div>
            <div className="mf">
              <button className="btn btn-g" onClick={() => setShowProp(false)}>Abbrechen</button>
              <button className="btn btn-s" onClick={addProperty}>Speichern</button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="toast">
          <span style={{ fontSize: 17 }}>{toast.icon}</span>{toast.msg}
        </div>
      )}
    </>
  );
}
