import test from 'node:test';import assert from 'node:assert/strict';import {readFileSync} from 'node:fs';
const menus=JSON.parse(readFileSync(new URL('../server/data/menus.json',import.meta.url)));
const norm=s=>s.replace(/\s/g,'');
test('303 unique IDs and names, eight categories',()=>{assert.equal(menus.length,303);assert.equal(new Set(menus.map(m=>m.id)).size,303);assert.equal(new Set(menus.map(m=>norm(m.name))).size,303);assert.equal(new Set(menus.map(m=>m.category)).size,8);});
test('valid recommendation fields and metadata',()=>{for(const m of menus){assert.ok(Number.isInteger(m.price)&&m.price>0,m.name);assert.ok([0,1,2,3].includes(m.spice));assert.ok(['가볍게','든든하게'].includes(m.portion));assert.ok(m.ageGroups.length);assert.ok(m.mainIngredients.length);assert.ok(['따뜻함','차가움','상온'].includes(m.temperature));assert.ok(m.foodType&&m.cookingMethod&&m.mealTimes.length);assert.ok(['높음','보통','낮음'].includes(m.deliverySuitability));}});
test('merged IDs resolve to active meals',()=>{for(const [oldId,newId] of [[10,747],[710,753],[766,705]]){assert.ok(!menus.some(m=>m.id===oldId));assert.ok(menus.some(m=>m.id===newId));}});
