(function(){
"use strict";
const C=()=>window.CLA_NETLINE_CODES||window.FI_ROSTER_CODES;
const IATA={PMI:"LEPA",HAJ:"EDDV",FMO:"EDDG",STR:"EDDS",DUS:"EDDL",BER:"EDDB",MUC:"EDDM",NUE:"EDDN",LEJ:"EDDP",ERF:"EDDE",DRS:"EDDC",HAM:"EDDH",CGN:"EDDK",BRE:"EDDW",PAD:"EDLP",DTM:"EDLW",FKB:"EDSB",SCN:"EDDR",LPA:"GCLP",HRG:"HEGN",AGP:"LEMG",BSL:"LFSB",GRZ:"LOWG",SZG:"LOWS",VIE:"LOWW",FAO:"LPFR",ZRH:"LSZH",PRG:"LKPR",BIO:"LEBB",KRK:"EPKK",GOT:"ESGG",LNZ:"LOWL",FMM:"EDJA",BIA:"LFKB"};
const MONTHS={jan:1,january:1,ene:1,enero:1,fev:2,feb:2,february:2,fevereiro:2,febrero:2,mar:3,march:3,marco:3,"março":3,marzo:3,apr:4,april:4,abr:4,abril:4,may:5,mai:5,maio:5,mayo:5,jun:6,june:6,junho:6,junio:6,jul:7,july:7,julho:7,julio:7,aug:8,august:8,ago:8,agosto:8,sep:9,sept:9,september:9,setembro:9,septiembre:9,oct:10,october:10,out:10,outubro:10,octubre:10,nov:11,november:11,novembro:11,noviembre:11,dec:12,december:12,dez:12,dezembro:12,diciembre:12};
const provider={airline:"Eurowings Europe",name:"Eurowings Europe"};
const BASE_TZ={PMI:"Europe/Madrid",MAD:"Europe/Madrid",BCN:"Europe/Madrid",AGP:"Europe/Madrid",ALC:"Europe/Madrid",VLC:"Europe/Madrid",SVQ:"Europe/Madrid",BIO:"Europe/Madrid",LPA:"Atlantic/Canary",TFS:"Atlantic/Canary",TFN:"Atlantic/Canary",ACE:"Atlantic/Canary",FUE:"Atlantic/Canary"};
const rosterTimeStandard="UTC";
const pad=n=>String(n).padStart(2,"0");
const periodOf=(y,m)=>`${y}-${pad(m)}`;
const iso=(day,period)=>{const [y,m]=period.split("-").map(Number);return `${y}-${pad(m)}-${pad(Number(day))}`};
const clock=v=>String(v||"").replace(/^([0-2]\d)([0-5]\d)$/,"$1:$2");
function minutes(a,b){if(!/^\d\d:\d\d$/.test(a)||!/^\d\d:\d\d$/.test(b))return 0;const [ah,am]=a.split(":").map(Number),[bh,bm]=b.split(":").map(Number);let n=bh*60+bm-ah*60-am;if(n<0)n+=1440;return n}
function utcDate(date,time,rollover=false){
  if(!/^\d{4}-\d{2}-\d{2}$/.test(date)||!/^\d{2}:\d{2}$/.test(time||""))return null;
  const [y,m,d]=date.split("-").map(Number),[hh,mm]=time.split(":").map(Number);
  const out=new Date(Date.UTC(y,m-1,d+(rollover?1:0),hh,mm,0));return Number.isNaN(out.getTime())?null:out;
}
function localParts(date,time,timeZone,rollover=false){
  const dt=utcDate(date,time,rollover);if(!dt)return null;
  const parts=new Intl.DateTimeFormat("en-CA",{timeZone,year:"numeric",month:"2-digit",day:"2-digit",hour:"2-digit",minute:"2-digit",hourCycle:"h23"}).formatToParts(dt);
  const get=t=>parts.find(p=>p.type===t)?.value||"";
  return {date:`${get("year")}-${get("month")}-${get("day")}`,time:`${get("hour")}:${get("minute")}`,timeZone};
}
function homeTimeZone(homeBase="PMI"){return BASE_TZ[homeBase]||"Europe/Madrid"}
function detectRosterPeriod(text,fileName=""){
  const src=(String(fileName||"")+"\n"+String(text||"")).replace(/\u00a0/g," "),candidates=[];
  for(const m of src.matchAll(/\b(20\d{2})[-/.](0?[1-9]|1[0-2])(?:[-/.]\d{1,2})?\b/g))candidates.push(periodOf(m[1],Number(m[2])));
  for(const m of src.matchAll(/\b(?:0?[1-9]|[12]\d|3[01])[-/.](0?[1-9]|1[0-2])[-/.](20\d{2})\b/g))candidates.push(periodOf(m[2],Number(m[1])));
  for(const m of src.matchAll(/\b([A-Za-zÀ-ÿ]{3,12})\s+(20\d{2})\b/gi)){const n=MONTHS[m[1].toLowerCase()];if(n)candidates.push(periodOf(m[2],n))}
  for(const m of src.matchAll(/\b(20\d{2})\s+([A-Za-zÀ-ÿ]{3,12})\b/gi)){const n=MONTHS[m[2].toLowerCase()];if(n)candidates.push(periodOf(m[1],n))}
  if(!candidates.length)return"";const count={};for(const p of candidates)count[p]=(count[p]||0)+1;return Object.entries(count).sort((a,b)=>b[1]-a[1])[0][0];
}
function codeInfo(code){return C()?.describe?.(code)||null}
function activityRecord(date,code,off="",on="",type=""){
  const info=codeInfo(code),resolved=type||info?.type||"duty";
  return {date,flight:code,dep:"",arr:"",off,on,blockMin:0,simMin:0,durationMin:minutes(off,on),role:"PM",type:resolved,rosterCode:info?.canonicalCode||String(code||"").toUpperCase(),codeName:info?.name||"",codeDescription:info?.description||"",codeCategory:info?.category||"",airline:provider.airline,source:"NetLine roster"};
}
function classifyActivity(code){return codeInfo(code)?.type||"duty"}
function parseText(text,period){
  const lines=String(text).replace(/\u00a0/g," ").split(/\r?\n/).map(x=>x.replace(/\s+/g," ").trim()).filter(Boolean);
  const records=[];let day="",duty=null;
  const add=r=>records.push({...r,airline:r.airline||provider.airline,source:"NetLine roster"});
  const finishDuty=()=>{if(!duty)return;if(duty.checkIn||duty.checkOut){add({date:duty.date,flight:"DUTY",dep:duty.start||"",arr:duty.end||"",off:duty.checkIn||"",on:duty.checkOut||"",blockMin:0,simMin:0,durationMin:minutes(duty.checkIn,duty.checkOut),role:"PM",type:"duty",rosterCode:"DUTY",codeName:"Duty period",codeDescription:[duty.bt&&("BT "+duty.bt),duty.fdp&&("FDP "+duty.fdp)].filter(Boolean).join(" · ")})}duty=null};
  for(const line of lines){
    const explicit=line.match(/\b(\d{1,2})[./-](\d{1,2})[./-](20\d{2})\b/);
    if(explicit){const next=`${explicit[3]}-${pad(explicit[2])}-${pad(explicit[1])}`;if(day&&next!==day)finishDuty();day=next}
    const named=line.match(/^\s*(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)\s*(\d{1,2})\b/i);
    if(named){const next=iso(named[1],period);if(day&&next!==day)finishDuty();day=next}
    if(!day)continue;

    const ci=line.match(/\bC\/I\s+([A-Z]{3,4})\s+(\d{4}|\d{2}:\d{2})\b/i);
    if(ci){finishDuty();duty={date:day,start:IATA[ci[1]]||ci[1],checkIn:clock(ci[2]),checkOut:"",end:"",bt:"",fdp:""}}
    const co=line.match(/\bC\/O\s+(\d{4}|\d{2}:\d{2})\s+([A-Z]{3,4})\b/i);
    if(co){duty=duty||{date:day,start:"",checkIn:"",bt:"",fdp:""};duty.checkOut=clock(co[1]);duty.end=IATA[co[2]]||co[2]}
    const bt=line.match(/\[BT\s+(\d{1,2}:\d{2})\]/i);if(bt&&duty)duty.bt=bt[1];
    const fdp=line.match(/\[FDP\s+(\d{1,2}:\d{2})\]/i);if(fdp&&duty)duty.fdp=fdp[1];

    const flights=[...line.matchAll(/(?:^|\s)(?:DH\/)?EW\s*(\d{3,4})\s+([A-Z]{3,4})\s+(\d{4}|\d{2}:\d{2})\s+(\d{4}|\d{2}:\d{2})\s+([A-Z]{3,4})(?:\s+([A-Z]{2}))?/g)];
    for(const m of flights){
      if(line.includes("DH/EW"))continue;
      const off=clock(m[3]),on=clock(m[4]),dep=IATA[m[2]]||m[2],arr=IATA[m[5]]||m[5],blockMin=minutes(off,on);
      add({date:day,flight:`EW${m[1]}`,dep,arr,off,on,model:"A320",blockMin,durationMin:blockMin,role:"PM",type:"flight",rosterCode:"FLIGHT"});
    }

    const dh=line.match(/\bDH\/(?:OS|EW)\s*(\d{2,4})?\s+([A-Z]{3,4})\s+(\d{4}|\d{2}:\d{2})\s+(\d{4}|\d{2}:\d{2})\s+([A-Z]{3,4})\b/i);
    if(dh){const off=clock(dh[3]),on=clock(dh[4]);add({date:day,flight:`DH ${dh[1]||""}`.trim(),dep:IATA[dh[2]]||dh[2],arr:IATA[dh[5]]||dh[5],off,on,blockMin:0,durationMin:minutes(off,on),role:"PM",type:"duty",rosterCode:"DH",codeName:"Positioning"})}

    const sim=line.match(/\b(FT\d{2}(?:_[A-Z]{3})?|SIM|FSTD|FFS|SIM_APT|SIM_TR|SIM_TS|REF)\b.*?\b(\d{4}|\d{1,2}:\d{2})\b.*?\b(\d{4}|\d{1,2}:\d{2})\b/i);
    if(sim){const off=clock(sim[2]),on=clock(sim[3]),duration=minutes(off,on);if(duration)add({...activityRecord(day,sim[1].toUpperCase(),off,on,"simulator"),simMin:duration,durationMin:duration,role:"SIM"})}

    if(named&&!flights.length&&!sim&&!dh){
      const body=line.replace(/^\s*(?:Mon|Tue|Wed|Thu|Fri|Sat|Sun)\s*\d{1,2}\s*/i,"").trim();
      const known=C()?.matchActivity?.(body),generic=!known?body.match(/^([A-Z0-9][A-Z0-9_+\/-]{0,20}(?:\s+R)?)(?=\s|$)/):null;
      const code=(known?.rawCode||generic?.[1]||"").toUpperCase().replace(/\s+/g," ");
      if(code&&code!=="---"){
        const times=[...body.matchAll(/\b(\d{4}|\d{1,2}:\d{2})\b/g)].map(m=>clock(m[1])).filter(v=>/^\d\d:\d\d$/.test(v));
        add(activityRecord(day,code,times[0]||"",times[1]||"",classifyActivity(code)));
      }
    }
  }
  finishDuty();
  const unique=[...new Map(records.map(r=>[[r.date,r.flight,r.dep,r.arr,r.off,r.on,r.type,r.rosterCode].join("|"),r])).values()];
  const grouped={};unique.filter(r=>r.type==="flight").forEach(r=>(grouped[r.date]??=[]).push(r));
  Object.values(grouped).forEach(rows=>rows.forEach((r,i)=>{const pf=rows.length===1||(rows.length===2&&i===0)||(rows.length>=3&&i<2);r.role=pf?"PF":"PM"}));
  return unique;
}
async function pdfText(file){
  if(typeof pdfjsLib==="undefined")throw new Error("PDF engine unavailable");
  pdfjsLib.GlobalWorkerOptions.workerSrc="https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
  const pdf=await pdfjsLib.getDocument({data:new Uint8Array(await file.arrayBuffer())}).promise,out=[],pages=[];
  for(let p=1;p<=pdf.numPages;p++){
    const page=await pdf.getPage(p),content=await page.getTextContent(),viewport=page.getViewport({scale:1}),matrix=viewport.transform;
    const items=content.items.filter(i=>i.str?.trim()).map(i=>{const x=i.transform[4],y=i.transform[5];return{x:matrix[0]*x+matrix[2]*y+matrix[4],y:matrix[1]*x+matrix[3]*y+matrix[5],s:i.str.trim()}});
    const pageLines=[];
    for(let col=0;col<3;col++){
      const part=items.filter(i=>i.x>=viewport.width*col/3&&i.x<viewport.width*(col+1)/3).sort((a,b)=>Math.abs(a.y-b.y)>2?a.y-b.y:a.x-b.x);
      let y=null,line=[];
      for(const item of part){if(y!==null&&Math.abs(item.y-y)>2){pageLines.push(line.join(" "));line=[]}line.push(item.s);y=item.y}
      if(line.length)pageLines.push(line.join(" "));
    }
    pages.push(pageLines.join("\n"));out.push(...pageLines);
  }
  return {text:out.join("\n"),pages,count:pdf.numPages};
}
async function readFile(file){
  const ext=(file.name.split(".").pop()||"").toLowerCase();
  let text="",pages=[ ],pageCount=1;
  if(ext==="pdf"){const result=await pdfText(file);text=result.text;pages=result.pages;pageCount=result.count}
  else{text=await file.text();pages=[text]}
  const period=detectRosterPeriod(text,file.name)||new Date().toISOString().slice(0,7);
  const records=parseText(text,period);
  return {fileName:file.name,size:file.size,pageCount,period,text,pages,records,summary:summarize(records,period)};
}
function datesInMonth(period){const [y,m]=period.split("-").map(Number),n=new Date(Date.UTC(y,m,0)).getUTCDate();return Array.from({length:n},(_,i)=>iso(i+1,period))}
function dateAdd(date,days){const d=new Date(date+"T12:00:00Z");d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10)}
function summarize(records,period,homeBase="PMI"){
  const codeApi=C(),home=IATA[homeBase]||homeBase,timeZone=homeTimeZone(homeBase);
  const byDate={};for(const d of datesInMonth(period))byDate[d]=[];
  records.forEach(r=>{if(r.date?.startsWith(period))(byDate[r.date]??=[]).push(r)});
  const days=Object.entries(byDate).map(([date,items])=>{
    const cats=new Set(items.map(i=>i.codeCategory||codeInfo(i.rosterCode)?.category||i.type));
    const codes=items.map(i=>i.rosterCode||i.flight).filter(Boolean);
    const flightItems=items.filter(i=>i.type==="flight");
    let state="empty";
    if(items.some(i=>["flight","duty","training","simulator","standby"].includes(i.type)))state="duty";
    else if(cats.has("off"))state="off";
    else if(cats.has("vacation"))state="vacation";
    else if(cats.has("sick"))state="sick";
    else if(cats.has("parental"))state="parental";
    else if(cats.has("nursing")||cats.has("leave"))state="leave";
    else if(cats.has("medical"))state="medical";
    const timed=items.filter(i=>i.off||i.on).map(i=>{
      const start=i.off?utcDate(date,i.off,false):null;
      const roll=!!(i.off&&i.on&&i.on<i.off);
      const end=i.on?utcDate(date,i.on,roll):null;
      return {item:i,start,end,startLocal:i.off?localParts(date,i.off,timeZone,false):null,endLocal:i.on?localParts(date,i.on,timeZone,roll):null};
    });
    const starts=timed.filter(x=>x.start).sort((a,b)=>a.start-b.start),ends=timed.filter(x=>x.end).sort((a,b)=>a.end-b.end);
    const firstTimed=starts[0]||null,lastTimed=ends.length?ends[ends.length-1]:null;
    const lastFlight=flightItems.filter(i=>i.arr).slice(-1)[0];
    const firstFlight=flightItems.find(i=>i.dep);
    return {date,items,codes,cats:[...cats],state,
      firstTime:firstTimed?.item?.off||"",lastTime:lastTimed?.item?.on||"",
      firstLocalTime:firstTimed?.startLocal?.time||"",firstLocalDate:firstTimed?.startLocal?.date||"",
      lastLocalTime:lastTimed?.endLocal?.time||"",lastLocalDate:lastTimed?.endLocal?.date||"",
      timeZone,firstFlight,lastFlight,sectors:flightItems.length};
  });
  const dayMap=Object.fromEntries(days.map(d=>[d.date,d]));
  function uniqueDates(pred){return days.filter(pred).map(d=>d.date)}
  const offDates=uniqueDates(d=>d.state==="off");
  const requestedOffDates=uniqueDates(d=>d.codes.some(c=>codeApi?.isRequestedOff?.(c)));
  const medicalDates=uniqueDates(d=>d.cats.includes("medical"));
  const standbyDates=uniqueDates(d=>d.items.some(i=>i.codeCategory==="standby"&&!codeApi?.isReserve?.(i.rosterCode)));
  const reserveDates=uniqueDates(d=>d.items.some(i=>codeApi?.isReserve?.(i.rosterCode)));
  const vacationDates=uniqueDates(d=>d.cats.includes("vacation"));
  const sickDates=uniqueDates(d=>d.cats.includes("sick"));
  const homeOffDates=uniqueDates(d=>d.state==="off"&&d.codes.some(c=>codeApi?.isOffAtHome?.(c))&&!d.codes.some(c=>codeApi?.isOffAway?.(c)));
  const explicitAwayOffDates=uniqueDates(d=>d.codes.some(c=>codeApi?.isOffAway?.(c)));
  const coverage=days.filter(d=>d.state!=="empty").length;

  const blocks=[];let current=[];
  const flush=()=>{if(!current.length)return;const start=current[0].date,end=current[current.length-1].date,sectors=current.reduce((s,d)=>s+d.sectors,0),after=[];let next=dateAdd(end,1);while(dayMap[next]?.state==="off"){after.push(next);next=dateAdd(next,1)}blocks.push({start,end,length:current.length,sectors,afterOff:after.length,days:[...current]});current=[]};
  for(const d of days){if(d.state==="duty")current.push(d);else flush()}flush();
  const longest=blocks.slice().sort((a,b)=>b.length-a.length)[0]||null;
  const maxSectors=blocks.reduce((m,b)=>Math.max(m,b.sectors),0);

  const confirmedNights=[];
  for(const d of days){
    if(!d.lastFlight?.arr||d.lastFlight.arr===home)continue;
    const next=dayMap[dateAdd(d.date,1)];
    if(next?.firstFlight?.dep===d.lastFlight.arr)confirmedNights.push(d.date);
  }
  let maxConsecNights=0,run=0,prev="";
  for(const dt of confirmedNights){if(prev&&dateAdd(prev,1)===dt)run++;else run=1;maxConsecNights=Math.max(maxConsecNights,run);prev=dt}

  return {
    period,days,records,rosterTimeStandard,timeZone,
    coverageDays:coverage,totalDays:days.length,coveragePct:days.length?Math.round(coverage/days.length*100):0,
    offDays:offDates.length,requestedOffDays:requestedOffDates.length,medicalDays:medicalDates.length,
    standbyDays:standbyDates.length,reserveDays:reserveDates.length,vacationDays:vacationDates.length,sickDays:sickDates.length,
    homeOffDays:homeOffDates.length,explicitAwayOffDays:explicitAwayOffDates.length,
    dutyDays:uniqueDates(d=>d.state==="duty").length,sectors:records.filter(r=>r.type==="flight").length,
    dutyBlocks:blocks,longestDutyBlock:longest?.length||0,offAfterLongest:longest?.afterOff??null,maxSectorsInBlock:maxSectors,
    confirmedNightsOut:confirmedNights.length,maxConsecutiveConfirmedNightsOut:maxConsecNights
  };
}
window.CLA_ROSTER_ENGINE=Object.freeze({IATA,BASE_TZ,rosterTimeStandard,homeTimeZone,localParts,detectRosterPeriod,parseText,pdfText,readFile,summarize});
})();