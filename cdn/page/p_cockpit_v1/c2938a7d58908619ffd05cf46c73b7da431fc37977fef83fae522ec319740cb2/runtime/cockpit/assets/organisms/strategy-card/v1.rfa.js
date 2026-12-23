window.protopipeAbi.registerRfa("organisms/strategy-card/v1", (function(context,partials){
const get=(obj,parts)=>{for(const part of parts){if(obj==null||!Object.prototype.hasOwnProperty.call(Object(obj),part))return undefined;obj=obj[part];}return obj;};
const str=v=>v==null?'':String(v);
const esc=v=>str(v).replace(/[&<>"'`=]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#x27;','`':'&#x60;','=':'&#x3D;'}[c]));
const truth=v=>!!v&&(!Array.isArray(v)||v.length>0);
const list=v=>Array.isArray(v)?Array.from(v,(item,key)=>[key,item]):v&&typeof v==='object'?Object.values(v).map((item,key)=>[key,item]):[];
const indent=(text,prefix)=>prefix?text.split('\n').map((line,i,lines)=>i===lines.length-1&&!line?'':prefix+line).join('\n'):text;
let out='';out+="<article id=\"";
out+=esc(get(context["data"],["slug"]));
out+="\" class=\"card ";
if(truth(get(context["data"],["selected"]))){out+="selected";}else{}
out+="\" data-i=\"";
out+=esc(context.rfaIndex);
out+="\">\n  <div class=\"card-head\"><div><div class=\"title\"><a class=\"strategy-link\" href=\"#";
out+=esc(get(context["data"],["slug"]));
out+="\" aria-label=\"Open ";
out+=esc(get(context["data"],["name"]));
out+=" strategy\">";
out+=esc(get(context["data"],["name"]));
out+="<span class=\"link-icon\" aria-hidden=\"true\">↗</span></a></div><div class=\"meta\">";
out+=esc(get(context["data"],["timeline"]));
out+=" · Owner ";
out+=esc(get(context["data"],["owner"]));
out+="</div></div><div class=\"priority\">";
out+=esc(get(context["data"],["priority"]));
out+="</div></div>\n  <div class=\"levers\">\n    <div class=\"lever\"><span class=\"label\">Budget</span><b>";
out+=esc(get(context["data"],["budget"]));
out+="</b><span class=\"sub\">";
out+=esc(get(context["data"],["remaining"]));
out+=" remaining · ";
out+=esc(get(context["data"],["burnRate"]));
out+="% burn rate</span><div class=\"budget-bar\"><i style=\"width:";
out+=esc(get(context["data"],["burnRate"]));
out+="%\"></i></div></div>\n    <div class=\"lever\"><span class=\"label\">Capacity</span><b>";
out+=esc(get(context["data"],["capacity"]));
out+="</b><span class=\"sub\">Portfolio allocation</span><div class=\"capacity-bar\"><i style=\"width:";
out+=esc(get(context["data"],["capacityPercent"]));
out+="%\"></i></div></div>\n    <div class=\"lever\"><span class=\"label\">Priority</span><b>";
out+=esc(get(context["data"],["priority"]));
out+="</b><span class=\"sub\">Executive rank</span></div>\n  </div>\n  <div class=\"clusters\">\n";
{const entries=list(get(context["data"],["clusters"]));if(!entries.length){}for(const [key,item] of entries){out+="    <div class=\"cluster ";
out+=esc(get(item,["type"]));
out+="\"><h4>";
out+=esc(get(item,["title"]));
out+="</h4><p class=\"cluster-question\">";
out+=esc(get(item,["question"]));
out+="</p>\n      ";
{const entries=list(get(item,["items"]));if(!entries.length){}for(const [key,item] of entries){out+="<div class=\"minirow\"><span>";
out+=esc(get(item,["label"]));
out+="</span><b>";
out+=esc(get(item,["value"]));
out+="</b></div>";}}
out+="\n      <div class=\"bar\"><i style=\"width:";
out+=esc(get(item,["barWidth"]));
out+="%\"></i></div>\n      <div class=\"bar-label\">";
out+=esc(get(item,["barLabel"]));
out+="</div>\n      ";
if(truth(get(item,["footer"]))){out+="<div class=\"risk-status\">";
out+=esc(get(item,["footer"]));
out+="</div>";}else{}
out+="\n    </div>\n";}}
out+="  </div>\n  <div class=\"momentum\"><div><div class=\"label\">Momentum · 90d</div><div class=\"mstate\">";
out+=esc(get(context["data"],["momentum","status"]));
out+=" · KPI Matching</div>";
{const rendered=partials.include("organisms/trend/v1",{...context,"data":get(context["data"],["chart"]),rfaIndex:context.rfaIndex},undefined);out+=indent(str(rendered),"");}
out+="</div></div>\n  <div class=\"kpis\">";
{const entries=list(get(context["data"],["kpis"]));if(!entries.length){}for(const [key,item] of entries){out+="<span class=\"kpi ";
out+=esc(get(item,["type"]));
out+="\">";
out+=esc(get(item,["label"]));
out+="</span>";}}
out+="</div>\n</article>\n";
return out;}));
