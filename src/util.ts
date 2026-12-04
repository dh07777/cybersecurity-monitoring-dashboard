export const uid=():string=>crypto.randomUUID();
export async function sha(s:string):Promise<string>{const b=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s));return [...new Uint8Array(b)].map(x=>x.toString(16).padStart(2,'0')).join('')}
export const emailOk=(e:string):boolean=>/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);
export function ipOk(v:string):boolean{const m=v.match(/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/);if(m)return m.slice(1).every(x=>Number(x)<=255);return v.includes(':')&&/^[0-9a-f:.]+$/i.test(v)&&(v.match(/:/g)?.length??0)>=2}
export function parseCSV(t:string):Record<string,string>[]{const rows:string[][]=[];let r:string[]=[],c='',q=false;
for(let i=0;i<t.length;i++){const ch=t[i];
if(q){if(ch==='"'){if(t[i+1]==='"'){c+='"';i++}else q=false}else c+=ch}
else if(ch==='"')q=true;else if(ch===','){r.push(c);c=''}
else if(ch==='\n'||ch==='\r'){if(ch==='\r'&&t[i+1]==='\n')i++;r.push(c);rows.push(r);r=[];c=''}else c+=ch}
if(c||r.length){r.push(c);rows.push(r)}
const [h,...b]=rows.filter(x=>x.some(y=>y.trim()));
return h?b.map(x=>Object.fromEntries(h.map((k,i)=>[k.trim().toLowerCase(),(x[i]??'').trim()]))):[]}
export async function readFile(f:File):Promise<Record<string,string>[]>{const t=await f.text();
if(f.name.toLowerCase().endsWith('.json')){const j:unknown=JSON.parse(t);if(!Array.isArray(j))throw new Error('JSON must be an array of objects');
return j.map(o=>Object.fromEntries(Object.entries(o as Record<string,unknown>).map(([k,v])=>[k.toLowerCase(),String(v??'')])))}
return parseCSV(t)}
export function download(name:string,mime:string,data:string):void{const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([data],{type:mime}));a.download=name;a.click();URL.revokeObjectURL(a.href)}
export function toCSV<T extends object>(rows:T[]):string{if(!rows.length)return'';const h=Object.keys(rows[0]);const e=(s:string)=>`"${s.replace(/"/g,'""')}"`;
return [h.join(','),...rows.map(r=>h.map(k=>e(String((r as Record<string,unknown>)[k]??''))).join(','))].join('\n')}
