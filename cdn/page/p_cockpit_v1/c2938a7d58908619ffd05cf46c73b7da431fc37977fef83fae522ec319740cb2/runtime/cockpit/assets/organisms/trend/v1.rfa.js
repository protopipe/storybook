window.protopipeAbi.registerRfa("organisms/trend/v1", (function(context,partials){
const get=(obj,parts)=>{for(const part of parts){if(obj==null||!Object.prototype.hasOwnProperty.call(Object(obj),part))return undefined;obj=obj[part];}return obj;};
const str=v=>v==null?'':String(v);
const esc=v=>str(v).replace(/[&<>"'`=]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#x27;','`':'&#x60;','=':'&#x3D;'}[c]));
const truth=v=>!!v&&(!Array.isArray(v)||v.length>0);
const list=v=>Array.isArray(v)?Array.from(v,(item,key)=>[key,item]):v&&typeof v==='object'?Object.values(v).map((item,key)=>[key,item]):[];
const indent=(text,prefix)=>prefix?text.split('\n').map((line,i,lines)=>i===lines.length-1&&!line?'':prefix+line).join('\n'):text;
let out='';out+="<svg class=\"";
out+=esc(get(context["data"],["kind"]));
out+="\" viewBox=\"0 0 ";
out+=esc(get(context["data"],["width"]));
out+=" ";
out+=esc(get(context["data"],["height"]));
out+="\" role=\"img\" aria-label=\"Trend with experiment markers\">\n  <path d=\"";
out+=esc(get(context["data"],["path"]));
out+="\" fill=\"none\" stroke=\"var(--red3)\" stroke-width=\"2\" />\n";
{const entries=list(get(context["data"],["markers"]));if(!entries.length){}for(const [key,item] of entries){out+="  <circle class=\"financial-event\" cx=\"";
out+=esc(get(item,["x"]));
out+="\" cy=\"";
out+=esc(get(item,["y"]));
out+="\" r=\"3.5\"><title>";
out+=esc(get(item,["label"]));
out+="</title></circle>\n  ";
if(truth(get(item,["labelX"]))){out+="<text x=\"";
out+=esc(get(item,["labelX"]));
out+="\" y=\"";
out+=esc(get(item,["labelY"]));
out+="\" class=\"annotations\">";
out+=esc(get(item,["label"]));
out+="</text>";}else{}
out+="\n";}}
out+="</svg>\n";
return out;}));
