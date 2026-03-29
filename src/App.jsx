import { useState, useEffect } from "react";

const MONTHS_2026 = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const ALL_MONTHS  = [...MONTHS_2026.map(m => `${m} '26`), "Jan '27"];
const N           = ALL_MONTHS.length; // 13
const CURRENT_MONTH = 2; // March = index 2 (0-based)
const FREQUENCIES = ["Monthly","Quarterly","Semi-annually","Annually","Ad-hoc"];
const CATEGORIES  = ["Income","Fixed Commitment","Variable Expense"];
const PLATFORMS   = ["Maybank","RHB Bank","HSBC","Ryt Bank","Other"];

const PLATFORM_BADGE = {
  "Maybank":  { bg:"#1a1a18", color:"#FFD700" },
  "RHB Bank": { bg:"#1A3F6F", color:"#ffffff" },
  "HSBC":     { bg:"#DB0011", color:"#ffffff" },
  "Ryt Bank": { bg:"#4A4A4A", color:"#ffffff" },
  "Other":    { bg:"transparent", color:"#888", border:"0.5px solid #ccc" },
  "":         { bg:"transparent", color:"#aaa", border:"0.5px solid #e0ddd8" },
};

const CAT_COLORS = {
  "Income":           { accent:"#1D9E75", light:"#E1F5EE", text:"#0F6E56" },
  "Fixed Commitment": { accent:"#185FA5", light:"#E6F1FB", text:"#0C447C" },
  "Variable Expense": { accent:"#BA7517", light:"#FAEEDA", text:"#854F0B" },
};

// STATUS
const ST_PENDING   = 0;
const ST_ALLOCATED = 1;
const ST_SKIPPED   = 2;

const DEFAULT_ITEMS = [
  { id:1,  name:"Net Salary",         category:"Income",           platform:"Maybank",  freq:"Monthly",       amount:5000, cap:"", startMonth:0,  endMonth:11 },
  { id:2,  name:"Bonus",              category:"Income",           platform:"Ryt Bank", freq:"Annually",      amount:0,    cap:"", startMonth:2,  endMonth:11 },
  { id:3,  name:"Tax Refund",         category:"Income",           platform:"RHB Bank", freq:"Annually",      amount:0,    cap:"", startMonth:"", endMonth:11 },
  { id:4,  name:"Gifts/Donation",     category:"Income",           platform:"",         freq:"Ad-hoc",        amount:0,    cap:"", startMonth:"", endMonth:11 },
  { id:5,  name:"Savings/Investment", category:"Income",           platform:"",         freq:"Ad-hoc",        amount:0,    cap:"", startMonth:"", endMonth:11 },
  { id:6,  name:"Others (Income)",    category:"Income",           platform:"",         freq:"Ad-hoc",        amount:0,    cap:"", startMonth:"", endMonth:11 },
  { id:7,  name:"Meal",               category:"Fixed Commitment", platform:"Maybank",  freq:"Monthly",       amount:1500, cap:"", startMonth:0,  endMonth:11 },
  { id:8,  name:"Transport",          category:"Fixed Commitment", platform:"Maybank",  freq:"Monthly",       amount:500,  cap:"", startMonth:0,  endMonth:11 },
  { id:9,  name:"Instalments",        category:"Fixed Commitment", platform:"Maybank",  freq:"Monthly",       amount:500,  cap:"", startMonth:0,  endMonth:11 },
  { id:10, name:"Insurance",          category:"Fixed Commitment", platform:"HSBC",     freq:"Monthly",       amount:150,  cap:"", startMonth:0,  endMonth:11 },
  { id:11, name:"Investment",         category:"Fixed Commitment", platform:"Maybank",  freq:"Monthly",       amount:1000, cap:"", startMonth:0,  endMonth:11 },
  { id:12, name:"Loan",               category:"Fixed Commitment", platform:"Maybank",  freq:"Monthly",       amount:1000, cap:"", startMonth:0,  endMonth:11 },
  { id:13, name:"Credit Card",        category:"Variable Expense", platform:"Maybank",  freq:"Ad-hoc",        amount:0,    cap:500,  startMonth:CURRENT_MONTH, endMonth:11 },
  { id:14, name:"Physio",             category:"Variable Expense", platform:"",         freq:"Ad-hoc",        amount:0,    cap:200,  startMonth:CURRENT_MONTH, endMonth:11 },
  { id:15, name:"Shopping",           category:"Variable Expense", platform:"",         freq:"Ad-hoc",        amount:0,    cap:300,  startMonth:CURRENT_MONTH, endMonth:11 },
  { id:16, name:"Travel",             category:"Variable Expense", platform:"",         freq:"Ad-hoc",        amount:0,    cap:"",   startMonth:CURRENT_MONTH, endMonth:11 },
];

// Balance B/F row — special synthetic item
const BBF_ID = 9999;

function generateGrid(items) {
  const grid = {};
  items.forEach(item => {
    grid[item.id] = Array(N).fill(null);
    const amt   = parseFloat(item.amount) || 0;
    const start = item.startMonth !== "" ? parseInt(item.startMonth) : null;
    const end   = item.endMonth !== "" && item.endMonth !== null && item.endMonth !== undefined
      ? parseInt(item.endMonth) : N - 1;
    if (start === null) return;

    if (item.freq === "Monthly") {
      for (let i = start; i <= Math.min(end, N-1); i++) grid[item.id][i] = amt;
    } else if (item.freq === "Quarterly") {
      for (let i = start; i <= Math.min(end, N-1); i += 3) grid[item.id][i] = amt;
    } else if (item.freq === "Semi-annually") {
      for (let i = start; i <= Math.min(end, N-1); i += 6) grid[item.id][i] = amt;
    } else if (item.freq === "Annually") {
      if (start <= N-1) grid[item.id][start] = amt;
    } else if (item.freq === "Ad-hoc" && amt > 0) {
      // Ad-hoc with a known amount: fill from start to end (inclusive)
      for (let i = start; i <= Math.min(end, N-1); i++) grid[item.id][i] = amt;
    }
  });
  return grid;
}

function isPlannedCell(item, colIdx) {
  const start = item.startMonth !== "" ? parseInt(item.startMonth) : null;
  const end   = item.endMonth !== "" && item.endMonth !== null && item.endMonth !== undefined
    ? parseInt(item.endMonth) : N - 1;
  const amt   = parseFloat(item.amount);
  if (start === null || (!isNaN(amt) && amt > 0)) return false;
  if (item.freq === "Annually")      return colIdx === start;
  if (item.freq === "Monthly")       return colIdx >= start && colIdx <= end;
  if (item.freq === "Quarterly")     return colIdx >= start && colIdx <= end && (colIdx - start) % 3 === 0;
  if (item.freq === "Semi-annually") return colIdx >= start && colIdx <= end && (colIdx - start) % 6 === 0;
  return false;
}

function fmt(v) {
  if (v === null || v === undefined || v === "") return "";
  const n = parseFloat(v);
  if (isNaN(n)) return "";
  return n.toLocaleString("en-MY", { minimumFractionDigits:2, maximumFractionDigits:2 });
}

function PlatformBadge({ platform }) {
  const st = PLATFORM_BADGE[platform] || PLATFORM_BADGE[""];
  if (!platform) return null;
  return (
    <span style={{ display:"inline-block", fontSize:"9px", fontWeight:"500", letterSpacing:"0.07em",
      textTransform:"uppercase", padding:"1px 5px", borderRadius:"3px", marginTop:"2px",
      background:st.bg, color:st.color, border:st.border||"none", fontFamily:"inherit" }}>
      {platform}
    </span>
  );
}

function load(key, fallback) {
  try { const s = localStorage.getItem(key); return s ? JSON.parse(s) : fallback; }
  catch { return fallback; }
}

export default function App() {
  const [tab,       setTab]       = useState("grid");
  const [items,     setItems]     = useState(() => load("alloc_items_12",     DEFAULT_ITEMS));
  const [overrides, setOverrides] = useState(() => load("alloc_overrides_12", {}));
  const [statuses,  setStatuses]  = useState(() => load("alloc_statuses_12",  {})); // {itemId: {colIdx: 0|1|2}}
  const [bbfOver,   setBbfOver]   = useState(() => load("alloc_bbf_12",       {})); // {colIdx: value}
  const [sorts,     setSorts]     = useState({ "Income":"none","Fixed Commitment":"none","Variable Expense":"none" });
  const [editing,   setEditing]   = useState(null);
  const [editVal,   setEditVal]   = useState("");
  const [nextId,    setNextId]    = useState(() => {
    const loaded = load("alloc_items_12", DEFAULT_ITEMS);
    return Math.max(...loaded.map(i => i.id), 50) + 1;
  });

  useEffect(() => { localStorage.setItem("alloc_items_12",     JSON.stringify(items));     }, [items]);
  useEffect(() => { localStorage.setItem("alloc_overrides_12", JSON.stringify(overrides)); }, [overrides]);
  useEffect(() => { localStorage.setItem("alloc_statuses_12",  JSON.stringify(statuses));  }, [statuses]);
  useEffect(() => { localStorage.setItem("alloc_bbf_12",       JSON.stringify(bbfOver));   }, [bbfOver]);

  const autoGrid = generateGrid(items);

  const getVal = (item, colIdx) => {
    const auto = autoGrid[item.id]?.[colIdx] ?? null;
    const ov   = overrides[item.id]?.[colIdx];
    return ov !== undefined ? ov : auto;
  };

  const getStatus = (itemId, colIdx) => statuses[itemId]?.[colIdx] ?? ST_PENDING;

  const cycleStatus = (itemId, colIdx) => {
    setStatuses(prev => {
      const n   = JSON.parse(JSON.stringify(prev));
      const cur = n[itemId]?.[colIdx] ?? ST_PENDING;
      if (!n[itemId]) n[itemId] = {};
      n[itemId][colIdx] = (cur + 1) % 3;
      return n;
    });
  };

  const startEdit = (key, colIdx, val) => {
    setEditing({ key, colIdx });
    setEditVal(val !== null && val !== undefined ? String(val) : "");
  };

  const commitEdit = () => {
    if (!editing) return;
    const { key, colIdx } = editing;
    const num = parseFloat(editVal);
    if (key === BBF_ID) {
      setBbfOver(prev => {
        const n = { ...prev };
        const prevCum = colIdx === 0 ? 0 : getCumBalance(colIdx - 1);
        if (editVal === "" || isNaN(num) || num === prevCum) delete n[colIdx];
        else n[colIdx] = num;
        return n;
      });
    } else {
      setOverrides(prev => {
        const autoVal = autoGrid[key]?.[colIdx] ?? null;
        // Deep clone to prevent any reference bleed between items
        const n = JSON.parse(JSON.stringify(prev));
        if (!n[key]) n[key] = {};
        // Clear override if empty, invalid, or same as auto value
        if (editVal === "" || isNaN(num) || num === parseFloat(autoVal)) delete n[key][colIdx];
        else n[key][colIdx] = num;
        return n;
      });
    }
    setEditing(null);
  };

  const updateItem = (id, field, value) =>
    setItems(prev => prev.map(it => it.id === id ? { ...it, [field]: value } : it));

  const removeItem = (id) => {
    setItems(prev => prev.filter(it => it.id !== id));
    setOverrides(prev => { const n={...prev}; delete n[id]; return n; });
    setStatuses(prev  => { const n={...prev}; delete n[id]; return n; });
  };

  const addItemForCat = (cat) => {
    const newItem = { id:nextId, name:"New Item", category:cat, platform:"", freq:"Ad-hoc",
      amount:0, cap:"", startMonth:CURRENT_MONTH, endMonth:11 };
    setItems(prev => [...prev, newItem]);
    setNextId(n => n+1);
  };

  const getCatItems = (cat) => {
    let base = items.filter(it => it.category === cat);
    const dir = sorts[cat];
    if (dir === "asc")  base = [...base].sort((a,b) => a.name.localeCompare(b.name));
    if (dir === "desc") base = [...base].sort((a,b) => b.name.localeCompare(a.name));
    return base;
  };

  const toggleSort = (cat) => {
    setSorts(prev => {
      const cur = prev[cat];
      const nxt = cur === "none" ? "asc" : cur === "asc" ? "desc" : "none";
      return { ...prev, [cat]: nxt };
    });
  };

  // BBF for a column = cumulative balance of previous month (col-1), or manual override
  const getBbf = (colIdx) => {
    if (colIdx === 0) return bbfOver[0] !== undefined ? bbfOver[0] : 0;
    const ov = bbfOver[colIdx];
    if (ov !== undefined) return ov;
    return getCumBalance(colIdx - 1);
  };

  const getMonthTotal = (cat, colIdx) =>
    getCatItems(cat).reduce((sum, item) => {
      const st = getStatus(item.id, colIdx);
      if (st === ST_SKIPPED) return sum;
      return sum + (parseFloat(getVal(item, colIdx)) || 0);
    }, 0);

  const getMonthBalance = (colIdx) => {
    const bbf = getBbf(colIdx);
    const inc = getMonthTotal("Income", colIdx);
    const fix = getMonthTotal("Fixed Commitment", colIdx);
    const vr  = getMonthTotal("Variable Expense", colIdx);
    return bbf + inc - fix - vr;
  };

  const getCumBalance = (colIdx) => {
    // cumulative = just the running sum of monthly balances from 0..colIdx
    // but since each month's balance already includes its own BBF, we use a simpler:
    // cum(n) = BBF(0) + sum of (inc - fix - var) from 0..n
    let sum = getBbf(0);
    for (let i = 0; i <= colIdx; i++) {
      sum += getMonthTotal("Income", i) - getMonthTotal("Fixed Commitment", i) - getMonthTotal("Variable Expense", i);
    }
    return sum;
  };

  // ─── Cell style ───────────────────────────────────────────────────────────
  function cellLook(item, colIdx, displayVal, hasOv, autoVal) {
    const st      = getStatus(item.id, colIdx);
    const numVal  = parseFloat(displayVal);
    const cap     = parseFloat(item.cap);
    const hasVal  = !isNaN(numVal) && numVal > 0;
    const overCap = item.category === "Variable Expense" && !isNaN(cap) && cap > 0 && hasVal && numVal > cap;

    if (st === ST_SKIPPED)   return { bg:"#F5F5F3", color:"#bbb", strike:true };
    if (st === ST_ALLOCATED) return { bg:"#E1F5EE", color:"#0F6E56", strike:false };
    if (overCap)             return { bg:"#FCEBEB", color:"#A32D2D", strike:false };
    if (hasOv)               return { bg:"#FFF8EC", color:"#1a1a18", strike:false };
    if (hasVal)              return { bg:"transparent", color:"#1a1a18", strike:false };
    if (isPlannedCell(item, colIdx)) return { bg:"#EEEDFE", color:"#534AB7", strike:false };
    return { bg:"transparent", color:"#ddd", strike:false };
  }

  // ─── Shared styles ────────────────────────────────────────────────────────
  const S = {
    app:  { fontFamily:"'DM Mono','Courier New',monospace", background:"#F7F6F3", minHeight:"100vh", color:"#1a1a18" },
    hdr:  { background:"#1a1a18", color:"#F7F6F3", padding:"13px 20px", display:"flex", alignItems:"center", justifyContent:"space-between" },
    logo: { fontSize:"12px", fontWeight:"500", letterSpacing:"0.14em", textTransform:"uppercase" },
    tabs: { display:"flex", gap:"2px", background:"#333", borderRadius:"6px", padding:"2px" },
    tab:  a => ({ padding:"5px 14px", borderRadius:"4px", border:"none", cursor:"pointer", fontSize:"10px",
                  fontFamily:"inherit", letterSpacing:"0.09em", textTransform:"uppercase", fontWeight:"500",
                  background: a?"#F7F6F3":"transparent", color: a?"#1a1a18":"#999", transition:"all 0.15s" }),
    body: { padding:"16px", overflowX:"auto" },
    legend: { display:"flex", gap:"14px", marginBottom:"10px", flexWrap:"wrap", fontSize:"10px", letterSpacing:"0.07em", color:"#666" },
    ldot: bg => ({ width:"10px", height:"10px", borderRadius:"2px", background:bg, display:"inline-block", marginRight:"4px", verticalAlign:"middle" }),
    tbl:  { borderCollapse:"collapse", fontSize:"11px", minWidth:"100%" },
    th:   { padding:"5px 8px", textAlign:"right", borderBottom:"1px solid #e0ddd8", color:"#888", fontWeight:"500", letterSpacing:"0.06em", whiteSpace:"nowrap", fontSize:"10px", background:"#F7F6F3" },
    thL:  { padding:"5px 10px", textAlign:"left", borderBottom:"1px solid #e0ddd8", color:"#888", fontWeight:"500", fontSize:"10px", letterSpacing:"0.06em", background:"#F7F6F3", position:"sticky", left:0, zIndex:3 },
    td:   { padding:"5px 8px", textAlign:"right", borderBottom:"0.5px solid #eeece8", whiteSpace:"nowrap", minWidth:"80px", verticalAlign:"middle", fontSize:"11.5px" },
    tdL:  { padding:"5px 10px", textAlign:"left", borderBottom:"0.5px solid #eeece8", position:"sticky", left:0, background:"#F7F6F3", zIndex:1, minWidth:"145px" },
    catTd:(cat) => ({ padding:"5px 10px", fontSize:"10px", fontWeight:"500", letterSpacing:"0.12em", textTransform:"uppercase",
                      color:CAT_COLORS[cat].text, background:CAT_COLORS[cat].light, borderLeft:`3px solid ${CAT_COLORS[cat].accent}` }),
    totL: (accent) => ({ padding:"6px 10px", textAlign:"left", fontSize:"10px", fontWeight:"500", letterSpacing:"0.08em",
                          textTransform:"uppercase", color:"#555", position:"sticky", left:0, background:"#F0EFE9", zIndex:1, borderLeft:`3px solid ${accent}` }),
    totV: (accent) => ({ padding:"6px 8px", textAlign:"right", fontSize:"11.5px", fontWeight:"500", color:accent, background:"#F0EFE9", borderTop:"1px solid #d8d6d0" }),
    balR: { background:"#1a1a18" },
    balL: { padding:"7px 10px", textAlign:"left", fontSize:"10px", letterSpacing:"0.1em", textTransform:"uppercase", color:"#aaa", position:"sticky", left:0, background:"#1a1a18", zIndex:1 },
    balV: v => ({ padding:"7px 8px", textAlign:"right", fontSize:"11.5px", fontWeight:"500", color: v>=0?"#5DCAA5":"#F0997B" }),
    cumR: { background:"#111" },
    cumL: { padding:"5px 10px", textAlign:"left", fontSize:"10px", letterSpacing:"0.1em", textTransform:"uppercase", color:"#555", position:"sticky", left:0, background:"#111", zIndex:1 },
    cumV: v => ({ padding:"5px 8px", textAlign:"right", fontSize:"11px", color: v>=0?"#3DADA0":"#D85A30" }),
    bbfL: { padding:"5px 10px", textAlign:"left", fontSize:"10px", letterSpacing:"0.08em", textTransform:"uppercase",
            color:"#0F6E56", position:"sticky", left:0, background:"#F0FAF6", zIndex:1, borderLeft:"3px solid #1D9E75", fontStyle:"italic" },
    bbfV: { padding:"5px 8px", textAlign:"right", fontSize:"11px", color:"#1D9E75", background:"#F0FAF6", fontStyle:"italic" },
    inp:  { width:"72px", background:"transparent", border:"none", borderBottom:"1.5px solid #185FA5", outline:"none",
            textAlign:"right", fontSize:"11px", fontFamily:"inherit", padding:"1px 0", color:"#1a1a18" },
    sortBtn: (dir) => ({ background:"transparent", border:"none", cursor:"pointer", fontSize:"10px", fontFamily:"inherit",
                          color: dir==="none"?"#ccc":"#185FA5", padding:"0 0 0 6px", letterSpacing:"0.05em" }),
    swrap: { maxWidth:"980px" },
    ssec:  { marginBottom:"22px", background:"#fff", borderRadius:"8px", overflow:"hidden", border:"0.5px solid #e0ddd8" },
    shdr:  (cat) => ({ padding:"9px 14px", background:CAT_COLORS[cat].light, borderBottom:`2px solid ${CAT_COLORS[cat].accent}`,
                        display:"flex", justifyContent:"space-between", alignItems:"center" }),
    shtit: (cat) => ({ fontSize:"10px", fontWeight:"500", letterSpacing:"0.1em", textTransform:"uppercase", color:CAT_COLORS[cat].text }),
    stbl:  { width:"100%", borderCollapse:"collapse", fontSize:"11.5px" },
    sth:   { padding:"6px 8px", textAlign:"left", borderBottom:"0.5px solid #e8e6e1", color:"#888", fontSize:"10px",
              letterSpacing:"0.07em", textTransform:"uppercase", fontWeight:"500", background:"#fafaf8" },
    std:   { padding:"4px 5px", borderBottom:"0.5px solid #f0ede8" },
    sinp:  { width:"100%", background:"transparent", border:"0.5px solid #ddd", borderRadius:"4px",
              padding:"4px 6px", fontSize:"11px", fontFamily:"inherit", color:"#1a1a18", outline:"none" },
    ssel:  { width:"100%", background:"#fff", border:"0.5px solid #ddd", borderRadius:"4px",
              padding:"4px 6px", fontSize:"11px", fontFamily:"inherit", color:"#1a1a18", outline:"none" },
    addb:  (cat) => ({ padding:"4px 12px", background:"transparent", border:`0.5px solid ${CAT_COLORS[cat].accent}`,
                        borderRadius:"4px", color:CAT_COLORS[cat].text, fontSize:"10px", fontFamily:"inherit",
                        letterSpacing:"0.08em", textTransform:"uppercase", cursor:"pointer" }),
    remb:  { background:"transparent", border:"none", color:"#ccc", cursor:"pointer", fontSize:"13px", padding:"0 2px", fontFamily:"inherit" },
    note:  { fontSize:"10px", color:"#aaa", letterSpacing:"0.06em", marginTop:"12px" },
  };

  const statusLabel = { [ST_PENDING]:"·", [ST_ALLOCATED]:"✓", [ST_SKIPPED]:"—" };
  const sortLabel   = { none:"⇅", asc:"↑ A-Z", desc:"↓ Z-A" };

  // ─── Grid ─────────────────────────────────────────────────────────────────
  const renderGrid = () => (
    <div>
      <div style={S.legend}>
        <span><span style={S.ldot("#E1F5EE")}></span>Auto-filled</span>
        <span><span style={S.ldot("#FFF8EC")}></span>Manually edited</span>
        <span><span style={S.ldot("#EEEDFE")}></span>Planned · no amount</span>
        <span><span style={S.ldot("#FCEBEB")}></span>Over cap</span>
        <span><span style={S.ldot("#1D9E75")}></span>Allocated ✓</span>
        <span><span style={S.ldot("#F5F5F3")}></span>Skipped</span>
      </div>
      <div style={{ overflowX:"auto" }}>
        <table style={S.tbl}>
          <thead>
            <tr>
              <th style={S.thL}>Item</th>
              {ALL_MONTHS.map(m => <th key={m} style={S.th}>{m}</th>)}
            </tr>
          </thead>
          <tbody>
            {CATEGORIES.map(cat => {
              const catItems = getCatItems(cat);
              const col      = CAT_COLORS[cat];
              const dir      = sorts[cat];

              return (
                <>
                  {/* Category header */}
                  <tr key={`hdr-${cat}`}>
                    <td colSpan={N+1} style={S.catTd(cat)}>
                      <span>{cat}</span>
                      <button style={S.sortBtn(dir)} onClick={() => toggleSort(cat)} title="Sort by name">
                        {sortLabel[dir]}
                      </button>
                    </td>
                  </tr>

                  {/* BBF row — Income only */}
                  {cat === "Income" && (
                    <tr key="bbf-row">
                      <td style={S.bbfL}>Balance B/F</td>
                      {ALL_MONTHS.map((m, colIdx) => {
                        const val     = getBbf(colIdx);
                        const isEdit  = editing?.key === BBF_ID && editing?.colIdx === colIdx;
                        const hasOver = bbfOver[colIdx] !== undefined;
                        return (
                          <td key={colIdx} style={{ ...S.bbfV, background: hasOver ? "#FFF8EC" : "#F0FAF6", cursor:"pointer" }}
                            onDoubleClick={() => startEdit(BBF_ID, colIdx, val)}
                            title="Double-click to override">
                            {isEdit
                              ? <input autoFocus style={S.inp} value={editVal}
                                  onChange={e => setEditVal(e.target.value)}
                                  onBlur={commitEdit}
                                  onKeyDown={e => { if(e.key==="Enter") commitEdit(); if(e.key==="Escape") setEditing(null); }} />
                              : <span>{val !== 0 ? fmt(val) : <span style={{color:"#bbb"}}>0.00</span>}</span>
                            }
                          </td>
                        );
                      })}
                    </tr>
                  )}

                  {/* Item rows */}
                  {catItems.map(item => (
                    <tr key={item.id}>
                      <td style={S.tdL}>
                        <div style={{ fontSize:"11.5px", fontWeight:"500", color:"#1a1a18" }}>{item.name}</div>
                        <div style={{ display:"flex", alignItems:"center", gap:"5px", marginTop:"2px" }}>
                          <PlatformBadge platform={item.platform} />
                          <span style={{ fontSize:"9px", color:"#aaa", letterSpacing:"0.05em" }}>{item.freq}</span>
                        </div>
                      </td>
                      {ALL_MONTHS.map((m, colIdx) => {
                        const autoVal  = autoGrid[item.id]?.[colIdx] ?? null;
                        const hasOv    = overrides[item.id]?.[colIdx] !== undefined;
                        const dispVal  = hasOv ? overrides[item.id][colIdx] : autoVal;
                        const isEdit   = editing?.key === item.id && editing?.colIdx === colIdx;
                        const st       = getStatus(item.id, colIdx);
                        const look     = cellLook(item, colIdx, dispVal, hasOv, autoVal);
                        const numVal   = parseFloat(dispVal);
                        const hasVal   = !isNaN(numVal) && numVal > 0;
                        const isPlanned= look.color === "#534AB7";

                        return (
                          <td key={colIdx} style={{ ...S.td, background:look.bg, cursor:"pointer" }}
                            onClick={() => { if (!isEdit) cycleStatus(item.id, colIdx); }}
                            onDoubleClick={() => startEdit(item.id, colIdx, dispVal)}>
                            {isEdit
                              ? <input autoFocus style={S.inp} value={editVal}
                                  onChange={e => setEditVal(e.target.value)}
                                  onBlur={commitEdit}
                                  onKeyDown={e => { if(e.key==="Enter") commitEdit(); if(e.key==="Escape") setEditing(null); }} />
                              : <span style={{ color:look.color, textDecoration: look.strike?"line-through":"none", fontSize:"12px" }}>
                                  {hasVal
                                    ? <>{fmt(dispVal)}<span style={{marginLeft:"4px",fontSize:"10px",opacity:0.7}}>{statusLabel[st]}</span></>
                                    : isPlanned
                                      ? <span style={{fontSize:"10px",opacity:0.5}}>—</span>
                                      : <span style={{color:"#e0ddd8"}}>·</span>
                                  }
                                </span>
                            }
                          </td>
                        );
                      })}
                    </tr>
                  ))}

                  {/* Category total */}
                  <tr key={`tot-${cat}`} style={{ background:"#F0EFE9" }}>
                    <td style={S.totL(col.accent)}>Total {cat}</td>
                    {ALL_MONTHS.map((m, colIdx) => {
                      const total = getMonthTotal(cat, colIdx);
                      return <td key={colIdx} style={S.totV(col.accent)}>{total > 0 ? fmt(total) : "—"}</td>;
                    })}
                  </tr>
                  <tr key={`gap-${cat}`} style={{ height:"5px", background:"#F7F6F3" }}><td colSpan={N+1}></td></tr>
                </>
              );
            })}

            {/* Monthly balance */}
            <tr style={S.balR}>
              <td style={S.balL}>Monthly Balance</td>
              {ALL_MONTHS.map((m, colIdx) => {
                const bal     = getMonthBalance(colIdx);
                const hasData = getMonthTotal("Income", colIdx) > 0 || getMonthTotal("Fixed Commitment", colIdx) > 0;
                return <td key={colIdx} style={S.balV(bal)}>{hasData ? fmt(bal) : "—"}</td>;
              })}
            </tr>

            {/* Cumulative */}
            <tr style={S.cumR}>
              <td style={S.cumL}>Cumulative</td>
              {ALL_MONTHS.map((m, colIdx) => {
                const cum     = getCumBalance(colIdx);
                const hasData = getMonthTotal("Income", colIdx) > 0 || getMonthTotal("Fixed Commitment", colIdx) > 0;
                return <td key={colIdx} style={S.cumV(cum)}>{hasData ? fmt(cum) : "—"}</td>;
              })}
            </tr>
          </tbody>
        </table>
      </div>
      <p style={{ fontSize:"10px", color:"#aaa", marginTop:"10px", letterSpacing:"0.06em" }}>
        Click value → cycle status (Pending · Allocated ✓ · Skipped —) &nbsp;·&nbsp; Double-click → edit amount &nbsp;·&nbsp; Double-click B/F row → override
      </p>
    </div>
  );

  // ─── Setup ────────────────────────────────────────────────────────────────
  const renderSetup = () => (
    <div style={S.swrap}>
      {CATEGORIES.map(cat => {
        const catItems = items.filter(it => it.category === cat);
        const isVar    = cat === "Variable Expense";
        return (
          <div key={cat} style={S.ssec}>
            <div style={S.shdr(cat)}>
              <span style={S.shtit(cat)}>{cat}</span>
              <button style={S.addb(cat)} onClick={() => addItemForCat(cat)}>+ Add</button>
            </div>
            <table style={S.stbl}>
              <thead>
                <tr>
                  <th style={S.sth}>Name</th>
                  <th style={S.sth}>Platform</th>
                  <th style={S.sth}>Frequency</th>
                  <th style={S.sth}>Amount (RM)</th>
                  {isVar && <th style={S.sth}>Cap/mo (RM)</th>}
                  <th style={S.sth}>Start Month</th>
                  <th style={S.sth}>End Month</th>
                  <th style={S.sth}></th>
                </tr>
              </thead>
              <tbody>
                {catItems.map(item => (
                  <tr key={item.id}>
                    <td style={S.std}><input style={S.sinp} value={item.name} onChange={e => updateItem(item.id,"name",e.target.value)} /></td>
                    <td style={S.std}>
                      <select style={S.ssel} value={item.platform} onChange={e => updateItem(item.id,"platform",e.target.value)}>
                        <option value="">—</option>
                        {PLATFORMS.map(p => <option key={p}>{p}</option>)}
                      </select>
                    </td>
                    <td style={S.std}>
                      <select style={S.ssel} value={item.freq} onChange={e => updateItem(item.id,"freq",e.target.value)}>
                        {FREQUENCIES.map(f => <option key={f}>{f}</option>)}
                      </select>
                    </td>
                    <td style={S.std}><input style={{...S.sinp,textAlign:"right"}} value={item.amount} onChange={e => updateItem(item.id,"amount",e.target.value)} placeholder="0.00" /></td>
                    {isVar && <td style={S.std}><input style={{...S.sinp,textAlign:"right"}} value={item.cap} onChange={e => updateItem(item.id,"cap",e.target.value)} placeholder="—" /></td>}
                    <td style={S.std}>
                      <select style={S.ssel} value={item.startMonth} onChange={e => updateItem(item.id,"startMonth", e.target.value===""?"":parseInt(e.target.value))}>
                        <option value="">—</option>
                        {MONTHS_2026.map((m,i) => <option key={i} value={i}>{m} '26</option>)}
                        <option value={12}>Jan '27</option>
                      </select>
                    </td>
                    <td style={S.std}>
                      <select style={S.ssel} value={item.endMonth} onChange={e => updateItem(item.id,"endMonth", e.target.value === "" ? "" : parseInt(e.target.value))}>
                        <option value="">— open</option>
                        {MONTHS_2026.map((m,i) => <option key={i} value={i}>{m} '26</option>)}
                        <option value={12}>Jan '27</option>
                      </select>
                    </td>
                    <td style={S.std}><button style={S.remb} onClick={() => removeItem(item.id)}>✕</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        );
      })}
      <p style={S.note}>↑ All changes auto-saved to local storage</p>
    </div>
  );

  // ─── Root ─────────────────────────────────────────────────────────────────
  return (
    <div style={S.app}>
      <link href="https://fonts.googleapis.com/css2?family=DM+Mono:wght@400;500&display=swap" rel="stylesheet" />
      <div style={S.hdr}>
        <span style={S.logo}>Allocate · 2026</span>
        <div style={S.tabs}>
          <button style={S.tab(tab==="setup")} onClick={() => setTab("setup")}>Setup</button>
          <button style={S.tab(tab==="grid")}  onClick={() => setTab("grid")}>Grid</button>
        </div>
      </div>
      <div style={S.body}>
        {tab==="grid" ? renderGrid() : renderSetup()}
      </div>
    </div>
  );
}
