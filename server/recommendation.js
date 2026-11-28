export function validFilters(f={},categories=[],ageGroups=[]){
  f=f||{};
  return {ageGroup:ageGroups.includes(f.ageGroup)?f.ageGroup:'전체 연령',category:categories.includes(f.category)?f.category:'전체 랜덤',budget:[0,10000,15000,20000].includes(f.budget)?f.budget:0,spice:[-1,0,1,2,3].includes(f.spice)?f.spice:-1,portion:['상관없음','가볍게','든든하게'].includes(f.portion)?f.portion:'상관없음',mode:['상관없음','방문','배달'].includes(f.mode)?f.mode:'상관없음',personalized:f.personalized===true};
}
export function validIds(ids){return Array.isArray(ids)?[...ids.filter(Number.isInteger)].slice(-1000):[];}
export function matches(meals,f,excluded=[]){
  const blocked=new Set(excluded);
  return meals.filter(m=>(f.ageGroup==='전체 연령'||m.ageGroups.includes(f.ageGroup))&&(f.category==='전체 랜덤'||m.category===f.category)&&(!f.budget||m.price<=f.budget)&&(f.spice===-1||m.spice===f.spice)&&(f.portion==='상관없음'||m.portion===f.portion)&&!blocked.has(m.id));
}
export function recentPool(eligible,seen=[]){
  const recent=seen.slice(-30);
  for(let release=0;release<=recent.length;release++){
    const blocked=new Set(recent.slice(release));
    const pool=eligible.filter(m=>!blocked.has(m.id));
    if(pool.length)return pool;
  }
  return [];
}
export function weight(m,f,liked=[],mealTime=''){
  let w=1;
  if(f.mode==='배달')w*=m.deliverySuitability==='높음'?1.6:m.deliverySuitability==='낮음'?0.45:1;
  if(f.personalized){
    if(mealTime&&m.mealTimes?.includes(mealTime))w*=1.3;
    if(liked.length){
      const category=liked.filter(x=>x.category===m.category).length/liked.length;
      const ingredients=new Set(liked.flatMap(x=>x.mainIngredients||[]));
      const overlap=(m.mainIngredients||[]).some(x=>ingredients.has(x));
      w*=1+0.5*category+(overlap?0.2:0)+(liked.some(x=>x.id===m.id)?0.3:0);
    }
  }
  return w;
}
export function chooseMeal(meals,f,excluded=[],seen=[],favoriteIds=[],mealTime='',random=Math.random){
  const eligible=matches(meals,f,excluded),pool=recentPool(eligible,seen);
  if(!pool.length)return {meal:null,eligibleCount:0};
  const ids=new Set(favoriteIds),liked=meals.filter(m=>ids.has(m.id));
  const weights=pool.map(m=>weight(m,f,liked,mealTime));
  let r=random()*weights.reduce((a,b)=>a+b,0);
  for(let i=0;i<pool.length;i++){r-=weights[i];if(r<0)return {meal:pool[i],eligibleCount:eligible.length};}
  return {meal:pool.at(-1),eligibleCount:eligible.length};
}
