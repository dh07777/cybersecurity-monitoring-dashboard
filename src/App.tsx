import {useState,ReactNode} from 'react';
import {NavLink,Navigate,Route,Routes,Outlet} from 'react-router-dom';
import {LayoutDashboard,Radar,Bell,Network,Globe,ScrollText,FileText,Settings as Cog,User,Shield,LogOut,Menu} from 'lucide-react';
import {useApp} from './store';
import * as P from './pages';
function Layout(){const {session,logout}=useApp();const [open,setOpen]=useState(false);
const nav:[string,string,ReactNode][]=[['/','Overview',<LayoutDashboard size={18}/>],['/threats','Threat Monitoring',<Radar size={18}/>],['/alerts','Security Alerts',<Bell size={18}/>],['/network','Network',<Network size={18}/>],['/ip','IP Lookup',<Globe size={18}/>],['/logs','Activity Logs',<ScrollText size={18}/>],['/reports','Reports',<FileText size={18}/>],['/settings','Settings',<Cog size={18}/>],['/profile','Profile',<User size={18}/>]];
if(session?.role==='admin')nav.push(['/admin','Admin',<Shield size={18}/>]);
return <div className="shell"><button className="burger" aria-label="Toggle navigation" onClick={()=>setOpen(!open)}><Menu/></button>
<aside className={open?'side open':'side'}><div className="brand"><Shield/> SOC Console</div><nav aria-label="Main">{nav.map(([to,l,i])=><NavLink key={to} to={to} end={to==='/'} onClick={()=>setOpen(false)}>{i}{l}</NavLink>)}</nav>
<button className="btn out" onClick={logout}><LogOut size={16}/> Sign out ({session?.name})</button></aside><main><Outlet/></main></div>}
function Guard({admin}:{admin?:boolean}){const {session}=useApp();if(!session)return <Navigate to="/login" replace/>;if(admin&&session.role!=='admin')return <Navigate to="/" replace/>;return admin?<P.Admin/>:<Layout/>}
export default function App(){const {session}=useApp();
return <Routes><Route path="/login" element={session?<Navigate to="/" replace/>:<P.Auth mode="login"/>}/><Route path="/register" element={session?<Navigate to="/" replace/>:<P.Auth mode="register"/>}/>
<Route element={<Guard/>}><Route index element={<P.Overview/>}/><Route path="threats" element={<P.Threats/>}/><Route path="alerts" element={<P.Alerts/>}/><Route path="network" element={<P.Net/>}/><Route path="ip" element={<P.IpLookup/>}/><Route path="logs" element={<P.Logs/>}/><Route path="reports" element={<P.Reports/>}/><Route path="settings" element={<P.SettingsPage/>}/><Route path="profile" element={<P.Profile/>}/>
<Route path="admin" element={<Guard admin/>}/></Route><Route path="*" element={<P.NotFound/>}/></Routes>}
