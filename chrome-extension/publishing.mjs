import {wavEncode} from "./core.mjs";
const enc=new TextEncoder(),dec=new TextDecoder("utf-8",{fatal:true});
const MAX=512*1024*1024;
export function pronunciation(text,dictionary=""){
 const rules=new Map();
 for(const line of dictionary.split(/\r?\n/)){const i=line.indexOf("=");if(i<=0)continue;const a=line.slice(0,i).trim(),b=line.slice(i+1).trim();if(a&&b&&a.length<=120&&b.length<=240)rules.set(a,b);}
 if(!rules.size)return text;
 const escape=s=>s.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
 const pattern=Array.from(rules.keys()).sort((a,b)=>b.length-a.length).map(escape).join("|");
 return text.replace(new RegExp("(?<![\\p{L}\\p{N}_])(?:"+pattern+")(?![\\p{L}\\p{N}_])","gu"),v=>rules.get(v));
}
export function chapterParts(text){
 const lines=text.replace(/\r\n/g,"\n").split("\n"),out=[];let name="Mở đầu",body=[];
 const flush=()=>{if(body.join("\n").trim())out.push({name,source:body.join("\n").trim()});body=[];};
 for(const l of lines){if(/^\s*(?:chương|phần|hồi|chapter)\s+(?:\d+|[ivxlcdm]+)(?:\s|[.:—–-]|$)/iu.test(l)){flush();name=l.trim();}else body.push(l);}
 flush();return out;
}
export function editParams(s){const v=(n,d,min,max)=>typeof n==="number"&&Number.isFinite(n)?Math.max(min,Math.min(max,n)):d;return {trimStart:v(s.trimStart,0,0,600),trimEnd:v(s.trimEnd,0,0,600),gain:v(s.gain,0,-24,12),pause:v(s.pause,.15,0,10)};}
export function editAudio(samples,rate,s){
 const e=editParams(s),a=Math.round(e.trimStart*rate),b=samples.length-Math.round(e.trimEnd*rate);
 if(b<=a)throw Error("Cắt audio làm đoạn rỗng.");
 const out=new Float32Array(b-a),gain=10**(e.gain/20);for(let i=0;i<out.length;i++)out[i]=samples[a+i]*gain;
 return {samples:out,pause:Math.round(e.pause*rate)};
}
export function peakMaster(samples,mode){let peak=0;for(const x of samples){if(!Number.isFinite(x))throw Error("Audio chứa giá trị không hữu hạn");peak=Math.max(peak,Math.abs(x));}const gain=mode==="peak"&&peak?10**(-1/20)/peak:1;let clipping=0;for(let i=0;i<samples.length;i++){const x=samples[i]*gain;if(Math.abs(x)>1)clipping++;samples[i]=Math.max(-1,Math.min(1,x));}return {peak,clipping,gain};}
function timecode(seconds,sep){const ms=Math.max(0,Math.round(seconds*1000));return [Math.floor(ms/3600000),Math.floor(ms/60000)%60,Math.floor(ms/1000)%60].map(n=>String(n).padStart(2,"0")).join(":")+sep+String(ms%1000).padStart(3,"0");}
export function subtitles(cues,kind){const v=kind==="vtt",sep=v?".":",";return (v?"WEBVTT\n\n":"")+cues.map((c,i)=>(v?"":(i+1)+"\n")+timecode(c.start,sep)+" --> "+timecode(c.end,sep)+"\n"+(v?c.text.replaceAll("&","&amp;").replaceAll("<","&lt;").replaceAll(">","&gt;"):c.text).replace(/\r?\n/g," ")+"\n").join("\n");}
export async function masterChapter(segments,getAudio,mode,onProgress=()=>{}){
 const ctx=new AudioContext({sampleRate:24000});const rate=ctx.sampleRate;let total=0;const buffers=[],cues=[];
 try{for(const [i,s] of segments.entries()){onProgress(i,segments.length);const blob=await getAudio(s);if(!blob)throw Error("Thiếu audio đoạn "+(i+1));const b=await ctx.decodeAudioData(await blob.arrayBuffer());const mono=new Float32Array(b.length);for(let j=0;j<b.numberOfChannels;j++){const channel=b.getChannelData(j);for(let k=0;k<b.length;k++)mono[k]+=channel[k]/b.numberOfChannels;}const e=editAudio(mono,rate,s);const start=total/rate,end=(total+e.samples.length)/rate;cues.push({start,end,text:s.text,role:s.role,emotion:s.emotion});total+=e.samples.length+e.pause;if(total>rate*1800)throw Error("Chương vượt 30 phút.");buffers.push(e);}
 if(!total)throw Error("Chương rỗng.");const out=new Float32Array(total);let offset=0;for(const e of buffers){out.set(e.samples,offset);offset+=e.samples.length+e.pause;}const qa=peakMaster(out,mode);return {wav:wavEncode(out,rate),cues,duration:total/rate,qa,rate};
 }finally{await ctx.close();}
}
const crcTable=Uint32Array.from({length:256},(_,n)=>{for(let k=0;k<8;k++)n=n&1?0xedb88320^(n>>>1):n>>>1;return n>>>0;});
export function crc32(a){let c=0xffffffff;for(const x of a)c=crcTable[(c^x)&255]^(c>>>8);return (c^0xffffffff)>>>0;}
function header(n){const a=new Uint8Array(n);return [a,new DataView(a.buffer)];}
export async function zipStore(entries){
 if(entries.length>6000)throw Error("Quá nhiều file ZIP.");const parts=[],central=[];let offset=0,centralSize=0;const seen=new Set();
 for(const [name,data] of entries){if(seen.has(name)||!name||name.startsWith("/")||name.split("/").includes(".."))throw Error("Tên file ZIP không hợp lệ.");seen.add(name);const n=enc.encode(name),blob=data instanceof Blob?data:new Blob([data]);if(n.length>65535||offset+blob.size>MAX)throw Error("Gói vượt 512 MiB.");const crc=crc32(new Uint8Array(await blob.arrayBuffer()));const [l,v]=header(30);v.setUint32(0,0x04034b50,true);v.setUint16(4,20,true);v.setUint16(6,0x800,true);v.setUint16(12,33,true);v.setUint32(14,crc,true);v.setUint32(18,blob.size,true);v.setUint32(22,blob.size,true);v.setUint16(26,n.length,true);
 const [c,d]=header(46);d.setUint32(0,0x02014b50,true);d.setUint16(4,20,true);d.setUint16(6,20,true);d.setUint16(8,0x800,true);d.setUint16(14,33,true);d.setUint32(16,crc,true);d.setUint32(20,blob.size,true);d.setUint32(24,blob.size,true);d.setUint16(28,n.length,true);d.setUint32(42,offset,true);parts.push(l,n,blob);central.push(c,n);offset+=30+n.length+blob.size;centralSize+=46+n.length;
 }
 const [e,v]=header(22);v.setUint32(0,0x06054b50,true);v.setUint16(8,entries.length,true);v.setUint16(10,entries.length,true);v.setUint32(12,centralSize,true);v.setUint32(16,offset,true);return new Blob([...parts,...central,e],{type:"application/zip"});
}
export async function zipReader(file){
 if(file.size>30*1024*1024)throw Error("Tệp nhập tối đa 30 MiB.");const a=new Uint8Array(await file.arrayBuffer()),v=new DataView(a.buffer);let end=-1;
 for(let i=a.length-22;i>=Math.max(0,a.length-65557);i--)if(v.getUint32(i,true)===0x06054b50&&i+22+v.getUint16(i+20,true)===a.length){end=i;break;}
 if(end<0)throw Error("ZIP không hợp lệ.");const count=v.getUint16(end+10,true);let p=v.getUint32(end+16,true);if(count>5000||v.getUint16(end+4,true)||v.getUint16(end+6,true))throw Error("ZIP không được hỗ trợ.");const map=new Map();let expanded=0;
 for(let i=0;i<count;i++){if(p+46>end||v.getUint32(p,true)!==0x02014b50)throw Error("ZIP central directory lỗi.");const flags=v.getUint16(p+8,true),method=v.getUint16(p+10,true),crc=v.getUint32(p+16,true),compressed=v.getUint32(p+20,true),size=v.getUint32(p+24,true),n=v.getUint16(p+28,true),extra=v.getUint16(p+30,true),comment=v.getUint16(p+32,true),off=v.getUint32(p+42,true);if(p+46+n+extra+comment>end||size>20*1024*1024||flags&1||![0,8].includes(method))throw Error("ZIP entry không hỗ trợ hoặc quá lớn.");const name=dec.decode(a.slice(p+46,p+46+n));p+=46+n+extra+comment;expanded+=size;if(expanded>100*1024*1024||map.has(name)||name.includes("\\")||name.split("/").includes("..")||name.startsWith("/"))throw Error("ZIP không an toàn.");if(off+30>end||v.getUint32(off,true)!==0x04034b50)throw Error("ZIP local header lỗi.");const start=off+30+v.getUint16(off+26,true)+v.getUint16(off+28,true);if(start+compressed>end)throw Error("ZIP dữ liệu lỗi.");map.set(name,{method,crc,size,start,compressed});}
 return {names:[...map.keys()],async read(name){const e=map.get(name);if(!e)throw Error("Thiếu file "+name);const raw=a.slice(e.start,e.start+e.compressed);let data=raw;if(e.method===8){const reader=new Blob([raw]).stream().pipeThrough(new DecompressionStream("deflate-raw")).getReader();const chunks=[];let total=0;try{while(true){const q=await reader.read();if(q.done)break;total+=q.value.length;if(total>e.size)throw Error("ZIP vượt kích thước khai báo.");chunks.push(q.value);}}finally{await reader.cancel();}data=new Uint8Array(total);let o=0;for(const c of chunks){data.set(c,o);o+=c.length;}}if(data.length!==e.size||crc32(data)!==e.crc)throw Error("CRC ZIP không khớp.");return dec.decode(data);}};
}
function xml(text){if(/<!DOCTYPE|<!ENTITY/i.test(text))throw Error("Không hỗ trợ DTD/ENTITY.");const d=new DOMParser().parseFromString(text,"application/xml");if(d.getElementsByTagName("parsererror").length)throw Error("XML không hợp lệ.");return d;}
const tags=(d,t)=>Array.from(d.getElementsByTagNameNS("*",t));
export async function importBook(file){
 const ext=file.name.split(".").pop().toLowerCase();
 if(ext==="txt"){if(file.size>8e6)throw Error("TXT tối đa 8 MB.");return [{name:file.name.replace(/\.txt$/i,""),source:await file.text()}];}
 const z=await zipReader(file);
 if(ext==="docx"){const d=xml(await z.read("word/document.xml"));const source=tags(d,"p").map(p=>tags(p,"t").map(t=>t.textContent).join("")).join("\n");return [{name:file.name.replace(/\.docx$/i,""),source}];}
 if(ext!=="epub")throw Error("Chỉ hỗ trợ TXT, DOCX, EPUB.");
 const c=xml(await z.read("META-INF/container.xml")),root=tags(c,"rootfile")[0]?.getAttribute("full-path");if(!root)throw Error("EPUB thiếu rootfile.");const opf=xml(await z.read(root)),items=new Map(tags(opf,"item").map(i=>[i.getAttribute("id"),i.getAttribute("href")])),out=[];
 for(const ref of tags(opf,"itemref")){const href=items.get(ref.getAttribute("idref"));if(!href)continue;const url=new URL(href,new URL(root,"https://local.invalid/"));if(url.origin!=="https://local.invalid")throw Error("EPUB external resource không hỗ trợ.");const d=xml(await z.read(decodeURIComponent(url.pathname.slice(1))));const body=tags(d,"body")[0];if(!body)continue;const heading=tags(body,"h1")[0]||tags(body,"h2")[0];const blocks=Array.from(body.querySelectorAll("p,h1,h2,h3,h4,li,blockquote")).filter(el=>!el.querySelector("p,h1,h2,h3,h4,li,blockquote"));const source=blocks.map(el=>el.textContent.trim()).filter(Boolean).join("\n")||body.textContent.trim();if(source)out.push({name:heading?.textContent.trim()||"Chương "+(out.length+1),source});}
 if(!out.length)throw Error("EPUB không có nội dung đọc được.");return out;
}