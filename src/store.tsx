import {useEffect,ReactNode,SetStateAction} from 'react';
import {create} from 'zustand';
import {persist} from 'zustand/middleware';
import type {Alert,Log,Conn,User,Session,Settings} from './types';
import {sha,uid} from './util';
interface Data{users:User[];session:Session|null;alerts:Alert[];logs:Log[];conns:Conn[];settings:Settings;cats:string[]}
type Setter<T>=(v:SetStateAction<T>)=>void;
interface Store extends Data{setUsers:Setter<User[]>;setSession:Setter<Session|null>;setAlerts:Setter<Alert[]>;setLogs:Setter<Log[]>;setConns:Setter<Conn[]>;setSettings:Setter<Settings>;setCats:Setter<string[]>;
register:(n:string,e:string,p:string)=>Promise<string|null>;login:(e:string,p:string)=>Promise<string|null>;logout:()=>void;resetAll:()=>void}
const AE=(import.meta.env.VITE_ADMIN_EMAIL as string|undefined)?.trim().toLowerCase()??'';
const AP=(import.meta.env.VITE_ADMIN_PASSWORD as string|undefined)??'';
export const useStore=create<Store>()(persist((set,get)=>{
const mk=<K extends keyof Data>(k:K):Setter<Data[K]>=>v=>set(s=>({[k]:typeof v==='function'?(v as (p:Data[K])=>Data[K])(s[k]):v}) as unknown as Partial<Store>);
return {users:[],session:null,alerts:[],logs:[],conns:[],settings:{compact:false,ipUrl:'',ipKey:'',ipHeader:'Authorization'},cats:['General'],
setUsers:mk('users'),setSession:mk('session'),setAlerts:mk('alerts'),setLogs:mk('logs'),setConns:mk('conns'),setSettings:mk('settings'),setCats:mk('cats'),
register:async(name,email,pw)=>{const e=email.trim().toLowerCase();if(e===AE||get().users.some(u=>u.email===e))return 'This email is already registered.';
const salt=uid();const u:User={id:uid(),name:name.trim(),email:e,salt,hash:await sha(salt+pw),role:'user'};set(s=>({users:[...s.users,u]}));return null},
login:async(email,pw)=>{const e=email.trim().toLowerCase();
if(AE&&AP&&e===AE&&pw===AP){set({session:{id:'admin',name:'Administrator',email:e,role:'admin'}});return null}
const u=get().users.find(x=>x.email===e);if(!u||u.hash!==await sha(u.salt+pw))return 'Invalid email or password.';
set({session:{id:u.id,name:u.name,email:u.email,role:u.role}});return null},
logout:()=>set({session:null}),resetAll:()=>set({alerts:[],logs:[],conns:[],cats:['General']})}},
{name:'soc.store',partialize:s=>({users:s.users,session:s.session,alerts:s.alerts,logs:s.logs,conns:s.conns,settings:s.settings,cats:s.cats})}));
export const useApp=():Store=>useStore();
export function Provider({children}:{children:ReactNode}){const compact=useStore(s=>s.settings.compact);
useEffect(()=>{document.body.classList.toggle('compact',compact)},[compact]);return <>{children}</>}
