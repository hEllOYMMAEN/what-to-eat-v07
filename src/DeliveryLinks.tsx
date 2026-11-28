import {useState} from 'react';
import {Copy, ArrowUpRight} from 'lucide-react';
const services=[{name:'쿠팡이츠',mark:'쿠팡\n이츠',logo:'coupangeats',color:'#1769df',url:'https://www.coupangeats.com/',app:'coupangeats://'},{name:'배달의민족',mark:'배민',logo:'baemin',color:'#168b88',url:'https://www.baemin.com/',app:'baemin://'},{name:'요기요',mark:'요기요',logo:'yogiyo',color:'#e90050',url:'https://www.yogiyo.co.kr/',app:'https://www.yogiyo.co.kr/'}];
const mobile=()=>/Android|iPhone|iPad|iPod/i.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
function ServiceMark({service}:{service:typeof services[number]}){const [failed,setFailed]=useState(false);return <span className="delivery-mark" style={{background:service.color}} aria-hidden="true">{failed?service.mark:<img src={`${import.meta.env.BASE_URL}brands/${service.logo}.png`} alt="" width={56} height={56} onError={()=>setFailed(true)}/>}</span>}
export function DeliveryLinks({menu}:{menu:string}){
 const [message,setMessage]=useState('');
 const [fallback,setFallback]=useState<string|null>(null);
 async function copyMenu(){
  try{if(!navigator.clipboard)throw new Error();await navigator.clipboard.writeText(menu);setMessage(`‘${menu}’ 복사 완료! 검색창에 붙여넣어 주세요.`);return;}catch{}
  const field=document.createElement('textarea');field.value=menu;field.style.position='fixed';field.style.opacity='0';field.readOnly=true;document.body.appendChild(field);field.select();field.setSelectionRange(0,menu.length);let ok=false;try{ok=document.execCommand('copy');}catch{}finally{field.remove();}setMessage(ok?`‘${menu}’ 복사 완료! 검색창에 붙여넣어 주세요.`:'자동 복사가 안 되었어요. 아래 메뉴 이름을 직접 복사해 주세요.');
 }
 return <div className="delivery-note"><strong>🛵 지금은 배달로 먹고 싶다면?</strong><p>이용하는 배달 서비스를 선택해 주세요. 메뉴 이름을 먼저 복사하면 앱에서 바로 붙여넣을 수 있어요. 서비스 선택 시 자동 복사도 시도해요.</p><div className="delivery-grid">{services.map(s=><a key={s.name} href={mobile()?s.app:s.url} target={mobile()?'_self':'_blank'} rel="noopener noreferrer" onClick={()=>{setFallback(s.url);void copyMenu();}} className="delivery-link"><ServiceMark service={s}/><span>{s.name}</span><ArrowUpRight size={13}/></a>)}</div><button type="button" className="delivery-copy" onClick={()=>void copyMenu()}><Copy size={15}/> {menu} 복사</button><p role="status" className="delivery-status">{message}</p>{<p className="fine">{services.map(s=><a key={s.name} href={s.url} target="_blank" rel="noopener noreferrer" style={{marginRight:12}}>{s.name} 웹사이트</a>)}</p>}{fallback&&<p><a href={fallback} target="_blank" rel="noopener noreferrer">앱이 열리지 않나요? 공식 웹사이트 열기</a></p>}<p className="fine">자동 검색은 지원하지 않습니다. 앱이 열리지 않으면 공식 웹사이트 링크를 이용해 주세요. 실제 배달 여부는 해당 서비스에서 확인해 주세요.</p></div>;
}
