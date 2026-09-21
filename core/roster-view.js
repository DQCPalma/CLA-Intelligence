(function(){
"use strict";
const $=id=>document.getElementById(id);
const esc=v=>String(v??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const pad=n=>String(n).padStart(2,"0");
const today=()=>{const d=new Date();return `${d.getFullYear()}-${pad(d.getMonth()+1)}-${pad(d.getDate())}`};
let visibleMonth="",selectedDate="";

function monthLabel(period){if(!period)return"Roster";const d=new Date(period+"-01T12:00:00Z");return new Intl.DateTimeFormat("en-GB",{month:"long",year:"numeric",timeZone:"UTC"}).format(d)}
function dayLabel(date){return new Intl.DateTimeFormat("en-GB",{weekday:"long",day:"numeric",month:"long",timeZone:"UTC"}).format(new Date(date+"T12:00:00Z"))}
function daysInMonth(period){const [y,m]=period.split("-").map(Number),n=new Date(Date.UTC(y,m,0)).getUTCDate();return Array.from({length:n},(_,i)=>`${period}-${pad(i+1)}`)}
function codeInfo(item){return window.CLA_NETLINE_CODES?.describe?.(item.rosterCode||item.flight||"")||null}
function kind(item){
 const info=codeInfo(item),cat=info?.category||item.codeCategory||"";
 if(item.type==="flight")return"flight";
 if(cat==="sick")return"sick";
 if(cat==="vacation")return"vacation";
 if(cat==="off")return"off";
 if(cat==="standby")return window.CLA_NETLINE_CODES?.isReserve?.(item.rosterCode)?"reserve":"standby";
 if(cat==="medical")return"medical";
 if(cat==="training"||item.type==="training"||item.type==="simulator")return"training";
 if(["parental","nursing","leave"].includes(cat))return"leave";
 return"other";
}
function chip(item){
 const isCheckIn=item.rosterCode==="C/I"||item.rosterCode==="DUTY";
 const k=kind(item),code=item.type==="flight"?(item.flight||"EW"):(isCheckIn?"C/I":(item.rosterCode||item.flight||codeInfo(item)?.name||"Duty"));
 if(item.type==="flight"){
   return `<span class="hist-chip flight"><b>${esc(code)}</b><time>${esc(item.off||"—")}</time><span>${esc((item.dep||"—")+"–"+(item.arr||"—"))}</span><small>${esc(item.on||"—")}</small></span>`;
 }
 return `<span class="hist-chip ${k}"><b>${esc(code)}</b><small>${esc(item.off||item.on?((item.off||"—")+"–"+(item.on||"—")):"—")}</small></span>`;
}
function agendaCard(item,date){
 const info=codeInfo(item),k=kind(item),engine=window.CLA_ROSTER_ENGINE,isCheckIn=item.rosterCode==="C/I"||item.rosterCode==="DUTY";
 const title=item.type==="flight"?`${item.dep||"—"} → ${item.arr||"—"}`:(isCheckIn?"Check-in":(info?.name||item.codeName||item.rosterCode||item.flight||"Duty"));
 const code=item.type==="flight"?(item.flight||"Flight"):(isCheckIn?"C/I":(item.rosterCode||item.flight||""));
 let local="";
 if(item.off&&engine){
   const tz=engine.homeTimeZone("PMI"),lp=engine.localParts(date,item.off,tz,false);
   if(lp)local=`${lp.time} local`;
 }
 const time=(item.off||item.on)?`${item.off||"—"}–${item.on||"—"} UTC${local?" · "+local:""}`:"All day";
 const meta=item.type==="flight"?[item.airline||"Eurowings",item.dep&&item.arr?(item.dep+"–"+item.arr):""].filter(Boolean).join(" · "):(isCheckIn?"Pilot reporting time at the crew room":[info?.description||item.codeDescription||"",info?.category||item.codeCategory||""].filter(Boolean).join(" · "));
 return `<article class="hist-agenda-item ${k}"><span class="hist-event-icon">${k==="flight"?"✈":k==="off"?"○":k==="standby"?"S":k==="sick"?"✚":"D"}</span><div><strong>${esc(title)}</strong><span>${esc(code)}</span><p>${esc(time)}</p><small>${esc(meta)}</small></div></article>`;
}
function sortDayItems(rows){
 var hasRealCheckIn=rows.some(function(r){return r.rosterCode==="C/I"});
 var seen=new Set();
 var clean=rows.filter(function(r){
   if(hasRealCheckIn&&r.rosterCode==="DUTY")return false;
   var key=[r.date,r.rosterCode||r.flight,r.off||"",r.on||"",r.dep||"",r.arr||""].join("|");
   if(seen.has(key))return false;seen.add(key);return true;
 });
 return clean.sort(function(a,b){
   var at=a.off||a.on||"99:99",bt=b.off||b.on||"99:99";
   if(at!==bt)return at.localeCompare(bt);
   var ap=(a.rosterCode==="C/I"||a.rosterCode==="DUTY")?0:(a.type==="flight"?1:2);
   var bp=(b.rosterCode==="C/I"||b.rosterCode==="DUTY")?0:(b.type==="flight"?1:2);
   return ap-bp;
 });
}
function recordsFor(period){return window.CLA_ROSTER_HISTORY?.getMonth?.(period)?.records||[]}
function pickInitial(){
 const months=window.CLA_ROSTER_HISTORY?.months?.()||[];
 visibleMonth=months[months.length-1]||today().slice(0,7);
 selectedDate=visibleMonth===today().slice(0,7)?today():visibleMonth+"-01";
}
function renderMonthPicker(){
 const months=window.CLA_ROSTER_HISTORY?.months?.()||[],sel=$("historyMonthSelect");
 if(!sel)return;
 sel.innerHTML=months.length?months.slice().reverse().map(m=>`<option value="${m}" ${m===visibleMonth?"selected":""}>${esc(monthLabel(m))}</option>`).join(""):`<option value="${visibleMonth}">${esc(monthLabel(visibleMonth))}</option>`;
}
function render(){
 if(!$("historyCalendar"))return;
 const records=recordsFor(visibleMonth),summary=window.CLA_ROSTER_ENGINE?.summarize?.(records,visibleMonth,"PMI");
 $("historyMonthTitle").textContent=monthLabel(visibleMonth);
 $("historyMonthSummary").textContent=records.length?`Operational calendar · ${records.length} items · UTC roster time`:"No roster imported for this month";
 renderMonthPicker();
 const kpis=summary?[
   ["▦","Duty days",summary.dutyDays],
   ["✈","Flight sectors",summary.sectors],
   ["○","OFF days",summary.offDays],
   ["S","Standby",summary.standbyDays],
   ["✚","Sick days",summary.sickDays]
 ]:[["▦","Duty days",0],["✈","Flight sectors",0],["○","OFF days",0],["S","Standby",0],["✚","Sick days",0]];
 $("historyKpis").innerHTML=kpis.map(x=>`<article><span>${x[0]}</span><div><small>${x[1]}</small><strong>${x[2]}</strong></div></article>`).join("");

 const monthDays=daysInMonth(visibleMonth);
 const [y,m]=visibleMonth.split("-").map(Number),leading=(new Date(Date.UTC(y,m-1,1)).getUTCDay()+6)%7;
 let cells=Array.from({length:leading},()=>'<span class="hist-day spacer"></span>');
 for(const date of monthDays){
   const rows=sortDayItems(records.filter(r=>r.date===date)),day=Number(date.slice(-2));
   cells.push(`<button class="hist-day${date===selectedDate?" selected":""}${date===today()?" today":""}" data-history-date="${date}"><span class="hist-day-number">${day}</span><div class="hist-day-events">${rows.slice(0,4).map(chip).join("")}${rows.length>4?`<small class="hist-more">+${rows.length-4}</small>`:""}</div></button>`);
 }
 $("historyCalendar").innerHTML=cells.join("");
 document.querySelectorAll("[data-history-date]").forEach(b=>b.addEventListener("click",()=>{selectedDate=b.dataset.historyDate;render()}));
 const rows=sortDayItems(records.filter(r=>r.date===selectedDate));
 $("historyAgendaTitle").textContent=selectedDate?dayLabel(selectedDate):"Day agenda";
 $("historyAgendaSummary").textContent=`${rows.length} item${rows.length===1?"":"s"}`;
 $("historyAgenda").innerHTML=rows.length?rows.map(r=>agendaCard(r,selectedDate)).join(""):'<div class="hist-empty"><span>○</span><strong>No roster activity</strong></div>';

 const months=window.CLA_ROSTER_HISTORY?.months?.()||[];
 $("historyRange").textContent=months.length?`${months.length} month${months.length===1?"":"s"} imported · ${monthLabel(months[0])} — ${monthLabel(months[months.length-1])}`:"Import your first roster to start a continuous history";
}
function changeMonth(delta){
 const [y,m]=visibleMonth.split("-").map(Number),d=new Date(Date.UTC(y,m-1+delta,1));
 visibleMonth=`${d.getUTCFullYear()}-${pad(d.getUTCMonth()+1)}`;selectedDate=visibleMonth+"-01";render();
}
function init(){
 if(!$("historyCalendar"))return;
 pickInitial();render();
 $("historyPrev").addEventListener("click",()=>changeMonth(-1));
 $("historyNext").addEventListener("click",()=>changeMonth(1));
 $("historyToday").addEventListener("click",()=>{visibleMonth=today().slice(0,7);selectedDate=today();render()});
 $("historyMonthSelect").addEventListener("change",e=>{visibleMonth=e.target.value;selectedDate=visibleMonth+"-01";render()});
 $("historyImport").addEventListener("click",()=>{window.setView?.("roster-intelligence");setTimeout(()=>document.getElementById("rosterFile")?.click(),120)});
 $("historyAnalyze").addEventListener("click",()=>{window.setView?.("roster-intelligence");});
 window.addEventListener("cla-roster-history-changed",()=>{const months=window.CLA_ROSTER_HISTORY?.months?.()||[];if(months.length&&!months.includes(visibleMonth)){visibleMonth=months[months.length-1];selectedDate=visibleMonth+"-01"}render()});
}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
window.CLA_ROSTER_VIEW=Object.freeze({render,changeMonth});
})();