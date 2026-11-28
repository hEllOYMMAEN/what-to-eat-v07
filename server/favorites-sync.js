import {qrMatrix} from './qr.js';
import {randomBytes,randomInt,createHash,createHmac} from 'node:crypto';
import {limiter} from './protection.js';
export const digest=s=>createHash('sha256').update(s).digest('hex');
export const token=()=>randomBytes(32).toString('hex');
export function cleanIds(ids,allowed){return Array.isArray(ids)?[...new Set(ids.filter(x=>Number.isInteger(x)&&allowed.has(x)))]:[]}
export function installSync(app,meals){
 const url=process.env.SUPABASE_URL?.trim(), key=process.env.SUPABASE_SECRET_KEY?.trim();
 const enabled=process.env.FAVORITES_SYNC_ENABLED==='true'&&!!url&&!!key&&/^https:\/\/[a-z0-9-]+\.supabase\.co\/?$/.test(url);
 const allowed=new Set(meals.map(m=>m.id));
 const cookieName='wte_device';
 const codeHash=c=>createHmac('sha256',key).update(c).digest('hex');
 const readCookie=req=>{const v=(req.headers.cookie||'').split(';').map(x=>x.trim()).find(x=>x.startsWith(cookieName+'='))?.slice(cookieName.length+1);return /^[a-f0-9]{64}$/.test(v||'')?v:null};
 const cookie=(req,res,t)=>res.cookie(cookieName,t,{httpOnly:true,secure:req.secure||process.env.NODE_ENV==='production'||process.env.RENDER==='true',sameSite:'strict',path:'/api/sync',maxAge:365*86400000});
 async function rpc(action,args){const r=await fetch(url.replace(/\/$/,'')+'/rest/v1/rpc/wte_sync',{method:'POST',headers:{apikey:key,...(key.startsWith('eyJ')?{Authorization:'Bearer '+key}:{}),'Content-Type':'application/json'},body:JSON.stringify({action,args}),signal:AbortSignal.timeout(10000)});if(!r.ok)throw Error('DB unavailable');return r.json()}
 app.use('/api/sync',(req,res,next)=>{res.set('Cache-Control','no-store');if(req.method==='POST'&&(req.get('X-WTE-Sync')!=='1'||req.get('Sec-Fetch-Site')==='cross-site'||!req.is('application/json')))return res.status(403).json({error:'허용되지 않은 요청'});next()});
 app.get('/api/sync/config',(_req,res)=>res.json({enabled}));
 const route=(name,fn,limit=limiter(60))=>app.post('/api/sync/'+name,limit,async(req,res)=>{if(!enabled)return res.status(503).json({error:'동기화가 설정되지 않았어요.'});try{const t=readCookie(req);const result=await fn(req,res,t?digest(t):null);if(result?.error)return res.status(result.error==='unauthorized'?401:400).json(result);res.json(result)}catch{res.status(503).json({error:'동기화 서버에 연결하지 못했어요.'})}});
 route('state',(_q,_s,h)=>rpc('state',{h}));
 route('create',async(q,s,h)=>{const t=token();const r=await rpc('create',{h,new_h:digest(t),ids:cleanIds(q.body.ids,allowed)});if(!r.error)cookie(q,s,t);return r},limiter(8));
 route('pair',async(q,s,h)=>{const code=String(randomInt(0,100000000)).padStart(8,'0'),qr=token();const r=await rpc('pair',{h,code:codeHash(code),qr:digest(qr)});return r.error?r:{...r,code,qr}},limiter(10));
 route('qr',(q,_s,h)=>{const text=q.body.text;if(!h)return {error:'unauthorized'};if(typeof text!=='string'||text.length>500)return {error:'잘못된 QR 요청'};return {matrix:qrMatrix(text)}},limiter(20));
 route('join',async(q,s,h)=>{const c=q.body.code;if(typeof c!=='string'||!(/^[0-9]{8}$/.test(c)||/^[a-f0-9]{64}$/.test(c)))return {error:'연결코드를 확인해 주세요.'};const t=token();const r=await rpc('join',{h,code:c.length===8?codeHash(c):digest(c),new_h:digest(t),ids:cleanIds(q.body.ids,allowed)});if(!r.error)cookie(q,s,t);return r},limiter(8));
 route('change',(q,_s,h)=>{const {id,liked,op}=q.body;if(!allowed.has(id)||typeof liked!=='boolean'||typeof op!=='string'||!/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/.test(op))return {error:'잘못된 변경 요청'};return rpc('change',{h,id,liked,op})});
 route('revoke',(q,_s,h)=>rpc('revoke',{h,device:q.body.device}));
 route('delete',async(_q,s,h)=>{const r=await rpc('delete',{h});if(!r.error)s.clearCookie(cookieName,{path:'/api/sync'});return r});
}
