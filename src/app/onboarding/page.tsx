"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";

const STEPS = ["Dein Objekt", "Plattformen", "Fertig!"];
const GUIDES = [
  { id: "AIRBNB", name: "Airbnb", icon: "🏠", steps: ["Airbnb → Inserate", "Verfügbarkeit → Kalender exportieren", "iCal-Link kopieren"] },
  { id: "BOOKING", name: "Booking.com", icon: "🏨", steps: ["Booking Extranet öffnen", "Kalender → iCal exportieren", "Link kopieren"] },
  { id: "TRAUMFERIENWOHNUNG", name: "Traumferienwohnung", icon: "🌿", steps: ["Vermieter-Login", "Buchungskalender", "iCal-Export → URL kopieren"] },
];

const CSS = `
.page{min-height:100vh;display:flex;flex-direction:column;align-items:center;padding:36px 20px;background:radial-gradient(ellipse 70% 45% at 50% 0%,rgba(201,169,110,0.06) 0%,transparent 65%)}
.logo{font-family:'Playfair Display',serif;font-size:17px;color:#EBE6DC;margin-bottom:28px}
.logo em{color:#C9A96E;font-style:italic}
.steps{display:flex;align-items:center;gap:0;margin-bottom:28px}
.si{display:flex;align-items:center;gap:7px}
.sn{width:26px;height:26px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:11px;font-weight:600}
.sn-done{background:#70C48A;color:#0A0B09}
.sn-act{background:#C9A96E;color:#0A0B09}
.sn-pend{background:rgba(255,255,255,0.06);color:rgba(255,255,255,0.25)}
.sl{font-size:12px}
.sl-done{color:#70C48A}
.sl-act{color:#C9A96E;font-weight:500}
.sl-pend{color:rgba(255,255,255,0.25)}
.sline{width:28px;height:1px;background:rgba(255,255,255,0.08);margin:0 4px}
.card{width:100%;max-width:500px;background:#111310;border:1px solid rgba(255,255,255,0.07);border-radius:18px;padding:30px}
.title{font-family:'Playfair Display',serif;font-size:22px;color:#EBE6DC;margin-bottom:6px}
.sub{font-size:13px;color:rgba(255,255,255,0.32);margin-bottom:22px;line-height:1.6}
.fg{margin-bottom:13px}
.lbl{font-size:10px;font-weight:600;text-transform:uppercase;letter-spacing:.9px;color:rgba(255,255,255,0.28);margin-bottom:5px;display:block}
.inp,.sel{width:100%;padding:10px 12px;border-radius:8px;border:1px solid rgba(255,255,255,0.09);background:#181A14;color:#EBE6DC;font-size:13px;font-family:'Sora',sans-serif;outline:none}
.inp:focus,.sel:focus{border-color:#A8844E}
.inp::placeholder{color:rgba(255,255,255,0.18)}
.frow{display:grid;grid-template-columns:1fr 1fr;gap:11px}
.emjrow{display:flex;gap:7px;flex-wrap:wrap}
.emj{width:38px;height:38px;border-radius:8px;border:1px solid rgba(255,255,255,0.07);background:none;font-size:19px;cursor:pointer}
.emj.sel{border-color:#C9A96E;background:rgba(201,169,110,0.1)}
.btn-main{width:100%;padding:12px;border-radius:9px;background:#C9A96E;color:#0A0B09;font-size:14px;font-weight:600;cursor:pointer;border:none;font-family:'Sora',sans-serif;margin-top:10px}
.btn-skip{width:100%;padding:10px;border-radius:9px;background:none;border:1px solid rgba(255,255,255,0.07);color:rgba(255,255,255,0.35);font-size:13px;cursor:pointer;font-family:'Sora',sans-serif;margin-top:8px}
.guide{background:#181A14;border-radius:9px;padding:12px 14px;margin-bottom:10px}
.ghdr{display:flex;align-items:center;gap:9px;cursor:pointer}
.gsteps{margin-top:10px}
.gstep{display:flex;gap:8px;margin-bottom:7px;font-size:12.5px;color:rgba(255,255,255,0.5);align-items:flex-start}
.gnum{width:19px;height:19px;border-radius:50%;background:rgba(201,169,110,0.1);color:#C9A96E;font-size:10px;font-weight:600;display:flex;align-items:center;justify-content:center;flex-shrink:0;margin-top:1px}
.fadded{display:flex;align-items:center;gap:9px;background:#181A14;border-radius:7px;padding:9px 12px;margin-bottom:7px}
.frm{width:22px;height:22px;border-radius:5px;border:none;background:rgba(217,107,91,0.1);color:#D96B5B;cursor:pointer;font-size:11px;margin-left:auto}
.ok-ic{width:64px;height:64px;border-radius:50%;background:rgba(112,196,138,0.09);border:1px solid rgba(112,196,138,0.2);display:flex;align-items:center;justify-content:center;font-size:32px;margin:0 auto 20px}
.ok-t{font-family:'Playfair Display',serif;font-size:26px;text-align:center;color:#EBE6DC;margin-bottom:10px}
.ok-s{font-size:13px;color:rgba(255,255,255,0.3);text-align:center;line-height:1.7;margin-bottom:22px}
.slist{background:#181A14;border-radius:9px;padding:14px;margin-bottom:20px}
.sitem{display:flex;align-items:center;gap:9px;padding:5px 0;font-size:12.5px;color:rgba(255,255,255,0.55)}
.ck{color:#70C48A;font-size:14px}
`;

export default function OnboardingPage() {
  const { data: session } = useSession();
  const router = useRouter();
  const [step, setStep] = useState(0);
  const [prop, setProp] = useState({ name: "", address: "", city: "", country: "Deutschland", emoji: "🏠" });
  const [propId, setPropId] = useState("");
  const [feeds, setFeeds] = useState<any[]>([]);
  const [cur, setCur] = useState({ platform: "AIRBNB", url: "", name: "" });
  const [openGuide, setOpenGuide] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const emojis = ["🏠","🏖️","🏔️","🌻","🏡","🌊","🌿","🏰"];

  const saveProp = async () => {
    if (!prop.name || !prop.address) return;
    setSaving(true);
    const res = await fetch("/api/properties", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(prop) });
    const data = await res.json();
    setPropId(data.id);
    setSaving(false);
    setStep(1);
  };

  const addFeed = () => {
    if (!cur.url || !cur.name) return;
    setFeeds(f => [...f, { ...cur }]);
    setCur({ platform: "AIRBNB", url: "", name: "" });
  };

  const finish = async () => {
    setSaving(true);
    for (const f of feeds) {
      await fetch("/api/ical-feeds", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...f, propertyId: propId }) });
    }
    const res = await fetch("/api/onboarding-complete", { method: "POST" });
    setSaving(false);
    if (!res.ok) { alert("Fehler beim Abschließen. Bitte erneut versuchen."); return; }
    setStep(2);
  };

  return (
    <>
      <style suppressHydrationWarning>{CSS}</style>
      <div className="page">
        <div className="logo">Roavana<em>.Kalender</em></div>
        <div className="steps">
          {STEPS.map((s, i) => (
            <div key={s} className="si">
              {i > 0 && <div className="sline" />}
              <div className={`sn ${i < step ? "sn-done" : i === step ? "sn-act" : "sn-pend"}`}>{i < step ? "✓" : i + 1}</div>
              <span className={`sl ${i < step ? "sl-done" : i === step ? "sl-act" : "sl-pend"}`}>{s}</span>
            </div>
          ))}
        </div>
        <div className="card">
          {step === 0 && <>
            <div className="title">Dein erstes Objekt</div>
            <p className="sub">Füge deine Ferienwohnung hinzu.</p>
            <div className="fg"><label className="lbl">Emoji</label>
              <div className="emjrow">{emojis.map(e => <button key={e} className={`emj ${prop.emoji === e ? "sel" : ""}`} onClick={() => setProp(p => ({ ...p, emoji: e }))}>{e}</button>)}</div>
            </div>
            <div className="fg"><label className="lbl">Name *</label><input className="inp" placeholder="z.B. Strandhaus Sylt" value={prop.name} onChange={e => setProp(p => ({ ...p, name: e.target.value }))}/></div>
            <div className="fg"><label className="lbl">Adresse *</label><input className="inp" placeholder="Strandweg 12" value={prop.address} onChange={e => setProp(p => ({ ...p, address: e.target.value }))}/></div>
            <div className="frow">
              <div className="fg"><label className="lbl">Stadt</label><input className="inp" placeholder="Sylt" value={prop.city} onChange={e => setProp(p => ({ ...p, city: e.target.value }))}/></div>
              <div className="fg"><label className="lbl">Land</label>
                <select className="sel" value={prop.country} onChange={e => setProp(p => ({ ...p, country: e.target.value }))}>
                  {["Deutschland","Österreich","Schweiz","Italien","Spanien","Portugal"].map(c => <option key={c}>{c}</option>)}
                </select>
              </div>
            </div>
            <button className="btn-main" onClick={saveProp} disabled={saving}>{saving ? "Speichere…" : "Weiter →"}</button>
          </>}

          {step === 1 && <>
            <div className="title">Plattformen verbinden</div>
            <p className="sub">Verbinde deine Buchungsplattformen per iCal-Link.</p>
            {GUIDES.map(g => (
              <div key={g.id} className="guide">
                <div className="ghdr" onClick={() => setOpenGuide(openGuide === g.id ? null : g.id)}>
                  <span style={{fontSize:18}}>{g.icon}</span>
                  <span style={{fontSize:13,fontWeight:500,flex:1,color:"#EBE6DC"}}>{g.name}</span>
                  <span style={{fontSize:11,color:"rgba(255,255,255,0.3)"}}>{openGuide === g.id ? "▲" : "▼"}</span>
                </div>
                {openGuide === g.id && <div className="gsteps">{g.steps.map((s, i) => <div key={i} className="gstep"><div className="gnum">{i+1}</div><span>{s}</span></div>)}</div>}
              </div>
            ))}
            {feeds.map((f, i) => (
              <div key={i} className="fadded">
                <span style={{fontSize:16}}>{GUIDES.find(g => g.id === f.platform)?.icon}</span>
                <span style={{fontSize:12.5,color:"rgba(255,255,255,0.65)",flex:1}}>{f.name}</span>
                <button className="frm" onClick={() => setFeeds(fl => fl.filter((_, j) => j !== i))}>✕</button>
              </div>
            ))}
            <div className="fg" style={{marginTop:12}}>
              <div style={{display:"flex",gap:8,marginBottom:8}}>
                <select className="sel" style={{width:160}} value={cur.platform} onChange={e => setCur(f => ({...f,platform:e.target.value}))}>
                  {GUIDES.map(g => <option key={g.id} value={g.id}>{g.icon} {g.name}</option>)}
                </select>
                <input className="inp" placeholder="Bezeichnung" value={cur.name} onChange={e => setCur(f => ({...f,name:e.target.value}))}/>
              </div>
              <input className="inp" placeholder="https://…ical.com/….ics" value={cur.url} onChange={e => setCur(f => ({...f,url:e.target.value}))}/>
            </div>
            <button className="btn-skip" onClick={addFeed}>+ Feed hinzufügen</button>
            <button className="btn-main" style={{marginTop:12}} onClick={finish} disabled={saving}>
              {saving ? "Speichere…" : feeds.length > 0 ? `${feeds.length} Feed${feeds.length > 1 ? "s" : ""} speichern →` : "Überspringen →"}
            </button>
          </>}

          {step === 2 && <>
            <div className="ok-ic">✅</div>
            <div className="ok-t">Alles bereit!</div>
            <p className="ok-s">Dein Roavana.Kalender ist eingerichtet.</p>
            <div className="slist">
              {["Objekt angelegt", feeds.length > 0 ? `${feeds.length} Feed${feeds.length > 1 ? "s" : ""} verbunden` : "Feeds können später ergänzt werden", "Automatischer Sync aktiv", "Doppelbuchungsschutz aktiv"].map(it => (
                <div key={it} className="sitem"><span className="ck">✓</span>{it}</div>
              ))}
            </div>
            <button className="btn-main" onClick={() => { window.location.href = "/dashboard"; }}>Zum Dashboard →</button>
          </>}
        </div>
      </div>
    </>
  );
}
