import {useEffect,useRef,useState} from 'react';
import {request,ApiError} from './api';
import {load,save} from './storage';
type Op={id:number;liked:boolean;op:string};
type Device={id:string;current:boolean;created:string};
type State={ids:number[];devices:Device[];profile:string;disconnected?:boolean};
const uuid=()=>{const b=crypto.getRandomValues(new Uint8Array(16));b[6]=(b[6]&15)|64;b[8]=(b[8]&63)|128;const h=Array.from(b,x=>x.toString(16).padStart(2,'0')).join('');return `${h.slice(0,8)}-${h.slice(8,12)}-${h.slice(12,16)}-${h.slice(16,20)}-${h.slice(20)}`};
const call=(name:string,body:unknown={})=>request('/api/sync/'+name,{method:'POST',headers:{'Content-Type':'application/json','X-WTE-Sync':'1'},body:JSON.stringify(body)});
export function useFavoritesSync(favorites:number[],setFavorites:React.Dispatch<React.SetStateAction<number[]>>){
 const [enabled,setEnabled]=useState(false),[linked,setLinked]=useState(()=>load('wte-sync-linked',false)),[devices,setDevices]=useState<Device[]>([]),[status,setStatus]=useState(''),[busy,setBusy]=useState(false);
 const queue=useRef<Op[]>((Array.isArray(load('wte-sync-queue',[]))?load<Op[]>('wte-sync-queue',[]):[]).filter(o=>o&&Number.isInteger(o.id)&&typeof o.liked==='boolean'&&typeof o.op==='string')),profile=useRef(load('wte-sync-profile','')),local=useRef(favorites),lock=useRef(false),active=useRef(linked);local.current=favorites;
 const persist=()=>save('wte-sync-queue',queue.current);
 function disconnect(){active.current=false;setLinked(false);save('wte-sync-linked',false);profile.current='';save('wte-sync-profile','');queue.current=[];persist();setDevices([]);}
 function apply(s:State){if(s.disconnected){disconnect();return;}if(profile.current&&profile.current!==s.profile){queue.current=[];persist();}profile.current=s.profile;save('wte-sync-profile',s.profile);active.current=true;setLinked(true);save('wte-sync-linked',true);setDevices(s.devices);const ids=new Set(s.ids);for(const o of queue.current){if(o.liked)ids.add(o.id);else ids.delete(o.id)}const next=[...ids];local.current=next;setFavorites(next);}
 async function run(fn:()=>Promise<void>){if(lock.current)return;lock.current=true;setBusy(true);try{await fn();setStatus('동기화 완료')}catch(e){if(e instanceof ApiError&&e.status===401){disconnect();setStatus('연결이 해제되었어요. 이 기기의 좋아요는 유지됩니다.')}else setStatus(e instanceof Error?e.message:'동기화 실패 · 다시 시도해 주세요.')}finally{lock.current=false;setBusy(false)}}
 async function refresh(){if(!active.current)return;await run(async()=>{const s=await call('state');apply(s);while(queue.current.length){const o=queue.current[0];const r=await call('change',o);queue.current.shift();persist();apply(r)}})}
 useEffect(()=>{let alive=true;request('/api/sync/config').then(r=>{if(alive){setEnabled(r.enabled);if(r.enabled){if(active.current)void refresh();else void call('state').then(s=>{if(alive)apply(s)}).catch(()=>{})}}}).catch(()=>{});const wake=()=>{if(!document.hidden)void refresh()};const timer=setInterval(wake,30000);window.addEventListener('online',wake);window.addEventListener('focus',wake);document.addEventListener('visibilitychange',wake);return()=>{alive=false;clearInterval(timer);window.removeEventListener('online',wake);window.removeEventListener('focus',wake);document.removeEventListener('visibilitychange',wake)}},[]);
 function toggle(id:number){const liked=!local.current.includes(id);const next=liked?[...local.current,id]:local.current.filter(x=>x!==id);local.current=next;setFavorites(next);if(active.current){queue.current.push({id,liked,op:uuid()});if(!persist())setStatus('변경 저장 공간이 부족해요.');void refresh()}}
 async function connect(code?:string){await run(async()=>{const before=[...local.current];const s=await call(code?'join':'create',{ids:before,code});const after=local.current;for(const id of new Set([...before,...after]))if(before.includes(id)!==after.includes(id))queue.current.push({id,liked:after.includes(id),op:uuid()});persist();apply(s)})}
 async function pair(){let result:{code:string;qr:string}|undefined;await run(async()=>{result=await call('pair')});return result}
 async function revoke(device:string){await run(async()=>apply(await call('revoke',{device})))}
 async function remove(){await run(async()=>apply(await call('delete')))}
 return {enabled,linked,devices,status,busy,toggle,connect,pair,revoke,remove,refresh};
}
export type SyncModel=ReturnType<typeof useFavoritesSync>;
