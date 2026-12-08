export const emotions=["trung tính","vui","buồn","giận","sợ","ngạc nhiên","bình tĩnh","căng thẳng"];
export const narrator="Người dẫn chuyện";
export const uid=()=>crypto.randomUUID();
export function segmentText(text,max=420){
 const result=[];
 for(const line of text.replace(/\r\n/g,"\n").split("\n").flatMap(line=>line.split(/([“][^”]+[”]|"[^"]+")|(?<=\s)(?=[—–]\s)/u).filter(x=>x!==undefined))){
  if(!line.trim())continue;
  const chars=Array.from(line.trim());
  while(chars.length){
   let n=Math.min(max,chars.length);
   if(n<chars.length){for(let j=n-1;j>=Math.floor(n/2);j--){if(/[.!?…;。！？\s]/u.test(chars[j])){n=j+1;break;}}}
   const part=chars.splice(0,n).join("").trim();
   if(part)result.push({id:uid(),text:part,role:narrator,emotion:emotions[0],strength:0.6,engine:"default"});
  }
 }
 return result;
}
export function validateLabels(rows,ids){
 if(!Array.isArray(rows)||rows.length!==ids.length)throw Error("AI trả thiếu hoặc thừa đoạn.");
 const map=new Map();
 for(const row of rows){
  if(!row||!ids.includes(row.id)||map.has(row.id)||typeof row.role!=="string"||!row.role.trim()||row.role.trim().length>100||!emotions.includes(row.emotion)||typeof row.strength!=="number"||!Number.isFinite(row.strength)||row.strength<0||row.strength>1)throw Error("AI trả dữ liệu phân vai không hợp lệ.");
  map.set(row.id,{role:row.role.trim(),emotion:row.emotion,strength:row.strength});
 }
 return map;
}
export function checkUrl(raw){
 const u=new URL(raw);
 if(u.username||u.password||u.hash||u.search||!(u.protocol==="https:"||u.protocol==="http:"&&["localhost","127.0.0.1"].includes(u.hostname)))throw Error("Endpoint phải là HTTPS hoặc HTTP loopback, không có query, fragment hay userinfo.");
 return u;
}
export function audioSignature(s,role,cfg){
 const engine=s.engine==="default"?cfg.engine:s.engine;
 return JSON.stringify([s.text,s.role,s.emotion,s.strength,engine,engine==="index"?role?.indexVoice:role?.voice,engine==="index"?cfg.indexUrl:cfg.ttsUrl,cfg.ttsModel]);
}
export function wavEncode(samples,rate){
 const b=new ArrayBuffer(44+samples.length*2),v=new DataView(b);
 const tag=(off,s)=>{for(let i=0;i<s.length;i++)v.setUint8(off+i,s.charCodeAt(i));};
 tag(0,"RIFF");v.setUint32(4,b.byteLength-8,true);tag(8,"WAVE");tag(12,"fmt ");v.setUint32(16,16,true);v.setUint16(20,1,true);v.setUint16(22,1,true);v.setUint32(24,rate,true);v.setUint32(28,rate*2,true);v.setUint16(32,2,true);v.setUint16(34,16,true);tag(36,"data");v.setUint32(40,samples.length*2,true);
 for(let i=0;i<samples.length;i++){const x=Math.max(-1,Math.min(1,samples[i]));v.setInt16(44+i*2,x<0?x*32768:x*32767,true);}
 return new Blob([b],{type:"audio/wav"});
}