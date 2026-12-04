import {useEffect,useMemo,useRef,useState,FormEvent,ReactNode} from 'react';
import {Link,useNavigate} from 'react-router-dom';
import * as d3 from 'd3';
import {BarChart,Bar,XAxis,YAxis,Tooltip,ResponsiveContainer,PieChart,Pie,Cell,CartesianGrid} from 'recharts';
import {Upload,Trash2,Download,ShieldAlert} from 'lucide-react';
import {useApp} from './store';
import type {Alert,Conn,Log,Severity,Status} from './types';
import {exportPdf} from './pdf';
import {uid,emailOk,ipOk,readFile,download,toCSV} from './util';
const SEV:Severity[]=['critical','high','medium','low'];const STAT:Status[]=['open','investigating','resolved','dismissed'];
const COL:Record<Severity,string>={critical:'#ff4d6d',high:'#ff9f43',medium:'#ffd166',low:'#4cc9f0'};
const Sev=({s}:{s:Severity})=><span className={`badge ${s}`}>{s}</span>;
const Empty=({t,d}:{t:string;d:string})=><div className="empty"><ShieldAlert/><h3>{t}</h3><p>{d}</p></div>;
const Card=({title,children}:{title:string;children:ReactNode})=><section className="card"><h2>{title}</h2>{children}</section>;
const Head=({t,s}:{t:string;s:string})=><header className="ph"><h1>{t}</h1><p>{s}</p></header>;
const Tag=({o}:{o:string})=><span className="tag">{o}</span>;
function Importer({hint,onRows}:{hint:string;onRows:(r:Record<string,string>[])=>string}){const [m,setM]=useState('');
return <div className="imp"><label className="btn"><Upload size={16}/> Import CSV/JSON<input hidden type="file" accept=".csv,.json" onChange={async e=>{const f=e.target.files?.[0];if(!f)return;
try{setM(onRows(await readFile(f)))}catch(x){setM('Import failed: '+(x instanceof Error?x.message:'invalid file'))}e.target.value=''}}/></label><small>{hint}</small>{m&&<p role="status">{m}</p>}</div>}
const iso=(v:string|undefined):string=>v&&!isNaN(Date.parse(v))?new Date(v).toISOString():new Date().toISOString();
const dt=(s:string)=>new Date(s).toLocaleString();

function AlertCharts({alerts}:{alerts:Alert[]}){
const bySev=SEV.map(s=>({name:s,count:alerts.filter(a=>a.severity===s).length}));
const byStat=STAT.map(s=>({name:s,value:alerts.filter(a=>a.status===s).length})).filter(x=>x.value>0);
const sc=['#4cc9f0','#ff9f43','#52d98c','#8892a6'];
return <div className="grid2"><Card title="Alerts by severity"><ResponsiveContainer width="100%" height={220}><BarChart data={bySev}><CartesianGrid stroke="#27324a" vertical={false}/><XAxis dataKey="name" stroke="#9aa6bd"/><YAxis allowDecimals={false} stroke="#9aa6bd"/><Tooltip contentStyle={{background:'#0f1626',border:'1px solid #27324a'}}/><Bar dataKey="count" radius={[4,4,0,0]}>{bySev.map(b=><Cell key={b.name} fill={COL[b.name as Severity]}/>)}</Bar></BarChart></ResponsiveContainer></Card>
<Card title="Alerts by status"><ResponsiveContainer width="100%" height={220}><PieChart><Pie data={byStat} dataKey="value" nameKey="name" innerRadius={50} outerRadius={80} label>{byStat.map((b,i)=><Cell key={b.name} fill={sc[STAT.indexOf(b.name as Status)%4]||sc[i]}/>)}</Pie><Tooltip contentStyle={{background:'#0f1626',border:'1px solid #27324a'}}/></PieChart></ResponsiveContainer></Card></div>}

export function Overview(){const {alerts,logs,conns}=useApp();const open=alerts.filter(a=>a.status==='open'||a.status==='investigating');
return <><Head t="Overview" s="Summary of records you entered or imported. Nothing here is live telemetry."/>
<div className="stats">{[['Alerts',alerts.length],['Active',open.length],['Critical active',open.filter(a=>a.severity==='critical').length],['Log entries',logs.length],['Connections',conns.length]].map(([l,v])=><div className="stat" key={l}><span>{l}</span><b>{v}</b></div>)}</div>
{alerts.length?<AlertCharts alerts={alerts}/>:<Empty t="No alert data yet" d="Create alerts or import records on the Security Alerts page to see charts."/>}</>}

export function Threats(){const {alerts}=useApp();const act=alerts.filter(a=>a.status==='open'||a.status==='investigating').sort((a,b)=>SEV.indexOf(a.severity)-SEV.indexOf(b.severity));
const cats=useMemo(()=>{const m=new Map<string,number>();act.forEach(a=>m.set(a.category,(m.get(a.category)??0)+1));return [...m].map(([name,count])=>({name,count}))},[act]);
return <><Head t="Threat Monitoring" s="Active (open / investigating) alerts from your records, most severe first."/>
{!act.length?<Empty t="No active threats recorded" d="Open or investigating alerts you add or import will appear here."/>:<><Card title="Active by category"><ResponsiveContainer width="100%" height={220}><BarChart data={cats}><CartesianGrid stroke="#27324a" vertical={false}/><XAxis dataKey="name" stroke="#9aa6bd"/><YAxis allowDecimals={false} stroke="#9aa6bd"/><Tooltip contentStyle={{background:'#0f1626',border:'1px solid #27324a'}}/><Bar dataKey="count" fill="#6c8cff" radius={[4,4,0,0]}/></BarChart></ResponsiveContainer></Card>
<Card title="Priority queue"><ul className="list">{act.map(a=><li key={a.id}><Sev s={a.severity}/><div><b>{a.title}</b><small>{a.category} · {a.status} · {dt(a.createdAt)}</small></div><Tag o={a.origin}/></li>)}</ul></Card></>}</>}

export function Alerts(){const {alerts,setAlerts,cats}=useApp();
const [f,setF]=useState({title:'',description:'',severity:'medium' as Severity,category:cats[0]??'General'});const [err,setErr]=useState('');
const [q,setQ]=useState('');const [fs,setFs]=useState('');const [fst,setFst]=useState('');
const add=(e:FormEvent)=>{e.preventDefault();if(f.title.trim().length<3){setErr('Title must be at least 3 characters.');return}setErr('');
setAlerts(p=>[{id:uid(),...f,title:f.title.trim(),status:'open',origin:'manual',createdAt:new Date().toISOString()},...p]);setF({...f,title:'',description:''})};
const imp=(rows:Record<string,string>[])=>{const ok:Alert[]=[];rows.forEach(r=>{const sev=(r.severity??'').toLowerCase() as Severity;if(!r.title||!SEV.includes(sev))return;
const st=(r.status??'').toLowerCase() as Status;ok.push({id:uid(),title:r.title,description:r.description??'',severity:sev,category:r.category||'General',status:STAT.includes(st)?st:'open',origin:'imported',createdAt:iso(r.createdat||r.time)})});
setAlerts(p=>[...ok,...p]);return `Imported ${ok.length}, skipped ${rows.length-ok.length}. Required columns: title, severity.`};
const shown=alerts.filter(a=>(!fs||a.severity===fs)&&(!fst||a.status===fst)&&(a.title+a.description+a.category).toLowerCase().includes(q.toLowerCase()));
return <><Head t="Security Alerts" s="Create, classify, filter and update alerts."/>
<Card title="New alert"><form className="form" onSubmit={add}><label>Title<input value={f.title} onChange={e=>setF({...f,title:e.target.value})}/></label>
<label>Severity<select value={f.severity} onChange={e=>setF({...f,severity:e.target.value as Severity})}>{SEV.map(s=><option key={s}>{s}</option>)}</select></label>
<label>Category<select value={f.category} onChange={e=>setF({...f,category:e.target.value})}>{cats.map(c=><option key={c}>{c}</option>)}</select></label>
<label className="wide">Description<textarea value={f.description} onChange={e=>setF({...f,description:e.target.value})}/></label>{err&&<p className="err" role="alert">{err}</p>}<button className="btn pri">Add alert</button></form>
<Importer hint="Columns: title, severity (required); description, category, status, createdAt" onRows={imp}/></Card>
<Card title={`Alerts (${shown.length}/${alerts.length})`}><div className="bar"><input placeholder="Search…" aria-label="Search alerts" value={q} onChange={e=>setQ(e.target.value)}/>
<select aria-label="Severity filter" value={fs} onChange={e=>setFs(e.target.value)}><option value="">All severities</option>{SEV.map(s=><option key={s}>{s}</option>)}</select>
<select aria-label="Status filter" value={fst} onChange={e=>setFst(e.target.value)}><option value="">All statuses</option>{STAT.map(s=><option key={s}>{s}</option>)}</select></div>
{!shown.length?<Empty t={alerts.length?'No alerts match filters':'No alerts yet'} d="Add an alert above or import a CSV/JSON file."/>:
<div className="scroll"><table><thead><tr><th>Severity</th><th>Title</th><th>Category</th><th>Status</th><th>Source</th><th>Created</th><th/></tr></thead><tbody>{shown.map(a=><tr key={a.id}><td><Sev s={a.severity}/></td><td><b>{a.title}</b><small>{a.description}</small></td><td>{a.category}</td>
<td><select aria-label="Status" value={a.status} onChange={e=>setAlerts(p=>p.map(x=>x.id===a.id?{...x,status:e.target.value as Status}:x))}>{STAT.map(s=><option key={s}>{s}</option>)}</select></td><td><Tag o={a.origin}/></td><td>{dt(a.createdAt)}</td>
<td><button className="icon" aria-label="Delete alert" onClick={()=>setAlerts(p=>p.filter(x=>x.id!==a.id))}><Trash2 size={16}/></button></td></tr>)}</tbody></table></div>}</Card></>}

export function Logs(){const {logs,setLogs}=useApp();const [f,setF]=useState({source:'',message:''});const [q,setQ]=useState('');const [err,setErr]=useState('');
const add=(e:FormEvent)=>{e.preventDefault();if(!f.message.trim()){setErr('Message is required.');return}setErr('');setLogs(p=>[{id:uid(),time:new Date().toISOString(),source:f.source.trim()||'manual',message:f.message.trim(),origin:'manual'},...p]);setF({source:'',message:''})};
const imp=(rows:Record<string,string>[])=>{const ok:Log[]=rows.filter(r=>r.message).map(r=>({id:uid(),time:iso(r.time||r.timestamp),source:r.source||'imported',message:r.message,origin:'imported' as const}));setLogs(p=>[...ok,...p]);return `Imported ${ok.length}, skipped ${rows.length-ok.length}. Required column: message.`};
const shown=logs.filter(l=>(l.source+l.message).toLowerCase().includes(q.toLowerCase()));
return <><Head t="Activity Logs" s="Searchable log entries you add or import."/>
<Card title="Add entry"><form className="form" onSubmit={add}><label>Source<input value={f.source} onChange={e=>setF({...f,source:e.target.value})}/></label><label className="wide">Message<input value={f.message} onChange={e=>setF({...f,message:e.target.value})}/></label>{err&&<p className="err" role="alert">{err}</p>}<button className="btn pri">Add</button></form>
<Importer hint="Columns: message (required); time, source" onRows={imp}/></Card>
<Card title={`Entries (${shown.length}/${logs.length})`}><div className="bar"><input placeholder="Search logs…" aria-label="Search logs" value={q} onChange={e=>setQ(e.target.value)}/>{logs.length>0&&<button className="btn" onClick={()=>{if(confirm('Delete all logs?'))setLogs([])}}>Clear all</button>}</div>
{!shown.length?<Empty t="No log entries" d="Add entries manually or import a file."/>:<ul className="list">{shown.map(l=><li key={l.id}><small>{dt(l.time)}</small><div><b>{l.source}</b><small>{l.message}</small></div><Tag o={l.origin}/></li>)}</ul>}</Card></>}

interface N extends d3.SimulationNodeDatum{id:string}
function Graph({conns}:{conns:Conn[]}){const ref=useRef<SVGSVGElement>(null);
useEffect(()=>{const svg=d3.select(ref.current);svg.selectAll('*').remove();const nodes:N[]=[...new Set(conns.flatMap(c=>[c.src,c.dst]))].map(id=>({id}));
const links:d3.SimulationLinkDatum<N>[]=conns.map(c=>({source:c.src,target:c.dst}));
const ln=svg.append('g').selectAll('line').data(links).join('line').attr('stroke','#5b6b8c').attr('stroke-width',1.5);
const g=svg.append('g').selectAll<SVGGElement,N>('g').data(nodes).join('g');g.append('circle').attr('r',9).attr('fill','#6c8cff');g.append('text').text(d=>d.id).attr('x',13).attr('y',4).attr('fill','#dbe3f5').attr('font-size',11);
const sim=d3.forceSimulation<N>(nodes).force('link',d3.forceLink<N,d3.SimulationLinkDatum<N>>(links).id(d=>d.id).distance(110)).force('c',d3.forceManyBody().strength(-260)).force('m',d3.forceCenter(400,230));
sim.on('tick',()=>{ln.attr('x1',d=>(d.source as N).x??0).attr('y1',d=>(d.source as N).y??0).attr('x2',d=>(d.target as N).x??0).attr('y2',d=>(d.target as N).y??0);g.attr('transform',d=>`translate(${d.x??0},${d.y??0})`)});
g.call(d3.drag<SVGGElement,N>().on('start',(_e,d)=>{sim.alphaTarget(.3).restart();d.fx=d.x;d.fy=d.y}).on('drag',(e,d)=>{d.fx=e.x;d.fy=e.y}).on('end',(_e,d)=>{sim.alphaTarget(0);d.fx=null;d.fy=null}));
return ()=>{sim.stop()}},[conns]);
return <svg ref={ref} viewBox="0 0 800 460" className="graph" role="img" aria-label="Network connection graph"/>}
export function Net(){const {conns,setConns}=useApp();const [f,setF]=useState({src:'',dst:'',port:'',protocol:''});const [err,setErr]=useState('');
const add=(e:FormEvent)=>{e.preventDefault();if(!f.src.trim()||!f.dst.trim()){setErr('Source and destination are required.');return}if(f.port&&!(/^\d+$/.test(f.port)&&Number(f.port)<=65535)){setErr('Port must be 0–65535.');return}setErr('');
setConns(p=>[...p,{id:uid(),src:f.src.trim(),dst:f.dst.trim(),port:f.port,protocol:f.protocol.trim(),origin:'manual'}]);setF({src:'',dst:'',port:'',protocol:''})};
const imp=(rows:Record<string,string>[])=>{const ok:Conn[]=rows.filter(r=>r.src&&r.dst).map(r=>({id:uid(),src:r.src,dst:r.dst,port:r.port??'',protocol:r.protocol??'',origin:'imported' as const}));setConns(p=>[...p,...ok]);return `Imported ${ok.length}, skipped ${rows.length-ok.length}. Required columns: src, dst.`};
return <><Head t="Network Visualization" s="Graph of only the connections you entered or imported. Drag nodes to rearrange."/>
<Card title="Add connection"><form className="form" onSubmit={add}>{(['src','dst','port','protocol'] as const).map(k=><label key={k}>{k==='src'?'Source':k==='dst'?'Destination':k[0].toUpperCase()+k.slice(1)}<input value={f[k]} onChange={e=>setF({...f,[k]:e.target.value})}/></label>)}{err&&<p className="err" role="alert">{err}</p>}<button className="btn pri">Add</button></form>
<Importer hint="Columns: src, dst (required); port, protocol" onRows={imp}/></Card>
<Card title="Graph">{conns.length?<><Graph conns={conns}/><div className="bar"><button className="btn" onClick={()=>{if(confirm('Remove all connections?'))setConns([])}}>Clear connections</button></div>
<ul className="list">{conns.map(c=><li key={c.id}><div><b>{c.src} → {c.dst}</b><small>{[c.protocol,c.port&&`port ${c.port}`].filter(Boolean).join(' · ')}</small></div><Tag o={c.origin}/><button className="icon" aria-label="Remove" onClick={()=>setConns(p=>p.filter(x=>x.id!==c.id))}><Trash2 size={16}/></button></li>)}</ul></>:<Empty t="No connections" d="Add or import connections to build the graph."/>}</Card></>}

export function IpLookup(){const {settings,setLogs}=useApp();const [ip,setIp]=useState('');const [err,setErr]=useState('');const [res,setRes]=useState<string|null>(null);const [busy,setBusy]=useState(false);
const ready=settings.ipUrl.includes('{ip}');
const run=async(e:FormEvent)=>{e.preventDefault();setRes(null);if(!ipOk(ip.trim())){setErr('Enter a valid IPv4 or IPv6 address.');return}setErr('');setBusy(true);
try{const h:Record<string,string>={};if(settings.ipKey)h[settings.ipHeader||'Authorization']=settings.ipKey;
const r=await fetch(settings.ipUrl.replace('{ip}',encodeURIComponent(ip.trim())),{headers:h});const t=await r.text();if(!r.ok)throw new Error(`Provider returned HTTP ${r.status}`);
try{setRes(JSON.stringify(JSON.parse(t),null,2))}catch{setRes(t)}}catch(x){setErr(x instanceof Error?x.message:'Request failed (network or CORS).')}finally{setBusy(false)}};
return <><Head t="IP Lookup" s="Manual investigation through an IP intelligence provider you configure."/>
{!ready&&<div className="notice">Unavailable: no IP intelligence provider is configured. Add a URL template containing <code>{'{ip}'}</code> in Settings. No reputation or geolocation data is generated locally.</div>}
<Card title="Investigate"><form className="form" onSubmit={run}><label>IP address<input value={ip} onChange={e=>setIp(e.target.value)} placeholder="e.g. 198.51.100.7"/></label>{err&&<p className="err" role="alert">{err}</p>}<button className="btn pri" disabled={!ready||busy}>{busy?'Querying…':'Look up'}</button></form></Card>
{res!==null&&<Card title="Provider response (external, unverified by this app)"><pre className="pre">{res}</pre><button className="btn" onClick={()=>setLogs(p=>[{id:uid(),time:new Date().toISOString(),source:'ip-lookup',message:`Lookup performed for ${ip.trim()}`,origin:'manual'},...p])}>Record lookup in logs</button></Card>}</>}

export function Reports(){const {alerts,logs,conns}=useApp();const [from,setFrom]=useState('');const [to,setTo]=useState('');
const rows=alerts.filter(a=>(!from||a.createdAt.slice(0,10)>=from)&&(!to||a.createdAt.slice(0,10)<=to));
const gen=new Date().toLocaleString();
return <><Head t="Reports" s="Generated only from your stored records. Imported records are unverified."/>
<Card title="Report scope"><div className="bar"><label>From <input type="date" value={from} onChange={e=>setFrom(e.target.value)}/></label><label>To <input type="date" value={to} onChange={e=>setTo(e.target.value)}/></label></div></Card>
{!rows.length?<Empty t="Nothing to report" d="Add or import alerts within the selected range."/>:<div id="report"><Card title={`Security report · ${gen}`}>
<p>{rows.length} alerts · {rows.filter(a=>a.origin==='imported').length} imported · {logs.length} log entries · {conns.length} connections</p>
<table><thead><tr><th>Severity</th><th>Count</th><th>Unresolved</th></tr></thead><tbody>{SEV.map(s=><tr key={s}><td><Sev s={s}/></td><td>{rows.filter(a=>a.severity===s).length}</td><td>{rows.filter(a=>a.severity===s&&(a.status==='open'||a.status==='investigating')).length}</td></tr>)}</tbody></table>
<h3>Alert detail</h3><ul className="list">{rows.map(a=><li key={a.id}><Sev s={a.severity}/><div><b>{a.title}</b><small>{a.category} · {a.status} · {a.origin} · {dt(a.createdAt)}</small></div></li>)}</ul></Card>
<div className="bar noprint"><button className="btn" onClick={()=>download('alerts-report.csv','text/csv',toCSV(rows))}><Download size={16}/> CSV</button><button className="btn" onClick={()=>download('alerts-report.json','application/json',JSON.stringify(rows,null,2))}><Download size={16}/> JSON</button><button className="btn pri" onClick={()=>exportPdf(rows,{logs:logs.length,conns:conns.length},from,to)}><Download size={16}/> PDF</button></div></div>}</>}

export function SettingsPage(){const {settings,setSettings,resetAll}=useApp();
return <><Head t="Settings" s="Stored in this browser's LocalStorage only."/>
<Card title="Interface"><label className="chk"><input type="checkbox" checked={settings.compact} onChange={e=>setSettings({...settings,compact:e.target.checked})}/> Compact density</label></Card>
<Card title="IP intelligence provider"><div className="form"><label className="wide">URL template (must contain {'{ip}'})<input value={settings.ipUrl} onChange={e=>setSettings({...settings,ipUrl:e.target.value.trim()})} placeholder="https://provider.example/lookup/{ip}"/></label>
<label>API key header<input value={settings.ipHeader} onChange={e=>setSettings({...settings,ipHeader:e.target.value})}/></label><label>API key<input type="password" autoComplete="off" value={settings.ipKey} onChange={e=>setSettings({...settings,ipKey:e.target.value})}/></label></div><small>The key is stored unencrypted in LocalStorage.</small></Card>
<Card title="Data"><button className="btn danger" onClick={()=>{if(confirm('Delete all alerts, logs and connections?'))resetAll()}}>Delete all records</button></Card></>}

export function Profile(){const {session,setSession,setUsers}=useApp();const [n,setN]=useState(session?.name??'');const [m,setM]=useState('');
const save=(e:FormEvent)=>{e.preventDefault();if(n.trim().length<2){setM('Name must be at least 2 characters.');return}
setUsers(p=>p.map(u=>u.id===session?.id?{...u,name:n.trim()}:u));setSession(s=>s?{...s,name:n.trim()}:s);setM('Saved.')};
return <><Head t="User Profile" s="Your account details."/><Card title="Account"><p>Email: {session?.email}</p><p>Role: {session?.role}</p>
{session?.role==='admin'&&session.id==='admin'?<p><small>The built-in admin profile is configured via environment variables.</small></p>:<form className="form" onSubmit={save}><label>Display name<input value={n} onChange={e=>setN(e.target.value)}/></label>{m&&<p role="status">{m}</p>}<button className="btn pri">Save</button></form>}</Card></>}

export function Admin(){const {users,setUsers,cats,setCats,settings,setSettings,session}=useApp();const [c,setC]=useState('');const nav=useNavigate();
return <div className="admin"><Head t="Admin Dashboard" s={`Signed in as ${session?.email}`}/><button className="btn" onClick={()=>nav('/')}>← Back to console</button>
<Card title="Registered users">{!users.length?<Empty t="No registered users" d="Users appear here after they register."/>:<ul className="list">{users.map(u=><li key={u.id}><div><b>{u.name}</b><small>{u.email}</small></div>
<select aria-label="Role" value={u.role} onChange={e=>setUsers(p=>p.map(x=>x.id===u.id?{...x,role:e.target.value as 'user'|'admin'}:x))}><option>user</option><option>admin</option></select>
<button className="icon" aria-label="Remove user" onClick={()=>setUsers(p=>p.filter(x=>x.id!==u.id))}><Trash2 size={16}/></button></li>)}</ul>}<small>Admin role grants access to this screen.</small></Card>
<Card title="Alert categories"><form className="bar" onSubmit={e=>{e.preventDefault();const v=c.trim();if(v&&!cats.some(x=>x.toLowerCase()===v.toLowerCase()))setCats([...cats,v]);setC('')}}><input aria-label="New category" value={c} onChange={e=>setC(e.target.value)} placeholder="New category"/><button className="btn pri">Add</button></form>
<ul className="list">{cats.map(x=><li key={x}><b>{x}</b>{cats.length>1&&<button className="icon" aria-label={`Remove ${x}`} onClick={()=>setCats(cats.filter(y=>y!==x))}><Trash2 size={16}/></button>}</li>)}</ul></Card>
<Card title="Interface"><label className="chk"><input type="checkbox" checked={settings.compact} onChange={e=>setSettings({...settings,compact:e.target.checked})}/> Compact density</label></Card></div>}

export function Auth({mode}:{mode:'login'|'register'}){const {login,register}=useApp();const nav=useNavigate();const reg=mode==='register';
const [f,setF]=useState({name:'',email:'',pw:'',pw2:''});const [err,setErr]=useState('');const [busy,setBusy]=useState(false);
const sub=async(e:FormEvent)=>{e.preventDefault();
if(reg&&f.name.trim().length<2)return setErr('Name must be at least 2 characters.');if(!emailOk(f.email))return setErr('Enter a valid email.');
if(reg&&f.pw.length<8)return setErr('Password must be at least 8 characters.');if(reg&&f.pw!==f.pw2)return setErr('Passwords do not match.');
setBusy(true);const r=reg?await register(f.name,f.email,f.pw):await login(f.email,f.pw);setBusy(false);
if(r)return setErr(r);if(reg){const l=await login(f.email,f.pw);if(l)return setErr(l)}nav('/')};
return <div className="authwrap"><form className="card auth" onSubmit={sub} noValidate><h1>{reg?'Create account':'Sign in'}</h1>
{reg&&<label>Name<input value={f.name} onChange={e=>setF({...f,name:e.target.value})}/></label>}<label>Email<input type="email" value={f.email} onChange={e=>setF({...f,email:e.target.value})}/></label>
<label>Password<input type="password" value={f.pw} onChange={e=>setF({...f,pw:e.target.value})}/></label>{reg&&<label>Confirm password<input type="password" value={f.pw2} onChange={e=>setF({...f,pw2:e.target.value})}/></label>}
{err&&<p className="err" role="alert">{err}</p>}<button className="btn pri" disabled={busy}>{reg?'Register':'Sign in'}</button>
<p>{reg?<>Have an account? <Link to="/login">Sign in</Link></>:<>New here? <Link to="/register">Register</Link></>}</p></form></div>}
export const NotFound=()=><div className="authwrap"><div className="card auth"><h1>404</h1><p>Page not found.</p><Link className="btn pri" to="/">Go to overview</Link></div></div>;
