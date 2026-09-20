(function(){
"use strict";
const KEY="cla-intelligence.roster-history.v1";
const listeners=new Set();
function load(){try{const raw=JSON.parse(localStorage.getItem(KEY)||'{"months":{}}');return raw&&raw.months?raw:{months:{}}}catch(_){return {months:{}}}}
function persist(data){localStorage.setItem(KEY,JSON.stringify(data));listeners.forEach(fn=>{try{fn(data)}catch(_){}});window.dispatchEvent(new CustomEvent("cla-roster-history-changed"))}
function saveMonth(parsed){
 if(!parsed?.period||!Array.isArray(parsed.records))return null;
 const data=load();
 data.months[parsed.period]={period:parsed.period,fileName:parsed.fileName||"",pageCount:parsed.pageCount||0,savedAt:new Date().toISOString(),records:parsed.records};
 const keys=Object.keys(data.months).sort();
 while(keys.length>60){const old=keys.shift();delete data.months[old]}
 persist(data);return data.months[parsed.period];
}
function getMonth(period){return load().months[period]||null}
function months(){return Object.keys(load().months).sort()}
function allRecords(){const data=load();return Object.values(data.months).flatMap(m=>m.records||[]).sort((a,b)=>(a.date||"").localeCompare(b.date||"")||(a.off||"").localeCompare(b.off||""))}
function removeMonth(period){const data=load();delete data.months[period];persist(data)}
function clear(){persist({months:{}})}
function subscribe(fn){listeners.add(fn);return()=>listeners.delete(fn)}
window.CLA_ROSTER_HISTORY=Object.freeze({saveMonth,getMonth,months,allRecords,removeMonth,clear,subscribe});
})();