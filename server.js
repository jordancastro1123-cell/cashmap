require('dotenv').config();
const express = require('express');
const session = require('express-session');
const pgSession = require('connect-pg-simple')(session);
const pool = require('./db');
const bcrypt = require('bcryptjs');

const app = express();
const PORT = process.env.PORT || 3000;

app.use(express.json());
app.use(express.urlencoded({ extended: true }));
app.use(express.static('public'));

app.use(session({
  store: new pgSession({ pool, tableName: 'session' }),
  secret: process.env.SESSION_SECRET || 'cashmap-secret-key-change-this',
  resave: false,
  saveUninitialized: false,
  cookie: { maxAge: 7 * 24 * 60 * 60 * 1000, secure: false }
}));

app.use('/', require('./routes/auth'));
app.use('/api', require('./routes/api'));
app.use('/api/admin', require('./routes/admin'));

app.get('/dashboard', require('./middleware/auth').requireAuth, (req, res) => {
  res.send(dashboardHTML(req.session.email, req.session.role));
});

app.get('/admin', require('./middleware/auth').requireAdmin, (req, res) => {
  res.send(adminHTML());
});

app.get('/', (req, res) => res.redirect('/dashboard'));

async function initDB() {
  const fs = require('fs');
  const schema = fs.readFileSync('./db/schema.sql', 'utf8');
  await pool.query(schema);
  const adminEmail = process.env.ADMIN_EMAIL || 'jordan@conversionempire.com';
  const calebEmail = process.env.CALEB_EMAIL || 'caleb@conversionempire.com';
  const hash = await bcrypt.hash(process.env.DEFAULT_PASSWORD || 'CASHMAP123', 10);
  await pool.query(`INSERT INTO users (email, password_hash, role) VALUES ($1, $2, 'admin') ON CONFLICT (email) DO UPDATE SET password_hash = $2`, [adminEmail, hash]);
  await pool.query(`INSERT INTO users (email, password_hash, role) VALUES ($1, $2, 'admin') ON CONFLICT (email) DO NOTHING`, [calebEmail, hash]);
  console.log('DB ready');
}

function dashboardHTML(email, role) {
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Cash Map</title>
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
:root{--gold:#c9a84c;--gold-dim:#8a6f2e;--gold-glow:rgba(201,168,76,0.12);--bg:#080808;--bg2:#0f0f0f;--bg3:#141414;--bg4:#1a1a1a;--border:#1e1e1e;--border2:#2a2a2a;--text:#f0f0f0;--text2:#888;--text3:#444;--green:#3ecf8e;--red:#f87171;--font:'Inter',system-ui,sans-serif}
*{box-sizing:border-box;margin:0;padding:0}
html{background:var(--bg);color:var(--text);font-family:var(--font);font-size:14px;-webkit-font-smoothing:antialiased}
body{min-height:100vh}
/* Scrollbar */
::-webkit-scrollbar{width:4px;height:4px}
::-webkit-scrollbar-track{background:transparent}
::-webkit-scrollbar-thumb{background:var(--border2);border-radius:99px}
/* Header */
.hdr{position:sticky;top:0;z-index:50;height:52px;background:rgba(8,8,8,0.92);backdrop-filter:blur(12px);border-bottom:1px solid var(--border);display:flex;align-items:center;padding:0 28px;gap:16px}
.hdr-logo{font-size:15px;font-weight:700;color:var(--gold);letter-spacing:-0.3px;margin-right:auto}
.hdr-email{font-size:12px;color:var(--text3)}
.hdr-link{font-size:12px;color:var(--text3);text-decoration:none;padding:4px 10px;border-radius:6px;border:1px solid var(--border)}
.hdr-link:hover{border-color:var(--border2);color:var(--text2)}
.hdr-btn{font-size:12px;color:var(--text2);background:transparent;border:1px solid var(--border);border-radius:6px;padding:5px 12px;cursor:pointer;font-family:var(--font)}
.hdr-btn:hover{border-color:var(--border2);color:var(--text)}
/* Layout */
.wrap{max-width:1320px;margin:0 auto;padding:24px 24px 80px}
/* Summary */
.sumbar{background:var(--bg3);border:1px solid var(--border);border-radius:14px;padding:20px 24px;margin-bottom:20px}
.sumbar-label{font-size:10px;font-weight:600;color:var(--text3);text-transform:uppercase;letter-spacing:.07em;margin-bottom:14px}
.sumgrid{display:grid;grid-template-columns:repeat(6,1fr);gap:1px;background:var(--border)}
.sumtile{background:var(--bg3);padding:12px 16px;text-align:center}
.sumtile:first-child{border-radius:8px 0 0 8px}
.sumtile:last-child{border-radius:0 8px 8px 0}
.sumtile-label{font-size:10px;color:var(--text3);text-transform:uppercase;letter-spacing:.05em;margin-bottom:6px}
.sumtile-val{font-size:20px;font-weight:700;color:var(--text);letter-spacing:-.5px}
.sumtile-val.g{color:var(--gold)}
.sumtile-val.gr{color:var(--green)}
.sumtile-val.re{color:var(--red)}
/* Controls */
.ctrls{display:flex;align-items:center;gap:6px;margin-bottom:20px;flex-wrap:wrap}
.ctrls-label{font-size:10px;font-weight:600;color:var(--text3);text-transform:uppercase;letter-spacing:.06em}
.rbtn{font-size:12px;color:var(--text3);background:transparent;border:1px solid var(--border);border-radius:6px;padding:5px 12px;cursor:pointer;font-family:var(--font);transition:none}
.rbtn:hover{border-color:var(--border2);color:var(--text2)}
.rbtn.on{border-color:var(--gold-dim);color:var(--gold);background:var(--gold-glow)}
.sep{width:1px;height:16px;background:var(--border);margin:0 4px}
.date-inp{background:var(--bg3);border:1px solid var(--border);border-radius:6px;padding:5px 10px;font-size:12px;color:var(--text);font-family:var(--font);outline:none}
.date-inp:hover,.date-inp:focus{border-color:var(--gold-dim)}
/* Charts */
.charts-wrap{background:var(--bg3);border:1px solid var(--border);border-radius:14px;padding:20px 24px;margin-bottom:20px}
.charts-hdr{display:flex;align-items:center;justify-content:space-between;margin-bottom:18px;flex-wrap:wrap;gap:10px}
.charts-title{font-size:12px;font-weight:600;color:var(--text2);text-transform:uppercase;letter-spacing:.06em}
.chart-ctrls{display:flex;align-items:center;gap:5px;flex-wrap:wrap}
.ctoggle{font-size:11px;font-weight:500;padding:4px 10px;border-radius:5px;border:1px solid var(--border);background:transparent;color:var(--text3);cursor:pointer;font-family:var(--font)}
.ctoggle:hover{border-color:var(--border2);color:var(--text2)}
.ctoggle.on{background:var(--gold-glow);border-color:var(--gold-dim);color:var(--gold)}
.ctoggle.on-gr{background:rgba(62,207,142,.1);border-color:rgba(62,207,142,.4);color:var(--green)}
.ctoggle.on-re{background:rgba(248,113,113,.1);border-color:rgba(248,113,113,.4);color:var(--red)}
.charts-grid{display:grid;gap:12px}
.chart-card{background:var(--bg2);border:1px solid var(--border);border-radius:10px;padding:16px 18px}
.chart-card-lbl{font-size:10px;font-weight:600;color:var(--text3);text-transform:uppercase;letter-spacing:.06em;margin-bottom:12px}
.chart-wrap{position:relative;height:180px}
/* Clients section */
.clients-hdr{display:flex;align-items:center;justify-content:space-between;margin-bottom:14px}
.clients-hdr-title{font-size:13px;font-weight:600;color:var(--text2);text-transform:uppercase;letter-spacing:.05em}
.btn-add{background:var(--gold);color:#000;border:none;border-radius:8px;padding:8px 18px;font-size:13px;font-weight:700;cursor:pointer;font-family:var(--font)}
.btn-add:hover{background:#b8962e}
/* Client card */
.ccard{background:var(--bg3);border:1px solid var(--border);border-radius:14px;margin-bottom:16px;position:relative;overflow:hidden}
.ccard:hover{border-color:var(--border2)}
.ccard:hover .cdel{opacity:1}
.cdel{position:absolute;top:14px;right:14px;opacity:0;background:rgba(248,113,113,.08);border:1px solid rgba(248,113,113,.3);color:var(--red);border-radius:6px;padding:4px 10px;font-size:11px;font-weight:600;cursor:pointer;font-family:var(--font)}
.cdel:hover{background:rgba(248,113,113,.15)}
.ccard-hdr{padding:16px 20px;border-bottom:1px solid var(--border);display:flex;align-items:center;gap:12px}
.cname{background:transparent;border:none;font-size:16px;font-weight:700;color:var(--text);font-family:var(--font);outline:none;flex:1;min-width:0}
.cname:hover,.cname:focus{background:var(--bg4);border-radius:5px;padding:2px 8px;margin:-2px -8px}
.cniche{background:transparent;border:none;font-size:12px;color:var(--text3);font-family:var(--font);outline:none;width:100px}
.cniche:hover,.cniche:focus{background:var(--bg4);border-radius:5px;padding:2px 8px;margin:-2px -8px;color:var(--text2)}
.crate-badge{font-size:13px;font-weight:700;color:var(--gold);margin-left:auto;padding-right:42px}
.cbody{display:grid;grid-template-columns:44% 56%}
.cleft{padding:16px 20px;border-right:1px solid var(--border)}
.cright{padding:16px 20px}
/* Field */
.fgrp{margin-bottom:14px}
.flabel{font-size:10px;font-weight:600;color:var(--text3);text-transform:uppercase;letter-spacing:.06em;margin-bottom:5px}
.fwrap{display:flex;align-items:center;background:var(--bg2);border:1px solid var(--border);border-radius:8px;padding:7px 11px}
.fwrap:hover,.fwrap:focus-within{border-color:var(--gold-dim)}
.fpfx{font-size:13px;color:var(--text3);margin-right:3px}
.finp{background:transparent;border:none;font-size:13px;color:var(--text);font-family:var(--font);outline:none;width:100%}
.frow{display:grid;grid-template-columns:1fr 1fr 1fr;gap:10px;margin-bottom:14px}
/* Rate row */
.rate-row{display:flex;align-items:center;gap:8px;margin-bottom:14px;padding-bottom:12px;border-bottom:1px solid var(--border)}
.rate-lbl{font-size:10px;font-weight:600;color:var(--text3);text-transform:uppercase;letter-spacing:.06em}
.rate-val{font-size:16px;font-weight:700;color:var(--gold)}
.rate-edit{background:none;border:none;color:var(--text3);cursor:pointer;font-size:13px;padding:2px 5px;line-height:1}
.rate-edit:hover{color:var(--gold)}
.rate-inp-wrap{display:none;align-items:center;gap:6px}
.rate-inp-wrap.show{display:flex}
/* Log appt btn */
.log-btn{width:100%;background:var(--bg2);border:1px solid var(--gold-dim);color:var(--gold);border-radius:8px;padding:9px;font-size:12px;font-weight:600;cursor:pointer;font-family:var(--font);margin-bottom:12px}
.log-btn:hover{background:var(--gold-glow)}
/* Section hdr */
.shdr{font-size:10px;font-weight:600;color:var(--text3);text-transform:uppercase;letter-spacing:.06em;padding-bottom:8px;border-bottom:1px solid var(--border);display:flex;justify-content:space-between;margin-bottom:10px}
.shdr-val{color:var(--gold)}
.shdr-val.gr{color:var(--green)}
/* Log entries */
.lentry{display:flex;align-items:center;justify-content:space-between;padding:7px 0;border-bottom:1px solid var(--border)}
.lentry:last-child{border-bottom:none}
.lentry:hover .ldel{opacity:1}
.lamt{font-size:13px;font-weight:600;color:var(--text)}
.ldate{font-size:11px;color:var(--text3);margin-left:8px}
.lnote{font-size:11px;color:var(--text3);font-style:italic;margin-left:6px}
.ldel{opacity:0;background:none;border:none;color:var(--red);cursor:pointer;font-size:17px;padding:0 3px;line-height:1;font-family:var(--font)}
.ldel:hover{color:#ff8080}
.lempty{font-size:12px;color:var(--text3);text-align:center;padding:12px 0;font-style:italic}
/* Add row */
.arow{display:flex;gap:6px;margin-top:10px}
.ainp{flex:1;background:var(--bg2);border:1px solid var(--border);border-radius:7px;padding:7px 10px;font-size:12px;color:var(--text);font-family:var(--font);outline:none}
.ainp:hover,.ainp:focus{border-color:var(--gold-dim)}
.abtn{background:var(--gold);color:#000;border:none;border-radius:7px;padding:7px 12px;font-size:12px;font-weight:700;cursor:pointer;font-family:var(--font);white-space:nowrap}
.abtn:hover{background:#b8962e}
/* Metrics */
.mgrid{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}
.mtile{background:var(--bg2);border:1px solid var(--border);border-radius:9px;padding:12px 14px;cursor:default}
.mtile:hover{border-color:var(--border2)}
.mlabel{font-size:9px;font-weight:600;color:var(--text3);text-transform:uppercase;letter-spacing:.06em;margin-bottom:5px}
.mval{font-size:20px;font-weight:700;color:var(--text);letter-spacing:-.5px}
.mval.g{color:var(--gold)}
.mval.gr{color:var(--green)}
.mval.re{color:var(--red)}
/* Empty */
.no-clients{text-align:center;padding:80px 20px;color:var(--text3)}
.no-clients h2{font-size:16px;font-weight:600;color:var(--text2);margin-bottom:8px}
.no-clients p{font-size:13px;margin-bottom:24px}
/* Responsive */
@media(max-width:960px){.cbody{grid-template-columns:1fr}.cleft{border-right:none;border-bottom:1px solid var(--border)}.sumgrid{grid-template-columns:repeat(3,1fr)}.mgrid{grid-template-columns:repeat(2,1fr)}}
@media(max-width:600px){.wrap{padding:16px 14px 60px}.sumgrid{grid-template-columns:repeat(2,1fr)}.frow{grid-template-columns:1fr}.mgrid{grid-template-columns:1fr}.hdr{padding:0 14px}}
</style>
</head>
<body>
<div class="hdr">
  <div class="hdr-logo">Cash Map</div>
  <span class="hdr-email">${email}</span>
  ${role==='admin'?`<a href="/admin" class="hdr-link">Admin</a>`:''}
  <form method="POST" action="/logout" style="margin:0">
    <button type="submit" class="hdr-btn">Sign out</button>
  </form>
</div>

<div class="wrap">

  <div class="sumbar">
    <div class="sumbar-label">Overall performance</div>
    <div class="sumgrid">
      <div class="sumtile"><div class="sumtile-label">My revenue</div><div class="sumtile-val g" id="s-rev">$0</div></div>
      <div class="sumtile"><div class="sumtile-label">My profit</div><div class="sumtile-val" id="s-prof">$0</div></div>
      <div class="sumtile"><div class="sumtile-label">Ad spend</div><div class="sumtile-val" id="s-ad">$0</div></div>
      <div class="sumtile"><div class="sumtile-label">Appointments</div><div class="sumtile-val" id="s-appts">0</div></div>
      <div class="sumtile"><div class="sumtile-label">Closes</div><div class="sumtile-val" id="s-closes">0</div></div>
      <div class="sumtile"><div class="sumtile-label">Client revenue</div><div class="sumtile-val" id="s-crev">$0</div></div>
    </div>
  </div>

  <div class="ctrls">
    <span class="ctrls-label">Range</span>
    <button class="rbtn on" data-range="today">Today</button>
    <button class="rbtn" data-range="week">This week</button>
    <button class="rbtn" data-range="month">This month</button>
    <button class="rbtn" data-range="all">All time</button>
    <button class="rbtn" data-range="custom">Custom</button>
    <div id="custom-wrap" style="display:none;align-items:center;gap:6px">
      <input type="date" class="date-inp" id="d-from">
      <span style="color:var(--text3);font-size:12px">→</span>
      <input type="date" class="date-inp" id="d-to">
      <button class="abtn" style="padding:5px 10px" onclick="applyCustom()">Apply</button>
    </div>
    <div class="sep"></div>
    <span class="ctrls-label">Group</span>
    <button class="rbtn on" data-group="day">Day</button>
    <button class="rbtn" data-group="week">Week</button>
    <button class="rbtn" data-group="month">Month</button>
  </div>

  <div class="charts-wrap">
    <div class="charts-hdr">
      <span class="charts-title">Performance</span>
      <div class="chart-ctrls">
        <button class="ctoggle on" data-chart="rev">Revenue</button>
        <button class="ctoggle on-gr" data-chart="crev">Client rev</button>
        <button class="ctoggle on-re" data-chart="ad">Ad spend</button>
        <div class="sep"></div>
        <button class="ctoggle on" data-mode="combined">Combined</button>
        <button class="ctoggle" data-mode="separate">Separate</button>
        <div class="sep"></div>
        <button class="ctoggle on" data-type="bar">Bar</button>
        <button class="ctoggle" data-type="line">Line</button>
      </div>
    </div>
    <div id="charts-grid" class="charts-grid">
      <div class="chart-card" id="cc-combined">
        <div class="chart-card-lbl">All metrics</div>
        <div class="chart-wrap"><canvas id="ch-combined"></canvas></div>
      </div>
      <div class="chart-card" id="cc-rev" style="display:none"><div class="chart-card-lbl">My revenue</div><div class="chart-wrap"><canvas id="ch-rev"></canvas></div></div>
      <div class="chart-card" id="cc-crev" style="display:none"><div class="chart-card-lbl">Client revenue</div><div class="chart-wrap"><canvas id="ch-crev"></canvas></div></div>
      <div class="chart-card" id="cc-ad" style="display:none"><div class="chart-card-lbl">Ad spend</div><div class="chart-wrap"><canvas id="ch-ad"></canvas></div></div>
    </div>
  </div>

  <div class="clients-hdr">
    <span class="clients-hdr-title">Clients</span>
    <button class="btn-add" onclick="addClient()">+ Add client</button>
  </div>
  <div id="cc"></div>

</div>

<script>
window.addClient=null;
window.delClient=null;
window.upd=null;
window.toggleRate=null;
window.saveRate=null;
window.logAppt=null;
window.delAppt=null;
window.addClose=null;
window.delClose=null;
window.applyCustom=null;
(function(){
const $ = id => document.getElementById(id);
const fmt = n => '$'+parseFloat(n||0).toLocaleString('en-US',{minimumFractionDigits:2,maximumFractionDigits:2});
const pct = n => parseFloat(n||0).toFixed(1)+'%';
const fmtD = d => new Date(d).toLocaleDateString('en-US',{month:'short',day:'numeric',hour:'2-digit',minute:'2-digit'});
const esc = s => (s||'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const dash = v => (v===null||v===undefined||isNaN(v)||!isFinite(v)) ? '—' : v;

let clients=[], cdata={appointments:[],closes:[],adSpend:[]};
let charts={combined:null,rev:null,crev:null,ad:null};
let range='today', group='day', mode='combined', ctype='bar';
let activeCharts={rev:true,crev:true,ad:true};

async function api(method,path,body){
  const o={method,headers:{'Content-Type':'application/json'}};
  if(body) o.body=JSON.stringify(body);
  const r=await fetch('/api'+path,o);
  return r.json();
}

async function init(){
  const [cd] = await Promise.all([api('GET','/clients')]);
  clients=cd.clients||[];
  render(); updateSummary();
  await loadChart();
  setupCtrls();
}

function getRange(){
  const now=new Date();
  let from,to=now.toISOString();
  if(range==='today') from=new Date(now.getFullYear(),now.getMonth(),now.getDate()).toISOString();
  else if(range==='week'){const d=new Date(now);d.setDate(d.getDate()-d.getDay());from=new Date(d.getFullYear(),d.getMonth(),d.getDate()).toISOString();}
  else if(range==='month') from=new Date(now.getFullYear(),now.getMonth(),1).toISOString();
  else if(range==='all') from=new Date('2020-01-01').toISOString();
  else if(range==='custom'){from=$('d-from').value+'T00:00:00Z';to=$('d-to').value+'T23:59:59Z';}
  return{from,to};
}

async function loadChart(){
  const{from,to}=getRange();
  const p=new URLSearchParams({from,to,groupBy:group});
  const d=await api('GET','/chart-data?'+p);
  cdata=d; renderCharts();
}

function applyCustom(){range='custom';loadChart();}

function setupCtrls(){
  document.querySelectorAll('[data-range]').forEach(b=>{
    b.onclick=()=>{
      document.querySelectorAll('[data-range]').forEach(x=>x.classList.remove('on'));
      b.classList.add('on'); range=b.dataset.range;
      $('custom-wrap').style.display=range==='custom'?'flex':'none';
      if(range!=='custom') loadChart();
    };
  });
  document.querySelectorAll('[data-group]').forEach(b=>{
    b.onclick=()=>{
      document.querySelectorAll('[data-group]').forEach(x=>x.classList.remove('on'));
      b.classList.add('on'); group=b.dataset.group; loadChart();
    };
  });
  document.querySelectorAll('[data-chart]').forEach(b=>{
    b.onclick=()=>{
      const k=b.dataset.chart;
      activeCharts[k]=!activeCharts[k];
      b.classList.toggle('on',k==='rev'&&activeCharts[k]);
      b.classList.toggle('on-gr',k==='crev'&&activeCharts[k]);
      b.classList.toggle('on-re',k==='ad'&&activeCharts[k]);
      if(!activeCharts[k]) b.classList.remove('on','on-gr','on-re');
      renderCharts();
    };
  });
  document.querySelectorAll('[data-mode]').forEach(b=>{
    b.onclick=()=>{
      document.querySelectorAll('[data-mode]').forEach(x=>x.classList.remove('on'));
      b.classList.add('on'); mode=b.dataset.mode; renderCharts();
    };
  });
  document.querySelectorAll('[data-type]').forEach(b=>{
    b.onclick=()=>{
      document.querySelectorAll('[data-type]').forEach(x=>x.classList.remove('on'));
      b.classList.add('on'); ctype=b.dataset.type; renderCharts();
    };
  });
}

const chartOpts=(yLabel)=>({
  responsive:true,maintainAspectRatio:false,
  interaction:{mode:'index',intersect:false},
  plugins:{
    legend:{labels:{color:'#666',font:{family:'Inter',size:11},boxWidth:10,padding:14}},
    tooltip:{backgroundColor:'#141414',borderColor:'#2a2a2a',borderWidth:1,titleColor:'#f0f0f0',bodyColor:'#888',padding:10,callbacks:{label:ctx=>' '+fmt(ctx.raw)}}
  },
  scales:{
    x:{grid:{color:'#111',drawBorder:false},ticks:{color:'#444',font:{family:'Inter',size:10},maxTicksLimit:7}},
    y:{grid:{color:'#111',drawBorder:false},ticks:{color:'#444',font:{family:'Inter',size:10},callback:v=>'$'+v.toLocaleString()}}
  }
});

function makeDataset(label,data,color,fill){
  return{label,data,backgroundColor:color+'33',borderColor:color,borderWidth:2,tension:.35,fill:fill||false,pointRadius:3,pointHoverRadius:5,pointBackgroundColor:color,borderRadius:ctype==='bar'?4:0};
}

function getLabels(){
  const all=[...(cdata.appointments||[]),...(cdata.closes||[]),...(cdata.adSpend||[])].map(d=>d.period).filter(Boolean);
  const u=[...new Set(all)].sort();
  return{labels:u.map(p=>{
    const d=new Date(p);
    if(group==='month') return d.toLocaleDateString('en-US',{month:'short',year:'2-digit'});
    if(group==='week') return d.toLocaleDateString('en-US',{month:'short',day:'numeric'});
    return d.toLocaleDateString('en-US',{month:'short',day:'numeric'});
  }),periods:u};
}

function mapD(arr,field,periods){
  const m={};(arr||[]).forEach(d=>{m[d.period]=parseFloat(d[field]||0);});
  return periods.map(p=>m[p]||0);
}

function mkChart(id,labels,datasets){
  const key=id.replace('ch-','');
  if(charts[key]){charts[key].destroy();charts[key]=null;}
  const ctx=$(id);if(!ctx)return;
  charts[key]=new Chart(ctx.getContext('2d'),{type:ctype,data:{labels,datasets},options:chartOpts()});
}

function renderCharts(){
  const{labels,periods}=getLabels();
  const revD=mapD(cdata.appointments,'revenue',periods);
  const crevD=mapD(cdata.closes,'client_revenue',periods);
  const adD=mapD(cdata.adSpend,'ad_spend',periods);

  if(mode==='combined'){
    $('cc-combined').style.display='block';
    ['rev','crev','ad'].forEach(k=>{$('cc-'+k).style.display='none';});
    const ds=[];
    if(activeCharts.rev) ds.push(makeDataset('My revenue',revD,'#c9a84c'));
    if(activeCharts.crev) ds.push(makeDataset('Client revenue',crevD,'#3ecf8e'));
    if(activeCharts.ad) ds.push(makeDataset('Ad spend',adD,'#f87171'));
    mkChart('ch-combined',labels,ds);
  } else {
    $('cc-combined').style.display='none';
    if(activeCharts.rev){$('cc-rev').style.display='block';mkChart('ch-rev',labels,[makeDataset('My revenue',revD,'#c9a84c')]);}
    else $('cc-rev').style.display='none';
    if(activeCharts.crev){$('cc-crev').style.display='block';mkChart('ch-crev',labels,[makeDataset('Client revenue',crevD,'#3ecf8e')]);}
    else $('cc-crev').style.display='none';
    if(activeCharts.ad){$('cc-ad').style.display='block';mkChart('ch-ad',labels,[makeDataset('Ad spend',adD,'#f87171')]);}
    else $('cc-ad').style.display='none';
  }
}

function updateSummary(){
  let rev=0,ad=0,appts=0,closes=0,crev=0;
  clients.forEach(c=>{
    (c.appointments||[]).forEach(a=>rev+=parseFloat(a.amount));
    (c.closes||[]).forEach(cl=>crev+=parseFloat(cl.amount));
    ad+=parseFloat(c.ad_spend||0);
    appts+=(c.appointments||[]).length;
    closes+=(c.closes||[]).length;
  });
  const prof=rev-ad;
  $('s-rev').textContent=fmt(rev);
  const pe=$('s-prof');pe.textContent=fmt(prof);
  pe.className='sumtile-val '+(prof>0?'gr':prof<0?'re':'g');
  $('s-ad').textContent=fmt(ad);
  $('s-appts').textContent=appts;
  $('s-closes').textContent=closes;
  $('s-crev').textContent=fmt(crev);
}

function render(){
  const cc=$('cc');
  if(!clients.length){
    cc.innerHTML='<div class="no-clients"><h2>No clients yet</h2><p>Add your first client to start tracking</p><button class="btn-add" onclick="addClient()">+ Add client</button></div>';
    return;
  }
  cc.innerHTML=clients.map(ccard).join('');
}

function ccard(c){
  const appts=c.appointments||[], closes=c.closes||[];
  const rev=appts.reduce((s,a)=>s+parseFloat(a.amount),0);
  const ad=parseFloat(c.ad_spend||0), leads=parseInt(c.leads||0), showed=parseInt(c.appts_showed||0);
  const booked=appts.length, nc=closes.length;
  const crev=closes.reduce((s,cl)=>s+parseFloat(cl.amount),0);
  const prof=rev-ad;
  const margin=rev>0?prof/rev*100:null;
  const cpl=leads>0?ad/leads:null, cpa=booked>0?ad/booked:null, cps=showed>0?ad/showed:null;
  const lta=leads>0?booked/leads*100:null, sr=booked>0?showed/booked*100:null, cr=showed>0?nc/showed*100:null;
  const roi=ad>0?crev/ad*100:null, avg=nc>0?crev/nc:null;
  const pc=prof>0?'gr':prof<0?'re':'g';
  const mc=margin!==null?(margin>0?'gr':margin<0?'re':'g'):'';
  return \`<div class="ccard" id="ccard-\${c.id}">
<button class="cdel" onclick="delClient(\${c.id})">✕ Delete</button>
<div class="ccard-hdr">
  <input class="cname" value="\${esc(c.name)}" onblur="upd(\${c.id},'name',this.value)" onkeydown="if(event.key==='Enter')this.blur()">
  <input class="cniche" value="\${esc(c.niche||'')}" placeholder="Niche" onblur="upd(\${c.id},'niche',this.value)" onkeydown="if(event.key==='Enter')this.blur()">
  <span class="crate-badge">\${fmt(c.current_rate)}/appt</span>
</div>
<div class="cbody">
<div class="cleft">
  <div class="rate-row">
    <span class="rate-lbl">Rate</span>
    <span class="rate-val" id="rv-\${c.id}">\${fmt(c.current_rate)}</span>
    <button class="rate-edit" onclick="toggleRate(\${c.id})" title="Edit">✎</button>
    <div class="rate-inp-wrap" id="ri-\${c.id}">
      <div class="fwrap" style="margin:0;padding:5px 9px"><span class="fpfx">$</span><input class="finp" type="number" id="ri-v-\${c.id}" value="\${c.current_rate}" min="0" step="0.01" style="width:80px"></div>
      <button class="abtn" style="padding:5px 10px;font-size:12px" onclick="saveRate(\${c.id})">Save</button>
      <button class="hdr-btn" style="font-size:12px" onclick="toggleRate(\${c.id})">✕</button>
    </div>
  </div>
  <div class="frow">
    <div class="fgrp"><div class="flabel">Ad spend</div><div class="fwrap"><span class="fpfx">$</span><input class="finp" type="number" value="\${c.ad_spend||0}" min="0" step="0.01" onblur="upd(\${c.id},'ad_spend',this.value)" onkeydown="if(event.key==='Enter')this.blur()"></div></div>
    <div class="fgrp"><div class="flabel">Leads</div><div class="fwrap"><input class="finp" type="number" value="\${c.leads||0}" min="0" step="1" onblur="upd(\${c.id},'leads',this.value)" onkeydown="if(event.key==='Enter')this.blur()"></div></div>
    <div class="fgrp"><div class="flabel">Showed</div><div class="fwrap"><input class="finp" type="number" value="\${c.appts_showed||0}" min="0" step="1" onblur="upd(\${c.id},'appts_showed',this.value)" onkeydown="if(event.key==='Enter')this.blur()"></div></div>
  </div>
  <div class="shdr"><span>Appointments</span><span class="shdr-val">\${booked} · \${fmt(rev)}</span></div>
  <button class="log-btn" onclick="logAppt(\${c.id},\${c.current_rate})">+ Log appointment at \${fmt(c.current_rate)}</button>
  <div id="al-\${c.id}">
    \${appts.length?appts.map(a=>\`<div class="lentry"><div><span class="lamt">\${fmt(a.amount)}</span><span class="ldate">\${fmtD(a.logged_at)}</span></div><button class="ldel" onclick="delAppt(\${a.id},\${c.id})">×</button></div>\`).join(''):'<div class="lempty">No appointments yet</div>'}
  </div>
  <div class="shdr" style="margin-top:14px"><span>Closes</span><span class="shdr-val gr">\${nc} · \${fmt(crev)}</span></div>
  <div id="cl-\${c.id}">
    \${closes.length?closes.map(cl=>\`<div class="lentry"><div><span class="lamt">\${fmt(cl.amount)}</span>\${cl.note?\`<span class="lnote">\${esc(cl.note)}</span>\`:''}<span class="ldate">\${fmtD(cl.logged_at)}</span></div><button class="ldel" onclick="delClose(\${cl.id},\${c.id})">×</button></div>\`).join(''):'<div class="lempty">No closes yet</div>'}
  </div>
  <div class="arow">
    <input class="ainp" type="number" placeholder="$ Amount" id="ca-\${c.id}" min="0" step="0.01">
    <input class="ainp" placeholder="Note (optional)" id="cn-\${c.id}" style="flex:1.4">
    <button class="abtn" onclick="addClose(\${c.id})">Add close</button>
  </div>
</div>
<div class="cright">
  <div class="mgrid">
    <div class="mtile"><div class="mlabel">My revenue</div><div class="mval g">\${fmt(rev)}</div></div>
    <div class="mtile"><div class="mlabel">My profit</div><div class="mval \${pc}">\${fmt(prof)}</div></div>
    <div class="mtile"><div class="mlabel">Profit margin</div><div class="mval \${mc}">\${margin!==null?pct(margin):'—'}</div></div>
    <div class="mtile"><div class="mlabel">Cost / lead</div><div class="mval">\${cpl!==null?fmt(cpl):'—'}</div></div>
    <div class="mtile"><div class="mlabel">Cost / appt</div><div class="mval">\${cpa!==null?fmt(cpa):'—'}</div></div>
    <div class="mtile"><div class="mlabel">Cost / show</div><div class="mval">\${cps!==null?fmt(cps):'—'}</div></div>
    <div class="mtile"><div class="mlabel">Lead → appt</div><div class="mval">\${lta!==null?pct(lta):'—'}</div></div>
    <div class="mtile"><div class="mlabel">Show rate</div><div class="mval">\${sr!==null?pct(sr):'—'}</div></div>
    <div class="mtile"><div class="mlabel">Close rate</div><div class="mval">\${cr!==null?pct(cr):'—'}</div></div>
    <div class="mtile"><div class="mlabel">Client revenue</div><div class="mval gr">\${fmt(crev)}</div></div>
    <div class="mtile"><div class="mlabel">Client ROI</div><div class="mval">\${roi!==null?pct(roi):'—'}</div></div>
    <div class="mtile"><div class="mlabel">Avg close</div><div class="mval">\${avg!==null?fmt(avg):'—'}</div></div>
  </div>
</div>
</div>
</div>\`;
}

async function addClient(){
  const d=await api('POST','/clients',{name:'New Client',niche:'',current_rate:0,ad_spend:0,leads:0,appts_showed:0});
  clients.unshift({...d.client,appointments:[],closes:[]});
  render();updateSummary();
}

async function delClient(id){
  if(!confirm('Delete this client and all data? Cannot be undone.'))return;
  await api('DELETE','/clients/'+id);
  clients=clients.filter(c=>c.id!==id);render();updateSummary();
}

async function upd(id,field,val){
  const body={};
  body[field]=(field==='name'||field==='niche')?val:parseFloat(val)||0;
  const d=await api('PATCH','/clients/'+id,body);
  const i=clients.findIndex(c=>c.id===id);
  if(i!==-1) clients[i]={...clients[i],...d.client};
  rerender(id);updateSummary();
}

function toggleRate(id){
  const el=$('ri-'+id);el.classList.toggle('show');
}

async function saveRate(id){
  const val=parseFloat($('ri-v-'+id).value)||0;
  await upd(id,'current_rate',val);toggleRate(id);
}

async function logAppt(cid,rate){
  const d=await api('POST','/clients/'+cid+'/appointments',{amount:rate});
  const i=clients.findIndex(c=>c.id===cid);
  if(i!==-1) clients[i].appointments.unshift(d.appointment);
  rerender(cid);updateSummary();loadChart();
}

async function delAppt(aid,cid){
  await api('DELETE','/appointments/'+aid);
  const i=clients.findIndex(c=>c.id===cid);
  if(i!==-1) clients[i].appointments=clients[i].appointments.filter(a=>a.id!==aid);
  rerender(cid);updateSummary();loadChart();
}

async function addClose(cid){
  const amt=parseFloat($('ca-'+cid).value);
  const note=$('cn-'+cid).value;
  if(!amt||amt<=0)return;
  const d=await api('POST','/clients/'+cid+'/closes',{amount:amt,note});
  const i=clients.findIndex(c=>c.id===cid);
  if(i!==-1) clients[i].closes.unshift(d.close);
  $('ca-'+cid).value='';$('cn-'+cid).value='';
  rerender(cid);updateSummary();loadChart();
}

async function delClose(clid,cid){
  await api('DELETE','/closes/'+clid);
  const i=clients.findIndex(c=>c.id===cid);
  if(i!==-1) clients[i].closes=clients[i].closes.filter(cl=>cl.id!==clid);
  rerender(cid);updateSummary();loadChart();
}

function rerender(id){
  const c=clients.find(c=>c.id===id);if(!c)return;
  const el=document.getElementById('ccard-'+id);if(!el)return;
  const tmp=document.createElement('div');tmp.innerHTML=ccard(c);
  el.replaceWith(tmp.firstElementChild);
}

init();
window.addClient=addClient;
window.delClient=delClient;
window.upd=upd;
window.toggleRate=toggleRate;
window.saveRate=saveRate;
window.logAppt=logAppt;
window.delAppt=delAppt;
window.addClose=addClose;
window.delClose=delClose;
window.applyCustom=applyCustom;
})();
</script>
<script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.0/dist/chart.umd.min.js"></script>
</body>
</html>`;
}

function adminHTML(){
  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>Cash Map — Admin</title>
<link href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700&display=swap" rel="stylesheet">
<style>
:root{--gold:#c9a84c;--bg:#080808;--bg2:#0f0f0f;--bg3:#141414;--border:#1e1e1e;--border2:#2a2a2a;--text:#f0f0f0;--text2:#888;--text3:#444;--red:#f87171;--green:#3ecf8e;--font:'Inter',system-ui,sans-serif}
*{box-sizing:border-box;margin:0;padding:0}
html{background:var(--bg);color:var(--text);font-family:var(--font);font-size:14px;-webkit-font-smoothing:antialiased}
.hdr{height:52px;background:var(--bg3);border-bottom:1px solid var(--border);display:flex;align-items:center;padding:0 28px;gap:16px}
.logo{font-size:15px;font-weight:700;color:var(--gold);margin-right:auto}
.wrap{max-width:900px;margin:0 auto;padding:28px 24px}
.stitle{font-size:12px;font-weight:600;color:var(--text2);text-transform:uppercase;letter-spacing:.06em;margin-bottom:14px}
.arow{display:flex;gap:10px;margin-bottom:28px;flex-wrap:wrap}
input,select{background:var(--bg3);border:1px solid var(--border);border-radius:8px;padding:9px 13px;font-size:13px;color:var(--text);font-family:var(--font);outline:none}
input:hover,input:focus,select:hover,select:focus{border-color:var(--gold)}
.btn{padding:9px 18px;border-radius:8px;font-size:13px;font-weight:600;font-family:var(--font);cursor:pointer;border:none}
.btn-g{background:var(--gold);color:#000}.btn-g:hover{background:#b8962e}
.btn-sm{padding:5px 11px;font-size:12px}
.btn-o{background:transparent;color:var(--text2);border:1px solid var(--border)}.btn-o:hover{border-color:var(--border2)}
.btn-d{background:rgba(248,113,113,.08);color:var(--red);border:1px solid rgba(248,113,113,.25)}.btn-d:hover{background:rgba(248,113,113,.15)}
.btn-w{background:rgba(201,168,76,.08);color:var(--gold);border:1px solid rgba(201,168,76,.25)}.btn-w:hover{background:rgba(201,168,76,.15)}
table{width:100%;border-collapse:collapse}
th{text-align:left;font-size:10px;font-weight:600;color:var(--text3);text-transform:uppercase;letter-spacing:.06em;padding:8px 14px;border-bottom:1px solid var(--border)}
td{padding:13px 14px;border-bottom:1px solid var(--border);font-size:13px;vertical-align:middle}
tr:hover td{background:var(--bg3)}
.badge{display:inline-block;padding:2px 8px;border-radius:99px;font-size:11px;font-weight:600}
.b-act{background:rgba(62,207,142,.1);color:var(--green);border:1px solid rgba(62,207,142,.3)}
.b-rev{background:rgba(248,113,113,.1);color:var(--red);border:1px solid rgba(248,113,113,.25)}
.b-adm{background:rgba(201,168,76,.1);color:var(--gold);border:1px solid rgba(201,168,76,.25)}
.acts{display:flex;gap:6px}
.err{background:rgba(248,113,113,.08);border:1px solid rgba(248,113,113,.25);border-radius:8px;padding:10px 14px;color:var(--red);font-size:12px;margin-bottom:14px;display:none}
</style>
</head>
<body>
<div class="hdr">
  <div class="logo">Cash Map</div>
  <a href="/dashboard" style="font-size:12px;color:var(--text3);text-decoration:none;padding:5px 12px;border:1px solid var(--border);border-radius:6px">← Dashboard</a>
  <form method="POST" action="/logout" style="margin:0"><button type="submit" class="btn btn-o btn-sm">Sign out</button></form>
</div>
<div class="wrap">
  <div class="stitle">Add user</div>
  <div class="arow">
    <input type="email" id="ne" placeholder="user@example.com" style="flex:1;min-width:180px">
    <select id="nr"><option value="user">User</option><option value="admin">Admin</option></select>
    <button class="btn btn-g" onclick="addUser()">Add user</button>
  </div>
  <div class="err" id="err"></div>
  <div class="stitle">All users</div>
  <table><thead><tr><th>Email</th><th>Role</th><th>Status</th><th>Last login</th><th>Created</th><th>Actions</th></tr></thead>
  <tbody id="tb"></tbody></table>
</div>
<script>
const fmtD=d=>d?new Date(d).toLocaleDateString('en-US',{month:'short',day:'numeric',year:'numeric'}):'Never';
async function load(){
  const r=await fetch('/api/admin');const d=await r.json();
  document.getElementById('tb').innerHTML=(d.users||[]).map(u=>\`
  <tr>
    <td>\${u.email}</td>
    <td>\${u.role==='admin'?\`<span class="badge b-adm">Admin</span>\`:'User'}</td>
    <td><span class="badge \${u.is_active?'b-act':'b-rev'}">\${u.is_active?'Active':'Revoked'}</span></td>
    <td style="color:var(--text3)">\${fmtD(u.last_login)}</td>
    <td style="color:var(--text3)">\${fmtD(u.created_at)}</td>
    <td><div class="acts">
      <button class="btn btn-sm \${u.is_active?'btn-d':'btn-w'}" onclick="toggle(\${u.id})">\${u.is_active?'Revoke':'Restore'}</button>
      <button class="btn btn-sm btn-o" onclick="resetPw(\${u.id})">Reset PW</button>
      <button class="btn btn-sm btn-d" onclick="del(\${u.id},'\${u.email}')">Delete</button>
    </div></td>
  </tr>\`).join('');
}
async function addUser(){
  const e=document.getElementById('ne').value.trim(),r=document.getElementById('nr').value,err=document.getElementById('err');
  if(!e)return; err.style.display='none';
  const res=await fetch('/api/admin/users',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({email:e,role:r})});
  const d=await res.json();
  if(d.error){err.textContent=d.error;err.style.display='block';return;}
  document.getElementById('ne').value='';
  alert('User created. Password: CASHMAP123');load();
}
async function toggle(id){await fetch('/api/admin/users/'+id+'/toggle',{method:'PATCH'});load();}
async function resetPw(id){if(!confirm('Reset to CASHMAP123?'))return;await fetch('/api/admin/users/'+id+'/reset-password',{method:'POST'});alert('Done.');}
async function del(id,e){if(!confirm('Delete '+e+' permanently?'))return;await fetch('/api/admin/users/'+id,{method:'DELETE'});load();}
load();
</script>
</body>
</html>`;
}

initDB().then(()=>{
  app.listen(PORT,()=>console.log('Cash Map on port '+PORT));
}).catch(err=>{console.error(err);process.exit(1);});
