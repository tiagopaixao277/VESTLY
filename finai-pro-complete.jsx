import { useState, useEffect, useRef, useCallback } from "react";
import {
  AreaChart, Area, LineChart, Line, BarChart, Bar,
  XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid, ReferenceLine
} from "recharts";

// ═══════════════════════════════════════════════════════════════
//  CONSTANTS & CONFIG
// ═══════════════════════════════════════════════════════════════

const ANTHROPIC_API = "https://api.anthropic.com/v1/messages";
const MODEL = "claude-sonnet-4-20250514";

const PLANS = {
  free:  { label: "Free",  price: 0,      aiQueries: 5,  valuations: 3,  color: "#6b7280" },
  pro:   { label: "Pro",   price: 49.99,  aiQueries: 999, valuations: 999, color: "#00c98c" },
  max:   { label: "Max",   price: 119.99, aiQueries: 999, valuations: 999, color: "#f59e0b" },
};

const RATING_CFG = {
  "STRONG BUY": { bg: "#00c98c", fg: "#000", glow: "#00c98c40", icon: "▲▲", rank: 5 },
  "BUY":        { bg: "#22c55e", fg: "#fff", glow: "#22c55e30", icon: "▲",  rank: 4 },
  "HOLD":       { bg: "#f59e0b", fg: "#000", glow: "#f59e0b30", icon: "◆",  rank: 3 },
  "SELL":       { bg: "#ef4444", fg: "#fff", glow: "#ef444430", icon: "▼",  rank: 2 },
  "STRONG SELL":{ bg: "#dc2626", fg: "#fff", glow: "#dc262640", icon: "▼▼", rank: 1 },
};

const SENTIMENT_CFG = {
  positive: { color: "#00c98c", label: "POSITIVE", icon: "↑" },
  negative: { color: "#ef4444", label: "NEGATIVE", icon: "↓" },
  neutral:  { color: "#f59e0b", label: "NEUTRAL",  icon: "→" },
};

// ── US Stocks dataset ──────────────────────────────────────────
function genHistory(base, len, vol) {
  const data = []; let p = base * (0.72 + Math.random() * 0.28);
  for (let i = 0; i < len; i++) {
    const trend = (base - p) / (len - i) * 0.25;
    const noise = (Math.random() - 0.47) * vol * p * 0.022;
    p = Math.max(0.5, p + trend + noise);
    data.push({ d: i, price: +p.toFixed(2) });
  }
  data[data.length - 1].price = base; return data;
}
function genVol(len) {
  return Array.from({ length: len }, () => ({ v: Math.floor(Math.random() * 90 + 10), up: Math.random() > 0.44 }));
}

const STOCKS = {
  AAPL:  { name:"Apple Inc.",        sector:"Technology",    price:213.49, chg:+3.21, chgPct:+1.53, mktCap:"3.27T", pe:32.1, pb:48.2, dy:0.5, roe:160.1, roic:54.3, margin:26.4, beta:1.24, eps:6.64, rev:391.0, net:97.0,  rating:"BUY",         score:77, iv:228.0, upside:+6.8,  color:"#60a5fa" },
  NVDA:  { name:"NVIDIA Corp.",      sector:"Semiconductors",price:875.40, chg:+28.1, chgPct:+3.32, mktCap:"2.15T", pe:68.4, pb:35.6, dy:0.0, roe:91.2,  roic:62.1, margin:55.0, beta:1.93, eps:12.8, rev:60.9,  net:29.8,  rating:"STRONG BUY",   score:93, iv:1020.0,upside:+16.5, color:"#818cf8" },
  MSFT:  { name:"Microsoft Corp.",   sector:"Technology",    price:417.88, chg:+5.43, chgPct:+1.31, mktCap:"3.10T", pe:35.8, pb:12.1, dy:0.7, roe:38.5,  roic:29.4, margin:35.6, beta:0.91, eps:11.7, rev:236.0, net:88.1,  rating:"BUY",         score:82, iv:460.0, upside:+10.1, color:"#34d399" },
  GOOGL: { name:"Alphabet Inc.",     sector:"Technology",    price:178.02, chg:-2.14, chgPct:-1.19, mktCap:"2.18T", pe:23.4, pb:6.8,  dy:0.0, roe:31.4,  roic:22.8, margin:26.7, beta:1.06, eps:7.60, rev:350.0, net:73.8,  rating:"BUY",         score:80, iv:210.0, upside:+17.9, color:"#fb923c" },
  AMZN:  { name:"Amazon.com Inc.",   sector:"Consumer",      price:196.35, chg:+4.67, chgPct:+2.44, mktCap:"2.07T", pe:44.2, pb:8.4,  dy:0.0, roe:20.1,  roic:12.3, margin:9.3,  beta:1.34, eps:4.44, rev:620.0, net:30.4,  rating:"STRONG BUY",  score:86, iv:235.0, upside:+19.7, color:"#f97316" },
  META:  { name:"Meta Platforms",    sector:"Technology",    price:512.41, chg:+11.3, chgPct:+2.26, mktCap:"1.30T", pe:26.8, pb:8.1,  dy:0.4, roe:34.8,  roic:24.1, margin:35.3, beta:1.21, eps:19.1, rev:159.0, net:50.7,  rating:"BUY",         score:79, iv:570.0, upside:+11.3, color:"#a78bfa" },
  TSLA:  { name:"Tesla Inc.",        sector:"EV/Auto",       price:177.48, chg:-6.82, chgPct:-3.70, mktCap:"567B",  pe:54.6, pb:9.2,  dy:0.0, roe:16.3,  roic:9.1,  margin:8.6,  beta:2.18, eps:3.25, rev:97.7,  net:7.1,   rating:"HOLD",        score:44, iv:148.0, upside:-16.6, color:"#ef4444" },
  BRKB:  { name:"Berkshire Hathaway",sector:"Financials",    price:441.22, chg:+2.18, chgPct:+0.50, mktCap:"961B",  pe:21.2, pb:1.6,  dy:0.0, roe:15.8,  roic:10.2, margin:14.4, beta:0.88, eps:20.8, rev:364.0, net:96.2,  rating:"BUY",         score:71, iv:490.0, upside:+11.1, color:"#fbbf24" },
  JPM:   { name:"JPMorgan Chase",    sector:"Financials",    price:231.48, chg:+1.84, chgPct:+0.80, mktCap:"668B",  pe:12.4, pb:2.1,  dy:2.2, roe:17.2,  roic:11.4, margin:31.2, beta:1.14, eps:18.7, rev:162.0, net:49.6,  rating:"BUY",         score:74, iv:262.0, upside:+13.2, color:"#38bdf8" },
  WMT:   { name:"Walmart Inc.",      sector:"Retail",        price:94.12,  chg:-0.44, chgPct:-0.46, mktCap:"755B",  pe:35.8, pb:7.4,  dy:1.1, roe:21.3,  roic:12.8, margin:2.9,  beta:0.53, eps:2.63, rev:680.0, net:15.5,  rating:"HOLD",        score:58, iv:82.0,  upside:-12.9, color:"#4ade80" },
  INTC:  { name:"Intel Corp.",       sector:"Semiconductors",price:19.84,  chg:-0.63, chgPct:-3.08, mktCap:"84B",   pe:null, pb:0.9,  dy:0.0, roe:-22.4, roic:-8.1, margin:-8.4, beta:1.38, eps:-4.2, rev:54.2,  net:null,  rating:"SELL",        score:24, iv:14.0,  upside:-29.4, color:"#dc2626" },
  PFE:   { name:"Pfizer Inc.",       sector:"Healthcare",    price:27.14,  chg:-0.38, chgPct:-1.38, mktCap:"154B",  pe:21.4, pb:1.8,  dy:6.4, roe:8.4,   roic:4.2,  margin:4.1,  beta:0.62, eps:1.27, rev:58.5,  net:8.0,   rating:"HOLD",        score:48, iv:24.0,  upside:-11.6, color:"#94a3b8" },
};

Object.keys(STOCKS).forEach(k => {
  STOCKS[k].history = genHistory(STOCKS[k].price, 120, STOCKS[k].beta * 0.6);
  STOCKS[k].volume  = genVol(120);
});

const NEWS = [
  { id:1,  tkr:"NVDA",  headline:"NVIDIA Crushes Q4 Estimates: Revenue Surges 265% on AI Chip Demand",       sentiment:"positive", impact:"CRITICAL", src:"Bloomberg",      ago:"1h"  },
  { id:2,  tkr:"AAPL",  headline:"Apple Vision Pro Returns Spike as Consumers Cite High Price Point",         sentiment:"negative", impact:"MEDIUM",   src:"WSJ",            ago:"2h"  },
  { id:3,  tkr:"MSFT",  headline:"Microsoft Azure AI Revenue Grows 31% QoQ, Beats Consensus by 8%",          sentiment:"positive", impact:"HIGH",     src:"Reuters",        ago:"3h"  },
  { id:4,  tkr:"TSLA",  headline:"Tesla Misses Delivery Targets for Third Consecutive Quarter",               sentiment:"negative", impact:"HIGH",     src:"CNBC",           ago:"4h"  },
  { id:5,  tkr:"AMZN",  headline:"Amazon AWS Operating Income Hits Record $10.6B, Margin Expands 400bps",    sentiment:"positive", impact:"HIGH",     src:"FT",             ago:"5h"  },
  { id:6,  tkr:"GOOGL", headline:"DOJ Pushes for Google Search Divestiture in Landmark Antitrust Case",      sentiment:"negative", impact:"CRITICAL", src:"NYT",            ago:"6h"  },
  { id:7,  tkr:"META",  headline:"Meta's Llama 4 Open-Source Model Beats GPT-4o on Key Benchmarks",         sentiment:"positive", impact:"MEDIUM",   src:"TechCrunch",     ago:"8h"  },
  { id:8,  tkr:"INTC",  headline:"Intel Announces 15,000 Layoffs, Restructuring of Foundry Business",        sentiment:"negative", impact:"HIGH",     src:"Axios",          ago:"10h" },
  { id:9,  tkr:"JPM",   headline:"JPMorgan Raises Dividend 9.5%, Announces $30B Buyback Authorization",     sentiment:"positive", impact:"HIGH",     src:"Barron's",       ago:"12h" },
  { id:10, tkr:"PFE",   headline:"Pfizer Cuts 2025 Revenue Guidance on Paxlovid Demand Shortfall",          sentiment:"negative", impact:"HIGH",     src:"Reuters",        ago:"1d"  },
  { id:11, tkr:"BRKB",  headline:"Berkshire Hathaway Discloses $5.6B Stake in Occidental Petroleum Increase",sentiment:"positive", impact:"MEDIUM",   src:"SEC Filing",     ago:"1d"  },
  { id:12, tkr:"WMT",   headline:"Walmart Beats Q4 but Warns of Consumer Caution in 2025 Guidance",         sentiment:"neutral",  impact:"MEDIUM",   src:"Bloomberg",      ago:"1d"  },
];

const LEARN_CARDS = [
  { id:1, level:"Beginner", title:"What is Intrinsic Value?", emoji:"💡",
    body:"Intrinsic value is what a stock is actually worth based on its future cash flows — not what the market says it's worth right now. Think of it as the 'fair price' calculated by looking at how much money the company will generate in the future, discounted back to today's value.",
    keyPoints:["Calculated via Discounted Cash Flow (DCF) models","Independent of market sentiment","If price < intrinsic value → potentially undervalued","Warren Buffett's primary valuation method"] },
  { id:2, level:"Beginner", title:"P/E Ratio Explained", emoji:"📊",
    body:"The Price-to-Earnings (P/E) ratio tells you how much investors pay for every $1 of a company's earnings. A P/E of 20 means investors pay $20 per $1 of annual earnings. Higher P/E = higher growth expectations OR overvaluation.",
    keyPoints:["P/E = Stock Price ÷ Earnings Per Share","S&P 500 historical average: ~17x","High P/E (30+) = growth stock / expensive","Low P/E (<10) = value stock or troubled company"] },
  { id:3, level:"Intermediate", title:"How DCF Valuation Works", emoji:"🧮",
    body:"Discounted Cash Flow projects a company's future free cash flows and discounts them back to present value using a discount rate (usually 8–12%). The sum of all discounted cash flows = intrinsic value. Higher discount rate = lower valuation.",
    keyPoints:["Step 1: Project 10 years of free cash flows","Step 2: Calculate terminal value","Step 3: Discount everything at WACC","Step 4: Compare to current market price"] },
  { id:4, level:"Intermediate", title:"Why Markets Move Up or Down", emoji:"📈",
    body:"Markets move based on the gap between expectations and reality. When earnings beat expectations, stocks rise. When the Fed raises rates unexpectedly, stocks fall. Sentiment, liquidity, and macro factors compound these moves.",
    keyPoints:["Earnings surprises drive 70%+ of short-term moves","Interest rates affect all valuations (discount rates)","Macro events create sector rotations","Fear & greed cycles amplify fundamentals"] },
  { id:5, level:"Advanced", title:"WACC: The Discount Rate", emoji:"⚡",
    body:"Weighted Average Cost of Capital (WACC) is the rate used to discount future cash flows. It blends the cost of equity and cost of debt. A higher WACC (risky company) reduces intrinsic value. Risk-free rate (10Y Treasury) anchors all WACC calculations.",
    keyPoints:["WACC = Equity% × Cost of Equity + Debt% × After-tax Cost of Debt","Typical range: 7–14%","Higher risk = higher WACC = lower valuation","Fed rate changes shift WACC for ALL stocks"] },
  { id:6, level:"Advanced", title:"ROE vs ROIC: Quality Metrics", emoji:"🎯",
    body:"ROE measures returns on shareholder equity. ROIC measures returns on all invested capital. ROIC is superior because it accounts for debt and doesn't reward financial engineering. Companies with ROIC > WACC create real shareholder value.",
    keyPoints:["ROE = Net Income ÷ Shareholders' Equity","ROIC = NOPAT ÷ Invested Capital","ROIC > 15% = high-quality business","ROIC > WACC = economic value creation"] },
];

// ═══════════════════════════════════════════════════════════════
//  AI SYSTEM PROMPTS
// ═══════════════════════════════════════════════════════════════

const VALUATION_SYSTEM = `You are FinAI Pro, an elite institutional financial analyst. When given a stock ticker or company name, return ONLY valid JSON (no markdown, no preamble):
{
  "ticker": "AAPL",
  "company": "Apple Inc.",
  "sector": "Technology",
  "currentPrice": 213.49,
  "intrinsicValue": 228.00,
  "upsidePct": 6.8,
  "rating": "BUY",
  "score": 77,
  "dcfAssumptions": {
    "eps": 6.64,
    "growthRate5Y": 0.12,
    "terminalGrowthRate": 0.025,
    "discountRate": 0.09,
    "yearsProjected": 10
  },
  "keyMetrics": { "pe": 32.1, "pb": 48.2, "dy": 0.5, "roe": 160.1, "roic": 54.3, "margin": 26.4 },
  "summary": "2-3 sentence professional overview of the company and investment case",
  "bullCase": "What needs to go right — specific catalysts and scenarios",
  "bearCase": "What could go wrong — specific risks and downside scenarios",
  "keyRisks": ["Specific risk 1", "Specific risk 2", "Specific risk 3"],
  "catalysts": ["Near-term catalyst 1", "Near-term catalyst 2", "Near-term catalyst 3"],
  "priceTarget12M": 240.00,
  "entryStrategy": "How to build a position: all-in, scale in, wait for dip, etc.",
  "disclaimer": "This is AI-generated financial research for educational purposes only. Not financial advice."
}
Rating must be one of: STRONG BUY, BUY, HOLD, SELL, STRONG SELL. Never give direct investment advice. Always include disclaimer. If you don't recognize the ticker, estimate based on company type and sector.`;

const CHAT_SYSTEM = `You are FinAI Pro, a specialized AI financial research assistant. You ONLY discuss topics related to: stocks, bonds, ETFs, financial metrics, company valuation, macroeconomics, earnings, interest rates, inflation, monetary policy, investing concepts, portfolio theory, and financial news.

If asked about anything unrelated to finance, respond: "I'm specialized in financial markets and investing research. Ask me about stocks, valuation, macro trends, or any investing concept!"

Structure ALL responses as JSON:
{
  "summary": "2-3 sentence direct answer",
  "bullCase": "Optimistic scenario or positive perspective (if relevant)",
  "bearCase": "Risk or negative perspective (if relevant)",
  "keyPoints": ["Specific point 1", "Specific point 2", "Specific point 3"],
  "disclaimer": "For educational purposes only. Not financial advice.",
  "relatedTickers": ["RELEVANT1", "RELEVANT2"]
}

Never say "buy" or "sell" as a recommendation. Frame everything as analysis and education. Be precise, use numbers when possible, cite specific data points.`;

// ═══════════════════════════════════════════════════════════════
//  HELPERS
// ═══════════════════════════════════════════════════════════════

const fmt   = (v, s="") => v != null ? `${typeof v==="number" ? v.toFixed(1) : v}${s}` : "—";
const fmtP  = (v) => v != null ? `${v>0?"+":""}${v.toFixed(1)}%` : "—";
const fmtC  = (v) => v != null ? `$${v.toFixed(2)}` : "—";
const scoreCol = s => s>=80?"#00c98c":s>=60?"#22c55e":s>=40?"#f59e0b":s>=20?"#ef4444":"#dc2626";

async function callAI(system, userMsg, maxTok=1200) {
  const res = await fetch(ANTHROPIC_API, {
    method:"POST",
    headers:{ "Content-Type":"application/json" },
    body: JSON.stringify({ model: MODEL, max_tokens: maxTok, system, messages:[{ role:"user", content: userMsg }] })
  });
  const data = await res.json();
  const raw = data.content?.map(i=>i.text||"").join("") || "{}";
  return JSON.parse(raw.replace(/```json|```/g,"").trim());
}

// ═══════════════════════════════════════════════════════════════
//  UI COMPONENTS
// ═══════════════════════════════════════════════════════════════

function RatingBadge({ rating, sm }) {
  const c = RATING_CFG[rating] || { bg:"#6b7280", fg:"#fff", glow:"transparent", icon:"?" };
  return (
    <span style={{ background:c.bg, color:c.fg, fontFamily:"'IBM Plex Mono',monospace", fontWeight:700,
      fontSize: sm?"0.58rem":"0.65rem", padding: sm?"2px 6px":"4px 10px", borderRadius:3,
      letterSpacing:"0.06em", whiteSpace:"nowrap", boxShadow:`0 0 14px ${c.glow}` }}>
      {c.icon} {rating}
    </span>
  );
}

function ScoreBar({ score }) {
  const c = scoreCol(score);
  return (
    <div style={{ display:"flex", alignItems:"center", gap:8 }}>
      <div style={{ flex:1, height:3, background:"#1a1a2e", borderRadius:2, overflow:"hidden" }}>
        <div style={{ width:`${score}%`, height:"100%", background:c, borderRadius:2, transition:"width 0.8s ease" }} />
      </div>
      <span style={{ fontFamily:"'IBM Plex Mono',monospace", fontSize:"0.68rem", color:c, minWidth:24 }}>{score}</span>
    </div>
  );
}

function Sparkline({ data, color }) {
  const prices = data.map(d=>d.price);
  const min = Math.min(...prices), max = Math.max(...prices);
  const W=90, H=32;
  const pts = data.map((d,i)=>{
    const x=(i/(data.length-1))*W;
    const y=H-((d.price-min)/(max-min||1))*H;
    return `${x},${y}`;
  }).join(" ");
  const ly = H-((prices[prices.length-1]-min)/(max-min||1))*H;
  return (
    <svg width={W} height={H}>
      <polyline points={pts} fill="none" stroke={color} strokeWidth={1.5} strokeLinejoin="round"/>
      <circle cx={W} cy={ly} r={2.5} fill={color}/>
    </svg>
  );
}

function ChartTip({ active, payload, label }) {
  if (!active||!payload?.length) return null;
  return (
    <div style={{ background:"#0a0a14", border:"1px solid rgba(255,255,255,0.1)", borderRadius:6, padding:"7px 11px",
      fontFamily:"'IBM Plex Mono',monospace", fontSize:"0.72rem" }}>
      <div style={{ color:"#4b5563", marginBottom:3 }}>{label}</div>
      {payload.map((p,i)=>(
        <div key={i} style={{ color:p.color||"#e2e8f0" }}>${typeof p.value==="number"?p.value.toFixed(2):p.value}</div>
      ))}
    </div>
  );
}

function PlanBadge({ plan }) {
  const c = PLANS[plan];
  return (
    <span style={{ background:`${c.color}18`, border:`1px solid ${c.color}40`, color:c.color,
      fontFamily:"'IBM Plex Mono',monospace", fontSize:"0.6rem", fontWeight:700,
      padding:"2px 8px", borderRadius:3, letterSpacing:"0.1em" }}>
      {c.label.toUpperCase()}
    </span>
  );
}

function Spinner() {
  return <div style={{ width:18,height:18,border:"2px solid rgba(0,201,140,0.2)",borderTopColor:"#00c98c",
    borderRadius:"50%",animation:"spin 0.9s linear infinite",flexShrink:0}} />;
}

// ═══════════════════════════════════════════════════════════════
//  MAIN APP
// ═══════════════════════════════════════════════════════════════

export default function FinAIPro() {
  const [tab, setTab]         = useState("dashboard");
  const [plan, setPlan]       = useState("free");
  const [selStock, setSelStock] = useState("NVDA");
  const [period, setPeriod]   = useState("3M");
  const [sidebar, setSidebar] = useState(true);
  const [showUpgrade, setShowUpgrade] = useState(false);
  const [showPricing, setShowPricing] = useState(false);

  // Valuation tab
  const [valTicker, setValTicker] = useState("");
  const [valResult, setValResult] = useState(null);
  const [valLoading, setValLoading] = useState(false);
  const [valError, setValError]   = useState("");
  const [valCount, setValCount]   = useState(0);

  // Chat tab
  const [chatMsgs, setChatMsgs] = useState([
    { role:"assistant", data:{ summary:"Welcome to FinAI Pro! I'm your AI financial research assistant. Ask me anything about stocks, valuation, markets, or investing concepts.", bullCase:"I can analyze any stock, explain DCF models, interpret earnings reports, and help you understand why markets move.", bearCase:null, keyPoints:["Type any question about stocks or markets","Ask me to explain financial concepts","Request analysis on any ticker"], disclaimer:null, relatedTickers:[] }}
  ]);
  const [chatInput, setChatInput] = useState("");
  const [chatLoading, setChatLoading] = useState(false);
  const [chatCount, setChatCount] = useState(0);
  const chatRef = useRef(null);

  // AI analysis cache
  const [stockAI, setStockAI] = useState({});
  const [stockAILoading, setStockAILoading] = useState(false);

  // News filter
  const [newsFilter, setNewsFilter] = useState("all");

  // Compare
  const [compareList, setCompareList] = useState(["NVDA","AAPL","MSFT"]);

  // Learn
  const [learnCard, setLearnCard] = useState(null);
  const [learnLevel, setLearnLevel] = useState("All");

  const stock = STOCKS[selStock];
  const periodMap = { "1M":22, "3M":65, "6M":90, "1Y":120 };
  const chartData = stock.history.slice(-periodMap[period]);

  const canQuery = (type) => {
    if (plan !== "free") return true;
    if (type === "chat") return chatCount < PLANS.free.aiQueries;
    if (type === "val")  return valCount < PLANS.free.valuations;
    return true;
  };

  // Auto-load AI analysis when stock changes in analise tab
  useEffect(() => {
    if (tab !== "analise") return;
    if (stockAI[selStock]) return;
    (async () => {
      setStockAILoading(true);
      const s = STOCKS[selStock];
      const ns = NEWS.filter(n=>n.tkr===selStock).map(n=>n.headline).join("; ");
      try {
        const res = await callAI(VALUATION_SYSTEM,
          `Ticker: ${selStock} | Company: ${s.name} | Sector: ${s.sector} | Price: $${s.price} | P/E: ${s.pe} | DY: ${s.dy}% | ROE: ${s.roe}% | ROIC: ${s.roic}% | Net Margin: ${s.margin}% | Beta: ${s.beta} | EPS: $${s.eps} | Revenue: $${s.rev}B | Net Income: $${s.net}B | Score: ${s.score}/100 | Current Rating: ${s.rating} | Recent news: ${ns||"none"}. Provide complete institutional analysis.`
        );
        setStockAI(p=>({...p,[selStock]:res}));
      } catch(e){ console.error(e); }
      setStockAILoading(false);
    })();
  }, [tab, selStock]);

  useEffect(()=>{ chatRef.current?.scrollTo(0,chatRef.current.scrollHeight); }, [chatMsgs]);

  const sendChat = async () => {
    const q = chatInput.trim(); if (!q) return;
    if (!canQuery("chat")) { setShowUpgrade(true); return; }
    setChatInput(""); setChatLoading(true); setChatCount(c=>c+1);
    setChatMsgs(p=>[...p,{ role:"user", text:q }]);
    try {
      const res = await callAI(CHAT_SYSTEM, q, 900);
      setChatMsgs(p=>[...p,{ role:"assistant", data:res }]);
    } catch(e) {
      setChatMsgs(p=>[...p,{ role:"assistant", data:{ summary:"An error occurred. Please try again.", bullCase:null, bearCase:null, keyPoints:[], disclaimer:null, relatedTickers:[] }}]);
    }
    setChatLoading(false);
  };

  const runValuation = async () => {
    if (!valTicker.trim()) return;
    if (!canQuery("val")) { setShowUpgrade(true); return; }
    setValLoading(true); setValError(""); setValResult(null); setValCount(c=>c+1);
    try {
      const res = await callAI(VALUATION_SYSTEM, `Analyze ticker: ${valTicker.trim().toUpperCase()}. Provide complete DCF valuation and institutional analysis.`);
      setValResult(res);
    } catch(e) { setValError("Failed to analyze. Please try again."); }
    setValLoading(false);
  };

  const filteredNews = newsFilter==="all" ? NEWS : NEWS.filter(n=>n.tkr===newsFilter);

  const compareData = (() => {
    const len=120;
    return Array.from({length:len},(_,i)=>{
      const obj={i};
      compareList.forEach(tkr=>{
        const h=STOCKS[tkr]?.history||[];
        const base=h[0]?.price||1;
        const cur=h[Math.min(i,h.length-1)]?.price||base;
        obj[tkr]=+((cur/base-1)*100).toFixed(2);
      });
      return obj;
    });
  })();

  // ── STYLES ────────────────────────────────────────────────────
  const css = {
    app:     { display:"flex", height:"100vh", background:"#06060e", color:"#e2e8f0", fontFamily:"'Sora',sans-serif", overflow:"hidden" },
    sb:      { width:sidebar?224:58, minWidth:sidebar?224:58, background:"#080812", borderRight:"1px solid rgba(255,255,255,0.04)", display:"flex", flexDirection:"column", transition:"all 0.28s ease", overflow:"hidden", flexShrink:0 },
    main:    { flex:1, display:"flex", flexDirection:"column", overflow:"hidden" },
    topbar:  { height:50, borderBottom:"1px solid rgba(255,255,255,0.04)", background:"#080812", display:"flex", alignItems:"center", padding:"0 18px", gap:10, flexShrink:0 },
    content: { flex:1, overflow:"auto", padding:18, display:"flex", flexDirection:"column", gap:14 },
    card:    { background:"#0c0c18", border:"1px solid rgba(255,255,255,0.055)", borderRadius:9, padding:15 },
    cardH:   { fontSize:"0.6rem", color:"#374151", letterSpacing:"0.14em", textTransform:"uppercase", marginBottom:13, display:"flex", alignItems:"center", gap:5 },
    navBtn:  (a)=>({ display:"flex", alignItems:"center", gap:9, padding:"8px 12px", borderRadius:6, cursor:"pointer",
      background:a?"rgba(0,201,140,0.09)":"transparent", color:a?"#00c98c":"#4b5563",
      fontSize:"0.8rem", fontWeight:a?600:400, marginBottom:1, transition:"all 0.18s", whiteSpace:"nowrap" }),
    tabBtn:  (a)=>({ padding:"5px 13px", borderRadius:5, fontSize:"0.76rem", fontWeight:a?600:400,
      background:a?"rgba(0,201,140,0.13)":"transparent", color:a?"#00c98c":"#4b5563",
      border:"none", cursor:"pointer", transition:"all 0.18s", whiteSpace:"nowrap" }),
    pill:    (c)=>({ background:`${c}14`, color:c, borderRadius:3, fontSize:"0.58rem", fontWeight:700, padding:"2px 5px", fontFamily:"'IBM Plex Mono',monospace", display:"inline-block" }),
    inp:     { background:"rgba(255,255,255,0.04)", border:"1px solid rgba(255,255,255,0.07)", borderRadius:7, padding:"9px 13px", color:"#e2e8f0", fontSize:"0.84rem", fontFamily:"inherit", outline:"none" },
    btnP:    { background:"linear-gradient(135deg,#00c98c,#22c55e)", color:"#000", fontWeight:700, fontSize:"0.82rem", padding:"9px 20px", borderRadius:7, border:"none", cursor:"pointer", whiteSpace:"nowrap" },
    stkRow:  (a)=>({ display:"flex", alignItems:"center", padding:"7px 12px", cursor:"pointer",
      background:a?"rgba(255,255,255,0.035)":"transparent",
      borderLeft:a?"2px solid #00c98c":"2px solid transparent", transition:"all 0.13s", gap:7 }),
  };

  const freeBar = plan==="free" && (
    <div style={{ background:"rgba(0,201,140,0.06)", border:"1px solid rgba(0,201,140,0.15)", borderRadius:7, padding:"9px 14px", display:"flex", justifyContent:"space-between", alignItems:"center" }}>
      <div style={{ fontSize:"0.75rem", color:"#6b7280" }}>
        <span style={{ color:"#00c98c", fontWeight:600 }}>Free Plan</span> · {Math.max(0,PLANS.free.aiQueries-chatCount)} AI queries · {Math.max(0,PLANS.free.valuations-valCount)} valuations left today
      </div>
      <button onClick={()=>setShowPricing(true)} style={{ ...css.btnP, padding:"5px 14px", fontSize:"0.72rem" }}>Upgrade →</button>
    </div>
  );

  // ── RENDER ────────────────────────────────────────────────────
  return (
    <div style={css.app}>
      <link href="https://fonts.googleapis.com/css2?family=Sora:wght@300;400;500;600;700&family=IBM+Plex+Mono:wght@400;500;700&display=swap" rel="stylesheet"/>
      <style>{`
        *{box-sizing:border-box;margin:0;padding:0;scrollbar-width:thin;scrollbar-color:#1a1a2e transparent}
        ::-webkit-scrollbar{width:4px}::-webkit-scrollbar-thumb{background:#1a1a2e;border-radius:4px}
        input::placeholder{color:#2d3748} textarea::placeholder{color:#2d3748}
        @keyframes spin{to{transform:rotate(360deg)}}
        @keyframes fade{from{opacity:0;transform:translateY(6px)}to{opacity:1;transform:none}}
        @keyframes pulse{0%,100%{opacity:1}50%{opacity:0.45}}
        .row-hover:hover{background:rgba(255,255,255,0.02)!important}
        button:focus{outline:none}
      `}</style>

      {/* ══ PRICING MODAL ══ */}
      {showPricing && (
        <div style={{ position:"fixed",inset:0,background:"rgba(0,0,0,0.85)",zIndex:1000,display:"flex",alignItems:"center",justifyContent:"center",padding:20 }}>
          <div style={{ background:"#0c0c18",border:"1px solid rgba(255,255,255,0.08)",borderRadius:14,padding:32,maxWidth:780,width:"100%" }}>
            <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:28 }}>
              <div>
                <div style={{ fontSize:"1.5rem",fontWeight:700 }}>Choose Your Plan</div>
                <div style={{ fontSize:"0.82rem",color:"#4b5563",marginTop:4 }}>Unlock the full power of AI financial research</div>
              </div>
              <button onClick={()=>setShowPricing(false)} style={{ background:"transparent",border:"1px solid rgba(255,255,255,0.08)",color:"#6b7280",padding:"6px 12px",borderRadius:6,cursor:"pointer",fontSize:"0.9rem" }}>✕</button>
            </div>
            <div style={{ display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:16 }}>
              {Object.entries(PLANS).map(([key,p])=>(
                <div key={key} onClick={()=>{ setPlan(key); setShowPricing(false); }} style={{ background:plan===key?"rgba(0,201,140,0.06)":"rgba(255,255,255,0.02)",border:`1px solid ${plan===key?"#00c98c":"rgba(255,255,255,0.06)"}`,borderRadius:10,padding:20,cursor:"pointer",transition:"all 0.2s" }}>
                  <div style={{ fontSize:"0.7rem",color:p.color,letterSpacing:"0.1em",fontWeight:700,marginBottom:8 }}>{p.label.toUpperCase()}</div>
                  <div style={{ fontFamily:"'IBM Plex Mono',monospace",fontSize:"1.6rem",fontWeight:700,marginBottom:16 }}>{p.price===0?"Free":`$${p.price}`}<span style={{ fontSize:"0.75rem",color:"#4b5563",fontWeight:400 }}>{p.price>0?"/mo":""}</span></div>
                  {[
                    key==="free"  ? ["5 AI queries/day","3 valuations/day","News headlines","3 stocks in watchlist"] :
                    key==="pro"   ? ["Unlimited AI chat","Unlimited valuations","Full news summaries","20-stock watchlist","Conversation history"] :
                                   ["Everything in Pro","Undervalued stock alerts","Market move alerts","Bulk DCF screener","CSV export","API access","Priority responses"]
                  ][0].map((f,i)=>(
                    <div key={i} style={{ fontSize:"0.76rem",color:"#9ca3af",marginBottom:5,display:"flex",gap:7 }}>
                      <span style={{ color:p.color }}>✓</span>{f}
                    </div>
                  ))}
                </div>
              ))}
            </div>
            <div style={{ textAlign:"center",marginTop:16,fontSize:"0.68rem",color:"#1f2937" }}>For demo: clicking a plan activates it instantly. In production, Stripe handles billing.</div>
          </div>
        </div>
      )}

      {/* ══ UPGRADE MODAL ══ */}
      {showUpgrade && (
        <div style={{ position:"fixed",inset:0,background:"rgba(0,0,0,0.8)",zIndex:999,display:"flex",alignItems:"center",justifyContent:"center" }}>
          <div style={{ background:"#0c0c18",border:"1px solid rgba(0,201,140,0.2)",borderRadius:12,padding:28,maxWidth:380,textAlign:"center" }}>
            <div style={{ fontSize:"2rem",marginBottom:12 }}>⚡</div>
            <div style={{ fontSize:"1.1rem",fontWeight:700,marginBottom:8 }}>Daily Limit Reached</div>
            <div style={{ fontSize:"0.82rem",color:"#6b7280",marginBottom:20 }}>Upgrade to Pro for unlimited AI queries and valuations.</div>
            <div style={{ display:"flex",gap:10,justifyContent:"center" }}>
              <button onClick={()=>setShowUpgrade(false)} style={{ background:"transparent",border:"1px solid rgba(255,255,255,0.08)",color:"#6b7280",padding:"8px 18px",borderRadius:7,cursor:"pointer",fontSize:"0.82rem" }}>Not now</button>
              <button onClick={()=>{ setShowUpgrade(false); setShowPricing(true); }} style={css.btnP}>See Plans →</button>
            </div>
          </div>
        </div>
      )}

      {/* ══ SIDEBAR ══ */}
      <div style={css.sb}>
        <div style={{ padding:"13px",display:"flex",alignItems:"center",justifyContent:"space-between",borderBottom:"1px solid rgba(255,255,255,0.04)",height:50,flexShrink:0 }}>
          {sidebar && (
            <span style={{ fontFamily:"'IBM Plex Mono',monospace",fontWeight:700,fontSize:"0.95rem",letterSpacing:"0.04em" }}>
              FIN<span style={{ color:"#00c98c" }}>AI</span><span style={{ color:"#1f2937",fontSize:"0.55rem",marginLeft:4 }}>PRO</span>
            </span>
          )}
          <button onClick={()=>setSidebar(!sidebar)} style={{ background:"transparent",border:"none",color:"#374151",cursor:"pointer",fontSize:"0.85rem",marginLeft:"auto" }}>{sidebar?"◀":"▶"}</button>
        </div>

        <div style={{ padding:"10px 7px",flex:1,overflow:"auto" }}>
          {sidebar && <div style={{ fontSize:"0.54rem",color:"#1f2937",letterSpacing:"0.14em",padding:"0 5px 7px" }}>NAVIGATION</div>}
          {[["dashboard","⬛","Dashboard"],["analise","◎","AI Analysis"],["valuation","◈","Valuation"],["comparar","⊞","Compare"],["chat","◉","AI Chat"],["noticias","⊕","News"],["learn","☆","Learn"]].map(([t,ic,lb])=>(
            <div key={t} style={css.navBtn(tab===t)} onClick={()=>setTab(t)}>
              <span style={{ fontSize:"0.9rem",flexShrink:0 }}>{ic}</span>
              {sidebar && <span>{lb}</span>}
            </div>
          ))}

          {sidebar && (
            <>
              <div style={{ fontSize:"0.54rem",color:"#1f2937",letterSpacing:"0.14em",padding:"12px 5px 7px" }}>US EQUITIES</div>
              {Object.entries(STOCKS).map(([tkr,s])=>(
                <div key={tkr} style={css.stkRow(selStock===tkr&&(tab==="dashboard"||tab==="analise"))}
                  onClick={()=>{ setSelStock(tkr); setTab("analise"); }}>
                  <div style={{ width:5,height:5,borderRadius:"50%",background:s.color,flexShrink:0 }}/>
                  <div style={{ flex:1,minWidth:0 }}>
                    <div style={{ fontSize:"0.68rem",fontFamily:"'IBM Plex Mono',monospace",fontWeight:600 }}>{tkr}</div>
                    <div style={{ fontSize:"0.57rem",color:"#374151",overflow:"hidden",textOverflow:"ellipsis",whiteSpace:"nowrap" }}>{s.name}</div>
                  </div>
                  <div style={{ fontSize:"0.6rem",color:s.chg>=0?"#00c98c":"#ef4444",fontFamily:"'IBM Plex Mono',monospace",flexShrink:0 }}>{fmtP(s.chgPct)}</div>
                </div>
              ))}
            </>
          )}
        </div>

        {sidebar && (
          <div style={{ padding:11,borderTop:"1px solid rgba(255,255,255,0.04)",flexShrink:0 }}>
            <div style={{ background:"rgba(0,201,140,0.05)",border:"1px solid rgba(0,201,140,0.1)",borderRadius:7,padding:9,marginBottom:8 }}>
              <div style={{ display:"flex",alignItems:"center",gap:5,marginBottom:3 }}>
                <span style={{ width:5,height:5,borderRadius:"50%",background:"#00c98c",display:"inline-block",animation:"pulse 2s infinite" }}/>
                <span style={{ fontSize:"0.56rem",color:"#00c98c",letterSpacing:"0.1em" }}>MARKET OPEN · NYSE</span>
              </div>
              <div style={{ fontSize:"0.58rem",color:"#1f2937" }}>S&P 500 · Apr 17, 2026</div>
            </div>
            <div onClick={()=>setShowPricing(true)} style={{ display:"flex",alignItems:"center",justifyContent:"space-between",cursor:"pointer" }}>
              <PlanBadge plan={plan}/>
              <span style={{ fontSize:"0.6rem",color:"#4b5563" }}>Upgrade →</span>
            </div>
          </div>
        )}
      </div>

      {/* ══ MAIN ══ */}
      <div style={css.main}>
        {/* TOPBAR */}
        <div style={css.topbar}>
          <div style={{ flex:1,display:"flex",gap:3 }}>
            {[["dashboard","Dashboard"],["analise","AI Analysis"],["valuation","Valuation"],["comparar","Compare"],["chat","Chat"],["noticias","News"],["learn","Learn"]].map(([t,l])=>(
              <button key={t} style={css.tabBtn(tab===t)} onClick={()=>setTab(t)}>{l}</button>
            ))}
          </div>
          <div style={{ display:"flex",gap:8,alignItems:"center",flexShrink:0 }}>
            <div style={{ fontFamily:"'IBM Plex Mono',monospace",fontSize:"0.64rem",color:"#374151" }}>SPX</div>
            <div style={{ fontFamily:"'IBM Plex Mono',monospace",fontSize:"0.72rem",color:"#00c98c" }}>5,282 +0.74%</div>
            <div style={{ width:1,height:14,background:"rgba(255,255,255,0.05)" }}/>
            <div style={{ fontFamily:"'IBM Plex Mono',monospace",fontSize:"0.64rem",color:"#374151" }}>10Y</div>
            <div style={{ fontFamily:"'IBM Plex Mono',monospace",fontSize:"0.72rem",color:"#f59e0b" }}>4.48%</div>
            <div style={{ width:1,height:14,background:"rgba(255,255,255,0.05)" }}/>
            <div style={{ fontFamily:"'IBM Plex Mono',monospace",fontSize:"0.64rem",color:"#374151" }}>VIX</div>
            <div style={{ fontFamily:"'IBM Plex Mono',monospace",fontSize:"0.72rem",color:"#ef4444" }}>18.3</div>
          </div>
        </div>

        {/* CONTENT */}
        <div style={css.content}>
          {plan==="free" && freeBar}

          {/* ╔══ DASHBOARD ══╗ */}
          {tab==="dashboard" && (
            <div style={{ display:"flex",flexDirection:"column",gap:14,animation:"fade 0.3s ease" }}>
              {/* KPI Row */}
              <div style={{ display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:12 }}>
                {[
                  ["Stocks Tracked","12","#00c98c","◎"],
                  ["Strong Buy / Buy",`${Object.values(STOCKS).filter(s=>s.rating==="STRONG BUY").length} / ${Object.values(STOCKS).filter(s=>s.rating==="BUY").length}`,"#22c55e","▲"],
                  ["Hold",`${Object.values(STOCKS).filter(s=>s.rating==="HOLD").length}`,"#f59e0b","◆"],
                  ["Sell / Strong Sell",`${Object.values(STOCKS).filter(s=>s.rating==="SELL").length} / ${Object.values(STOCKS).filter(s=>s.rating==="STRONG SELL").length}`,"#ef4444","▼"],
                ].map(([lb,v,c,ic])=>(
                  <div key={lb} style={{ ...css.card,borderLeft:`3px solid ${c}` }}>
                    <div style={{ fontSize:"0.57rem",color:"#374151",letterSpacing:"0.1em",marginBottom:5 }}>{lb.toUpperCase()}</div>
                    <div style={{ fontFamily:"'IBM Plex Mono',monospace",fontSize:"1.3rem",fontWeight:700,color:c }}>{ic} {v}</div>
                  </div>
                ))}
              </div>

              {/* Main Table */}
              <div style={css.card}>
                <div style={css.cardH}>◈ MARKET OVERVIEW · US EQUITIES</div>
                <div style={{ overflowX:"auto" }}>
                  <table style={{ width:"100%",borderCollapse:"collapse",fontSize:"0.76rem" }}>
                    <thead>
                      <tr style={{ borderBottom:"1px solid rgba(255,255,255,0.04)" }}>
                        {["Ticker","Company","Price","Chg%","P/E","DY%","ROE%","ROIC%","Margin%","Score","Intrinsic","Upside","Rating","Chart"].map(h=>(
                          <th key={h} style={{ padding:"5px 9px",textAlign:"left",color:"#374151",fontSize:"0.57rem",letterSpacing:"0.08em",fontWeight:600,whiteSpace:"nowrap" }}>{h}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {Object.entries(STOCKS).map(([tkr,s])=>(
                        <tr key={tkr} className="row-hover" onClick={()=>{ setSelStock(tkr); setTab("analise"); }}
                          style={{ borderBottom:"1px solid rgba(255,255,255,0.025)",cursor:"pointer",transition:"background 0.12s" }}>
                          <td style={{ padding:"7px 9px" }}><span style={{ fontFamily:"'IBM Plex Mono',monospace",fontWeight:700,color:s.color,fontSize:"0.77rem" }}>{tkr}</span></td>
                          <td style={{ padding:"7px 9px",color:"#6b7280",fontSize:"0.72rem" }}>{s.name}</td>
                          <td style={{ padding:"7px 9px",fontFamily:"'IBM Plex Mono',monospace",fontWeight:600 }}>{fmtC(s.price)}</td>
                          <td style={{ padding:"7px 9px",fontFamily:"'IBM Plex Mono',monospace",color:s.chg>=0?"#00c98c":"#ef4444" }}>{fmtP(s.chgPct)}</td>
                          <td style={{ padding:"7px 9px",color:"#6b7280",fontFamily:"'IBM Plex Mono',monospace" }}>{fmt(s.pe,"x")}</td>
                          <td style={{ padding:"7px 9px",color:"#6b7280",fontFamily:"'IBM Plex Mono',monospace" }}>{fmt(s.dy,"%")}</td>
                          <td style={{ padding:"7px 9px",fontFamily:"'IBM Plex Mono',monospace",color:s.roe!=null&&s.roe>0?"#6b7280":"#ef4444" }}>{fmt(s.roe,"%")}</td>
                          <td style={{ padding:"7px 9px",fontFamily:"'IBM Plex Mono',monospace",color:s.roic!=null&&s.roic>0?"#6b7280":"#ef4444" }}>{fmt(s.roic,"%")}</td>
                          <td style={{ padding:"7px 9px",fontFamily:"'IBM Plex Mono',monospace",color:s.margin!=null&&s.margin>0?"#6b7280":"#ef4444" }}>{fmt(s.margin,"%")}</td>
                          <td style={{ padding:"7px 9px",minWidth:90 }}><ScoreBar score={s.score}/></td>
                          <td style={{ padding:"7px 9px",fontFamily:"'IBM Plex Mono',monospace",color:"#6b7280" }}>{fmtC(s.iv)}</td>
                          <td style={{ padding:"7px 9px",fontFamily:"'IBM Plex Mono',monospace",color:s.upside>=0?"#00c98c":"#ef4444" }}>{fmtP(s.upside)}</td>
                          <td style={{ padding:"7px 9px" }}><RatingBadge rating={s.rating} sm/></td>
                          <td style={{ padding:"7px 9px" }}><Sparkline data={s.history.slice(-30)} color={s.color}/></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>

              <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:14 }}>
                {/* Top opportunities */}
                <div style={css.card}>
                  <div style={css.cardH}>▲ HIGHEST UPSIDE OPPORTUNITIES</div>
                  {Object.entries(STOCKS).filter(([,s])=>s.upside>0).sort(([,a],[,b])=>b.upside-a.upside).slice(0,5).map(([tkr,s])=>(
                    <div key={tkr} onClick={()=>{ setSelStock(tkr); setTab("analise"); }}
                      style={{ display:"flex",alignItems:"center",gap:10,padding:"7px 0",borderBottom:"1px solid rgba(255,255,255,0.025)",cursor:"pointer" }}>
                      <div style={{ width:30,height:30,borderRadius:5,background:`${s.color}14`,display:"flex",alignItems:"center",justifyContent:"center",fontFamily:"'IBM Plex Mono',monospace",fontSize:"0.6rem",color:s.color,fontWeight:700 }}>{tkr.slice(0,4)}</div>
                      <div style={{ flex:1 }}>
                        <div style={{ fontSize:"0.75rem",fontWeight:600 }}>{s.name}</div>
                        <div style={{ fontSize:"0.6rem",color:"#374151" }}>IV {fmtC(s.iv)} · Score {s.score}</div>
                      </div>
                      <div style={{ textAlign:"right" }}>
                        <div style={{ fontFamily:"'IBM Plex Mono',monospace",color:"#00c98c",fontSize:"0.82rem",fontWeight:700 }}>+{s.upside.toFixed(1)}%</div>
                        <RatingBadge rating={s.rating} sm/>
                      </div>
                    </div>
                  ))}
                </div>

                {/* Latest news */}
                <div style={css.card}>
                  <div style={css.cardH}>◉ BREAKING NEWS</div>
                  {NEWS.slice(0,5).map(n=>{
                    const sc=SENTIMENT_CFG[n.sentiment];
                    return (
                      <div key={n.id} style={{ padding:"7px 0",borderBottom:"1px solid rgba(255,255,255,0.025)" }}>
                        <div style={{ display:"flex",gap:5,marginBottom:4,flexWrap:"wrap" }}>
                          <span style={css.pill(STOCKS[n.tkr]?.color||"#6b7280")}>{n.tkr}</span>
                          <span style={css.pill(sc.color)}>{sc.icon} {sc.label}</span>
                          {n.impact==="CRITICAL"&&<span style={css.pill("#dc2626")}>⚡ CRITICAL</span>}
                        </div>
                        <div style={{ fontSize:"0.75rem",color:"#9ca3af",lineHeight:1.4 }}>{n.headline}</div>
                        <div style={{ fontSize:"0.58rem",color:"#374151",marginTop:3 }}>{n.src} · {n.ago}</div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* ╔══ AI ANALYSIS ══╗ */}
          {tab==="analise" && (
            <div style={{ display:"flex",flexDirection:"column",gap:14,animation:"fade 0.3s ease" }}>
              <div style={{ display:"flex",alignItems:"center",gap:14,flexWrap:"wrap" }}>
                <div>
                  <div style={{ fontSize:"0.57rem",color:"#374151",letterSpacing:"0.14em",marginBottom:3 }}>{selStock} · {stock.sector}</div>
                  <div style={{ fontSize:"1.7rem",fontWeight:700,lineHeight:1 }}>{stock.name}</div>
                </div>
                <div style={{ marginLeft:"auto",display:"flex",gap:12,alignItems:"center",flexWrap:"wrap" }}>
                  <div style={{ textAlign:"right" }}>
                    <div style={{ fontFamily:"'IBM Plex Mono',monospace",fontSize:"1.5rem",fontWeight:700 }}>{fmtC(stock.price)}</div>
                    <div style={{ fontFamily:"'IBM Plex Mono',monospace",fontSize:"0.8rem",color:stock.chg>=0?"#00c98c":"#ef4444" }}>
                      {stock.chg>=0?"+":""}{stock.chg.toFixed(2)} ({fmtP(stock.chgPct)})
                    </div>
                  </div>
                  <RatingBadge rating={stock.rating}/>
                  <div style={{ background:`${stock.color}10`,border:`1px solid ${stock.color}25`,borderRadius:6,padding:"6px 12px",textAlign:"center" }}>
                    <div style={{ fontSize:"0.55rem",color:"#374151",marginBottom:2 }}>INTRINSIC VALUE</div>
                    <div style={{ fontFamily:"'IBM Plex Mono',monospace",color:"#00c98c",fontWeight:700 }}>{fmtC(stock.iv)}</div>
                    <div style={{ fontFamily:"'IBM Plex Mono',monospace",fontSize:"0.7rem",color:stock.upside>=0?"#00c98c":"#ef4444" }}>{fmtP(stock.upside)} upside</div>
                  </div>
                </div>
              </div>

              <div style={{ display:"grid",gridTemplateColumns:"2fr 1fr",gap:14 }}>
                <div style={css.card}>
                  <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:11 }}>
                    <div style={css.cardH}>◎ PRICE HISTORY</div>
                    <div style={{ display:"flex",gap:3 }}>
                      {["1M","3M","6M","1Y"].map(p=>(
                        <button key={p} onClick={()=>setPeriod(p)} style={{ ...css.tabBtn(period===p),padding:"2px 9px",fontSize:"0.62rem" }}>{p}</button>
                      ))}
                    </div>
                  </div>
                  <ResponsiveContainer width="100%" height={195}>
                    <AreaChart data={chartData} margin={{ top:4,right:4,left:-20,bottom:0 }}>
                      <defs>
                        <linearGradient id="ag" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor={stock.color} stopOpacity={0.18}/>
                          <stop offset="95%" stopColor={stock.color} stopOpacity={0}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.025)"/>
                      <XAxis dataKey="d" tick={false}/>
                      <YAxis tick={{ fontSize:8,fill:"#374151" }} domain={["auto","auto"]}/>
                      <Tooltip content={<ChartTip/>}/>
                      <ReferenceLine y={stock.iv} stroke="#00c98c" strokeDasharray="4 3" strokeWidth={1}
                        label={{ value:"IV",fill:"#00c98c",fontSize:8,position:"insideTopRight" }}/>
                      <Area type="monotone" dataKey="price" stroke={stock.color} strokeWidth={2} fill="url(#ag)" dot={false} activeDot={{ r:3,fill:stock.color }}/>
                    </AreaChart>
                  </ResponsiveContainer>
                  <div style={{ display:"flex",gap:14,marginTop:7,paddingTop:7,borderTop:"1px solid rgba(255,255,255,0.03)",fontSize:"0.62rem",color:"#374151" }}>
                    <span>Mkt Cap: <span style={{ color:"#6b7280" }}>{stock.mktCap}</span></span>
                    <span>Revenue: <span style={{ color:"#6b7280" }}>${stock.rev}B</span></span>
                    <span>Net Income: <span style={{ color:stock.net>0?"#6b7280":"#ef4444" }}>${stock.net}B</span></span>
                    <span>Beta: <span style={{ color:"#6b7280" }}>{stock.beta}</span></span>
                  </div>
                </div>

                <div style={{ display:"flex",flexDirection:"column",gap:10 }}>
                  <div style={css.card}>
                    <div style={css.cardH}>◈ KEY METRICS</div>
                    <div style={{ display:"flex",flexDirection:"column",gap:5 }}>
                      {[["P/E",fmt(stock.pe,"x")],["P/B",fmt(stock.pb,"x")],["Div. Yield",fmt(stock.dy,"%")],["ROE",fmt(stock.roe,"%"),stock.roe<0?"#ef4444":null],["ROIC",fmt(stock.roic,"%"),stock.roic<0?"#ef4444":null],["Net Margin",fmt(stock.margin,"%"),stock.margin<0?"#ef4444":null],["EPS",fmtC(stock.eps)],["Beta",fmt(stock.beta)]].map(([k,v,c])=>(
                        <div key={k} style={{ display:"flex",justifyContent:"space-between",alignItems:"center" }}>
                          <span style={{ fontSize:"0.68rem",color:"#4b5563" }}>{k}</span>
                          <span style={{ fontFamily:"'IBM Plex Mono',monospace",fontSize:"0.72rem",color:c||"#e2e8f0" }}>{v}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                  <div style={{ ...css.card,background:`${stock.color}07`,border:`1px solid ${stock.color}18` }}>
                    <div style={{ fontSize:"0.57rem",color:"#374151",marginBottom:5 }}>FINAI SCORE</div>
                    <ScoreBar score={stock.score}/>
                  </div>
                </div>
              </div>

              {/* Volume */}
              <div style={css.card}>
                <div style={css.cardH}>◉ RELATIVE VOLUME</div>
                <ResponsiveContainer width="100%" height={72}>
                  <BarChart data={stock.volume.slice(-60)} margin={{ top:0,right:0,left:-30,bottom:0 }} barSize={3}>
                    <YAxis tick={false}/>
                    <Bar dataKey="v" radius={[1,1,0,0]}>
                      {stock.volume.slice(-60).map((d,i)=>(
                        <rect key={i} fill={d.up?"#00c98c":"#ef4444"} fillOpacity={0.55}/>
                      ))}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              </div>

              {/* AI Deep Analysis */}
              {stockAILoading && (
                <div style={{ ...css.card,display:"flex",alignItems:"center",gap:12,padding:18 }}>
                  <Spinner/><span style={{ fontSize:"0.8rem",color:"#4b5563" }}>AI analyzing {stock.name}…</span>
                </div>
              )}
              {stockAI[selStock] && !stockAILoading && (() => {
                const ai = stockAI[selStock];
                return (
                  <div style={{ display:"flex",flexDirection:"column",gap:13,animation:"fade 0.4s ease" }}>
                    <div style={{ ...css.card,borderLeft:`3px solid ${RATING_CFG[stock.rating]?.bg||"#6b7280"}` }}>
                      <div style={css.cardH}>⬛ INVESTMENT THESIS (AI)</div>
                      <p style={{ fontSize:"0.83rem",color:"#9ca3af",lineHeight:1.72 }}>{ai.summary}</p>
                      {ai.priceTarget12M && (
                        <div style={{ marginTop:11,display:"flex",gap:12,flexWrap:"wrap" }}>
                          <div style={{ background:"rgba(0,201,140,0.06)",border:"1px solid rgba(0,201,140,0.12)",borderRadius:6,padding:"7px 13px" }}>
                            <div style={{ fontSize:"0.55rem",color:"#374151",marginBottom:3 }}>12M PRICE TARGET</div>
                            <div style={{ fontFamily:"'IBM Plex Mono',monospace",color:"#00c98c",fontWeight:700 }}>{fmtC(ai.priceTarget12M)}</div>
                          </div>
                          {ai.dcfAssumptions && (
                            <div style={{ background:"rgba(255,255,255,0.02)",border:"1px solid rgba(255,255,255,0.06)",borderRadius:6,padding:"7px 13px" }}>
                              <div style={{ fontSize:"0.55rem",color:"#374151",marginBottom:3 }}>DCF ASSUMPTIONS</div>
                              <div style={{ fontSize:"0.65rem",color:"#6b7280",fontFamily:"'IBM Plex Mono',monospace" }}>
                                g={((ai.dcfAssumptions.growthRate5Y||0)*100).toFixed(0)}% · r={((ai.dcfAssumptions.discountRate||0)*100).toFixed(0)}% · tg={((ai.dcfAssumptions.terminalGrowthRate||0)*100).toFixed(1)}%
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:13 }}>
                      <div style={{ ...css.card,borderLeft:"3px solid #00c98c" }}>
                        <div style={css.cardH}>▲ BULL CASE</div>
                        <p style={{ fontSize:"0.79rem",color:"#9ca3af",lineHeight:1.65 }}>{ai.bullCase}</p>
                      </div>
                      <div style={{ ...css.card,borderLeft:"3px solid #ef4444" }}>
                        <div style={css.cardH}>▼ BEAR CASE</div>
                        <p style={{ fontSize:"0.79rem",color:"#9ca3af",lineHeight:1.65 }}>{ai.bearCase}</p>
                      </div>
                    </div>

                    <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:13 }}>
                      {ai.catalysts && (
                        <div style={css.card}>
                          <div style={css.cardH}>◎ CATALYSTS</div>
                          {ai.catalysts.map((c,i)=>(
                            <div key={i} style={{ display:"flex",gap:7,marginBottom:7,fontSize:"0.77rem",color:"#9ca3af",lineHeight:1.4 }}>
                              <span style={{ color:"#00c98c",flexShrink:0,fontFamily:"'IBM Plex Mono',monospace" }}>0{i+1}</span>{c}
                            </div>
                          ))}
                        </div>
                      )}
                      {ai.keyRisks && (
                        <div style={css.card}>
                          <div style={css.cardH}>⚠ KEY RISKS</div>
                          {ai.keyRisks.map((r,i)=>(
                            <div key={i} style={{ display:"flex",gap:7,marginBottom:7,fontSize:"0.77rem",color:"#9ca3af",lineHeight:1.4 }}>
                              <span style={{ color:"#ef4444",flexShrink:0,fontFamily:"'IBM Plex Mono',monospace" }}>0{i+1}</span>{r}
                            </div>
                          ))}
                        </div>
                      )}
                    </div>

                    {ai.entryStrategy && (
                      <div style={{ ...css.card,background:"rgba(0,201,140,0.03)",border:"1px solid rgba(0,201,140,0.1)" }}>
                        <div style={css.cardH}>◈ ENTRY STRATEGY</div>
                        <p style={{ fontSize:"0.81rem",color:"#9ca3af",lineHeight:1.7 }}>{ai.entryStrategy}</p>
                      </div>
                    )}

                    {ai.disclaimer && (
                      <div style={{ fontSize:"0.62rem",color:"#1f2937",padding:"8px 0",borderTop:"1px solid rgba(255,255,255,0.03)",lineHeight:1.5 }}>
                        ⚠ {ai.disclaimer}
                      </div>
                    )}
                  </div>
                );
              })()}

              {/* Stock-specific news */}
              <div style={css.card}>
                <div style={css.cardH}>◉ {selStock} NEWS</div>
                {NEWS.filter(n=>n.tkr===selStock).length===0
                  ? <div style={{ fontSize:"0.77rem",color:"#374151" }}>No recent news found for {selStock}.</div>
                  : NEWS.filter(n=>n.tkr===selStock).map(n=>{
                      const sc=SENTIMENT_CFG[n.sentiment];
                      return (
                        <div key={n.id} style={{ padding:"9px 0",borderBottom:"1px solid rgba(255,255,255,0.025)" }}>
                          <div style={{ display:"flex",gap:5,marginBottom:5,flexWrap:"wrap" }}>
                            <span style={css.pill(sc.color)}>{sc.icon} {sc.label}</span>
                            <span style={css.pill(n.impact==="CRITICAL"?"#dc2626":n.impact==="HIGH"?"#ef4444":"#f59e0b")}>{n.impact}</span>
                          </div>
                          <div style={{ fontSize:"0.82rem",color:"#c9d0d8",lineHeight:1.4 }}>{n.headline}</div>
                          <div style={{ fontSize:"0.6rem",color:"#374151",marginTop:3 }}>{n.src} · {n.ago}</div>
                        </div>
                      );
                    })
                }
              </div>
            </div>
          )}

          {/* ╔══ VALUATION TOOL ══╗ */}
          {tab==="valuation" && (
            <div style={{ display:"flex",flexDirection:"column",gap:14,maxWidth:780,animation:"fade 0.3s ease" }}>
              <div>
                <div style={{ fontSize:"1.3rem",fontWeight:700,marginBottom:5 }}>DCF Valuation Engine</div>
                <div style={{ fontSize:"0.82rem",color:"#4b5563" }}>Enter any US or international ticker. AI calculates intrinsic value using a simplified DCF model.</div>
              </div>
              <div style={{ display:"flex",gap:9 }}>
                <input style={{ ...css.inp,flex:1 }} placeholder="AAPL, MSFT, TSLA, NVDA, Google, Amazon…"
                  value={valTicker} onChange={e=>setValTicker(e.target.value)} onKeyDown={e=>e.key==="Enter"&&runValuation()}/>
                <button onClick={runValuation} style={css.btnP} disabled={valLoading}>
                  {valLoading ? <span style={{ display:"flex",alignItems:"center",gap:7 }}><Spinner/>Analyzing…</span> : "Run DCF Analysis →"}
                </button>
              </div>
              {valError && <div style={{ color:"#ef4444",fontSize:"0.8rem" }}>⚠ {valError}</div>}

              {/* Quick picks */}
              <div style={{ display:"flex",gap:7,flexWrap:"wrap" }}>
                {["AAPL","NVDA","MSFT","GOOGL","AMZN","META","TSLA","BRKB","JPM","WMT"].map(t=>(
                  <button key={t} onClick={()=>setValTicker(t)}
                    style={{ ...css.pill(STOCKS[t]?.color||"#4b5563"),cursor:"pointer",border:"1px solid rgba(255,255,255,0.05)",padding:"4px 11px",fontSize:"0.67rem" }}>{t}</button>
                ))}
              </div>

              {valLoading && (
                <div style={{ ...css.card,display:"flex",alignItems:"center",gap:14,padding:20 }}>
                  <Spinner/>
                  <div>
                    <div style={{ fontSize:"0.84rem",fontWeight:600 }}>Running DCF model…</div>
                    <div style={{ fontSize:"0.7rem",color:"#4b5563",marginTop:2 }}>Projecting cash flows · Discounting at WACC · Estimating intrinsic value</div>
                  </div>
                </div>
              )}

              {valResult && !valLoading && (() => {
                const v=valResult;
                const up=v.upsidePct;
                const rc=RATING_CFG[v.rating]||{ bg:"#6b7280",fg:"#fff" };
                return (
                  <div style={{ display:"flex",flexDirection:"column",gap:13,animation:"fade 0.4s ease" }}>
                    {/* Header card */}
                    <div style={{ ...css.card,borderLeft:`3px solid ${rc.bg}` }}>
                      <div style={{ display:"flex",justifyContent:"space-between",alignItems:"flex-start",flexWrap:"wrap",gap:12 }}>
                        <div>
                          <div style={{ fontSize:"0.58rem",color:"#374151",marginBottom:3 }}>{v.ticker} · {v.sector}</div>
                          <div style={{ fontSize:"1.4rem",fontWeight:700 }}>{v.company}</div>
                        </div>
                        <RatingBadge rating={v.rating}/>
                      </div>
                      <div style={{ display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:12,marginTop:16 }}>
                        {[["Current Price",fmtC(v.currentPrice),"#e2e8f0"],["Intrinsic Value",fmtC(v.intrinsicValue),"#00c98c"],["Upside / Downside",fmtP(up),up>=0?"#00c98c":"#ef4444"],["FinAI Score",`${v.score}/100`,scoreCol(v.score||50)]].map(([l,val,c])=>(
                          <div key={l} style={{ background:"rgba(255,255,255,0.02)",border:"1px solid rgba(255,255,255,0.05)",borderRadius:7,padding:"11px 14px" }}>
                            <div style={{ fontSize:"0.57rem",color:"#374151",marginBottom:5 }}>{l}</div>
                            <div style={{ fontFamily:"'IBM Plex Mono',monospace",fontSize:"1.1rem",fontWeight:700,color:c }}>{val}</div>
                          </div>
                        ))}
                      </div>
                    </div>

                    {/* DCF Assumptions */}
                    {v.dcfAssumptions && (
                      <div style={css.card}>
                        <div style={css.cardH}>⬛ DCF MODEL ASSUMPTIONS</div>
                        <div style={{ display:"grid",gridTemplateColumns:"repeat(5,1fr)",gap:10 }}>
                          {[["EPS",fmtC(v.dcfAssumptions.eps)],["Growth (5Y)",`${((v.dcfAssumptions.growthRate5Y||0)*100).toFixed(0)}%`],["Terminal Growth",`${((v.dcfAssumptions.terminalGrowthRate||0)*100).toFixed(1)}%`],["Discount Rate (WACC)",`${((v.dcfAssumptions.discountRate||0)*100).toFixed(0)}%`],["Years Projected",`${v.dcfAssumptions.yearsProjected||10}`]].map(([l,val])=>(
                            <div key={l} style={{ background:"rgba(255,255,255,0.02)",border:"1px solid rgba(255,255,255,0.04)",borderRadius:6,padding:"10px 12px",textAlign:"center" }}>
                              <div style={{ fontFamily:"'IBM Plex Mono',monospace",fontSize:"0.95rem",fontWeight:700,color:"#e2e8f0" }}>{val}</div>
                              <div style={{ fontSize:"0.58rem",color:"#374151",marginTop:4 }}>{l}</div>
                            </div>
                          ))}
                        </div>
                        <div style={{ marginTop:10,fontSize:"0.64rem",color:"#374151",lineHeight:1.5 }}>
                          📌 DCF projects {v.dcfAssumptions.yearsProjected||10} years of free cash flows discounted at {((v.dcfAssumptions.discountRate||0)*100).toFixed(0)}% WACC, plus terminal value at {((v.dcfAssumptions.terminalGrowthRate||0)*100).toFixed(1)}% perpetual growth.
                        </div>
                      </div>
                    )}

                    {/* Key Metrics */}
                    {v.keyMetrics && (
                      <div style={css.card}>
                        <div style={css.cardH}>◈ KEY FINANCIAL METRICS</div>
                        <div style={{ display:"grid",gridTemplateColumns:"repeat(6,1fr)",gap:10 }}>
                          {[["P/E",fmt(v.keyMetrics.pe,"x")],["P/B",fmt(v.keyMetrics.pb,"x")],["Div. Yield",fmt(v.keyMetrics.dy,"%")],["ROE",fmt(v.keyMetrics.roe,"%")],["ROIC",fmt(v.keyMetrics.roic,"%")],["Net Margin",fmt(v.keyMetrics.margin,"%")]].map(([l,val])=>(
                            <div key={l} style={{ background:"rgba(255,255,255,0.02)",borderRadius:6,padding:"9px 11px",textAlign:"center" }}>
                              <div style={{ fontFamily:"'IBM Plex Mono',monospace",fontSize:"0.9rem",fontWeight:600,color:"#e2e8f0" }}>{val}</div>
                              <div style={{ fontSize:"0.57rem",color:"#374151",marginTop:3 }}>{l}</div>
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:13 }}>
                      <div style={{ ...css.card,borderLeft:"3px solid #00c98c" }}>
                        <div style={css.cardH}>▲ BULL CASE</div>
                        <p style={{ fontSize:"0.8rem",color:"#9ca3af",lineHeight:1.65 }}>{v.bullCase}</p>
                      </div>
                      <div style={{ ...css.card,borderLeft:"3px solid #ef4444" }}>
                        <div style={css.cardH}>▼ BEAR CASE</div>
                        <p style={{ fontSize:"0.8rem",color:"#9ca3af",lineHeight:1.65 }}>{v.bearCase}</p>
                      </div>
                    </div>

                    {v.keyRisks && (
                      <div style={css.card}>
                        <div style={css.cardH}>⚠ KEY RISKS</div>
                        <div style={{ display:"flex",flexDirection:"column",gap:6 }}>
                          {v.keyRisks.map((r,i)=>(
                            <div key={i} style={{ display:"flex",gap:8,fontSize:"0.79rem",color:"#9ca3af" }}>
                              <span style={{ color:"#ef4444",flexShrink:0,fontFamily:"'IBM Plex Mono',monospace" }}>0{i+1}</span>{r}
                            </div>
                          ))}
                        </div>
                      </div>
                    )}

                    {v.entryStrategy && (
                      <div style={{ ...css.card,background:"rgba(0,201,140,0.03)",border:"1px solid rgba(0,201,140,0.1)" }}>
                        <div style={css.cardH}>◈ POSITION STRATEGY</div>
                        <p style={{ fontSize:"0.81rem",color:"#9ca3af",lineHeight:1.7 }}>{v.entryStrategy}</p>
                      </div>
                    )}

                    <div style={{ ...css.card,background:"rgba(245,158,11,0.04)",border:"1px solid rgba(245,158,11,0.1)",fontSize:"0.67rem",color:"#374151",lineHeight:1.55 }}>
                      ⚠ {v.disclaimer||"This analysis is generated by AI for educational research purposes only. It does not constitute financial advice. Intrinsic value estimates are simplified models and should not be the sole basis for investment decisions. Always consult a qualified financial advisor."}
                    </div>
                  </div>
                );
              })()}
            </div>
          )}

          {/* ╔══ COMPARE ══╗ */}
          {tab==="comparar" && (
            <div style={{ display:"flex",flexDirection:"column",gap:14,animation:"fade 0.3s ease" }}>
              <div style={css.card}>
                <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:13 }}>
                  <div style={css.cardH}>◈ PERFORMANCE COMPARISON (base 100)</div>
                  <div style={{ display:"flex",gap:5,flexWrap:"wrap" }}>
                    {Object.keys(STOCKS).map(tkr=>(
                      <button key={tkr} onClick={()=>setCompareList(p=>p.includes(tkr)?p.filter(t=>t!==tkr):[...p,tkr])}
                        style={{ ...css.pill(compareList.includes(tkr)?STOCKS[tkr].color:"#374151"),cursor:"pointer",border:"none",padding:"3px 9px" }}>{tkr}</button>
                    ))}
                  </div>
                </div>
                <ResponsiveContainer width="100%" height={280}>
                  <LineChart data={compareData} margin={{ top:4,right:4,left:-15,bottom:0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.025)"/>
                    <XAxis dataKey="i" tick={false}/>
                    <YAxis tick={{ fontSize:8,fill:"#374151" }} tickFormatter={v=>`${v>0?"+":""}${v.toFixed(0)}%`}/>
                    <Tooltip formatter={v=>[`${v>0?"+":""}${v.toFixed(2)}%`]} contentStyle={{ background:"#0a0a14",border:"1px solid rgba(255,255,255,0.08)",borderRadius:7,fontSize:"0.72rem" }}/>
                    <ReferenceLine y={0} stroke="rgba(255,255,255,0.08)"/>
                    {compareList.map(tkr=>(
                      <Line key={tkr} type="monotone" dataKey={tkr} stroke={STOCKS[tkr]?.color} strokeWidth={2} dot={false}/>
                    ))}
                  </LineChart>
                </ResponsiveContainer>
                <div style={{ display:"flex",gap:14,flexWrap:"wrap",marginTop:9 }}>
                  {compareList.map(tkr=>{
                    const s=STOCKS[tkr]; const h=s.history;
                    const ret=((h[h.length-1].price/h[0].price-1)*100).toFixed(1);
                    return (
                      <div key={tkr} style={{ display:"flex",alignItems:"center",gap:5 }}>
                        <div style={{ width:10,height:3,background:s.color,borderRadius:2 }}/>
                        <span style={{ fontFamily:"'IBM Plex Mono',monospace",fontSize:"0.67rem",color:s.color }}>{tkr}</span>
                        <span style={{ fontFamily:"'IBM Plex Mono',monospace",fontSize:"0.67rem",color:ret>=0?"#00c98c":"#ef4444" }}>{ret>=0?"+":""}{ret}%</span>
                      </div>
                    );
                  })}
                </div>
              </div>

              <div style={css.card}>
                <div style={css.cardH}>⬛ MULTIPLES COMPARISON</div>
                <div style={{ overflowX:"auto" }}>
                  <table style={{ width:"100%",borderCollapse:"collapse",fontSize:"0.75rem" }}>
                    <thead>
                      <tr style={{ borderBottom:"1px solid rgba(255,255,255,0.04)" }}>
                        <th style={{ padding:"5px 11px",textAlign:"left",color:"#374151",fontSize:"0.58rem",fontWeight:600 }}>METRIC</th>
                        {compareList.map(tkr=>(
                          <th key={tkr} style={{ padding:"5px 11px",textAlign:"center",fontFamily:"'IBM Plex Mono',monospace",color:STOCKS[tkr]?.color,fontSize:"0.7rem" }}>{tkr}</th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {[["Score","score",""],["P/E","pe","x"],["DY%","dy","%"],["ROE%","roe","%"],["ROIC%","roic","%"],["Margin%","margin","%"],["Upside","upside","%"],["Beta","beta",""]].map(([lb,key,sf])=>(
                        <tr key={key} style={{ borderBottom:"1px solid rgba(255,255,255,0.02)" }}>
                          <td style={{ padding:"6px 11px",color:"#4b5563",fontSize:"0.69rem" }}>{lb}</td>
                          {compareList.map(tkr=>{
                            const v=STOCKS[tkr]?.[key];
                            const isGood=key==="score"?v>=70:key==="upside"?v>=0:key==="pe"?v!=null&&v<20:key==="beta"?v<1.2:v!=null&&v>0;
                            return (
                              <td key={tkr} style={{ padding:"6px 11px",textAlign:"center",fontFamily:"'IBM Plex Mono',monospace",fontSize:"0.72rem",
                                color:v==null?"#1f2937":isGood?"#00c98c":"#ef4444" }}>
                                {v!=null?`${key==="upside"&&v>0?"+":""}${typeof v==="number"?v.toFixed(1):v}${sf}`:"—"}
                              </td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}

          {/* ╔══ AI CHAT ══╗ */}
          {tab==="chat" && (
            <div style={{ display:"flex",flexDirection:"column",gap:12,animation:"fade 0.3s ease",height:"calc(100vh - 120px)" }}>
              <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center" }}>
                <div>
                  <div style={{ fontSize:"1.1rem",fontWeight:700 }}>AI Financial Research Chat</div>
                  <div style={{ fontSize:"0.76rem",color:"#4b5563",marginTop:2 }}>Ask anything about stocks, markets, valuation, or investing concepts.</div>
                </div>
                <div style={{ fontSize:"0.65rem",color:"#374151",fontFamily:"'IBM Plex Mono',monospace" }}>
                  {plan==="free"?`${Math.max(0,PLANS.free.aiQueries-chatCount)} queries left`:"Unlimited"}
                </div>
              </div>

              <div ref={chatRef} style={{ flex:1,overflow:"auto",display:"flex",flexDirection:"column",gap:12,paddingRight:4,minHeight:0 }}>
                {chatMsgs.map((msg,i)=>(
                  <div key={i} style={{ display:"flex",flexDirection:"column",gap:4,animation:"fade 0.25s ease",alignItems:msg.role==="user"?"flex-end":"flex-start" }}>
                    {msg.role==="user"
                      ? <div style={{ background:"rgba(0,201,140,0.1)",border:"1px solid rgba(0,201,140,0.18)",borderRadius:"10px 10px 2px 10px",padding:"10px 14px",maxWidth:"70%",fontSize:"0.83rem",color:"#e2e8f0",lineHeight:1.5 }}>{msg.text}</div>
                      : msg.data && (
                          <div style={{ ...css.card,maxWidth:"86%",borderLeft:"3px solid #00c98c" }}>
                            <p style={{ fontSize:"0.83rem",color:"#c9d0d8",lineHeight:1.7,marginBottom:10 }}>{msg.data.summary}</p>
                            {(msg.data.bullCase||msg.data.bearCase) && (
                              <div style={{ display:"grid",gridTemplateColumns:"1fr 1fr",gap:10,marginBottom:10 }}>
                                {msg.data.bullCase && <div style={{ background:"rgba(0,201,140,0.05)",borderRadius:6,padding:"8px 11px" }}><div style={{ fontSize:"0.58rem",color:"#00c98c",marginBottom:4 }}>▲ BULL CASE</div><p style={{ fontSize:"0.75rem",color:"#6b7280",lineHeight:1.5 }}>{msg.data.bullCase}</p></div>}
                                {msg.data.bearCase && <div style={{ background:"rgba(239,68,68,0.04)",borderRadius:6,padding:"8px 11px" }}><div style={{ fontSize:"0.58rem",color:"#ef4444",marginBottom:4 }}>▼ BEAR CASE</div><p style={{ fontSize:"0.75rem",color:"#6b7280",lineHeight:1.5 }}>{msg.data.bearCase}</p></div>}
                              </div>
                            )}
                            {msg.data.keyPoints?.length>0 && (
                              <div style={{ marginBottom:8 }}>
                                {msg.data.keyPoints.map((kp,j)=>(
                                  <div key={j} style={{ fontSize:"0.77rem",color:"#6b7280",marginBottom:4,display:"flex",gap:7 }}>
                                    <span style={{ color:"#00c98c",flexShrink:0,fontFamily:"'IBM Plex Mono',monospace" }}>→</span>{kp}
                                  </div>
                                ))}
                              </div>
                            )}
                            {msg.data.relatedTickers?.length>0 && (
                              <div style={{ display:"flex",gap:5,flexWrap:"wrap" }}>
                                {msg.data.relatedTickers.map(tkr=>(
                                  <button key={tkr} onClick={()=>{ setSelStock(STOCKS[tkr]?tkr:selStock); setTab(STOCKS[tkr]?"analise":"valuation"); if(!STOCKS[tkr])setValTicker(tkr); }}
                                    style={{ ...css.pill(STOCKS[tkr]?.color||"#4b5563"),cursor:"pointer",border:"none",padding:"3px 8px" }}>{tkr}</button>
                                ))}
                              </div>
                            )}
                            {msg.data.disclaimer && <div style={{ marginTop:8,fontSize:"0.6rem",color:"#1f2937",borderTop:"1px solid rgba(255,255,255,0.03)",paddingTop:6 }}>⚠ {msg.data.disclaimer}</div>}
                          </div>
                        )
                    }
                  </div>
                ))}
                {chatLoading && (
                  <div style={{ display:"flex",alignItems:"center",gap:9,padding:4 }}><Spinner/><span style={{ fontSize:"0.77rem",color:"#4b5563" }}>Analyzing…</span></div>
                )}
              </div>

              <div style={{ display:"flex",gap:9,flexShrink:0 }}>
                <input style={{ ...css.inp,flex:1 }} placeholder="Ask about any stock, market concept, valuation, or macro trend…"
                  value={chatInput} onChange={e=>setChatInput(e.target.value)} onKeyDown={e=>e.key==="Enter"&&sendChat()}/>
                <button onClick={sendChat} style={css.btnP} disabled={chatLoading}>Send →</button>
              </div>
              <div style={{ display:"flex",gap:6,flexWrap:"wrap",flexShrink:0 }}>
                {["Why is NVDA valued so high?","Explain DCF valuation","Is the S&P 500 overvalued?","What does rising interest rates mean for stocks?","Compare MSFT vs GOOGL"].map(q=>(
                  <button key={q} onClick={()=>setChatInput(q)} style={{ fontSize:"0.65rem",color:"#4b5563",background:"rgba(255,255,255,0.02)",border:"1px solid rgba(255,255,255,0.05)",borderRadius:5,padding:"4px 10px",cursor:"pointer" }}>{q}</button>
                ))}
              </div>
            </div>
          )}

          {/* ╔══ NEWS ══╗ */}
          {tab==="noticias" && (
            <div style={{ display:"flex",flexDirection:"column",gap:12,animation:"fade 0.3s ease" }}>
              <div style={{ display:"flex",gap:6,flexWrap:"wrap",alignItems:"center" }}>
                <button style={css.tabBtn(newsFilter==="all")} onClick={()=>setNewsFilter("all")}>All</button>
                {Object.keys(STOCKS).map(tkr=>(
                  <button key={tkr} style={{ ...css.tabBtn(newsFilter===tkr),color:newsFilter===tkr?STOCKS[tkr].color:"#4b5563" }} onClick={()=>setNewsFilter(tkr)}>{tkr}</button>
                ))}
              </div>
              <div style={{ display:"flex",flexDirection:"column",gap:9 }}>
                {filteredNews.map(n=>{
                  const sc=SENTIMENT_CFG[n.sentiment]; const s=STOCKS[n.tkr];
                  return (
                    <div key={n.id} style={{ ...css.card,borderLeft:`3px solid ${sc.color}`,cursor:"pointer",transition:"background 0.12s" }}
                      onClick={()=>{ setSelStock(n.tkr); setTab("analise"); }}
                      onMouseEnter={e=>e.currentTarget.style.background="#0f0f1e"}
                      onMouseLeave={e=>e.currentTarget.style.background="#0c0c18"}>
                      <div style={{ display:"flex",gap:6,marginBottom:7,flexWrap:"wrap",alignItems:"center" }}>
                        <span style={css.pill(s?.color||"#6b7280")}>{n.tkr}</span>
                        <span style={css.pill(sc.color)}>{sc.icon} {sc.label}</span>
                        <span style={css.pill(n.impact==="CRITICAL"?"#dc2626":n.impact==="HIGH"?"#ef4444":"#f59e0b")}>{n.impact==="CRITICAL"?"⚡ ":""}{n.impact}</span>
                        <span style={{ marginLeft:"auto",fontSize:"0.58rem",color:"#374151" }}>{n.src} · {n.ago}</span>
                      </div>
                      <div style={{ fontSize:"0.88rem",color:"#c9d0d8",lineHeight:1.4,fontWeight:500,marginBottom:8 }}>{n.headline}</div>
                      <div style={{ display:"flex",gap:12,alignItems:"center" }}>
                        {s&&<><span style={{ fontSize:"0.62rem",color:"#374151" }}>Price:</span><span style={{ fontFamily:"'IBM Plex Mono',monospace",fontSize:"0.69rem",color:"#6b7280" }}>{fmtC(s.price)}</span></>}
                        {s&&<><span style={{ fontSize:"0.62rem",color:"#374151" }}>Rating:</span><RatingBadge rating={s.rating} sm/></>}
                        <span style={{ fontSize:"0.62rem",color:"#00c98c",marginLeft:"auto" }}>View full analysis →</span>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ╔══ LEARN ══╗ */}
          {tab==="learn" && (
            <div style={{ display:"flex",flexDirection:"column",gap:13,animation:"fade 0.3s ease" }}>
              {learnCard ? (
                <div style={{ animation:"fade 0.25s ease" }}>
                  <button onClick={()=>setLearnCard(null)} style={{ background:"transparent",border:"1px solid rgba(255,255,255,0.07)",color:"#6b7280",padding:"6px 13px",borderRadius:6,cursor:"pointer",fontSize:"0.78rem",marginBottom:14 }}>← Back to library</button>
                  <div style={css.card}>
                    <div style={{ display:"flex",alignItems:"center",gap:10,marginBottom:16 }}>
                      <span style={{ fontSize:"2rem" }}>{learnCard.emoji}</span>
                      <div>
                        <div style={{ fontSize:"0.6rem",color:"#374151",letterSpacing:"0.1em",marginBottom:3 }}>{learnCard.level.toUpperCase()}</div>
                        <div style={{ fontSize:"1.2rem",fontWeight:700 }}>{learnCard.title}</div>
                      </div>
                    </div>
                    <p style={{ fontSize:"0.88rem",color:"#9ca3af",lineHeight:1.75,marginBottom:18 }}>{learnCard.body}</p>
                    <div style={{ borderTop:"1px solid rgba(255,255,255,0.05)",paddingTop:14 }}>
                      <div style={{ fontSize:"0.62rem",color:"#374151",letterSpacing:"0.1em",marginBottom:10 }}>KEY TAKEAWAYS</div>
                      {learnCard.keyPoints.map((kp,i)=>(
                        <div key={i} style={{ display:"flex",gap:9,marginBottom:9,fontSize:"0.82rem",color:"#9ca3af",lineHeight:1.5 }}>
                          <span style={{ color:"#00c98c",fontFamily:"'IBM Plex Mono',monospace",flexShrink:0 }}>0{i+1}</span>{kp}
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <>
                  <div style={{ display:"flex",justifyContent:"space-between",alignItems:"center" }}>
                    <div>
                      <div style={{ fontSize:"1.2rem",fontWeight:700 }}>Investing Education</div>
                      <div style={{ fontSize:"0.78rem",color:"#4b5563",marginTop:3 }}>Learn the fundamentals of financial analysis and valuation.</div>
                    </div>
                    <div style={{ display:"flex",gap:5 }}>
                      {["All","Beginner","Intermediate","Advanced"].map(l=>(
                        <button key={l} style={css.tabBtn(learnLevel===l)} onClick={()=>setLearnLevel(l)}>{l}</button>
                      ))}
                    </div>
                  </div>
                  <div style={{ display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:12 }}>
                    {LEARN_CARDS.filter(c=>learnLevel==="All"||c.level===learnLevel).map(c=>{
                      const lc={ "Beginner":"#22c55e","Intermediate":"#f59e0b","Advanced":"#ef4444" }[c.level]||"#6b7280";
                      return (
                        <div key={c.id} onClick={()=>setLearnCard(c)}
                          style={{ ...css.card,cursor:"pointer",transition:"all 0.18s",borderTop:`3px solid ${lc}` }}
                          onMouseEnter={e=>{ e.currentTarget.style.background="#0f0f1e"; e.currentTarget.style.borderColor=lc; }}
                          onMouseLeave={e=>{ e.currentTarget.style.background="#0c0c18"; }}>
                          <div style={{ fontSize:"1.6rem",marginBottom:10 }}>{c.emoji}</div>
                          <div style={{ display:"inline-block",background:`${lc}14`,color:lc,fontSize:"0.58rem",fontWeight:700,padding:"2px 7px",borderRadius:3,letterSpacing:"0.1em",marginBottom:8 }}>{c.level.toUpperCase()}</div>
                          <div style={{ fontSize:"0.9rem",fontWeight:600,marginBottom:8,lineHeight:1.3 }}>{c.title}</div>
                          <div style={{ fontSize:"0.75rem",color:"#4b5563",lineHeight:1.5 }}>{c.body.slice(0,100)}…</div>
                          <div style={{ marginTop:12,fontSize:"0.68rem",color:"#00c98c" }}>Read more →</div>
                        </div>
                      );
                    })}
                  </div>
                  {/* How it works section */}
                  <div style={css.card}>
                    <div style={css.cardH}>◎ HOW FINAI PRO WORKS</div>
                    <div style={{ display:"grid",gridTemplateColumns:"repeat(4,1fr)",gap:12 }}>
                      {[["1","Enter a ticker","Type any US stock ticker or company name in the Valuation tab"],["2","AI runs DCF","Our model projects 10 years of cash flows and discounts at WACC"],["3","Get the analysis","See intrinsic value, upside %, Bull/Bear case, and entry strategy"],["4","Stay informed","News tab tracks market events and their impact in real-time"]].map(([n,t,d])=>(
                        <div key={n} style={{ background:"rgba(0,201,140,0.04)",border:"1px solid rgba(0,201,140,0.08)",borderRadius:7,padding:14 }}>
                          <div style={{ fontFamily:"'IBM Plex Mono',monospace",fontSize:"1.4rem",fontWeight:700,color:"#00c98c",marginBottom:6 }}>{n}</div>
                          <div style={{ fontSize:"0.82rem",fontWeight:600,marginBottom:5 }}>{t}</div>
                          <div style={{ fontSize:"0.73rem",color:"#4b5563",lineHeight:1.5 }}>{d}</div>
                        </div>
                      ))}
                    </div>
                  </div>
                </>
              )}
            </div>
          )}

          {/* DISCLAIMER */}
          <div style={{ fontSize:"0.6rem",color:"#1f2937",textAlign:"center",paddingTop:2,paddingBottom:6,lineHeight:1.5 }}>
            ⚠ FinAI Pro is an AI-powered financial research and education tool. All analysis is generated by AI for educational purposes only and does not constitute financial advice, investment recommendations, or solicitation to buy or sell any security. Past performance does not indicate future results. Always consult a qualified financial advisor before making investment decisions.
          </div>
        </div>
      </div>
    </div>
  );
}
