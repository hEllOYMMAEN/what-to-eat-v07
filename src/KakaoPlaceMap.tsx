import {useEffect,useRef,useState} from 'react';
import {Map as MapIcon} from 'lucide-react';
export type Place={relevance?:number;id:string;name:string;address:string;phone:string;distance:number|null;category:string;url:string;lat:number;lng:number};
type KakaoMapProps={places:Place[];center:{lat:number;lng:number}|null;selectedId:string|null;onSelect:(id:string)=>void};
declare global {interface Window {kakao?:any;__kakaoMapsLoading?:Promise<void>}}
const kakaoJsKey=(import.meta.env.VITE_KAKAO_JS_KEY||'').trim();
function loadKakaoMaps():Promise<void>{
 if(!kakaoJsKey)return Promise.reject(new Error('지도를 사용할 수 없어요. 음식점 목록을 이용해 주세요.'));
 if(window.kakao?.maps?.LatLng)return Promise.resolve();
 if(window.__kakaoMapsLoading)return window.__kakaoMapsLoading;
 window.__kakaoMapsLoading=new Promise<void>((resolve,reject)=>{
  const script=document.createElement('script');
  script.src=`https://dapi.kakao.com/v2/maps/sdk.js?appkey=${encodeURIComponent(kakaoJsKey)}&autoload=false`;
  script.async=true;const timer=setTimeout(()=>{script.remove();reject(new Error('지도 연결 시간이 초과되었어요.'));},12000);
  script.onload=()=>{if(!window.kakao?.maps){clearTimeout(timer);script.remove();reject(new Error('지도를 불러오지 못했어요.'));return;}window.kakao.maps.load(()=>{clearTimeout(timer);resolve()});};
  script.onerror=()=>{clearTimeout(timer);script.remove();reject(new Error('지도 연결에 실패했어요. 다시 시도해 주세요.'));};
  document.head.appendChild(script);
 }).catch((e)=>{window.__kakaoMapsLoading=undefined;throw e;});
 return window.__kakaoMapsLoading;
}
export function KakaoPlaceMap({places,center,selectedId,onSelect}:KakaoMapProps){
 const element=useRef<HTMLDivElement|null>(null);const mapRef=useRef<any>(null);const markers=useRef<any[]>([]);
 const [retry,setRetry]=useState(0);const [error,setError]=useState('');const [ready,setReady]=useState(false);
 useEffect(()=>{let cancelled=false;setError('');setReady(false);loadKakaoMaps().then(()=>{if(!cancelled)setReady(true)}).catch(e=>{if(!cancelled)setError(e.message)});return()=>{cancelled=true}},[retry]);
 useEffect(()=>{
  if(!ready||!element.current||!window.kakao?.maps)return;
  const maps=window.kakao.maps;
  if(!mapRef.current)mapRef.current=new maps.Map(element.current,{center:new maps.LatLng(center?.lat||37.5665,center?.lng||126.978),level:5});
  const map=mapRef.current;
  markers.current.forEach(m=>m.setMap(null));markers.current=[];
  const bounds=new maps.LatLngBounds();let count=0;
  places.forEach(p=>{if(!Number.isFinite(p.lat)||!Number.isFinite(p.lng))return;
   const point=new maps.LatLng(p.lat,p.lng);const marker=new maps.Marker({map,position:point,title:p.name});
   maps.event.addListener(marker,'click',()=>onSelect(p.id));markers.current.push(marker);bounds.extend(point);count++;
  });
  if(count>1)map.setBounds(bounds,50,50,50,50);else if(count===1)map.setCenter(bounds.getSouthWest());else if(center)map.setCenter(new maps.LatLng(center.lat,center.lng));
  setTimeout(()=>{if(element.current)map.relayout()},100);
  return()=>{markers.current.forEach(m=>m.setMap(null));markers.current=[]};
 },[ready,places,center?.lat,center?.lng,onSelect]);
 useEffect(()=>{if(!ready||!selectedId||!mapRef.current||!window.kakao?.maps)return;const p=places.find(x=>x.id===selectedId);if(p)mapRef.current.panTo(new window.kakao.maps.LatLng(p.lat,p.lng));},[selectedId,places,ready]);
 return <div className="map-shell">{error?<div className="map-fallback" role="status"><MapIcon size={32}/><strong>지도 표시를 준비 중이에요</strong><p>{error}</p><small>음식점 목록과 카카오맵 링크는 계속 사용할 수 있어요.</small><button className="btn outline" onClick={()=>{mapRef.current=null;setRetry(x=>x+1)}}>지도 다시 불러오기</button></div>:<><div ref={element} className="kakao-map" role="application" aria-label="검색한 음식점 위치 지도"/>{!ready&&<div className="map-loading" role="status">지도를 불러오는 중이에요…</div>}</>}</div>;
}
