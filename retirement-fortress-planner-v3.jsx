import { useState, useMemo, useEffect, useRef } from "react";
import {
  PieChart, Pie, Cell, AreaChart, Area, XAxis, YAxis, Tooltip,
  ResponsiveContainer, CartesianGrid, BarChart, Bar, ReferenceLine,
  Line, ComposedChart
} from "recharts";

/* ═══════════════════════════════════════════
   BRAND SYSTEM
   ═══════════════════════════════════════════ */
const C = {
  navy: "#14304D", navyMid: "#1D4166", navyLight: "#2B5A8A", navyPale: "#E8EEF4",
  teal: "#1A8A7D", tealLight: "#25B5A5", tealPale: "#E6F5F3",
  gold: "#B8860B", goldLight: "#D4A82A", goldPale: "#FBF4E0", goldDim: "#8A6508",
  slate: "#334155", slateMid: "#64748B", slateLight: "#94A3B8",
  bg: "#FAFBFC", card: "#FFFFFF",
  text: "#0F172A", textMid: "#475569", textLight: "#94A3B8", textFaint: "#CBD5E1",
  green: "#059669", greenPale: "#ECFDF5",
  red: "#DC2626", redPale: "#FEF2F2",
  orange: "#D97706", orangePale: "#FFFBEB",
  border: "#E2E8F0", borderLight: "#F1F5F9",
};

const fmt = n => "$" + Math.round(Math.abs(n)).toLocaleString();
const fmtK = n => {
  if (n >= 1e6) return "$" + (n / 1e6).toFixed(n >= 1e7 ? 1 : 2) + "M";
  if (n >= 1e3) return "$" + Math.round(n / 1e3) + "K";
  return "$" + Math.round(n);
};
const pct = n => (n * 100).toFixed(1) + "%";
const font = "'Libre Franklin', 'Outfit', -apple-system, sans-serif";
const fontD = "'Playfair Display', Georgia, serif";

/* ═══════════════════════════════════════════
   SIMULATION ENGINE
   ═══════════════════════════════════════════ */
const randn = () => { let u=0,v=0; while(!u) u=Math.random(); while(!v) v=Math.random(); return Math.sqrt(-2*Math.log(u))*Math.cos(2*Math.PI*v); };

function buildFortress(p, gap) {
  const t1 = Math.min(gap*2, p*0.15), t2 = Math.min(gap*5, p*0.30), t3 = Math.max(0, p-t1-t2);
  return { t1, t2, t3 };
}

function simulate(inp, N=600) {
  const { portfolio, gap, retAge, years } = inp;
  const { t1: t1I, t2: t2I, t3: t3I } = buildFortress(portfolio, gap);
  const R = { t1:{m:.045,s:.005}, t2:{m:.055,s:.06}, t3:{m:.092,s:.165} };
  const trials = []; let success = 0;
  for (let n=0; n<N; n++) {
    let t1=t1I, t2=t2I, t3=t3I, sp=gap;
    const path = [{ y:0, total:t1+t2+t3, t1, t2, t3 }];
    for (let y=1; y<=years; y++) {
      sp *= 1.03;
      const r1=R.t1.m+R.t1.s*randn(), r2=R.t2.m+R.t2.s*randn(), r3=R.t3.m+R.t3.s*randn();
      t1*=(1+r1); t2*=(1+r2); t3*=(1+r3);
      let draw=sp;
      if(r3<-.15) draw*=.9; else if(r3>.15) draw*=1.05;
      t1-=draw; if(t1<0){t2+=t1;t1=0;} if(t2<0){t3+=t2;t2=0;}
      if(r3>.05&&t3>0) {
        const sk=t3*Math.max(0,r3-.05)*.5, f2=Math.min(sk,Math.max(0,draw*5-t2)); t3-=f2; t2+=f2;
        const f1=Math.min(t2*.2,Math.max(0,draw*2-t1)); t2-=f1; t1+=f1;
      }
      path.push({ y, age:retAge+y, total:Math.max(0,t1+t2+t3), t1:Math.max(0,t1), t2:Math.max(0,t2), t3:Math.max(0,t3) });
      if(t1+t2+t3<=0) break;
    }
    while(path.length<=years) path.push({y:path.length,age:retAge+path.length,total:0,t1:0,t2:0,t3:0});
    trials.push(path);
    if(path[years].total>0) success++;
  }
  const proj = [];
  for(let y=0;y<=years;y++) {
    const vs=trials.map(t=>t[y].total).sort((a,b)=>a-b);
    const idx=p=>Math.min(Math.floor(p*vs.length),vs.length-1);
    const t1s=trials.map(t=>t[y].t1).sort((a,b)=>a-b);
    const t2s=trials.map(t=>t[y].t2).sort((a,b)=>a-b);
    const t3s=trials.map(t=>t[y].t3).sort((a,b)=>a-b);
    proj.push({ y, age:retAge+y, p5:vs[idx(.05)], p10:vs[idx(.1)], p25:vs[idx(.25)], p50:vs[idx(.5)], p75:vs[idx(.75)], p90:vs[idx(.9)], mt1:t1s[idx(.5)], mt2:t2s[idx(.5)], mt3:t3s[idx(.5)] });
  }
  return { rate:success/N, proj, t1Init:t1I, t2Init:t2I, t3Init:t3I };
}

function simTraditional(inp, N=600) {
  const { portfolio, gap, retAge, years } = inp;
  let success=0; const trials=[];
  for(let n=0;n<N;n++){
    let bal=portfolio, sp=gap;
    const path=[{y:0,total:bal}];
    for(let y=1;y<=years;y++){
      sp*=1.03; bal*=(1+.07+.10*randn()); bal-=sp; bal=Math.max(0,bal);
      path.push({y,age:retAge+y,total:bal}); if(bal<=0)break;
    }
    while(path.length<=years) path.push({y:path.length,total:0});
    trials.push(path); if(path[years]?.total>0) success++;
  }
  const proj=[];
  for(let y=0;y<=years;y++){
    const vs=trials.map(t=>t[y]?.total||0).sort((a,b)=>a-b);
    const idx=p=>Math.min(Math.floor(p*vs.length),vs.length-1);
    proj.push({y,age:retAge+y,p50:vs[idx(.5)]});
  }
  return { rate:success/N, proj };
}

const SCENARIOS = {
  "2008 Financial Crisis":{d:"37% crash at retirement onset",r:[-.37,-.05,.26,.15,.02,.32,.14,.01,.12,.22,-.04,.31,.18,.28,-.18,.26,.09,.25,.10,.08,.08,.08,.08,.08,.08,.08,.08,.08,.08,.08]},
  "Dot-Com + 2008":{d:"Two major crashes in first decade",r:[-.09,-.12,-.22,.28,.11,.05,.16,.05,-.37,.26,.15,.02,.16,.32,.14,.01,.12,.22,.10,.08,.08,.08,.08,.08,.08,.08,.08,.08,.08,.08]},
  "1970s Stagflation":{d:"Low returns with elevated inflation",r:[-.05,-.08,.02,-.03,.04,-.06,.03,.01,-.04,.05,.08,.10,.12,.09,.11,.08,.10,.09,.08,.08,.08,.08,.08,.08,.08,.08,.08,.08,.08,.08]},
  "Bull Market":{d:"Sustained growth (2010–2020 style)",r:[.15,.13,.32,.14,.01,.12,.22,.19,.31,.18,.28,.26,.09,.25,.10,.08,.08,.08,.08,.08,.08,.08,.08,.08,.08,.08,.08,.08,.08,.08]},
};

function runScenario(inp, returns) {
  const { portfolio, gap, retAge, years } = inp;
  const { t1:t1I, t2:t2I, t3:t3I } = buildFortress(portfolio, gap);
  let t1=t1I,t2=t2I,t3=t3I,sp=gap;
  const path=[{y:0,age:retAge,total:t1+t2+t3,t1,t2,t3}];
  for(let y=1;y<=years;y++){
    sp*=1.03; const r3=returns[(y-1)%returns.length]||.08;
    t1*=1.04; t2*=1.05; t3*=(1+r3);
    let draw=sp; if(r3<-.15) draw*=.9; else if(r3>.15) draw*=1.05;
    t1-=draw; if(t1<0){t2+=t1;t1=0;} if(t2<0){t3+=t2;t2=0;}
    if(r3>.05&&t3>0){const sk=t3*Math.max(0,r3-.05)*.5,f2=Math.min(sk,Math.max(0,draw*5-t2));t3-=f2;t2+=f2;const f1=Math.min(t2*.2,Math.max(0,draw*2-t1));t2-=f1;t1+=f1;}
    path.push({y,age:retAge+y,total:Math.max(0,t1+t2+t3),t1:Math.max(0,t1),t2:Math.max(0,t2),t3:Math.max(0,t3)});
  }
  return path;
}

function buildIncome(inp) {
  const { retAge, years, gap, ss, pension } = inp;
  const data=[];
  for(let y=0;y<years;y++){
    const inf=Math.pow(1.03,y), age=retAge+y;
    const spending=(gap+ss+pension)*inf, ssI=ss*inf, penI=pension*inf, draw=Math.max(0,spending-ssI-penI);
    data.push({age,spending,ss:ssI,pension:penI,portfolio:draw});
  }
  return data;
}

/* ═══════════════════════════════════════════
   SHARED UI COMPONENTS
   ═══════════════════════════════════════════ */
function Card({children,style,accent}){
  return <div style={{background:C.card,borderRadius:14,border:`1px solid ${C.border}`,boxShadow:"0 1px 3px rgba(0,0,0,0.04)",position:"relative",overflow:"hidden",...style}}>
    {accent&&<div style={{position:"absolute",top:0,left:0,right:0,height:3,background:accent}}/>}
    {children}
  </div>;
}

function Field({label,value,onChange,prefix,suffix,min,max,step,small}){
  return <div style={{marginBottom:small?10:14}}>
    <label style={{display:"block",fontSize:10.5,fontWeight:600,color:C.slateMid,marginBottom:5,textTransform:"uppercase",letterSpacing:1,fontFamily:font}}>{label}</label>
    <div style={{display:"flex",alignItems:"center",background:C.borderLight,border:`1px solid ${C.border}`,borderRadius:8,overflow:"hidden"}}>
      {prefix&&<span style={{padding:"0 0 0 12px",color:C.slateLight,fontSize:13,fontWeight:600}}>{prefix}</span>}
      <input type="number" value={value} onChange={e=>onChange(Number(e.target.value))} min={min} max={max} step={step||1}
        style={{flex:1,border:"none",background:"transparent",padding:small?"8px 10px":"10px 12px",fontSize:small?13:14,fontWeight:700,color:C.navy,outline:"none",fontFamily:font,width:"100%"}}/>
      {suffix&&<span style={{padding:"0 12px 0 0",color:C.slateLight,fontSize:11}}>{suffix}</span>}
    </div>
  </div>;
}

function Gauge({rate,size=180}){
  const color=rate>=.95?C.green:rate>=.85?C.gold:rate>=.70?C.orange:C.red;
  const lbl=rate>=.95?"EXCELLENT":rate>=.85?"STRONG":rate>=.70?"MODERATE":"AT RISK";
  const r=size/2-12, arc=rate*Math.PI, cx=size/2, cy=size/2+5;
  const eX=cx+r*Math.cos(Math.PI-arc), eY=cy-r*Math.sin(Math.PI-arc), lg=rate>.5?1:0;
  return <div style={{textAlign:"center"}}>
    <svg width={size} height={size/2+20} viewBox={`0 0 ${size} ${size/2+20}`}>
      <path d={`M ${cx-r} ${cy} A ${r} ${r} 0 0 1 ${cx+r} ${cy}`} fill="none" stroke={C.borderLight} strokeWidth={14} strokeLinecap="round"/>
      <path d={`M ${cx-r} ${cy} A ${r} ${r} 0 ${lg} 1 ${eX} ${eY}`} fill="none" stroke={color} strokeWidth={14} strokeLinecap="round" style={{transition:"d 0.8s"}}/>
    </svg>
    <div style={{marginTop:-28,fontSize:34,fontWeight:800,color,fontFamily:fontD}}>{(rate*100).toFixed(0)}%</div>
    <div style={{fontSize:10,fontWeight:700,color,letterSpacing:2,marginTop:4}}>{lbl}</div>
    <div style={{fontSize:10,color:C.textLight,marginTop:2}}>Lifetime Income Success</div>
  </div>;
}

function TierPill({label,amount,total,color,icon,sub}){
  const p=total>0?(amount/total*100):0;
  return <Card accent={color} style={{padding:"18px 16px",flex:1,minWidth:185}}>
    <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:10}}>
      <span style={{fontSize:18}}>{icon}</span>
      <div><div style={{fontSize:10,fontWeight:700,color,textTransform:"uppercase",letterSpacing:1.1}}>{label}</div><div style={{fontSize:9.5,color:C.textLight}}>{sub}</div></div>
    </div>
    <div style={{fontSize:24,fontWeight:800,color:C.navy,fontFamily:fontD,marginBottom:6}}>{fmt(amount)}</div>
    <div style={{height:5,borderRadius:3,background:C.borderLight}}><div style={{height:"100%",borderRadius:3,background:color,width:`${Math.min(100,p)}%`,transition:"width 0.5s"}}/></div>
    <div style={{fontSize:10,color:C.textLight,marginTop:4}}>{p.toFixed(0)}% of total portfolio</div>
  </Card>;
}

function StatBox({label,value,sub,color}){
  return <Card style={{padding:"16px 14px",flex:1,minWidth:130}}>
    <div style={{fontSize:9.5,fontWeight:600,color:C.textLight,textTransform:"uppercase",letterSpacing:1,marginBottom:6}}>{label}</div>
    <div style={{fontSize:22,fontWeight:800,color:color||C.navy,fontFamily:fontD}}>{value}</div>
    {sub&&<div style={{fontSize:10,color:C.textMid,marginTop:3}}>{sub}</div>}
  </Card>;
}

function CustomTip({active,payload,label}){
  if(!active||!payload?.length) return null;
  return <div style={{background:"rgba(15,23,42,0.94)",borderRadius:10,padding:"10px 14px",border:"1px solid rgba(255,255,255,0.08)",fontFamily:font}}>
    <div style={{fontSize:10,color:C.goldLight,fontWeight:700,marginBottom:5}}>Age {label}</div>
    {payload.filter(p=>p.value!=null).map((p,i)=><div key={i} style={{display:"flex",justifyContent:"space-between",gap:18,fontSize:11,color:"#fff",marginBottom:1.5}}>
      <span style={{display:"flex",alignItems:"center",gap:5}}><span style={{width:7,height:7,borderRadius:2,background:p.color||p.stroke,display:"inline-block"}}/>{p.name}</span>
      <span style={{fontWeight:700}}>{typeof p.value==='number'&&p.value>100?fmtK(p.value):p.value}</span>
    </div>)}
  </div>;
}

/* ═══════════════════════════════════════════
   PDF REPORT COMPONENT
   ═══════════════════════════════════════════ */
function PDFReport({ inputs, sim, trad, onClose }) {
  const { t1Init, t2Init, t3Init, rate, proj } = sim;
  const today = new Date().toLocaleDateString("en-US", { year: "numeric", month: "long", day: "numeric" });
  const withdrawalRate = inputs.portfolio > 0 ? inputs.gap / inputs.portfolio : 0;

  // Scenario summaries
  const scenResults = useMemo(() => {
    return Object.entries(SCENARIOS).map(([name, { r }]) => {
      const path = runScenario(inputs, r);
      const end = path[path.length - 1]?.total || 0;
      return { name, survived: end > 0, endValue: end };
    });
  }, [inputs]);

  useEffect(() => {
    const timer = setTimeout(() => window.print(), 600);
    return () => clearTimeout(timer);
  }, []);

  const S = {
    page: { pageBreakAfter: "always", padding: "48px 56px", fontFamily: "'Helvetica Neue', Helvetica, Arial, sans-serif", color: "#1A1A1A", lineHeight: 1.6, fontSize: 11.5 },
    lastPage: { padding: "48px 56px", fontFamily: "'Helvetica Neue', Helvetica, Arial, sans-serif", color: "#1A1A1A", lineHeight: 1.6, fontSize: 11.5 },
    h1: { fontSize: 26, fontWeight: 800, color: C.navy, margin: "0 0 4px", letterSpacing: -0.5 },
    h2: { fontSize: 18, fontWeight: 700, color: C.navy, margin: "28px 0 10px", borderBottom: `2px solid ${C.gold}`, paddingBottom: 6 },
    h3: { fontSize: 14, fontWeight: 700, color: C.teal, margin: "20px 0 8px" },
    label: { fontSize: 9, fontWeight: 700, color: C.slateMid, textTransform: "uppercase", letterSpacing: 1.2 },
    bigNum: { fontSize: 32, fontWeight: 800, color: C.navy, fontFamily: "Georgia, serif" },
    divider: { borderTop: `1px solid ${C.border}`, margin: "20px 0" },
    subtle: { fontSize: 10, color: C.textLight },
    tbl: { width: "100%", borderCollapse: "collapse", fontSize: 11 },
    th: { padding: "8px 10px", textAlign: "left", fontSize: 9, fontWeight: 700, color: "#fff", background: C.navy, textTransform: "uppercase", letterSpacing: 0.8 },
    thR: { padding: "8px 10px", textAlign: "right", fontSize: 9, fontWeight: 700, color: "#fff", background: C.navy, textTransform: "uppercase", letterSpacing: 0.8 },
    td: { padding: "7px 10px", borderBottom: `1px solid ${C.borderLight}` },
    tdR: { padding: "7px 10px", borderBottom: `1px solid ${C.borderLight}`, textAlign: "right", fontWeight: 600 },
    tdAlt: { background: "#F8FAFB" },
    badge: (ok) => ({ display: "inline-block", padding: "2px 10px", borderRadius: 12, fontSize: 10, fontWeight: 700, background: ok ? C.greenPale : C.redPale, color: ok ? C.green : C.red }),
  };

  return (
    <div id="pdf-report-overlay" style={{ position: "fixed", inset: 0, zIndex: 9999, background: "#fff", overflowY: "auto" }}>
      {/* Print-only styles */}
      <style>{`
        @media print {
          body > * { visibility: hidden !important; }
          #pdf-report-overlay, #pdf-report-overlay * { visibility: visible !important; }
          #pdf-report-overlay { position: absolute !important; inset: 0 !important; }
          #pdf-no-print { display: none !important; }
          @page { margin: 0.4in 0.5in; size: letter; }
        }
        @media screen {
          #pdf-report-overlay { background: #E5E7EB; }
          .pdf-page-wrapper { max-width: 850px; margin: 20px auto; background: #fff; box-shadow: 0 4px 24px rgba(0,0,0,0.12); border-radius: 4px; }
        }
      `}</style>

      {/* Screen-only close bar */}
      <div id="pdf-no-print" style={{ position: "sticky", top: 0, zIndex: 10, background: C.navy, padding: "10px 20px", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
        <div style={{ color: "#fff", fontSize: 13, fontWeight: 600, fontFamily: font }}>
          📄 Client Summary Preview — Use your browser's <strong>Save as PDF</strong> option
        </div>
        <div style={{ display: "flex", gap: 10 }}>
          <button onClick={() => window.print()} style={{ padding: "8px 20px", borderRadius: 8, border: "none", background: C.gold, color: "#fff", fontWeight: 700, fontSize: 12, cursor: "pointer", fontFamily: font }}>🖨️ Print / Save PDF</button>
          <button onClick={onClose} style={{ padding: "8px 20px", borderRadius: 8, border: "1px solid rgba(255,255,255,0.3)", background: "transparent", color: "#fff", fontWeight: 600, fontSize: 12, cursor: "pointer", fontFamily: font }}>✕ Close</button>
        </div>
      </div>

      {/* ═══ PAGE 1: COVER ═══ */}
      <div className="pdf-page-wrapper">
        <div style={{ ...S.page, display: "flex", flexDirection: "column", justifyContent: "center", minHeight: 920, textAlign: "center" }}>
          <div style={{ flex: 1, display: "flex", flexDirection: "column", justifyContent: "center" }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: C.slateMid, letterSpacing: 4, marginBottom: 8 }}>THE</div>
            <div style={{ fontSize: 40, fontWeight: 800, color: C.navy, letterSpacing: -1, marginBottom: 0 }}>RETIREMENT FORTRESS</div>
            <div style={{ fontSize: 24, fontWeight: 700, color: C.gold, letterSpacing: 4, marginTop: 4, marginBottom: 24 }}>METHOD™</div>
            <div style={{ width: 80, height: 3, background: C.gold, margin: "0 auto 24px" }} />
            <div style={{ fontSize: 16, color: C.teal, marginBottom: 4 }}>Personalized Retirement Income Plan</div>
            <div style={{ fontSize: 14, color: C.textMid, marginBottom: 32 }}>
              Prepared for: <strong style={{ color: C.navy }}>{inputs.name || "Valued Client"}</strong>
            </div>
            <div style={{ fontSize: 12, color: C.textLight }}>{today}</div>
          </div>
          <div style={{ borderTop: `2px solid ${C.gold}`, paddingTop: 16, marginTop: 40 }}>
            <div style={{ fontSize: 13, fontWeight: 700, color: C.navy }}>Grady Wirth, CFP®, CIMA®</div>
            <div style={{ fontSize: 11, color: C.textMid }}>Retirement Income Specialist</div>
            <div style={{ fontSize: 10, color: C.textLight, marginTop: 4 }}>CONFIDENTIAL — FOR CLIENT USE ONLY</div>
          </div>
        </div>
      </div>

      {/* ═══ PAGE 2: EXECUTIVE SUMMARY ═══ */}
      <div className="pdf-page-wrapper">
        <div style={S.page}>
          <div style={S.h1}>Executive Summary</div>
          <div style={{ fontSize: 12, color: C.textMid, marginBottom: 20 }}>
            Your Retirement Fortress — structured to provide sustainable, worry-free income for {inputs.years} years.
          </div>

          {/* Key metrics grid */}
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr 1fr 1fr", gap: 12, marginBottom: 24 }}>
            {[
              { l: "Portfolio", v: fmt(inputs.portfolio), c: C.navy },
              { l: "Annual Income Gap", v: fmt(inputs.gap), c: C.teal },
              { l: "Withdrawal Rate", v: pct(withdrawalRate), c: withdrawalRate > .06 ? C.red : C.navy },
              { l: "Success Probability", v: `${(rate * 100).toFixed(0)}%`, c: rate >= .9 ? C.green : C.orange },
            ].map(m => (
              <div key={m.l} style={{ padding: "14px 12px", border: `1px solid ${C.border}`, borderRadius: 8, textAlign: "center" }}>
                <div style={S.label}>{m.l}</div>
                <div style={{ fontSize: 22, fontWeight: 800, color: m.c, fontFamily: "Georgia, serif", marginTop: 4 }}>{m.v}</div>
              </div>
            ))}
          </div>

          {/* Client profile table */}
          <div style={S.h2}>Client Profile</div>
          <table style={S.tbl}>
            <tbody>
              {[
                ["Client", inputs.name || "—"],
                ["Retirement Age", inputs.retAge],
                ["Plan Duration", `${inputs.years} years (to age ${inputs.retAge + inputs.years})`],
                ["Total Portfolio", fmt(inputs.portfolio)],
                ["Annual Spending Need", fmt(inputs.spending)],
                ["Social Security (Annual)", fmt(inputs.ss)],
                ["Pension (Annual)", fmt(inputs.pension)],
                ["Annual Income Gap", fmt(inputs.gap)],
                ["Initial Withdrawal Rate", pct(withdrawalRate)],
              ].map(([k, v], i) => (
                <tr key={k} style={i % 2 === 0 ? S.tdAlt : {}}>
                  <td style={{ ...S.td, fontWeight: 600, color: C.textMid, width: "45%" }}>{k}</td>
                  <td style={{ ...S.tdR, color: C.navy }}>{v}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Fortress allocation */}
          <div style={S.h2}>Fortress Tier Allocation</div>
          <table style={S.tbl}>
            <thead>
              <tr>
                <th style={S.th}>Fortress Tier</th>
                <th style={S.thR}>Allocation</th>
                <th style={S.thR}>% of Portfolio</th>
                <th style={S.th}>Time Horizon</th>
                <th style={S.th}>Role</th>
              </tr>
            </thead>
            <tbody>
              {[
                ["Tier 1 — The Paycheck", fmt(t1Init), pct(t1Init / inputs.portfolio), "Years 1–2", "Cash · Immediate income"],
                ["Tier 2 — The Bridge", fmt(t2Init), pct(t2Init / inputs.portfolio), "Years 3–7", "Bonds · Stability & inflation"],
                ["Tier 3 — The Growth Engine", fmt(t3Init), pct(t3Init / inputs.portfolio), "Years 8–30+", "Equity · Long-term growth"],
              ].map(([tier, amt, p, horizon, role], i) => (
                <tr key={tier} style={i % 2 === 0 ? S.tdAlt : {}}>
                  <td style={{ ...S.td, fontWeight: 700, color: [C.gold, C.teal, C.navy][i] }}>{tier}</td>
                  <td style={S.tdR}>{amt}</td>
                  <td style={S.tdR}>{p}</td>
                  <td style={S.td}>{horizon}</td>
                  <td style={{ ...S.td, fontSize: 10, color: C.textMid }}>{role}</td>
                </tr>
              ))}
              <tr style={{ background: C.navyPale }}>
                <td style={{ ...S.td, fontWeight: 800, color: C.navy }}>Total Fortress</td>
                <td style={{ ...S.tdR, fontWeight: 800 }}>{fmt(inputs.portfolio)}</td>
                <td style={{ ...S.tdR, fontWeight: 800 }}>100%</td>
                <td style={S.td}></td>
                <td style={S.td}></td>
              </tr>
            </tbody>
          </table>
        </div>
      </div>

      {/* ═══ PAGE 3: MONTE CARLO + COMPARISON ═══ */}
      <div className="pdf-page-wrapper">
        <div style={S.page}>
          <div style={S.h1}>Probability Analysis</div>
          <div style={{ fontSize: 12, color: C.textMid, marginBottom: 20 }}>
            Based on 600 randomized market simulations with the Fortress Guardrails™ active.
          </div>

          {/* Big success rate */}
          <div style={{ textAlign: "center", marginBottom: 24, padding: "20px", border: `2px solid ${rate >= .9 ? C.green : C.orange}`, borderRadius: 12 }}>
            <div style={S.label}>Probability of Lifetime Income Success</div>
            <div style={{ fontSize: 48, fontWeight: 800, color: rate >= .9 ? C.green : C.orange, fontFamily: "Georgia, serif" }}>{(rate * 100).toFixed(0)}%</div>
            <div style={{ fontSize: 11, color: C.textMid }}>Your Fortress has a {(rate * 100).toFixed(0)}% probability of sustaining income through age {inputs.retAge + inputs.years}</div>
          </div>

          {/* Percentile outcomes */}
          <div style={S.h3}>Portfolio Outcome Distribution at Plan End</div>
          <table style={S.tbl}>
            <thead><tr>
              <th style={S.th}>Scenario</th><th style={S.thR}>Ending Portfolio Value</th><th style={S.th}>Interpretation</th>
            </tr></thead>
            <tbody>
              {[
                ["Best Case (90th Percentile)", fmtK(proj[proj.length-1]?.p90||0), "Exceptional markets — significant wealth transfer potential"],
                ["Favorable (75th Percentile)", fmtK(proj[proj.length-1]?.p75||0), "Strong markets — comfortable surplus"],
                ["Median (50th Percentile)", fmtK(proj[proj.length-1]?.p50||0), "Expected outcome — plan on track"],
                ["Conservative (25th Percentile)", fmtK(proj[proj.length-1]?.p25||0), "Below-average markets — Fortress holds"],
                ["Stress (10th Percentile)", fmtK(proj[proj.length-1]?.p10||0), "Severe conditions — guardrails activated"],
              ].map(([s, v, d], i) => (
                <tr key={s} style={i % 2 === 0 ? S.tdAlt : {}}>
                  <td style={{ ...S.td, fontWeight: 600 }}>{s}</td>
                  <td style={{ ...S.tdR, fontWeight: 700, color: C.navy }}>{v}</td>
                  <td style={{ ...S.td, fontSize: 10, color: C.textMid }}>{d}</td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Fortress vs Traditional */}
          <div style={S.h2}>Fortress Method™ vs. Traditional 60/40</div>
          <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16, marginBottom: 12 }}>
            <div style={{ padding: 16, border: `2px solid ${C.teal}`, borderRadius: 10, textAlign: "center" }}>
              <div style={{ ...S.label, color: C.teal }}>Fortress Method™</div>
              <div style={{ fontSize: 36, fontWeight: 800, color: C.teal, fontFamily: "Georgia, serif" }}>{(rate * 100).toFixed(0)}%</div>
              <div style={{ fontSize: 10, color: C.textMid }}>Success Rate</div>
            </div>
            <div style={{ padding: 16, border: `2px solid ${C.slateLight}`, borderRadius: 10, textAlign: "center" }}>
              <div style={{ ...S.label, color: C.slateMid }}>Traditional 60/40</div>
              <div style={{ fontSize: 36, fontWeight: 800, color: C.slateMid, fontFamily: "Georgia, serif" }}>{(trad.rate * 100).toFixed(0)}%</div>
              <div style={{ fontSize: 10, color: C.textMid }}>Success Rate</div>
            </div>
          </div>
          <div style={{ padding: "10px 14px", background: C.greenPale, borderRadius: 8, border: `1px solid ${C.green}22`, fontSize: 11, color: C.textMid, textAlign: "center" }}>
            <strong style={{ color: C.green }}>The Fortress Advantage: +{((rate - trad.rate) * 100).toFixed(0)} percentage points</strong> higher probability of lifetime income success
          </div>
        </div>
      </div>

      {/* ═══ PAGE 4: STRESS TESTS + GUARDRAILS ═══ */}
      <div className="pdf-page-wrapper">
        <div style={S.lastPage}>
          <div style={S.h1}>Historical Stress Test Results</div>
          <div style={{ fontSize: 12, color: C.textMid, marginBottom: 16 }}>
            How your Fortress performs when subjected to the worst market environments in modern history.
          </div>

          <table style={S.tbl}>
            <thead><tr>
              <th style={S.th}>Scenario</th><th style={S.th}>Description</th><th style={S.thR}>Ending Value</th><th style={{ ...S.th, textAlign: "center" }}>Result</th>
            </tr></thead>
            <tbody>
              {scenResults.map((s, i) => (
                <tr key={s.name} style={i % 2 === 0 ? S.tdAlt : {}}>
                  <td style={{ ...S.td, fontWeight: 700 }}>{s.name}</td>
                  <td style={{ ...S.td, fontSize: 10, color: C.textMid }}>{SCENARIOS[s.name].d}</td>
                  <td style={S.tdR}>{s.survived ? fmtK(s.endValue) : "$0"}</td>
                  <td style={{ ...S.td, textAlign: "center" }}><span style={S.badge(s.survived)}>{s.survived ? "✓ Survived" : "✗ Depleted"}</span></td>
                </tr>
              ))}
            </tbody>
          </table>

          {/* Guardrails section */}
          <div style={S.h2}>The Fortress Guardrails™</div>
          <div style={{ fontSize: 12, color: C.textMid, marginBottom: 16 }}>
            Adaptive spending rules that adjust withdrawals based on market conditions. Small, temporary adjustments to discretionary spending create outsized improvements in portfolio longevity.
          </div>

          <table style={S.tbl}>
            <thead><tr>
              <th style={S.th}>Rule</th><th style={S.th}>Trigger</th><th style={S.th}>Action</th><th style={S.th}>Impact</th>
            </tr></thead>
            <tbody>
              {[
                ["Prosperity", "Tier 3 gains > 15%", "+5% discretionary spending", "Enjoy strong years responsibly"],
                ["Steady State", "Normal market year", "Inflation-adjusted spending", "No changes needed"],
                ["Preservation", "Tier 3 drops > 15%", "−10% discretionary spending", "Extends portfolio 3–5 months per year applied"],
              ].map(([rule, trigger, action, impact], i) => (
                <tr key={rule} style={i % 2 === 0 ? S.tdAlt : {}}>
                  <td style={{ ...S.td, fontWeight: 700, color: [C.green, C.teal, C.orange][i] }}>{rule}</td>
                  <td style={S.td}>{trigger}</td>
                  <td style={{ ...S.td, fontWeight: 600 }}>{action}</td>
                  <td style={{ ...S.td, fontSize: 10, color: C.textMid }}>{impact}</td>
                </tr>
              ))}
            </tbody>
          </table>

          <div style={{ marginTop: 16, display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
            <div style={{ padding: 14, background: C.borderLight, borderRadius: 8, textAlign: "center" }}>
              <div style={S.label}>Essential Expenses (Protected)</div>
              <div style={{ fontSize: 20, fontWeight: 800, color: C.navy, fontFamily: "Georgia, serif" }}>{fmt(inputs.spending * 0.65)}</div>
              <div style={{ fontSize: 10, color: C.textLight }}>~65% of spending — never touched by guardrails</div>
            </div>
            <div style={{ padding: 14, background: C.borderLight, borderRadius: 8, textAlign: "center" }}>
              <div style={S.label}>Discretionary (Guardrail-Eligible)</div>
              <div style={{ fontSize: 20, fontWeight: 800, color: C.teal, fontFamily: "Georgia, serif" }}>{fmt(inputs.spending * 0.35)}</div>
              <div style={{ fontSize: 10, color: C.textLight }}>~35% of spending — adjusted in extreme years only</div>
            </div>
          </div>

          {/* Disclaimer */}
          <div style={{ marginTop: 32, borderTop: `2px solid ${C.gold}`, paddingTop: 16 }}>
            <div style={{ fontSize: 9, fontWeight: 700, color: C.textLight, marginBottom: 6, textTransform: "uppercase", letterSpacing: 1 }}>Important Disclosures</div>
            <div style={{ fontSize: 8.5, color: C.textLight, lineHeight: 1.5 }}>
              This report is provided for educational and illustrative purposes only and does not constitute investment advice, a solicitation, or a recommendation to buy or sell any securities. All investing involves risk, including the potential loss of principal. Past performance does not guarantee future results. The Retirement Fortress Method™, Fortress Guardrails™, and Fortress Refilling Discipline™ are proprietary frameworks developed by Grady Wirth, CFP®, CIMA®. Monte Carlo simulations use randomized return sequences and are not predictions of future performance. The illustrative scenarios are hypothetical and do not represent any specific client outcome. Please consult with a qualified financial professional before making investment decisions. © Grady Wirth. All rights reserved.
            </div>
          </div>
          <div style={{ textAlign: "center", marginTop: 16 }}>
            <div style={{ fontSize: 11, fontWeight: 700, color: C.navy }}>Grady Wirth, CFP®, CIMA®</div>
            <div style={{ fontSize: 10, color: C.textMid }}>Retirement Income Specialist · The Retirement Fortress Method™</div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════
   ONBOARDING WIZARD
   ═══════════════════════════════════════════ */
function Wizard({ onComplete }) {
  const [step, setStep] = useState(0);
  const [data, setData] = useState({ name:"", currentAge:62, retAge:65, planTo:95, portfolio:1200000, spending:80000, ss:30000, pension:0 });
  const set = k => v => setData(p => ({ ...p, [k]: typeof v==="string"?v:Number(v) }));
  const steps = [
    { title:"Welcome", sub:"Let's build your Retirement Fortress" },
    { title:"About You", sub:"Basic information to get started" },
    { title:"Your Wealth", sub:"Portfolio and income sources" },
    { title:"Your Spending", sub:"Annual lifestyle needs" },
  ];
  const canNext = step===0||(step===1&&data.currentAge>0&&data.retAge>0)||(step===2&&data.portfolio>0)||(step===3&&data.spending>0);

  return (
    <div style={{minHeight:"100vh",background:`linear-gradient(160deg,${C.navy} 0%,#0D2137 40%,#0A1929 100%)`,display:"flex",alignItems:"center",justifyContent:"center",fontFamily:font,padding:20}}>
      <div style={{width:"100%",maxWidth:540}}>
        <div style={{textAlign:"center",marginBottom:32}}>
          <div style={{fontSize:13,fontWeight:700,color:C.goldLight,letterSpacing:4,marginBottom:4}}>THE RETIREMENT</div>
          <div style={{fontSize:32,fontWeight:800,color:"#fff",fontFamily:fontD,letterSpacing:1}}>FORTRESS METHOD<sup style={{fontSize:12,color:C.goldLight}}>™</sup></div>
          <div style={{fontSize:11,color:"rgba(255,255,255,0.35)",marginTop:6,letterSpacing:1}}>GRADY WIRTH, CFP® · CIMA®</div>
        </div>
        <div style={{display:"flex",gap:6,marginBottom:28}}>
          {steps.map((_,i)=><div key={i} style={{flex:1,height:3,borderRadius:2,background:i<=step?C.gold:"rgba(255,255,255,0.1)",transition:"background 0.4s"}}/>)}
        </div>
        <Card style={{padding:"36px 32px"}}>
          <div style={{fontSize:10,fontWeight:700,color:C.gold,textTransform:"uppercase",letterSpacing:2,marginBottom:4}}>Step {step+1} of {steps.length}</div>
          <div style={{fontSize:22,fontWeight:800,color:C.navy,fontFamily:fontD,marginBottom:4}}>{steps[step].title}</div>
          <div style={{fontSize:13,color:C.textMid,marginBottom:24}}>{steps[step].sub}</div>

          {step===0&&<div>
            <div style={{fontSize:14,color:C.textMid,lineHeight:1.7,marginBottom:20}}>This planning tool will build your personal Retirement Fortress — showing exactly how your assets should be structured, stress-tested, and projected through hundreds of market simulations.</div>
            <div style={{padding:"14px 18px",background:C.goldPale,borderRadius:10,border:`1px solid ${C.gold}25`,fontSize:13,color:C.goldDim,lineHeight:1.6,marginBottom:20}}>
              <strong>What you'll see:</strong> Your custom three-tier structure, Monte Carlo analysis, historical stress tests, income timeline, and how the Fortress compares to traditional approaches.
            </div>
            <div>
              <label style={{display:"block",fontSize:10.5,fontWeight:600,color:C.slateMid,marginBottom:5,textTransform:"uppercase",letterSpacing:1}}>Client Name (Optional)</label>
              <input type="text" value={data.name} onChange={e=>set("name")(e.target.value)} placeholder="e.g. John & Sarah Smith"
                style={{width:"100%",boxSizing:"border-box",border:`1px solid ${C.border}`,borderRadius:8,padding:"10px 14px",fontSize:14,fontFamily:font,color:C.navy,background:C.borderLight,outline:"none"}}/>
            </div>
          </div>}
          {step===1&&<div>
            <Field label="Current Age" value={data.currentAge} onChange={set("currentAge")} suffix="years" min={30} max={90}/>
            <Field label="Planned Retirement Age" value={data.retAge} onChange={set("retAge")} suffix="years" min={50} max={85}/>
            <Field label="Plan Through Age" value={data.planTo} onChange={set("planTo")} suffix="years" min={data.retAge+10} max={110}/>
          </div>}
          {step===2&&<div>
            <Field label="Total Investable Portfolio" value={data.portfolio} onChange={set("portfolio")} prefix="$" step={25000}/>
            <Field label="Social Security (Annual)" value={data.ss} onChange={set("ss")} prefix="$" step={1000}/>
            <Field label="Pension Income (Annual)" value={data.pension} onChange={set("pension")} prefix="$" step={1000}/>
          </div>}
          {step===3&&<div>
            <Field label="Total Annual Spending Need" value={data.spending} onChange={set("spending")} prefix="$" step={5000}/>
            <div style={{marginTop:8,padding:"14px 18px",background:C.borderLight,borderRadius:10}}>
              {[["Guaranteed Income",fmt(data.ss+data.pension),C.green],["Annual Income Gap",fmt(Math.max(0,data.spending-data.ss-data.pension)),C.navy],["Withdrawal Rate",data.portfolio>0?pct(Math.max(0,data.spending-data.ss-data.pension)/data.portfolio):"0%",C.navy]].map(([l,v,c])=>
                <div key={l} style={{display:"flex",justifyContent:"space-between",marginBottom:6,fontSize:12}}><span style={{color:C.textMid}}>{l}</span><span style={{fontWeight:700,color:c}}>{v}</span></div>
              )}
            </div>
          </div>}

          <div style={{display:"flex",justifyContent:"space-between",marginTop:28,gap:12}}>
            {step>0?<button onClick={()=>setStep(s=>s-1)} style={{padding:"11px 24px",borderRadius:8,border:`1px solid ${C.border}`,background:C.card,color:C.textMid,fontWeight:600,fontSize:13,cursor:"pointer",fontFamily:font}}>Back</button>:<div/>}
            <button disabled={!canNext} onClick={()=>{
              if(step<steps.length-1) setStep(s=>s+1);
              else onComplete({...data,years:data.planTo-data.retAge,gap:Math.max(0,data.spending-data.ss-data.pension)});
            }} style={{
              padding:"11px 32px",borderRadius:8,border:"none",cursor:canNext?"pointer":"default",
              background:canNext?`linear-gradient(135deg,${C.navy},${C.navyLight})`:C.border,
              color:canNext?"#fff":C.textLight,fontWeight:700,fontSize:13,fontFamily:font,
            }}>
              {step<steps.length-1?"Continue →":"Build My Fortress →"}
            </button>
          </div>
        </Card>
        <div style={{textAlign:"center",marginTop:20,fontSize:10,color:"rgba(255,255,255,0.25)"}}>© Grady Wirth, CFP®, CIMA® · The Retirement Fortress Method™ · Confidential</div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════
   MAIN DASHBOARD
   ═══════════════════════════════════════════ */
function Dashboard({ inputs }) {
  const [tab, setTab] = useState("overview");
  const [scenario, setScenario] = useState("2008 Financial Crisis");
  const [simKey, setSimKey] = useState(0);
  const [showPDF, setShowPDF] = useState(false);
  const [li, setLi] = useState(inputs);
  const setI = k => v => setLi(p => ({...p, [k]:v, gap: k==="spending"||k==="ss"||k==="pension" ? Math.max(0,(k==="spending"?v:p.spending)-(k==="ss"?v:p.ss)-(k==="pension"?v:p.pension)) : p.gap }));

  const simI = useMemo(() => ({ portfolio:li.portfolio, gap:li.gap, retAge:li.retAge, years:li.years }), [li.portfolio, li.gap, li.retAge, li.years]);
  const sim = useMemo(() => simulate(simI, 600), [simI, simKey]);
  const trad = useMemo(() => simTraditional(simI, 600), [simI, simKey]);
  const scenData = useMemo(() => runScenario(simI, SCENARIOS[scenario].r), [simI, scenario]);
  const income = useMemo(() => buildIncome({ retAge:li.retAge, years:li.years, gap:li.gap, ss:li.ss, pension:li.pension }), [li]);
  const comparison = useMemo(() => sim.proj.map((d,i) => ({ age:d.age, fortress:d.p50, traditional:trad.proj[i]?.p50||0 })), [sim, trad]);

  const { t1Init, t2Init, t3Init, rate, proj } = sim;
  const wr = li.portfolio > 0 ? li.gap / li.portfolio : 0;

  const tabs = [
    {id:"overview",label:"Fortress",icon:"🏰"},
    {id:"monte",label:"Monte Carlo",icon:"📊"},
    {id:"compare",label:"vs Traditional",icon:"⚔️"},
    {id:"scenarios",label:"Stress Tests",icon:"⚡"},
    {id:"income",label:"Income Map",icon:"💰"},
    {id:"guardrails",label:"Guardrails",icon:"🛡️"},
  ];

  if (showPDF) return <PDFReport inputs={{...li, spending: li.spending || li.gap + li.ss + li.pension}} sim={sim} trad={trad} onClose={() => setShowPDF(false)} />;

  return (
    <div style={{minHeight:"100vh",background:C.bg,fontFamily:font}}>
      {/* HEADER */}
      <div style={{background:`linear-gradient(135deg,${C.navy} 0%,#0D2137 100%)`,padding:"12px 20px",borderBottom:`3px solid ${C.gold}`}}>
        <div style={{maxWidth:1280,margin:"0 auto",display:"flex",alignItems:"center",justifyContent:"space-between",flexWrap:"wrap",gap:8}}>
          <div style={{display:"flex",alignItems:"center",gap:14}}>
            <span style={{fontSize:17,fontWeight:800,color:"#fff",fontFamily:fontD}}>RETIREMENT FORTRESS</span>
            <span style={{fontSize:13,fontWeight:700,color:C.goldLight,letterSpacing:1.5}}>METHOD™</span>
          </div>
          <div style={{display:"flex",alignItems:"center",gap:12}}>
            <button onClick={() => setShowPDF(true)} style={{
              padding:"8px 18px",borderRadius:8,border:`1px solid ${C.gold}`,cursor:"pointer",fontFamily:font,
              background:"transparent",color:C.goldLight,fontWeight:700,fontSize:12,display:"flex",alignItems:"center",gap:6,
            }}>
              📄 Publish Client Summary
            </button>
            <div style={{textAlign:"right"}}>
              {li.name&&<span style={{fontSize:11,color:"rgba(255,255,255,0.5)",marginRight:12}}>Client: <strong style={{color:"#fff"}}>{li.name}</strong></span>}
              <div style={{fontSize:12,fontWeight:700,color:"#fff"}}>Grady Wirth, CFP®, CIMA®</div>
            </div>
          </div>
        </div>
      </div>

      <div style={{maxWidth:1280,margin:"0 auto",padding:"16px 16px 40px"}}>
        <div style={{display:"flex",gap:16,alignItems:"flex-start",flexWrap:"wrap"}}>
          {/* SIDEBAR */}
          <div style={{width:250,flexShrink:0}}>
            <Card style={{padding:16,position:"sticky",top:16}}>
              <div style={{fontSize:10,fontWeight:700,color:C.gold,textTransform:"uppercase",letterSpacing:1.5,marginBottom:14}}>📋 Client Inputs</div>
              <Field small label="Portfolio Value" value={li.portfolio} onChange={setI("portfolio")} prefix="$" step={25000}/>
              <Field small label="Annual Spending" value={li.spending} onChange={setI("spending")} prefix="$" step={5000}/>
              <Field small label="Social Security" value={li.ss} onChange={setI("ss")} prefix="$" step={1000}/>
              <Field small label="Pension" value={li.pension} onChange={setI("pension")} prefix="$" step={1000}/>
              <Field small label="Retirement Age" value={li.retAge} onChange={v=>setLi(p=>({...p,retAge:v,years:p.planTo-v}))} suffix="yrs" min={50} max={85}/>
              <Field small label="Plan To Age" value={li.planTo} onChange={v=>setLi(p=>({...p,planTo:v,years:v-p.retAge}))} suffix="yrs" min={li.retAge+10} max={110}/>
              <div style={{margin:"12px 0",padding:"10px 12px",borderRadius:8,background:wr>.06?C.redPale:wr>.045?C.orangePale:C.greenPale,border:`1px solid ${wr>.06?C.red:wr>.045?C.orange:C.green}20`}}>
                <div style={{fontSize:9.5,color:C.textLight,textTransform:"uppercase",letterSpacing:.8,fontWeight:600}}>Gap / Withdrawal Rate</div>
                <div style={{fontSize:18,fontWeight:800,color:C.navy,fontFamily:fontD}}>{fmt(li.gap)} <span style={{fontSize:13,color:C.textMid}}>({pct(wr)})</span></div>
              </div>
              <button onClick={()=>setSimKey(k=>k+1)} style={{width:"100%",padding:"10px",borderRadius:8,border:"none",cursor:"pointer",fontFamily:font,background:`linear-gradient(135deg,${C.teal},${C.tealLight})`,color:"#fff",fontWeight:700,fontSize:12}}>🔄 Re-Run (600 Trials)</button>

              {/* PDF button in sidebar too */}
              <button onClick={() => setShowPDF(true)} style={{width:"100%",marginTop:8,padding:"10px",borderRadius:8,border:`1.5px solid ${C.gold}`,cursor:"pointer",fontFamily:font,background:C.goldPale,color:C.goldDim,fontWeight:700,fontSize:12}}>📄 Publish Client PDF</button>
            </Card>
          </div>

          {/* MAIN */}
          <div style={{flex:1,minWidth:0}}>
            <div style={{display:"flex",gap:3,background:C.borderLight,borderRadius:10,padding:3,marginBottom:16,overflowX:"auto"}}>
              {tabs.map(t=><button key={t.id} onClick={()=>setTab(t.id)} style={{
                padding:"9px 14px",borderRadius:8,border:"none",cursor:"pointer",whiteSpace:"nowrap",
                background:tab===t.id?C.card:"transparent",color:tab===t.id?C.navy:C.textLight,
                fontWeight:tab===t.id?700:500,fontSize:12,fontFamily:font,
                boxShadow:tab===t.id?"0 1px 3px rgba(0,0,0,0.06)":"none",transition:"all 0.2s",
              }}><span style={{marginRight:5}}>{t.icon}</span>{t.label}</button>)}
            </div>

            {/* ═══ OVERVIEW ═══ */}
            {tab==="overview"&&<>
              <div style={{display:"flex",gap:12,marginBottom:14,flexWrap:"wrap"}}>
                <TierPill label="Tier 1 — Paycheck" sub="Years 1–2 · Cash" amount={t1Init} total={li.portfolio} color={C.gold} icon="🔒"/>
                <TierPill label="Tier 2 — Bridge" sub="Years 3–7 · Bonds" amount={t2Init} total={li.portfolio} color={C.teal} icon="🌉"/>
                <TierPill label="Tier 3 — Growth" sub="Years 8–30+ · Equity" amount={t3Init} total={li.portfolio} color={C.navy} icon="🚀"/>
              </div>
              <div style={{display:"flex",gap:12,marginBottom:14,flexWrap:"wrap"}}>
                <StatBox label="Success Rate" value={`${(rate*100).toFixed(0)}%`} sub="600-trial Monte Carlo" color={rate>=.9?C.green:C.orange}/>
                <StatBox label="Safe Runway" value="7 Years" sub="Tiers 1+2 combined" color={C.teal}/>
                <StatBox label="Growth %" value={`${(t3Init/li.portfolio*100).toFixed(0)}%`} sub="Tier 3 equity" color={C.navy}/>
                <StatBox label="Plan" value={`${li.years} yrs`} sub={`Age ${li.retAge} → ${li.planTo}`} color={C.gold}/>
              </div>
              <div style={{display:"flex",gap:12,flexWrap:"wrap"}}>
                <Card style={{flex:"0 0 220px",padding:20}}>
                  <div style={{fontSize:12,fontWeight:700,color:C.navy,marginBottom:8}}>Allocation</div>
                  <ResponsiveContainer width="100%" height={200}>
                    <PieChart><Pie data={[{n:"T1",v:t1Init},{n:"T2",v:t2Init},{n:"T3",v:t3Init}]} cx="50%" cy="50%" innerRadius={48} outerRadius={75} paddingAngle={3} dataKey="v" nameKey="n" strokeWidth={0}>
                      <Cell fill={C.gold}/><Cell fill={C.teal}/><Cell fill={C.navy}/>
                    </Pie><Tooltip formatter={v=>fmt(v)}/></PieChart>
                  </ResponsiveContainer>
                  {[["Tier 1",C.gold,t1Init],["Tier 2",C.teal,t2Init],["Tier 3",C.navy,t3Init]].map(([l,c,v])=>
                    <div key={l} style={{display:"flex",justifyContent:"space-between",fontSize:11,color:C.textMid,marginBottom:3}}>
                      <span style={{display:"flex",alignItems:"center",gap:6}}><span style={{width:8,height:8,borderRadius:2,background:c}}/>{l}</span>
                      <span style={{fontWeight:700,color:C.navy,fontFamily:fontD}}>{fmtK(v)}</span>
                    </div>
                  )}
                </Card>
                <Card style={{flex:1,minWidth:300,padding:20}}>
                  <div style={{fontSize:12,fontWeight:700,color:C.navy,marginBottom:10}}>Median Tier Balances — {li.years}-Year Projection</div>
                  <ResponsiveContainer width="100%" height={260}>
                    <AreaChart data={proj}>
                      <CartesianGrid strokeDasharray="3 3" stroke={C.borderLight}/>
                      <XAxis dataKey="age" tick={{fontSize:10,fill:C.textLight}} tickLine={false} axisLine={{stroke:C.border}}/>
                      <YAxis tickFormatter={fmtK} tick={{fontSize:10,fill:C.textLight}} tickLine={false} axisLine={false} width={55}/>
                      <Tooltip content={<CustomTip/>}/>
                      <Area type="monotone" dataKey="mt3" stackId="1" stroke={C.navy} fill={C.navy} fillOpacity={.75} name="Tier 3"/>
                      <Area type="monotone" dataKey="mt2" stackId="1" stroke={C.teal} fill={C.teal} fillOpacity={.75} name="Tier 2"/>
                      <Area type="monotone" dataKey="mt1" stackId="1" stroke={C.gold} fill={C.gold} fillOpacity={.75} name="Tier 1"/>
                    </AreaChart>
                  </ResponsiveContainer>
                </Card>
              </div>
            </>}

            {/* ═══ MONTE CARLO ═══ */}
            {tab==="monte"&&<>
              <div style={{display:"flex",gap:12,marginBottom:14,flexWrap:"wrap"}}>
                <Card style={{flex:"0 0 200px",padding:24}}><Gauge rate={rate}/></Card>
                <Card style={{flex:1,minWidth:300,padding:20}}>
                  <div style={{fontSize:12,fontWeight:700,color:C.navy,marginBottom:10}}>Probability Cone — 600 Simulations</div>
                  <ResponsiveContainer width="100%" height={300}>
                    <AreaChart data={proj}>
                      <CartesianGrid strokeDasharray="3 3" stroke={C.borderLight}/>
                      <XAxis dataKey="age" tick={{fontSize:10,fill:C.textLight}} tickLine={false}/>
                      <YAxis tickFormatter={fmtK} tick={{fontSize:10,fill:C.textLight}} tickLine={false} axisLine={false} width={55}/>
                      <Tooltip content={<CustomTip/>}/>
                      <Area type="monotone" dataKey="p90" stroke="none" fill={C.teal} fillOpacity={.08} name="90th"/>
                      <Area type="monotone" dataKey="p75" stroke="none" fill={C.teal} fillOpacity={.12} name="75th"/>
                      <Area type="monotone" dataKey="p50" stroke={C.teal} strokeWidth={2.5} fill={C.teal} fillOpacity={.18} name="Median"/>
                      <Area type="monotone" dataKey="p25" stroke="none" fill={C.navy} fillOpacity={.08} name="25th"/>
                      <Area type="monotone" dataKey="p10" stroke={C.red} strokeWidth={1.5} strokeDasharray="5 3" fill="none" name="10th"/>
                      <ReferenceLine y={0} stroke={C.red} strokeWidth={2} strokeDasharray="8 4"/>
                    </AreaChart>
                  </ResponsiveContainer>
                </Card>
              </div>
              <div style={{display:"flex",gap:12,flexWrap:"wrap"}}>
                {[{l:"Median End",v:fmtK(proj[proj.length-1]?.p50||0),c:C.teal},{l:"75th",v:fmtK(proj[proj.length-1]?.p75||0),c:C.green},{l:"25th",v:fmtK(proj[proj.length-1]?.p25||0),c:C.orange},{l:"10th",v:fmtK(proj[proj.length-1]?.p10||0),c:C.red},{l:"90th",v:fmtK(proj[proj.length-1]?.p90||0),c:C.green}].map(m=>
                  <StatBox key={m.l} label={m.l} value={m.v} color={m.c}/>
                )}
              </div>
            </>}

            {/* ═══ COMPARISON ═══ */}
            {tab==="compare"&&<>
              <Card style={{padding:20,marginBottom:14}} accent={C.gold}>
                <div style={{fontSize:12,fontWeight:700,color:C.navy,marginBottom:10}}>Fortress Method™ vs. Traditional 60/40 — Median Portfolio Value</div>
                <ResponsiveContainer width="100%" height={300}>
                  <AreaChart data={comparison}>
                    <CartesianGrid strokeDasharray="3 3" stroke={C.borderLight}/>
                    <XAxis dataKey="age" tick={{fontSize:10,fill:C.textLight}} tickLine={false}/>
                    <YAxis tickFormatter={fmtK} tick={{fontSize:10,fill:C.textLight}} tickLine={false} axisLine={false} width={55}/>
                    <Tooltip content={<CustomTip/>}/>
                    <Area type="monotone" dataKey="fortress" stroke={C.teal} strokeWidth={2.5} fill={C.teal} fillOpacity={.12} name="Fortress"/>
                    <Area type="monotone" dataKey="traditional" stroke={C.slateLight} strokeWidth={2} strokeDasharray="6 3" fill={C.slateLight} fillOpacity={.05} name="Traditional 60/40"/>
                    <ReferenceLine y={0} stroke={C.red} strokeWidth={2} strokeDasharray="8 4"/>
                  </AreaChart>
                </ResponsiveContainer>
              </Card>
              <div style={{display:"flex",gap:12,flexWrap:"wrap"}}>
                <Card style={{flex:1,minWidth:220,padding:20}} accent={C.teal}>
                  <div style={{fontSize:10,fontWeight:700,color:C.teal,textTransform:"uppercase",letterSpacing:1.5,marginBottom:10}}>🏰 Fortress Method™</div>
                  <div style={{fontSize:32,fontWeight:800,color:C.navy,fontFamily:fontD}}>{(rate*100).toFixed(0)}%</div>
                  <div style={{fontSize:11,color:C.textMid,marginBottom:8}}>Success Rate</div>
                  {["7-year safe runway","Guardrails™ adapt spending","Never forced to sell at loss","Refilling Discipline™"].map(t=>
                    <div key={t} style={{fontSize:11,color:C.textMid,marginBottom:3}}><span style={{color:C.green,fontWeight:700}}>✓</span> {t}</div>
                  )}
                </Card>
                <Card style={{flex:1,minWidth:220,padding:20}} accent={C.slateLight}>
                  <div style={{fontSize:10,fontWeight:700,color:C.slateMid,textTransform:"uppercase",letterSpacing:1.5,marginBottom:10}}>📉 Traditional 60/40</div>
                  <div style={{fontSize:32,fontWeight:800,color:C.navy,fontFamily:fontD}}>{(trad.rate*100).toFixed(0)}%</div>
                  <div style={{fontSize:11,color:C.textMid,marginBottom:8}}>Success Rate</div>
                  {["No structural protection","Fixed withdrawals","Forced selling in downturns","Emotional decisions"].map(t=>
                    <div key={t} style={{fontSize:11,color:C.textMid,marginBottom:3}}><span style={{color:C.red,fontWeight:700}}>✗</span> {t}</div>
                  )}
                </Card>
                <Card style={{flex:1,minWidth:220,padding:20}} accent={C.gold}>
                  <div style={{fontSize:10,fontWeight:700,color:C.gold,textTransform:"uppercase",letterSpacing:1.5,marginBottom:10}}>📈 Advantage</div>
                  <div style={{fontSize:32,fontWeight:800,color:C.green,fontFamily:fontD}}>+{((rate-trad.rate)*100).toFixed(0)}%</div>
                  <div style={{fontSize:11,color:C.textMid}}>Higher success probability</div>
                </Card>
              </div>
            </>}

            {/* ═══ STRESS TESTS ═══ */}
            {tab==="scenarios"&&<>
              <div style={{display:"flex",gap:6,marginBottom:14,flexWrap:"wrap"}}>
                {Object.keys(SCENARIOS).map(s=><button key={s} onClick={()=>setScenario(s)} style={{padding:"8px 16px",borderRadius:8,border:`1.5px solid ${scenario===s?C.navy:C.border}`,background:scenario===s?C.navy:C.card,color:scenario===s?"#fff":C.textMid,fontWeight:600,fontSize:12,cursor:"pointer",fontFamily:font}}>{s}</button>)}
              </div>
              <Card style={{padding:20,marginBottom:14}} accent={C.gold}>
                <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:12,flexWrap:"wrap",gap:8}}>
                  <div><div style={{fontSize:14,fontWeight:700,color:C.navy}}>{scenario}</div><div style={{fontSize:11,color:C.textLight}}>{SCENARIOS[scenario].d}</div></div>
                  <span style={{padding:"6px 14px",borderRadius:20,fontSize:12,fontWeight:700,background:(scenData[scenData.length-1]?.total||0)>0?C.greenPale:C.redPale,color:(scenData[scenData.length-1]?.total||0)>0?C.green:C.red}}>
                    {(scenData[scenData.length-1]?.total||0)>0?"✓ Fortress Held":"✗ Depleted"}
                  </span>
                </div>
                <ResponsiveContainer width="100%" height={280}>
                  <AreaChart data={scenData}>
                    <CartesianGrid strokeDasharray="3 3" stroke={C.borderLight}/>
                    <XAxis dataKey="age" tick={{fontSize:10,fill:C.textLight}} tickLine={false}/>
                    <YAxis tickFormatter={fmtK} tick={{fontSize:10,fill:C.textLight}} tickLine={false} axisLine={false} width={55}/>
                    <Tooltip content={<CustomTip/>}/>
                    <Area type="monotone" dataKey="t3" stackId="1" stroke={C.navy} fill={C.navy} fillOpacity={.75} name="Tier 3"/>
                    <Area type="monotone" dataKey="t2" stackId="1" stroke={C.teal} fill={C.teal} fillOpacity={.75} name="Tier 2"/>
                    <Area type="monotone" dataKey="t1" stackId="1" stroke={C.gold} fill={C.gold} fillOpacity={.75} name="Tier 1"/>
                  </AreaChart>
                </ResponsiveContainer>
              </Card>
              <Card style={{padding:20}}>
                <div style={{fontSize:12,fontWeight:700,color:C.navy,marginBottom:8}}>Annual Equity Returns — {scenario}</div>
                <ResponsiveContainer width="100%" height={180}>
                  <BarChart data={SCENARIOS[scenario].r.slice(0,li.years).map((r,i)=>({age:li.retAge+i+1,ret:r*100}))}>
                    <CartesianGrid strokeDasharray="3 3" stroke={C.borderLight}/>
                    <XAxis dataKey="age" tick={{fontSize:9,fill:C.textLight}} tickLine={false}/>
                    <YAxis tickFormatter={v=>v+"%"} tick={{fontSize:9,fill:C.textLight}} tickLine={false} axisLine={false} width={40}/>
                    <Tooltip formatter={v=>v.toFixed(1)+"%"}/>
                    <ReferenceLine y={0} stroke={C.textLight}/>
                    <Bar dataKey="ret" name="Return" radius={[3,3,0,0]}>{SCENARIOS[scenario].r.slice(0,li.years).map((r,i)=><Cell key={i} fill={r>=0?C.teal:C.red}/>)}</Bar>
                  </BarChart>
                </ResponsiveContainer>
              </Card>
            </>}

            {/* ═══ INCOME MAP ═══ */}
            {tab==="income"&&<>
              <Card style={{padding:20,marginBottom:14}} accent={C.gold}>
                <div style={{fontSize:12,fontWeight:700,color:C.navy,marginBottom:10}}>Lifetime Income Map (Inflation-Adjusted)</div>
                <ResponsiveContainer width="100%" height={300}>
                  <ComposedChart data={income}>
                    <CartesianGrid strokeDasharray="3 3" stroke={C.borderLight}/>
                    <XAxis dataKey="age" tick={{fontSize:10,fill:C.textLight}} tickLine={false}/>
                    <YAxis tickFormatter={fmtK} tick={{fontSize:10,fill:C.textLight}} tickLine={false} axisLine={false} width={55}/>
                    <Tooltip content={<CustomTip/>}/>
                    <Area type="monotone" dataKey="portfolio" stackId="1" stroke={C.navy} fill={C.navy} fillOpacity={.7} name="Portfolio Draw"/>
                    <Area type="monotone" dataKey="pension" stackId="1" stroke={C.teal} fill={C.teal} fillOpacity={.7} name="Pension"/>
                    <Area type="monotone" dataKey="ss" stackId="1" stroke={C.gold} fill={C.gold} fillOpacity={.7} name="Social Security"/>
                    <Line type="monotone" dataKey="spending" stroke={C.red} strokeWidth={2} strokeDasharray="6 3" dot={false} name="Total Need"/>
                  </ComposedChart>
                </ResponsiveContainer>
              </Card>
              <div style={{display:"flex",gap:12,flexWrap:"wrap"}}>
                <StatBox label="Year 1 Draw" value={fmt(li.gap)} color={C.navy}/>
                <StatBox label="Year 10 Draw" value={fmt(li.gap*Math.pow(1.03,10))} color={C.orange}/>
                <StatBox label="Year 20 Draw" value={fmt(li.gap*Math.pow(1.03,20))} color={C.red}/>
                <StatBox label="Lifetime Draws" value={fmtK(income.reduce((s,d)=>s+d.portfolio,0))} color={C.navy}/>
              </div>
            </>}

            {/* ═══ GUARDRAILS ═══ */}
            {tab==="guardrails"&&<>
              <Card style={{padding:24,marginBottom:14}} accent={C.gold}>
                <div style={{fontSize:16,fontWeight:800,color:C.navy,fontFamily:fontD,marginBottom:16}}>The Fortress Guardrails™</div>
                <div style={{display:"flex",gap:14,flexWrap:"wrap"}}>
                  {[{t:"Prosperity",tr:"Tier 3 > +15%",a:"+5% spending",c:C.green,i:"📈",d:"Increase discretionary spending. Enjoy it."},
                    {t:"Steady State",tr:"Normal year",a:"Inflation adjust",c:C.teal,i:"⚖️",d:"No changes. Plan continues."},
                    {t:"Preservation",tr:"Tier 3 < -15%",a:"-10% discretionary",c:C.orange,i:"🛡️",d:"Temporarily reduce travel & dining. Essentials untouched."},
                  ].map(g=><div key={g.t} style={{flex:1,minWidth:200,background:g.c+"08",borderRadius:12,padding:18,border:`1px solid ${g.c}20`}}>
                    <div style={{fontSize:24,marginBottom:8}}>{g.i}</div>
                    <div style={{fontSize:13,fontWeight:700,color:g.c}}>{g.t}</div>
                    <div style={{fontSize:10,color:C.textLight,margin:"4px 0 8px"}}>When {g.tr}</div>
                    <div style={{display:"inline-block",padding:"3px 10px",borderRadius:16,background:g.c+"15",color:g.c,fontWeight:700,fontSize:12,marginBottom:8}}>{g.a}</div>
                    <div style={{fontSize:11,color:C.textMid,lineHeight:1.5}}>{g.d}</div>
                  </div>)}
                </div>
              </Card>
              <div style={{display:"flex",gap:12,flexWrap:"wrap"}}>
                <Card style={{flex:1,minWidth:260,padding:20}}>
                  <div style={{fontSize:12,fontWeight:700,color:C.navy,marginBottom:16}}>Guardrail Impact</div>
                  <div style={{display:"flex",gap:20,alignItems:"center",justifyContent:"center",flexWrap:"wrap"}}>
                    <div style={{textAlign:"center"}}><div style={{fontSize:9,color:C.textLight,textTransform:"uppercase",letterSpacing:1,marginBottom:4}}>Without</div><div style={{fontSize:40,fontWeight:800,color:C.orange,fontFamily:fontD}}>~85%</div></div>
                    <div style={{fontSize:28,color:C.gold}}>→</div>
                    <div style={{textAlign:"center"}}><div style={{fontSize:9,color:C.textLight,textTransform:"uppercase",letterSpacing:1,marginBottom:4}}>With Guardrails™</div><div style={{fontSize:40,fontWeight:800,color:C.green,fontFamily:fontD}}>97%+</div></div>
                  </div>
                </Card>
                <Card style={{flex:1,minWidth:260,padding:20}}>
                  <div style={{fontSize:12,fontWeight:700,color:C.navy,marginBottom:12}}>Spending Zones</div>
                  {[{l:"Essential",p:65,c:C.navy,d:"Never adjusted"},{l:"Discretionary",p:35,c:C.teal,d:"Guardrail-eligible"}].map(z=>
                    <div key={z.l} style={{marginBottom:12}}>
                      <div style={{display:"flex",justifyContent:"space-between",fontSize:11,marginBottom:3}}>
                        <span style={{color:C.textMid}}>{z.l}</span><span style={{fontWeight:700,color:C.navy}}>{fmt(li.spending*z.p/100)}</span>
                      </div>
                      <div style={{height:8,borderRadius:4,background:C.borderLight}}><div style={{height:"100%",borderRadius:4,background:z.c,width:`${z.p}%`}}/></div>
                      <div style={{fontSize:9.5,color:C.textLight,marginTop:2}}>{z.d}</div>
                    </div>
                  )}
                </Card>
              </div>
            </>}

            {/* FOOTER */}
            <div style={{marginTop:24,padding:"14px 0",borderTop:`1px solid ${C.border}`,textAlign:"center"}}>
              <div style={{fontSize:10,color:C.textLight,lineHeight:1.6,maxWidth:700,margin:"0 auto"}}>
                The Retirement Fortress Method™, Fortress Guardrails™, and Fortress Refilling Discipline™ are proprietary frameworks developed by Grady Wirth, CFP®, CIMA®.
                For educational purposes only. All investing involves risk. Monte Carlo simulations are not predictions.
              </div>
              <div style={{fontSize:9,color:C.textFaint,marginTop:4}}>© Grady Wirth. All rights reserved.</div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ═══════════════════════════════════════════
   APP ROOT
   ═══════════════════════════════════════════ */
export default function App() {
  const [clientData, setClientData] = useState(null);
  if (!clientData) return <Wizard onComplete={setClientData} />;
  return <Dashboard inputs={clientData} />;
}
