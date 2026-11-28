const norm=s=>String(s||'').toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');
const unique=a=>[...new Set(a.filter(Boolean))];
export function scorePlace(menu,p,term,related=false){
 const name=norm(p.place_name), cat=String(p.category_name||'');
 if(p.category_group_code && p.category_group_code!=='FD6') return null;
 if(/정육점|식자재|식품판매|식료품|편의점|마트|도매/.test(cat))return null;
 const exact=menu.keywords.some(k=>name.includes(norm(k)));
 if(/스테이크/.test(menu.name)&&!/함박/.test(menu.name)&&/함박|함바그|함바크|햄버그|hamburg|hambak/i.test(name)&&!/스테이크/.test(name.replace(/함박스테이크|햄버그스테이크/g,'')))return null;
 if(/라멘/.test(menu.name)&&/라면전문|라면집|즉석라면|분식라면/.test(name)&&!/라멘/.test(name))return null;
 const family=menu.relatedKeywords.some(k=>name.includes(norm(k))||norm(cat).includes(norm(k)));
 const categoryMatch=({한식:/한식/,일식:/일식|일본/,중식:/중식|중국/,양식:/양식|이탈리안|피자|스테이크/,분식:/분식|한식/,패스트푸드:/패스트푸드|치킨|피자|샌드위치/,아시안:/아시아|동남아|인도|태국|베트남/,'가벼운 식사':/샐러드|샌드위치|카페|죽|양식/}[menu.category]||/$^/).test(cat);
 // Kakao keyword retrieval itself is evidence, not verified menu availability.
 const score=(related?20:35)+(exact?45:family?25:0)+(categoryMatch?15:0)+(p.category_group_code==='FD6'?5:0);
 return Math.min(100,score);
}
export async function searchPlaces({menu,related,request}){
 const aliases={'등심카츠':'등심돈까스','해산물쌀국수':'해물쌀국수','안심카츠':'안심돈까스'};const terms=unique(related?menu.relatedKeywords:aliases[menu.name]?[menu.keywords[0],aliases[menu.name]]:menu.keywords).slice(0,2);
 const found=new Map(), queried=[];let partial=false;
 for(const term of terms){
  let data;try{data=await request(term);}catch(e){if(!queried.length)throw e;partial=true;break;}
  queried.push(term);
  for(const p of data.documents||[]){const score=scorePlace(menu,p,term,related);if(score===null||!p.id)continue;const old=found.get(p.id);if(!old||old.relevance<score)found.set(p.id,{...p,relevance:score});}
  if([...found.values()].filter(p=>p.relevance>=55).length>=8)break;
 }
 const distance=p=>p.distance==null||p.distance===''?Infinity:Number(p.distance);
 return {queried,partial,places:[...found.values()].sort((a,b)=>b.relevance-a.relevance||distance(a)-distance(b)).slice(0,15)};
}
