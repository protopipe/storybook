window.protopipeAbi.registerRfa("p_cockpit_v1", (function(context,partials){
const get=(obj,parts)=>{for(const part of parts){if(obj==null||!Object.prototype.hasOwnProperty.call(Object(obj),part))return undefined;obj=obj[part];}return obj;};
const str=v=>v==null?'':String(v);
const esc=v=>str(v).replace(/[&<>"'`=]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#x27;','`':'&#x60;','=':'&#x3D;'}[c]));
const truth=v=>!!v&&(!Array.isArray(v)||v.length>0);
const list=v=>Array.isArray(v)?Array.from(v,(item,key)=>[key,item]):v&&typeof v==='object'?Object.values(v).map((item,key)=>[key,item]):[];
const indent=(text,prefix)=>prefix?text.split('\n').map((line,i,lines)=>i===lines.length-1&&!line?'':prefix+line).join('\n'):text;
let out='';out+="<!doctype html>\n<html lang=\"en\">\n<head>\n  <meta charset=\"UTF-8\">\n  <meta name=\"viewport\" content=\"width=device-width, initial-scale=1.0\">\n  <title>";
out+=esc(get(context["data"],["title"]));
out+="</title>\n  <style>\n:root{\n  --bg:#081a17;\n  --panel:#0d2420;\n  --panel2:#102b27;\n  --line:rgba(247,67,110,.18);\n  --line-soft:rgba(255,255,255,.07);\n  --text:#e9f3f0;\n  --muted:#8fa8a1;\n  --dim:#607770;\n  --red0:#de083d;\n  --red1:#e61b4d;\n  --red2:#ee2f5d;\n  --red3:#f7436e;\n  --ok:#c7efe1;\n  --warn:#f1c98f;\n  --bad:#f092a5;\n  --shadow:0 24px 80px rgba(0,0,0,.38);\n}\n*{box-sizing:border-box}\nbody{\n  margin:0;\n  background:\n    radial-gradient(circle at 18% 10%, rgba(222,8,61,.16), transparent 28%),\n    radial-gradient(circle at 80% 5%, rgba(247,67,110,.10), transparent 30%),\n    linear-gradient(135deg,#06120f,#081a17 45%,#0b1f1b);\n  color:var(--text);\n  font-family:Inter, \"Helvetica Neue\", Arial, sans-serif;\n}\nbody:before{\n  content:\"\";\n  position:fixed; inset:0; pointer-events:none;\n  background-image:\n    linear-gradient(rgba(255,255,255,.035) 1px, transparent 1px),\n    linear-gradient(90deg, rgba(255,255,255,.035) 1px, transparent 1px);\n  background-size:48px 48px;\n  mask-image:linear-gradient(to bottom,rgba(0,0,0,.8),transparent 90%);\n}\n.app{max-width:1440px;margin:0 auto;padding:24px}\n.topbar{\n  display:flex;align-items:center;justify-content:space-between;\n  padding:16px 20px;border:1px solid var(--line-soft);\n  background:rgba(13,36,32,.72);backdrop-filter:blur(16px);\n  border-radius:24px;box-shadow:var(--shadow);position:sticky;top:16px;z-index:10;\n}\n.logo{\n  display:flex;\n  align-items:center;\n  gap:14px;\n}\n\n.logo-img{\n  height:42px;\n  width:auto;\n  display:block;\n\n  filter:\n    drop-shadow(0 0 12px rgba(247,67,110,.25))\n    drop-shadow(0 0 28px rgba(247,67,110,.12));\n}\n\n.brand b{font-size:18px;letter-spacing:.12em;text-transform:uppercase}\n.brand span{display:block;color:var(--muted);font-size:11px;margin-top:3px}\n.controls{display:flex;gap:10px;align-items:center;flex-wrap:wrap}\n.chip,select{\n  background:rgba(255,255,255,.045);color:var(--text);\n  border:1px solid var(--line-soft);border-radius:999px;\n  padding:10px 13px;font-size:12px;letter-spacing:.04em;\n}\n.chip.active{border-color:rgba(247,67,110,.6);box-shadow:0 0 18px rgba(247,67,110,.16);color:#fff}\n.mode{background:rgba(222,8,61,.16);border-color:rgba(247,67,110,.42)}\n.hero{display:flex;justify-content:space-between;gap:28px;margin:28px 0 18px}\nh1{font-size:38px;line-height:1.05;margin:0;letter-spacing:-.04em}\nh2{font-size:18px;margin:0}\n.lead{max-width:720px;color:var(--muted);line-height:1.55}\n.direction{\n  display:grid;grid-template-columns:1.08fr 1.72fr;gap:16px;margin:18px 0 22px\n}\n.direction-card,.reality-card,.card,.side{\n  border:1px solid var(--line-soft);border-radius:22px;\n  background:linear-gradient(180deg,rgba(16,43,39,.88),rgba(8,26,23,.82));\n  box-shadow:0 16px 50px rgba(0,0,0,.22);\n}\n.direction-card,.reality-card{padding:18px;min-height:210px}\n.section-head{display:flex;align-items:flex-start;justify-content:space-between;gap:14px;margin-bottom:16px}\n.section-head p{margin:4px 0 0;color:var(--muted);font-size:12px;line-height:1.4}\n.pill{\n  display:inline-flex;align-items:center;gap:6px;white-space:nowrap;\n  border:1px solid var(--line-soft);border-radius:999px;\n  padding:7px 10px;background:rgba(255,255,255,.04);\n  font-size:11px;color:var(--muted);\n}\n.overall-layout{display:grid;grid-template-columns:128px 1fr;gap:18px;align-items:start;margin-top:12px}\n.ring{\n  width:128px;height:128px;border-radius:50%;\n  background:conic-gradient(var(--red3) 0 259deg,rgba(255,255,255,.08) 259deg 360deg);\n  display:grid;place-items:center;box-shadow:0 0 42px rgba(247,67,110,.16);position:relative;\n}\n.ring:before{\n  content:\"\";position:absolute;inset:13px;border-radius:50%;\n  background:linear-gradient(180deg,#102b27,#081a17);border:1px solid var(--line-soft);\n}\n.ring b{position:relative;font-size:30px}\n.ring span{position:relative;font-size:12px;color:var(--muted);display:block}\n.status-list{display:grid;gap:10px}\n.status-row{display:flex;justify-content:space-between;gap:12px;font-size:13px;color:var(--muted)}\n.status-row strong{color:var(--text)}\n.experiment-node{\n  fill:var(--warn);stroke:#102b27;stroke-width:3;cursor:help;\n  transition:r .15s ease,filter .15s ease;\n}\n.experiment-node:hover{r:5px;filter:drop-shadow(0 0 4px rgba(241,201,143,.8))}\n.capacity-summary{\n  grid-column:1 / -1;border:1px solid var(--line-soft);border-radius:15px;\n  padding:11px 12px;background:rgba(255,255,255,.035);\n}\n.capacity-summary-top{display:flex;justify-content:space-between;align-items:flex-end;gap:12px;margin-bottom:8px}\n.capacity-summary-top strong{font-size:18px}\n.capacity-segments{\n  height:8px;display:flex;overflow:hidden;border-radius:999px;background:rgba(255,255,255,.08);\n}\n.capacity-segments i{\n  position:static;height:100%;display:block;border-radius:0;\n  background:linear-gradient(90deg,var(--red0),var(--red3));opacity:var(--o);\n}\n.capacity-note{margin-top:7px;font-size:10px;color:var(--muted)}\n.financial-mini-grid{display:grid;grid-column:1 / -1;gap:7px;margin-top:0}\n.financial-mini{\n  display:grid;grid-template-columns:92px 94px 1fr;gap:10px;align-items:center;\n  border:1px solid var(--line-soft);border-radius:14px;padding:8px 10px;\n  background:rgba(255,255,255,.032);min-height:42px;\n}\n.financial-mini .label{font-size:10px}\n.mini-value{font-size:15px;font-weight:800;white-space:nowrap}\n.mini-delta{\n  font-size:10px;color:var(--muted);white-space:nowrap;overflow:hidden;text-overflow:ellipsis;\n}\n.mini-spark{width:100%;height:30px;overflow:visible}\n.financial-event{\n  fill:var(--warn);stroke:#102b27;stroke-width:2.5;cursor:help;\n  transition:r .15s ease,filter .15s ease;\n}\n.financial-event:hover{r:5px;filter:drop-shadow(0 0 4px rgba(241,201,143,.8))}\n.reality-signal-grid{display:grid;grid-template-columns:repeat(2,1fr);gap:12px}\n.signal-quadrant{\n  border:1px solid var(--line-soft);border-radius:18px;padding:13px;\n  background:radial-gradient(circle at 100% 0%,rgba(247,67,110,.09),transparent 44%),rgba(255,255,255,.035);\n  min-height:154px;\n}\n.signal-top{display:flex;justify-content:space-between;gap:12px;align-items:flex-start;margin-bottom:10px}\n.signal-title{font-size:12px;font-weight:800;line-height:1.25}\n.signal-confidence{text-align:right}\n.signal-confidence strong{display:block;font-size:23px;line-height:1}\n.signal-confidence span{\n  display:block;font-size:10px;color:var(--muted);margin-top:3px;\n  text-transform:uppercase;letter-spacing:.08em;\n}\n.signal-meta{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:8px 0 10px}\n.signal-metric{border:1px solid var(--line-soft);border-radius:12px;padding:8px;background:rgba(0,0,0,.12)}\n.signal-metric span{display:block;font-size:10px;color:var(--muted);text-transform:uppercase;letter-spacing:.08em}\n.signal-metric strong{display:block;margin-top:4px;font-size:14px}\n.signal-quadrant .bar{height:6px}\n.signal-quadrant .bar i{left:0;right:auto}\n.metric-list{display:grid;gap:6px;margin-top:10px}\n.metric-change{display:grid;grid-template-columns:18px 1fr auto;gap:7px;align-items:center;font-size:11px;color:var(--muted)}\n.metric-change b{color:var(--text);font-weight:700}\n.metric-change em{font-style:normal;color:var(--muted)}\n.metric-arrow{\n  width:18px;height:18px;display:grid;place-items:center;border-radius:50%;\n  background:rgba(255,255,255,.055);color:var(--red3);font-size:12px;\n}\n.label{font-size:11px;color:var(--muted);text-transform:uppercase;letter-spacing:.12em}\n.spark{width:100%;height:42px;margin-top:8px}\n.main{display:grid;grid-template-columns:1fr 330px;gap:18px;align-items:start}\n.grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px}\n.card{\n  padding:18px;cursor:pointer;position:relative;overflow:hidden;\n  transition:.2s transform,.2s border-color,.2s background;\n}\n.card:hover,.card.selected{\n  transform:translateY(-2px);\n  border-color:rgba(247,67,110,.48);\n  background:linear-gradient(180deg,rgba(20,54,48,.96),rgba(8,26,23,.9));\n}\n.card.selected:before{\n  content:\"\";position:absolute;left:0;top:0;bottom:0;width:3px;\n  background:linear-gradient(var(--red0),var(--red3));\n}\n.card-head{display:flex;justify-content:space-between;gap:12px;margin-bottom:14px}\n.title{font-size:18px;font-weight:800}\n.strategy-link{\n  position:relative;display:inline-flex;align-items:center;gap:5px;\n  color:var(--text);text-decoration:none;transition:color .2s ease;\n}\n.strategy-link:after{\n  content:\"\";position:absolute;left:0;right:0;bottom:-3px;height:1px;\n  background:var(--red3);transform:scaleX(0);transform-origin:left;\n  transition:transform .2s ease;\n}\n.strategy-link:hover,.strategy-link:focus-visible{color:#fff}\n.strategy-link:hover:after,.strategy-link:focus-visible:after{transform:scaleX(1)}\n.strategy-link .link-icon{font-size:13px;color:var(--muted);transition:color .2s ease,transform .2s ease}\n.strategy-link:hover .link-icon,.strategy-link:focus-visible .link-icon{color:var(--red3);transform:translate(1px,-1px)}\n.meta{font-size:12px;color:var(--muted);margin-top:6px}\n.priority{font-size:11px;padding:7px 10px;border-radius:999px;border:1px solid rgba(247,67,110,.36);height:max-content}\n.levers{display:grid;grid-template-columns:repeat(3,1fr);gap:10px;margin:14px 0}\n.lever{padding:12px;border:1px solid var(--line-soft);border-radius:16px;background:rgba(255,255,255,.035)}\n.lever b{display:block;font-size:20px;margin-top:4px}\n.lever .sub{display:block;font-size:10px;color:var(--muted);margin-top:4px;white-space:nowrap}\n.budget-bar,.capacity-bar{\n  height:5px;background:rgba(255,255,255,.08);border-radius:999px;overflow:hidden;margin-top:8px;\n}\n.budget-bar i,.capacity-bar i{\n  display:block;height:100%;border-radius:999px;background:linear-gradient(90deg,var(--red0),var(--red3));\n}\n.budget-position .minirow strong{color:var(--text)}\n.clusters{display:grid;grid-template-columns:repeat(3,1fr);gap:9px;margin:14px 0}\n.cluster{border:1px solid var(--line-soft);border-radius:16px;padding:11px;background:rgba(0,0,0,.12)}\n.cluster h4{margin:0 0 5px;font-size:12px}\n.cluster-question{min-height:28px;margin:0 0 8px;color:var(--dim);font-size:9px;line-height:1.35}\n.minirow{display:flex;justify-content:space-between;font-size:11px;color:var(--muted);margin:5px 0}\n.bar{position:relative;height:5px;background:rgba(255,255,255,.08);border-radius:999px;overflow:hidden;margin-top:8px}\n.bar i{position:absolute;top:0;bottom:0;background:linear-gradient(90deg,var(--red0),var(--red3));border-radius:999px}\n.positive .bar i{left:0;right:auto}\n.negative .bar i{left:auto;right:0}\n.negative .bar i{background:linear-gradient(270deg,var(--red0),var(--red3))}\n.bar-label{margin-top:5px;color:var(--dim);font-size:9px;line-height:1.25}\n.risk-status{margin-top:8px;padding-top:7px;border-top:1px solid var(--line-soft);color:var(--warn);font-size:9px;line-height:1.25}\n.momentum{display:block;width:100%;margin-top:12px}\n.momentum .spark{display:block;width:100%;height:58px}\n.mstate{font-size:12px;color:var(--muted)}\n.kpis{display:flex;flex-wrap:wrap;gap:6px;margin-top:12px}\n.kpi{font-size:11px;padding:6px 8px;border-radius:999px;background:rgba(255,255,255,.055);color:#bdd2cc}\n.kpi.pos{border:1px solid rgba(199,239,225,.25)}\n.kpi.neg{border:1px solid rgba(240,146,165,.28)}\n.kpi.ext{border:1px solid rgba(241,201,143,.28)}\n.side{padding:18px;position:sticky;top:104px}\n.side h2{margin:0 0 14px;font-size:18px}\n.focusbox{padding:14px;border:1px solid var(--line-soft);border-radius:16px;margin:12px 0;background:rgba(255,255,255,.035)}\n.focusbox b{display:block;font-size:12px;color:var(--muted);text-transform:uppercase;letter-spacing:.1em;margin-bottom:7px}\n.question{font-size:18px;line-height:1.35}\n.strategy-cta{\n  display:flex;align-items:center;justify-content:space-between;\n  margin-top:14px;padding-top:12px;border-top:1px solid var(--line-soft);\n  color:var(--text);font-size:12px;font-weight:800;text-decoration:none;\n  transition:color .2s ease;\n}\n.strategy-cta span{transition:transform .2s ease}\n.strategy-cta:hover,.strategy-cta:focus-visible{color:var(--red3)}\n.strategy-cta:hover span,.strategy-cta:focus-visible span{transform:translateX(3px)}\n.annotations{font-size:10px;fill:var(--muted)}\n@media(max-width:1180px){\n  .direction{grid-template-columns:1fr}\n  .main,.hero{grid-template-columns:1fr;display:block}\n  .side{position:static;margin-top:18px}\n}\n@media(max-width:900px){\n  .grid,.reality-signal-grid{grid-template-columns:1fr}\n  .overall-layout,.financial-mini{grid-template-columns:1fr}\n}\n/* The pitch opens on the dashboard, with strategies below the fold. */\n.pitch-overview {max-width:none;padding:12px;--muted:#b6ccc5}\n.pitch-overview .hero {display:none}\n.pitch-overview .topbar {position:static;padding:8px 16px}\n.pitch-overview .direction {margin:10px 0 0}\n.pitch-overview .overall-layout {gap:12px}\n.pitch-overview .financial-mini {grid-template-columns:92px 146px 1fr}\n.pitch-overview .main {margin-top:22px}\n@media print {\n  .pitch-overview .main {display:none}\n}\n\n/* Static RFA adaptation: no click handler on cards; only links are actionable. */\n.card{cursor:default}\n.ring{background:conic-gradient(var(--red3) calc(var(--health-score)*3.6deg),rgba(255,255,255,.08) 0)}\n.app > *, .direction > *, .main > *, .grid > *{min-width:0}\n@media(max-width:900px){\n .topbar{flex-wrap:wrap;gap:14px}\n .controls{gap:7px}\n .section-head{flex-wrap:wrap}\n .pitch-overview .financial-mini{grid-template-columns:92px 1fr}\n .financial-mini .mini-spark{grid-column:1 / -1}\n}\n@media(max-width:560px){\n .brand b{font-size:14px}\n .logo{gap:10px}\n .levers,.clusters{grid-template-columns:1fr}\n .lever .sub{white-space:normal}\n .metric-change{grid-template-columns:18px minmax(0,1fr) auto}\n .metric-change b{overflow-wrap:anywhere}\n .signal-top{flex-wrap:wrap}\n}\n</style>\n</head>\n<body>\n<div class=\"app pitch-overview\" id=\"overview\">\n  <nav class=\"topbar\">\n    <div class=\"logo\">\n      <img src=\"./assets/protopipe-logo-color-small.svg\" alt=\"";
out+=esc(get(context["data"],["brand","name"]));
out+="\" class=\"logo-img\">\n      <div class=\"brand\"><b>";
out+=esc(get(context["data"],["brand","name"]));
out+="</b><span>";
out+=esc(get(context["data"],["brand","subtitle"]));
out+="</span></div>\n    </div>\n    <div class=\"controls\" aria-label=\"Display settings (static preview)\">\n";
{const entries=list(get(context["data"],["controls"]));if(!entries.length){}for(const [key,item] of entries){out+="        <span class=\"chip ";
if(truth(get(item,["active"]))){out+="active ";}else{}
out+=esc(get(item,["type"]));
out+="\">";
out+=esc(get(item,["label"]));
out+="</span>\n";}}
out+="    </div>\n  </nav>\n\n  <section class=\"hero\">\n    <div>\n      <h1>";
out+=esc(get(context["data"],["hero","title"]));
out+="</h1>\n      <p class=\"lead\">";
out+=esc(get(context["data"],["hero","description"]));
out+="</p>\n    </div>\n  </section>\n\n  <section class=\"direction\">\n    <article class=\"direction-card\">\n      <div class=\"section-head\">\n        <div>\n          <h2>";
out+=esc(get(context["data"],["direction","health","title"]));
out+="</h2>\n          <p>";
out+=esc(get(context["data"],["direction","health","description"]));
out+="</p>\n        </div>\n        <span class=\"pill\">";
out+=esc(get(context["data"],["direction","health","tag"]));
out+="</span>\n      </div>\n\n      <div class=\"overall-layout\">\n        <div class=\"ring\" style=\"--health-score:";
out+=esc(get(context["data"],["direction","health","score"]));
out+="\"><div><b>";
out+=esc(get(context["data"],["direction","health","score"]));
out+="</b><span>";
out+=esc(get(context["data"],["direction","health","label"]));
out+="</span></div></div>\n        <div>\n          <div class=\"status-list\">\n";
{const entries=list(get(context["data"],["direction","health","statusRows"]));if(!entries.length){}for(const [key,item] of entries){out+="            <div class=\"status-row\"><span>";
out+=esc(get(item,["label"]));
out+="</span><strong>";
out+=esc(get(item,["value"]));
out+="</strong></div>\n";}}
out+="          </div>\n        </div>\n\n        <div class=\"capacity-summary\">\n          <div class=\"capacity-summary-top\">\n            <div>\n              <div class=\"label\">Portfolio Capacity</div>\n              <div class=\"capacity-note\">";
out+=esc(get(context["data"],["direction","health","capacityNote"]));
out+="</div>\n            </div>\n            <strong>";
out+=esc(get(context["data"],["direction","health","capacityPercent"]));
out+="</strong>\n          </div>\n          <div class=\"capacity-segments\">\n";
{const entries=list(get(context["data"],["direction","health","capacitySegments"]));if(!entries.length){}for(const [key,item] of entries){out+="            <i style=\"width:";
out+=esc(get(item,["width"]));
out+="%;--o:";
out+=esc(get(item,["opacity"]));
out+="\"></i>\n";}}
out+="          </div>\n          <div class=\"capacity-note\">";
out+=esc(get(context["data"],["direction","health","capacityBreakdown"]));
out+="</div>\n        </div>\n\n        <div class=\"financial-mini-grid\">\n";
{const entries=list(get(context["data"],["direction","health","financialCards"]));if(!entries.length){}for(const [key,item] of entries){out+="        <div class=\"financial-mini\">\n          <div class=\"label\">";
out+=esc(get(item,["label"]));
out+="</div>\n          <div><div class=\"mini-value\">";
out+=esc(get(item,["value"]));
out+="</div><div class=\"mini-delta\">";
out+=esc(get(item,["delta"]));
out+="</div></div>\n";
{const rendered=partials.include("organisms/trend/v1",{...context,"data":get(item,["chart"]),rfaIndex:key},key);out+=indent(str(rendered),"          ");}
out+="        </div>\n";}}
out+="        </div>\n      </div>\n    </article>\n\n    <article class=\"reality-card\">\n      <div class=\"section-head\">\n        <div>\n          <h2>";
out+=esc(get(context["data"],["direction","reality","title"]));
out+="</h2>\n          <p>";
out+=esc(get(context["data"],["direction","reality","description"]));
out+="</p>\n        </div>\n        <span class=\"pill\">";
out+=esc(get(context["data"],["direction","reality","tag"]));
out+="</span>\n      </div>\n\n      <div class=\"reality-signal-grid\">\n";
{const entries=list(get(context["data"],["direction","reality","quadrants"]));if(!entries.length){}for(const [key,item] of entries){out+="        <div class=\"signal-quadrant\">\n          <div class=\"signal-top\"><div class=\"signal-title\">";
out+=esc(get(item,["title"]));
out+="</div><div class=\"signal-confidence\"><strong>";
out+=esc(get(item,["confidence"]));
out+="%</strong><span>Confidence</span></div></div>\n          <div class=\"signal-meta\"><div class=\"signal-metric\"><span>Overall Trend</span><strong>";
out+=esc(get(item,["trend"]));
out+="</strong></div><div class=\"signal-metric\"><span>Signals</span><strong>";
out+=esc(get(item,["signals"]));
out+="</strong></div></div>\n          <div class=\"bar\"><i style=\"width:";
out+=esc(get(item,["confidence"]));
out+="%\"></i></div>\n          <div class=\"metric-list\">\n";
{const entries=list(get(item,["metrics"]));if(!entries.length){}for(const [key,item] of entries){out+="            <div class=\"metric-change\"><span class=\"metric-arrow\">";
out+=esc(get(item,["arrow"]));
out+="</span><b>";
out+=esc(get(item,["label"]));
out+="</b><em>";
out+=esc(get(item,["value"]));
out+="</em></div>\n";}}
out+="          </div>\n        </div>\n";}}
out+="      </div>\n    </article>\n  </section>\n\n  <main class=\"main\">\n    <section class=\"grid\" id=\"strategyGrid\">\n";
{const entries=list(get(context["data"],["strategies"]));if(!entries.length){}for(const [key,item] of entries){out+="";
{const rendered=partials.include("organisms/strategy-card/v1",{...context,"data":get(item,[]),rfaIndex:key},key);out+=indent(str(rendered),"        ");}
out+="";}}
out+="    </section>\n\n    <aside class=\"side\">\n      <h2 id=\"detailTitle\">";
out+=esc(get(context["data"],["detail","title"]));
out+="</h2>\n      <div class=\"focusbox budget-position\">\n        <b>Budget Position</b>\n        <div class=\"minirow\"><span>Allocated</span><strong>";
out+=esc(get(context["data"],["detail","budget","allocated"]));
out+="</strong></div>\n        <div class=\"minirow\"><span>Spent</span><strong>";
out+=esc(get(context["data"],["detail","budget","spent"]));
out+="</strong></div>\n        <div class=\"minirow\"><span>Remaining</span><strong>";
out+=esc(get(context["data"],["detail","budget","remaining"]));
out+="</strong></div>\n        <div class=\"budget-bar\"><i style=\"width:";
out+=esc(get(context["data"],["detail","budget","burnRate"]));
out+="%\"></i></div>\n      </div>\n";
{const entries=list(get(context["data"],["detail","blocks"]));if(!entries.length){}for(const [key,item] of entries){out+="      <div class=\"focusbox ";
out+=esc(get(item,["class"]));
out+="\"><b>";
out+=esc(get(item,["title"]));
out+="</b><span>";
out+=esc(get(item,["value"]));
out+="</span></div>\n";}}
out+="      <div class=\"focusbox\">\n        <b>Next Executive Review Question</b>\n        <div class=\"question\" id=\"question\">";
out+=esc(get(context["data"],["detail","question"]));
out+="</div>\n        <a class=\"strategy-cta\" id=\"strategyCta\" href=\"#";
out+=esc(get(context["data"],["detail","ctaTarget"]));
out+="\">Open Full Strategy <span aria-hidden=\"true\">→</span></a>\n      </div>\n    </aside>\n  </main>\n</div>\n\n</body>\n</html>\n";
return out;}));
