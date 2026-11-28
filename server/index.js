import {installSync} from './favorites-sync.js';
import {coords,limiter,singleFlight} from './protection.js';
import express from 'express';
import 'dotenv/config';
import {validFilters,validIds,matches,chooseMeal} from './recommendation.js';
import {searchPlaces} from './place-search.js';
import {readFile} from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
const app=express();app.disable('x-powered-by');if(process.env.TRUST_PROXY==='1')app.set('trust proxy',1);app.use((_req,res,next)=>{res.set({'X-Content-Type-Options':'nosniff','X-Frame-Options':'DENY','Referrer-Policy':'strict-origin-when-cross-origin'});next()});app.use('/api',limiter(180));const externalLimit=limiter(30);const share=singleFlight();
app.use(express.json({limit:'20kb'}));
const meals=JSON.parse(await readFile(new URL('./data/menus.json',import.meta.url),'utf8'));
installSync(app,meals);
const categories=['전체 랜덤',...new Set(meals.map(m=>m.category))];
const emojis=Object.fromEntries(meals.map(m=>[m.category,m.emoji]));emojis['전체 랜덤']='🎲';
const ageGroups=['전체 연령', '10대', '20대', '30~40대', '50대 이상'];
app.get('/api/health',(_req,res)=>res.json({ok:true,menuCount:meals.length}));
app.get('/api/categories',(_req,res)=>res.json({categories,categoryEmojis:emojis,ageGroups}));
app.get('/api/menus',(_req,res)=>res.json({menus:meals}));
app.post('/api/recommend/count',(req,res)=>{const f=validFilters(req.body?.filters,categories,ageGroups);res.json({count:matches(meals,f,validIds(req.body?.excluded)).length});});
app.post('/api/recommend',(req,res)=>{
  const f=validFilters(req.body?.filters,categories,ageGroups);
  const time=['아침','점심','저녁'].includes(req.body?.mealTime)?req.body.mealTime:'';
  const result=chooseMeal(meals,f,validIds(req.body?.excluded),validIds(req.body?.seen),validIds(req.body?.favorites),time);
  if(!result.meal)return res.status(404).json({error:'조건에 맞는 메뉴가 없어요. 조건을 완화해 주세요.'});
  res.json(result);
});

// Kakao REST key remains on the server. Never send it to React.
const kakaoKey=(process.env.KAKAO_REST_API_KEY||'').trim();
function validKakaoKey(key){return /^[\x21-\x7E]+$/.test(key)&&!key.includes('여기에')&&!key.includes('입력하세요');}
async function kakao(path,params){
  if(!kakaoKey||!validKakaoKey(kakaoKey)){const e=new Error('카카오 REST API 키가 비어 있거나 올바르지 않습니다. 프로젝트 루트 .env의 KAKAO_REST_API_KEY를 실제 영문·숫자 키로 바꾸고 서버를 재시작해 주세요.');e.status=503;throw e;}
  const url=new URL('https://dapi.kakao.com'+path);
  for(const [k,v] of Object.entries(params))url.searchParams.set(k,String(v));
  const controller=new AbortController();const timer=setTimeout(()=>controller.abort(),8000);
  try{
    const r=await fetch(url,{headers:{Authorization:`KakaoAK ${kakaoKey}`},signal:controller.signal});
    if(!r.ok){const e=new Error(r.status===401||r.status===403?'카카오 API 인증에 실패했습니다. 키와 서비스 사용 설정을 확인해 주세요.':`카카오 API 요청 실패 (${r.status})`);e.status=502;throw e;}
    return await r.json();
  }finally{clearTimeout(timer);}
}
app.get('/api/places',externalLimit,async(req,res)=>{
  const keyword=typeof req.query.menu==='string'?req.query.menu.trim():'';
  const c=coords(req.query.lat,req.query.lng);
  if(!keyword||keyword.length>50||!c)return res.status(400).json({error:'메뉴명과 올바른 위도·경도가 필요합니다.'});
  const radius=Math.min(20000,Math.max(100,Number(req.query.radius)||3000));
  const related=req.query.related==='1';
  const matched=meals.find(m=>m.name===keyword);
  if(!matched)return res.status(400).json({error:'추천 메뉴에서만 관련 음식점을 검색할 수 있어요.'});
  const menu=matched;
  try{
    const result=await share(JSON.stringify([keyword,c.lat,c.lng,radius,related]),()=>searchPlaces({menu,related,request:query=>kakao('/v2/local/search/keyword.json',{query,x:c.lng,y:c.lat,radius,sort:'accuracy',size:15,category_group_code:'FD6'})}));
    res.json({query:result.queried.join(' · '),related,partial:result.partial,center:c,places:result.places.map(p=>({id:p.id,name:p.place_name,address:p.road_address_name||p.address_name,phone:p.phone||'',distance:p.distance==null||p.distance===''?null:Number(p.distance),category:p.category_name,url:p.place_url,lat:Number(p.y),lng:Number(p.x),relevance:p.relevance})),note:'키워드 검색 결과이며 해당 메뉴의 실제 판매 여부와 배달 가능 여부는 확인되지 않았습니다.'});
  }catch(e){res.status(e.status||502).json({error:e.name==='AbortError'?'카카오 API 응답 시간이 초과되었습니다.':'음식점 검색에 실패했어요. 잠시 후 다시 시도해 주세요.'});}
});
app.get('/api/geocode',externalLimit,async(req,res)=>{
  const address=typeof req.query.address==='string'?req.query.address.trim():'';
  if(address.length<2||address.length>100)return res.status(400).json({error:'지역명 또는 주소를 2~100자로 입력해 주세요.'});
  try{
    const data=await kakao('/v2/local/search/keyword.json',{query:address,size:1});
    const p=data.documents?.[0];
    if(!p)return res.status(404).json({error:'해당 지역을 찾지 못했습니다. 역이나 주요 장소 이름을 입력해 주세요.'});
    res.json({name:p.place_name,address:p.road_address_name||p.address_name,lat:Number(p.y),lng:Number(p.x)});
  }catch(e){res.status(e.status||502).json({error:e.name==='AbortError'?'지역 검색 시간이 초과되었습니다.':'지역 검색에 실패했어요. 잠시 후 다시 시도해 주세요.'});}
});

// Serve the built React app on Render and other single-service deployments.
const __dirname=path.dirname(fileURLToPath(import.meta.url));
const distPath=path.resolve(__dirname,'../dist');
app.use(express.static(distPath));
app.get('*',(req,res,next)=>{
 if(req.path.startsWith('/api/'))return res.status(404).json({error:'존재하지 않는 API입니다.'});
 res.sendFile(path.join(distPath,'index.html'),err=>{if(err)next(err)});
});
app.use((err,_req,res,_next)=>{console.error(err);res.status(500).json({error:'서버 오류가 발생했습니다.'})});
const port=Number(process.env.PORT)||3001;
app.listen(port,'0.0.0.0',()=>console.log(`Server running on port ${port}`));
