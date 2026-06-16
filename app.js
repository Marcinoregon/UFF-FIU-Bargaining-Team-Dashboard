/* ─────────────────────────────────────────────
   UFF-FIU Budget Intelligence · app.js
   ───────────────────────────────────────────── */
'use strict';

// ── CONSTANTS & DATA ───────────────────────────────────────────
const FIU_STATE_APPROP = 440.9, FIU_TOTAL_OPER_REVENUES = 1715.3, FIU_EG_BUDGET = 736.4;
const CF_ELIGIBLE = 22.0, DSO_MAX = 13.3, CLIN_MAX = 12.0, AUX_PER_PP = 1.7;

const DATA = {
  carryforward: {
    labels:       ['FY 2024–25', 'FY 2025–26', 'FY 2026–27 Req.'],
    egBudget:     [710.9, 730.8, 736.4],
    carryforward: [135.9, 157.1, 168.0],
    unencumbered: [82.6,  103.4, 110.0],
    statutory:    [49.7,  51.2,  51.5],
  },
  revenue: {
    labels: ['FY 2020–21','FY 2021–22','FY 2022–23','FY 2023–24','FY 2024–25'],
    stateAppropriation: [268,290,319.4,375,440.9],
    tuition:            [185,195,207,218,238.1],
    auxiliaryEnterprise:[145,162,180,195,215],
    grantsContracts:    [280,295,320,340,370],
    other:              [130,140,154,168,185],
  },
  salaryVsCpi: {
    labels: ['2020–21','2021–22','2022–23','2023–24','2024–25'],
    contractRaise: [0,0,0,0,3.5],
    bonus:         [0,0,0,5,0],
    cpi:           [4.7,8.0,4.1,3.4,3.1],
  },
  wageGap: {
    labels:       ['2020','2021','2022','2023','2024','2025'],
    nominalIndex: [100,100,100,100,100,103.5],
    cpiIndex:     [100,104.7,113.1,117.8,121.8,125.6],
  },
  // Miami cost-of-living divergence (2019 = 100 baseline)
  divergence: {
    labels: ['2019','2020','2021','2022','2023','2024','2025'],
    fiuBase:    [100, 100,  100,  100,  100,  100,  103.5],  // zero raises until AY24-25
    miamiCPI:   [100, 100.8,106.4,115.2,120.8,124.1,126.5],  // BLS Miami-Ft.Lauderdale MSA
    nationalCPI:[100, 101.2,106.5,114.8,118.9,122.4,125.6],  // BLS national CPI-U
    miamiRent:  [100, 101,  115,  145,  157,  160,  163],    // Zillow/OER Miami rent index
  },
  benchmarks: {
    institutions: ['FIU','USF','FAU','UCF','FSU','UF','Natl Avg (R1)'],
    avgSalary:    [118,  128,  112,  121,  135,  148, 155],
  },
  susComparison: [
    { school:'FIU', raise:2.0,  merit:1.25 },
    { school:'FSU', raise:1.75, merit:0.50 },
    { school:'USF', raise:2.5,  merit:1.0  },
    { school:'UF',  raise:1.5,  merit:1.0  },
    { school:'UCF (impasse)', raise:3.5,  merit:3.0  },
  ],
  reclassifiable: [
    { name:'E&G Carryforward (Unencumbered)', amount:103.4, type:'arbitrage', note:'Shift non-recurring ops expenses here to free E&G base' },
    { name:'DSO Personal Services (Cost Recovery)', amount:13.3, type:'capture',  note:'FIU Foundation 100% cost recovery releases $13.3M recurring E&G' },
    { name:'Baptist Health Affiliation Revenue', amount:27.7, type:'clinical',  note:'FY 2026-27 projected recurring clinical revenue — offset HWCOM salaries' },
    { name:'Auxiliary Shared Services Fee (8%)', amount:13.6, type:'auxiliary', note:'8% fee revenue funds central administration off E&G base ($1.7M per 1% point)' },
    { name:'Athletics Auxiliary Transfers (precedent)', amount:12.2, type:'precedent', note:'$9.05M loan forgiveness + $3.2M transfers proves reserve fungibility' },
    { name:'Treasury Investment Pool Returns', amount:13.6, type:'treasury',  note:'4.0% net return on $340.5M strategic reserve = ~$13.6M annually' },
    { name:'International Student Service Fee', amount:0.5, type:'fee',       note:'$75/semester × 3,300 F-1 students shifts ISSS off E&G' },
  ],
};

const C = {
  navy:'#003087', navyL:'#0a3f99', navyD:'#001a52',
  red:'#B22234', gold:'#C8972A', green:'#16a34a',
  orange:'#d97706', purple:'#7c3aed', teal:'#0891b2',
};
function rgba(hex,a){ const r=parseInt(hex.slice(1,3),16),g=parseInt(hex.slice(3,5),16),b=parseInt(hex.slice(5,7),16); return `rgba(${r},${g},${b},${a})`; }

// ── SPA NAVIGATION ─────────────────────────────────────────────
const chartsInit = {};

function showPage(id) {
  document.querySelectorAll('.page').forEach(p=>p.classList.remove('active'));
  document.querySelectorAll('.nav-btn').forEach(b=>b.classList.remove('active'));
  document.getElementById(`page-${id}`)?.classList.add('active');
  document.querySelector(`.nav-btn[data-page="${id}"]`)?.classList.add('active');
  document.querySelector('.page-wrapper').scrollTop = 0;

  if (id==='recurring'  && !chartsInit.main)       { setTimeout(()=>{ initMainChart(); buildCarryforwardChart(); },50); chartsInit.main=true; }
  if (id==='salary'     && !chartsInit.salary)      { setTimeout(()=>{ buildBenchmarkChart(); buildDivergenceChart(); },50); chartsInit.salary=true; }
  if (id==='bargaining' && !chartsInit.sus)         { setTimeout(buildSUSChart,50); chartsInit.sus=true; }
  if (id==='scenarios'  && !chartsInit.scenarios)   { initScenarios(); chartsInit.scenarios=true; }
}

function bindNav() {
  document.querySelectorAll('.nav-btn').forEach(b=>b.addEventListener('click',()=>showPage(b.dataset.page)));
  document.querySelectorAll('[data-nav]').forEach(b=>b.addEventListener('click',()=>showPage(b.dataset.nav)));
}

// ── SCENARIO SUB-TABS ──────────────────────────────────────────
function bindScenarioTabs() {
  document.querySelectorAll('.sc-tab[data-scenario]').forEach(btn=>{
    btn.addEventListener('click',()=>{
      document.querySelectorAll('.sc-tab').forEach(t=>t.classList.remove('active'));
      document.querySelectorAll('.sc-panel').forEach(p=>p.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(`sc-${btn.dataset.scenario}`)?.classList.add('active');
    });
  });
}

function initScenarios() {
  bindScenarioTabs();
  initLeverageModeler();
}

// ── CHART HELPERS ─────────────────────────────────────────────
let mainChartInst = null;
let currentChartType = 'revenue';

function buildRevenueChart(ctx) {
  return new Chart(ctx, { type:'bar', data:{ labels:DATA.revenue.labels, datasets:[
    { label:'State Appropriation', data:DATA.revenue.stateAppropriation, backgroundColor:rgba(C.navy,0.85), borderRadius:4, stack:'a'},
    { label:'Tuition Revenue',     data:DATA.revenue.tuition,             backgroundColor:rgba(C.navyL,0.75), borderRadius:4, stack:'a'},
    { label:'Auxiliary Enterprise',data:DATA.revenue.auxiliaryEnterprise,  backgroundColor:rgba(C.gold,0.8),  borderRadius:4, stack:'a'},
    { label:'Grants & Contracts',  data:DATA.revenue.grantsContracts,      backgroundColor:rgba(C.teal,0.75), borderRadius:4, stack:'a'},
    { label:'Other Revenue',       data:DATA.revenue.other,                backgroundColor:rgba(C.purple,0.6), borderRadius:4, stack:'a'},
  ]}, options:{ responsive:true, maintainAspectRatio:false,
    plugins:{legend:{display:false}, tooltip:{callbacks:{label:c=>` ${c.dataset.label}: $${c.parsed.y.toFixed(1)}M`}}},
    scales:{ x:{stacked:true,grid:{display:false}}, y:{stacked:true,ticks:{callback:v=>`$${v}M`},grid:{color:'rgba(0,0,0,0.05)'}}}
  }});
}

function buildSalaryChart(ctx) {
  return new Chart(ctx, { type:'bar', data:{ labels:DATA.salaryVsCpi.labels, datasets:[
    { label:'Base Raise (%)', data:DATA.salaryVsCpi.contractRaise, backgroundColor:rgba(C.navy,0.85), borderRadius:4},
    { label:'One-Time Bonus (%)', data:DATA.salaryVsCpi.bonus, backgroundColor:rgba(C.gold,0.8), borderRadius:4},
    { label:'CPI Inflation (%)', data:DATA.salaryVsCpi.cpi, type:'line',
      borderColor:C.red, backgroundColor:rgba(C.red,0.1), borderWidth:2.5,
      pointBackgroundColor:C.red, pointRadius:4, fill:false, tension:0.3},
  ]}, options:{ responsive:true, maintainAspectRatio:false,
    plugins:{legend:{display:false}, tooltip:{callbacks:{label:c=>` ${c.dataset.label}: ${c.parsed.y.toFixed(1)}%`}}},
    scales:{ x:{grid:{display:false}}, y:{ticks:{callback:v=>`${v}%`},grid:{color:'rgba(0,0,0,0.05)'}}}
  }});
}

function buildGapChart(ctx) {
  return new Chart(ctx, { type:'line', data:{ labels:DATA.wageGap.labels, datasets:[
    { label:'Nominal Salary Index', data:DATA.wageGap.nominalIndex, borderColor:C.navy, backgroundColor:rgba(C.navy,0.12), borderWidth:2.5, pointBackgroundColor:C.navy, pointRadius:5, fill:true, tension:0.3},
    { label:'CPI-Adjusted Needed', data:DATA.wageGap.cpiIndex, borderColor:C.red, backgroundColor:rgba(C.red,0.08), borderWidth:2.5, pointBackgroundColor:C.red, pointRadius:5, fill:true, tension:0.3, borderDash:[5,3]},
  ]}, options:{ responsive:true, maintainAspectRatio:false,
    plugins:{legend:{display:false}, tooltip:{callbacks:{label:c=>` ${c.dataset.label}: ${c.parsed.y.toFixed(1)}`}}},
    scales:{ x:{grid:{display:false}}, y:{min:95, grid:{color:'rgba(0,0,0,0.05)'}}}
  }});
}

function renderLegend(type) {
  const el = document.getElementById('chartLegend'); if(!el) return;
  const map = {
    revenue:[{color:C.navy,label:'State Appropriation'},{color:C.navyL,label:'Tuition'},{color:C.gold,label:'Auxiliary Enterprise'},{color:C.teal,label:'Grants & Contracts'},{color:C.purple,label:'Other'}],
    salary: [{color:C.navy,label:'Base Raise (%)'},{color:C.gold,label:'One-Time Bonus (%)'},{color:C.red,label:'CPI Inflation (%)'}],
    gap:    [{color:C.navy,label:'Nominal Salary Index'},{color:C.red,label:'CPI-Adjusted Needed'}],
  };
  el.innerHTML=(map[type]||[]).map(i=>`<div class="legend-item"><span class="legend-dot" style="background:${i.color}"></span><span>${i.label}</span></div>`).join('');
}

function initMainChart() {
  const ctx=document.getElementById('mainChart'); if(!ctx) return;
  if(mainChartInst){mainChartInst.destroy();mainChartInst=null;}
  if(currentChartType==='revenue')    mainChartInst=buildRevenueChart(ctx);
  else if(currentChartType==='salary') mainChartInst=buildSalaryChart(ctx);
  else                                 mainChartInst=buildGapChart(ctx);
  renderLegend(currentChartType);
}

function bindChartControls() {
  document.querySelectorAll('.chart-btn').forEach(btn=>{
    btn.addEventListener('click',()=>{
      document.querySelectorAll('.chart-btn').forEach(b=>b.classList.remove('active'));
      btn.classList.add('active'); currentChartType=btn.dataset.chart; initMainChart();
    });
  });
}

function buildCarryforwardChart() {
  const ctx=document.getElementById('carryforwardChart'); if(!ctx) return;
  new Chart(ctx,{ type:'bar', data:{ labels:DATA.carryforward.labels, datasets:[
    { label:'E&G Operating Budget', data:DATA.carryforward.egBudget, type:'line', borderColor:C.navy, backgroundColor:rgba(C.navy,0.08), borderWidth:2.5, pointBackgroundColor:C.navy, pointRadius:5, fill:false, tension:0.3, yAxisID:'y1'},
    { label:'Beginning Carryforward', data:DATA.carryforward.carryforward, backgroundColor:rgba(C.gold,0.75), borderRadius:6, yAxisID:'y'},
    { label:'Unencumbered (Actionable)', data:DATA.carryforward.unencumbered, backgroundColor:rgba(C.green,0.8), borderRadius:6, yAxisID:'y'},
    { label:'7% Statutory Reserve', data:DATA.carryforward.statutory, backgroundColor:rgba(C.red,0.6), borderRadius:6, yAxisID:'y'},
  ]}, options:{ responsive:true, maintainAspectRatio:false,
    plugins:{legend:{display:false}, tooltip:{callbacks:{label:c=>` ${c.dataset.label}: $${c.parsed.y.toFixed(1)}M`}}},
    scales:{ x:{grid:{display:false}},
      y:{ticks:{callback:v=>`$${v}M`},grid:{color:'rgba(0,0,0,0.05)'},title:{display:true,text:'Carryforward ($M)'}},
      y1:{position:'right',ticks:{callback:v=>`$${v}M`},grid:{display:false},title:{display:true,text:'E&G Budget ($M)'}}}
  }});
}

// ── DIVERGENCE CHART (Miami CoL vs. Salary) ────────────────────
function buildDivergenceChart() {
  const ctx = document.getElementById('divergenceChart'); if(!ctx) return;
  new Chart(ctx, { type:'line', data:{ labels: DATA.divergence.labels, datasets:[
    {
      label:'FIU Faculty Base Salary', data: DATA.divergence.fiuBase,
      borderColor: C.navy, backgroundColor: rgba(C.navy,0.12),
      borderWidth: 3, pointBackgroundColor: C.navy, pointRadius: 5,
      fill: true, tension: 0.2, order: 1,
    },
    {
      label:'National CPI', data: DATA.divergence.nationalCPI,
      borderColor: C.orange, backgroundColor: 'transparent',
      borderWidth: 2, borderDash:[6,4], pointBackgroundColor: C.orange, pointRadius: 4,
      fill: false, tension: 0.3, order: 2,
    },
    {
      label:'Miami-Dade CPI', data: DATA.divergence.miamiCPI,
      borderColor: C.red, backgroundColor: rgba(C.red,0.06),
      borderWidth: 2.5, pointBackgroundColor: C.red, pointRadius: 5,
      fill: true, tension: 0.3, order: 3,
    },
    {
      label:'Miami Rent Index', data: DATA.divergence.miamiRent,
      borderColor: C.purple, backgroundColor: rgba(C.purple,0.06),
      borderWidth: 2.5, borderDash:[4,2], pointBackgroundColor: C.purple, pointRadius: 5,
      fill: true, tension: 0.3, order: 4,
    },
  ]}, options:{
    responsive:true, maintainAspectRatio:false,
    interaction:{ mode:'index', intersect:false },
    plugins:{
      legend:{ display:false },
      tooltip:{
        callbacks:{
          label: c => ` ${c.dataset.label}: ${c.parsed.y.toFixed(1)} (${c.parsed.y > 100 ? '+' : ''}${(c.parsed.y-100).toFixed(1)}pp vs. 2019)`,
        }
      },
    },
    scales:{
      x:{ grid:{ display:false } },
      y:{
        min: 90, max: 175,
        ticks:{ callback: v => `${v}` },
        grid:{ color:'rgba(0,0,0,0.05)' },
        title:{ display:true, text:'Index (2019 = 100)' },
      }
    }
  }});
}

function buildBenchmarkChart() {
  const ctx=document.getElementById('benchmarkChart'); if(!ctx) return;
  const colors=DATA.benchmarks.institutions.map(i=>i==='FIU'?C.navy:i==='Natl Avg (R1)'?C.red:rgba(C.teal,0.7));
  new Chart(ctx,{ type:'bar', data:{labels:DATA.benchmarks.institutions, datasets:[{label:'Avg Full Prof Salary ($000s, 9-mo)',data:DATA.benchmarks.avgSalary,backgroundColor:colors,borderRadius:6}]},
    options:{ responsive:true, maintainAspectRatio:false, indexAxis:'y',
      plugins:{legend:{display:false}, tooltip:{callbacks:{label:c=>` $${c.parsed.x}K average`}}},
      scales:{ x:{ticks:{callback:v=>`$${v}K`},grid:{color:'rgba(0,0,0,0.05)'},min:80}, y:{grid:{display:false}}}
    }
  });
}

function buildSUSChart() {
  const ctx=document.getElementById('susChart'); if(!ctx) return;
  const labels=DATA.susComparison.map(d=>d.school);
  const raises=DATA.susComparison.map(d=>d.raise);
  const merits=DATA.susComparison.map(d=>d.merit);
  const bColors=labels.map(l=>l==='FIU'?rgba(C.red,0.85):rgba(C.navy,0.7));
  const mColors=labels.map(l=>l==='FIU'?rgba(C.orange,0.7):rgba(C.teal,0.5));
  new Chart(ctx,{ type:'bar', data:{labels, datasets:[
    {label:'Base Raise %',data:raises,backgroundColor:bColors,borderRadius:4,stack:'a'},
    {label:'Merit Pool %',data:merits,backgroundColor:mColors,borderRadius:4,stack:'a'},
  ]}, options:{ responsive:true, maintainAspectRatio:false,
    plugins:{legend:{display:false}, tooltip:{callbacks:{label:c=>` ${c.dataset.label}: ${c.parsed.y}%`}}},
    scales:{x:{stacked:true,grid:{display:false}},y:{stacked:true,ticks:{callback:v=>`${v}%`},grid:{color:'rgba(0,0,0,0.05)'}}}
  }});
}

// ── REAL WAGE CALCULATOR ────────────────────────────────────────
function calcRealWage() {
  const base = parseFloat(document.getElementById('baseSalary').value)||75000;
  const cpiAdj = Math.round(base*1.265);
  const nominal = Math.round(base*1.035);
  const loss = cpiAdj-nominal;
  const lossPct = ((loss/cpiAdj)*100).toFixed(1);
  document.getElementById('nominalSalary').textContent = `$${nominal.toLocaleString()}`;
  document.getElementById('cpiSalary').textContent     = `$${cpiAdj.toLocaleString()}`;
  document.getElementById('realLoss').textContent      = `−$${loss.toLocaleString()}`;
  document.getElementById('realPct').textContent       = `−${lossPct}%`;
  document.getElementById('lossMessage').textContent   =
    `To maintain your 2019 purchasing power in Miami, your salary would need to be $${cpiAdj.toLocaleString()}. `+
    `Under the CBA you receive $${nominal.toLocaleString()} — a real loss of $${loss.toLocaleString()} (${lossPct}% below inflation). `+
    `Meanwhile Miami rents are up ~63% since 2019. This is the direct cost of the Sufficient Funds Clause.`;
  document.getElementById('calcResults').style.display='block';
}

// ── SALARY POOL COST MODELER ───────────────────────────────────
function runScenario() {
  const fte    = parseInt(document.getElementById('scBargUnit').value)||1200;
  const avgSal = parseInt(document.getElementById('scAvgSalary').value)||95000;
  const pct    = parseFloat(document.getElementById('scRaise').value)||5;
  const cost   = (fte*avgSal*pct/100)/1e6;
  const pctSt  = ((cost/FIU_STATE_APPROP)*100).toFixed(1);
  const pctEG  = ((cost/FIU_EG_BUDGET)*100).toFixed(2);
  const cfCov  = cost<=103.4 ? '✅ Fully covered by Carryforward arbitrage' : `Partial (${((103.4/cost)*100).toFixed(0)}% via CF)`;
  const dsoCov = cost<=13.3  ? '✅ Fully covered by DSO cost recovery' : `Partial (${((13.3/cost)*100).toFixed(0)}% via DSO)`;
  document.getElementById('scTotalCost').textContent = `$${cost.toFixed(1)}M`;
  document.getElementById('scPctState').textContent  = `${pctSt}% of E&G Approp.`;
  document.getElementById('scPctEG').textContent     = `${pctEG}% of E&G base`;
  document.getElementById('scCFCover').textContent   = cfCov;
  document.getElementById('scDSOCover').textContent  = dsoCov;
  document.getElementById('scenarioResults').style.display='flex';
}

// ── RECLASSIFICATION LEVERAGE MODELER ─────────────────────────
const MAX_FREED = CF_ELIGIBLE + DSO_MAX + CLIN_MAX + (5 * AUX_PER_PP); // $55.8M

function leverCalc() {
  const cfPct  = parseFloat(document.getElementById('lev-cf')?.value)||0;
  const dsoPct = parseFloat(document.getElementById('lev-dso')?.value)||0;
  const clinPct= parseFloat(document.getElementById('lev-clin')?.value)||0;
  const auxPP  = parseFloat(document.getElementById('lev-aux')?.value)||0;
  const fte    = parseInt(document.getElementById('lev-fte')?.value)||1200;
  const avgSal = parseInt(document.getElementById('lev-avg-sal')?.value)||95000;

  const cfFreed   = CF_ELIGIBLE * (cfPct/100);
  const dsoFreed  = DSO_MAX     * (dsoPct/100);
  const clinFreed = CLIN_MAX    * (clinPct/100);
  const auxFreed  = auxPP       * AUX_PER_PP;
  const total     = cfFreed+dsoFreed+clinFreed+auxFreed;
  const salaryPool= (fte*avgSal)/1e6;
  const raisePct  = (total/salaryPool)*100;

  // Target: cost of 4% raise
  const target4pct = salaryPool*0.04;

  // Display totals
  const el = id => document.getElementById(id);
  el('lev-cf-display')  && (el('lev-cf-display').textContent   = `${cfPct}%`);
  el('lev-dso-display') && (el('lev-dso-display').textContent  = `${dsoPct}%`);
  el('lev-clin-display')&& (el('lev-clin-display').textContent = `${clinPct}%`);
  el('lev-aux-display') && (el('lev-aux-display').textContent  = `${auxPP} pp`);

  el('lev-cf-freed')  && (el('lev-cf-freed').innerHTML   = `Frees: <strong>$${cfFreed.toFixed(1)}M</strong>`);
  el('lev-dso-freed') && (el('lev-dso-freed').innerHTML  = `Frees: <strong>$${dsoFreed.toFixed(1)}M</strong>`);
  el('lev-clin-freed')&& (el('lev-clin-freed').innerHTML = `Frees: <strong>$${clinFreed.toFixed(1)}M</strong>`);
  el('lev-aux-freed') && (el('lev-aux-freed').innerHTML  = `Frees: <strong>$${auxFreed.toFixed(1)}M</strong>`);

  el('lev-total-freed') && (el('lev-total-freed').textContent = `$${total.toFixed(1)}M`);
  el('lev-raise-pct')   && (el('lev-raise-pct').textContent   = `~${raisePct.toFixed(2)}%`);
  el('lev-raise-sub')   && (el('lev-raise-sub').textContent   = `for ${fte.toLocaleString()} FTE at $${avgSal.toLocaleString()} avg`);

  // Meter
  const fillPct = Math.min(100, (total/MAX_FREED)*100);
  const targetPct = Math.min(100, (target4pct/MAX_FREED)*100);
  el('lev-meter-pct') && (el('lev-meter-pct').textContent = `${((total/target4pct)*100).toFixed(0)}% of 4% raise cost`);
  if(el('levMeterFill'))   el('levMeterFill').style.width = `${fillPct}%`;
  if(el('levMeterTarget')) el('levMeterTarget').style.left = `${targetPct}%`;

  // Per-lever breakdown bars (relative to MAX_FREED)
  const barPct = v => `${Math.min(100,(v/MAX_FREED)*100).toFixed(1)}%`;
  el('lb-cf-bar')   && (el('lb-cf-bar').style.width   = barPct(cfFreed));
  el('lb-dso-bar')  && (el('lb-dso-bar').style.width  = barPct(dsoFreed));
  el('lb-clin-bar') && (el('lb-clin-bar').style.width = barPct(clinFreed));
  el('lb-aux-bar')  && (el('lb-aux-bar').style.width  = barPct(auxFreed));
  el('lb-cf-val')   && (el('lb-cf-val').textContent   = `$${cfFreed.toFixed(1)}M`);
  el('lb-dso-val')  && (el('lb-dso-val').textContent  = `$${dsoFreed.toFixed(1)}M`);
  el('lb-clin-val') && (el('lb-clin-val').textContent = `$${clinFreed.toFixed(1)}M`);
  el('lb-aux-val')  && (el('lb-aux-val').textContent  = `$${auxFreed.toFixed(1)}M`);

  // Verdict
  let verdict = '';
  if (total >= target4pct*1.5) verdict = `✅ <strong>All four levers at these settings fund a ${raisePct.toFixed(1)}% raise</strong> — more than enough. The administration has no fiscal excuse.`;
  else if (total >= target4pct) verdict = `✅ <strong>$${total.toFixed(1)}M freed supports a ${raisePct.toFixed(2)}% raise</strong> — covering the full 4% target. Use this in negotiations.`;
  else if (total >= target4pct*0.5) verdict = `⚠️ <strong>$${total.toFixed(1)}M freed (${((total/target4pct)*100).toFixed(0)}% of a 4% raise cost).</strong> Increase levers or combine with Article 11.I.F revision.`;
  else verdict = `💡 <strong>$${total.toFixed(1)}M freed so far.</strong> Raise levers — even CF arbitrage at 100% alone covers ${((CF_ELIGIBLE/(salaryPool*0.04))*100).toFixed(0)}% of a 4% raise cost.`;
  el('leverVerdict') && (el('leverVerdict').innerHTML = verdict);
}

function initLeverageModeler() {
  ['lev-cf','lev-dso','lev-clin','lev-aux','lev-fte','lev-avg-sal'].forEach(id=>{
    document.getElementById(id)?.addEventListener('input', leverCalc);
    document.getElementById(id)?.addEventListener('change', leverCalc);
  });
  leverCalc(); // run with defaults
}

// ── RECLASSIFY TABLE ───────────────────────────────────────────
function renderReclassifyTable() {
  const tbody=document.getElementById('reclassifyTableBody'); if(!tbody) return;
  const tc = {
    arbitrage:{bg:'rgba(22,163,74,0.12)', color:'#16a34a', label:'Carryforward Arbitrage'},
    capture:  {bg:'rgba(0,48,135,0.1)',   color:'#003087', label:'DSO Cost Recovery'},
    clinical: {bg:'rgba(8,145,178,0.1)',  color:'#0891b2', label:'Clinical Revenue Shift'},
    auxiliary:{bg:'rgba(124,58,237,0.1)', color:'#7c3aed', label:'Auxiliary Shared Services'},
    precedent:{bg:'rgba(178,34,52,0.1)',  color:'#B22234', label:'Auxiliary Precedent'},
    treasury: {bg:'rgba(200,151,42,0.12)',color:'#C8972A', label:'Treasury Earnings'},
    fee:      {bg:'rgba(217,119,6,0.1)',  color:'#d97706', label:'Fee Establishment'},
  };
  tbody.innerHTML=DATA.reclassifiable.map(i=>{
    const t=tc[i.type]||{bg:'#f0f0f0',color:'#333',label:i.type};
    return `<tr><td><strong>${i.name}</strong><div style="font-size:0.78rem;color:#64748b;margin-top:2px">${i.note}</div></td>
      <td><strong style="color:#003087">$${i.amount.toFixed(1)}M</strong></td>
      <td><span style="background:${t.bg};color:${t.color};padding:0.2rem 0.55rem;border-radius:12px;font-size:0.72rem;font-weight:700;white-space:nowrap">${t.label}</span></td></tr>`;
  }).join('');
  const total=DATA.reclassifiable.reduce((s,i)=>s+i.amount,0);
  const tfoot=document.getElementById('reclassifyTableFoot');
  if(tfoot) tfoot.innerHTML=`<tr style="border-top:2px solid #e2e8f0"><td><strong>Total Identifiable Reclassifiable Pool</strong></td><td><strong style="color:#16a34a;font-size:1.05rem">$${total.toFixed(1)}M</strong></td><td><span style="font-size:0.78rem;color:#64748b">vs. ~$5–7M typical raise cost</span></td></tr>`;
}

// ── FILE UPLOAD ────────────────────────────────────────────────
function initUpload() {
  const zone=document.getElementById('uploadZone'),input=document.getElementById('fileUpload'),list=document.getElementById('uploadedFiles');
  if(!zone||!input||!list) return;
  zone.addEventListener('dragover',e=>{e.preventDefault();zone.classList.add('drag-over');});
  zone.addEventListener('dragleave',()=>zone.classList.remove('drag-over'));
  zone.addEventListener('drop',e=>{e.preventDefault();zone.classList.remove('drag-over');handleFiles(e.dataTransfer.files);});
  input.addEventListener('change',()=>handleFiles(input.files));
  function handleFiles(files){
    Array.from(files).forEach(f=>{
      const size=f.size>1e6?`${(f.size/1e6).toFixed(1)} MB`:`${(f.size/1024).toFixed(0)} KB`;
      const item=document.createElement('div');
      item.className='uploaded-file-item';
      item.innerHTML=`<span>📄</span><span style="flex:1"><strong>${f.name}</strong> · ${size}</span><span style="color:#16a34a;font-size:0.78rem;font-weight:700">✓ Loaded</span>`;
      list.appendChild(item);
    });
  }
}

// ── INIT ───────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  const s=document.createElement('style');
  s.textContent=`.chart-legend{display:flex;flex-wrap:wrap;gap:.6rem 1rem;margin-top:1rem}.legend-item{display:flex;align-items:center;gap:.35rem;font-size:.78rem;color:#64748b}.legend-dot{width:10px;height:10px;border-radius:50%;flex-shrink:0}`;
  document.head.appendChild(s);

  bindNav();
  bindChartControls();
  initUpload();
  renderReclassifyTable();

  document.getElementById('calcBtn') ?.addEventListener('click', calcRealWage);
  document.getElementById('modelBtn')?.addEventListener('click', runScenario);

  showPage('dashboard');
});
