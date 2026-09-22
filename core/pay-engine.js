(function(){
"use strict";
const money=n=>Math.round((Number(n)||0)*100)/100;
const SALARIES={
  2025:{
    CPT:[8048.42,8305.96,8563.49,8821.03,9078.56,9336.10,9593.64,9851.17,10108.71,10366.25,10623.78,10881.32,11138.85,11396.39,11653.93,11911.46,12169.00],
    FO:[4379.89,4489.64,4599.39,4709.15,4818.90,4928.65,5038.40,5148.15,5257.90,5367.66,5477.41,5587.16,5696.91]
  },
  2026:{
    CPT:[8450.85,8721.26,8991.67,9262.09,9532.49,9802.91,10073.33,10343.73,10614.15,10884.57,11154.97,11425.39,11695.80,11966.21,12236.63,12507.04,12777.45,13047.86],
    FO:[4598.89,4714.13,4829.36,4944.61,5059.85,5175.09,5290.32,5405.56,5520.80,5636.05,5751.29,5866.52,5981.76]
  },
  2027:{
    CPT:[8831.14,9113.72,9396.30,9678.89,9961.46,10244.05,10526.63,10809.20,11091.79,11374.38,11656.95,11939.54,12222.12,12504.69,12787.28,13069.86,13352.44,13635.02],
    FO:[4805.85,4926.27,5046.69,5167.12,5287.55,5407.97,5528.39,5648.82,5769.24,5889.68,6010.10,6130.52,6250.94]
  }
};
const CONTRACTS=[
 {id:"full",label:"Full-time",service:100,remuneration:100,activeService:100},
 {id:"flat50",label:"Flat 50%",service:50,remuneration:50,activeService:50},
 {id:"flat60",label:"Flat 60%",service:60,remuneration:60,activeService:60},
 {id:"flat70",label:"Flat 70%",service:70,remuneration:70,activeService:70},
 {id:"flat75",label:"Flat 75%",service:75,remuneration:75,activeService:75},
 {id:"flat80",label:"Flat 80%",service:80,remuneration:80,activeService:80},
 {id:"flat90",label:"Flat 90%",service:90,remuneration:90,activeService:90},
 {id:"oneoff",label:"One OFF",service:92,remuneration:95,activeService:100,block:true},
 {id:"twooff",label:"Two OFF",service:83,remuneration:90,activeService:100,block:true},
 {id:"threeoff",label:"Three OFF",service:75,remuneration:83,activeService:100,block:true},
 {id:"bridge72",label:"The Bridge 72%",service:72,remuneration:74,monthly:[60,60,60,80,80,80,80,80,80,80,60,60]},
 {id:"bridge65",label:"The Bridge 65%",service:65,remuneration:68,monthly:[50,50,50,75,75,75,75,75,75,75,50,50]},
 {id:"bridge84",label:"The Bridge 84%",service:84,remuneration:85,monthly:[75,75,75,90,90,90,90,90,90,90,75,75]},
 {id:"block10",label:"Block of 10",service:80,remuneration:80,activeService:80},
 {id:"double5",label:"Double Block of 5",service:80,remuneration:80,activeService:80},
 {id:"double5one",label:"Double 5 + One OFF",service:73,remuneration:76,activeService:80,block:true,note:"One full OFF month between November and February."},
 {id:"arenal",label:"Arenal",service:81,remuneration:90,monthly:[50,50,75,100,100,100,100,100,100,100,50,50]},
 {id:"wings95",label:"Wings Pattern 95%",service:95,remuneration:95,activeService:95,wings:true},
 {id:"custom",label:"Custom / legacy agreement",service:null,remuneration:null,activeService:null}
];
const TAX_MODELS=[
 {id:"beckham",label:"Beckham Law / impatriate regime",rate:24,note:"24% withholding up to €600,000 from the same payer; 47% above that threshold."},
 {id:"resident",label:"Spanish tax resident (IRPF)",rate:null,note:"Progressive withholding depends on annual income and personal/family data. Use payroll/AEAT-calculated withholding rate for accurate monthly estimates."},
 {id:"nr_eu",label:"Non-resident — EU/EEA eligible",rate:19,note:"General IRNR rate for qualifying EU/EEA residents; treaty and source rules can affect the result."},
 {id:"nr_other",label:"Non-resident — other",rate:24,note:"General IRNR rate; treaty and source rules can affect the result."},
 {id:"custom",label:"Custom withholding rate",rate:null,note:"Use the actual payroll withholding rate when another tax treatment applies."}
];
const RATE_PCT={FDT:[0.20,0.42,1.01],ADT:[0.10,0.21,0.45]};
function hmToDecimal(v){const m=String(v||"").match(/(-?\d{1,3}):(\d{2})/);if(!m)return 0;const sign=Number(m[1])<0?-1:1;return sign*(Math.abs(Number(m[1]))+Number(m[2])/60)}
function payrollHours(v){return Math.round(hmToDecimal(v)*100)/100}
function fullSalary(year,role,grade){const a=SALARIES[year]?.[role];return a&&grade>=1&&grade<=a.length?a[grade-1]:null}
function contract(id){return CONTRACTS.find(x=>x.id===id)||CONTRACTS[0]}
function monthlyService(id,month,offBlock=false){const x=contract(id);if(x.monthly)return x.monthly[Math.max(0,Math.min(11,(month||1)-1))];if(x.block&&offBlock)return 0;return x.activeService??x.service}
function unitRates(base){return {
 FDT:RATE_PCT.FDT.map(p=>money(base*p/100)),
 ADT:RATE_PCT.ADT.map(p=>money(base*p/100))
}}
function variableFromBuckets(base,buckets){
 const rates=unitRates(base),rows=[],types=["FDT","ADT"];let total=0;
 types.forEach(type=>{for(let level=1;level<=3;level++){const key=type+level,raw=buckets?.[key]||"00:00",hrs=payrollHours(raw),rate=rates[type][level-1],amount=money(hrs*rate);total=money(total+amount);rows.push({key,type,level,raw,hours:hrs,rate,amount})}});
 return {rows,total,rates};
}
function parsePayReportText(text){
 const raw=String(text||"").replace(/\u00a0/g," ");
 const s=raw.replace(/[ \t]+/g," ");
 const flat=s.replace(/\s+/g," ").trim();

 // The Eurowings PayReport is a wide table. PDF text extraction can separate
 // the "Period:" label from the actual date range, so detect the range itself.
 let period=s.match(/Period:\s*(\d{2}\.\d{2}\.\d{4})\s*-\s*(\d{2}\.\d{2}\.\d{4})/i);
 if(!period)period=flat.match(/\b(\d{2}\.\d{2}\.\d{4})\s*-\s*(\d{2}\.\d{2}\.\d{4})\b/);

 let periodStart=period?.[1]||"",periodEnd=period?.[2]||"";
 let activityMonth=periodEnd?monthKeyFromDateString(periodEnd):"";

 // Fallback: infer the dominant activity month from dated roster rows.
 if(!activityMonth){
   const dates=[...flat.matchAll(/\b(\d{2}\.\d{2}\.20\d{2})\b/g)].map(m=>monthKeyFromDateString(m[1])).filter(Boolean);
   const counts={};dates.forEach(k=>counts[k]=(counts[k]||0)+1);
   activityMonth=Object.entries(counts).sort((a,b)=>b[1]-a[1])[0]?.[0]||"";
 }

 let rank="";
 const rankA=flat.match(/Rank:\s*(CPT|FO|PU|FA)\b/i);
 const rankB=flat.match(/\b(CPT|FO|PU|FA)\s+Rank:/i);
 rank=(rankA?.[1]||rankB?.[1]||"").toUpperCase();

 const buckets={};
 const accountMap={"0280":"FDT1","0285":"FDT2","0290":"FDT3","0281":"ADT1","0286":"ADT2","0291":"ADT3"};
 Object.entries(accountMap).forEach(([acc,key])=>{
   // In the Summation table, the first HH:MM is Account Sum and the second is Wage.
   // Use the second number because this is the payroll-paid quantity.
   const re=new RegExp("\\b"+acc+"\\s+(-?\\d{1,3}:\\d{2})h?\\s+(-?\\d{1,3}:\\d{2})h?","i");
   const m=flat.match(re);
   if(m)buckets[key]=m[2];
 });

 function accountDays(acc){
   const re=new RegExp("\\b"+acc+"\\s+([0-9]+(?:\\.[0-9]+)?)\\s*d","gi");
   const vals=[];let m;
   while((m=re.exec(flat)))vals.push(Number(m[1]));
   return vals.length?Math.max(...vals):0;
 }

 return {
   periodStart,periodEnd,activityMonth,rank,buckets,
   vacationDays:accountDays("0100"),
   offDays:accountDays("0902"),
   sickDays:accountDays("9002"),
   specialLeaveDays:accountDays("0240"),
   nursingLeaveDays:accountDays("0150"),
   source:"CrewPay-Report Final"
 };
}
async function readPayReport(file){
 if(!window.CLA_ROSTER_ENGINE?.pdfText)throw new Error("PDF reader unavailable");
 const res=await window.CLA_ROSTER_ENGINE.pdfText(file);
 return {...parsePayReportText(res.text),fileName:file.name,pageCount:res.pages,text:res.text};
}
function euroNumber(v){
 const s=String(v||"").trim().replace(/\s/g,"").replace(/\./g,"").replace(",",".");
 const n=Number(s);return Number.isFinite(n)?n:0;
}
function monthKeyFromDateString(v){
 const m=String(v||"").match(/^(\d{2})\.(\d{2})\.(20\d{2})$/);
 return m?m[3]+"-"+m[2]:"";
}
function nextMonthKey(period){
 const m=String(period||"").match(/^(20\d{2})-(\d{2})$/);if(!m)return"";
 const d=new Date(Date.UTC(Number(m[1]),Number(m[2]),1));
 return d.getUTCFullYear()+"-"+String(d.getUTCMonth()+1).padStart(2,"0");
}
function previousMonthKey(period){
 const m=String(period||"").match(/^(20\d{2})-(\d{2})$/);if(!m)return"";
 const d=new Date(Date.UTC(Number(m[1]),Number(m[2])-2,1));
 return d.getUTCFullYear()+"-"+String(d.getUTCMonth()+1).padStart(2,"0");
}
function parseTravelExpensesText(text){
 const raw=String(text||"").replace(/\u00a0/g," ");
 const compact=raw.replace(/[ \t]+/g," ");
 const rows=compact.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 const flat=rows.join(" ");
 const categories=[];
 const seen=new Set();

 function pushCategory(code,label,amount){
   const n=money(amount);
   if(!n)return;
   const key=code+"|"+n;
   if(seen.has(key))return;
   seen.add(key);
   categories.push({code,label:String(label||"").trim().replace(/\s+/g," "),amount:n});
 }

 // The authoritative total on Eurowings' statement is the final
 // "Sum total / transfer payroll" section at the bottom of the document.
 // Read this section row-by-row so trip subtotals (e.g. 340,16) can never be
 // mistaken for the monthly payroll-transfer total (e.g. 812,54).
 let transferAnchor=rows.findIndex(r=>/sum\s*total\s*\/\s*transfer\s*payroll/i.test(r));
 if(transferAnchor<0)transferAnchor=rows.findIndex(r=>/transfer\s*payroll/i.test(r));
 const transferRows=transferAnchor>=0
   ? rows.slice(transferAnchor,Math.min(rows.length,transferAnchor+20))
   : [];

 let finalTransferTotal=0;
 if(transferRows.length){
   for(const line of transferRows){
     const account=line.match(/^(2040|2042)\b\s+(.+?)\s+([0-9][0-9.\s]*,[0-9]{2})\s*EUR\b/i);
     if(account){
       const code=account[1];
       const label=code==="2040"?"International travel without overnight":"International travel with overnight";
       pushCategory(code,label,euroNumber(account[3]));
     }
     const totalLine=line.match(/^Sum\s*total\b(?:\s*\/\s*transfer\s*payroll)?\s+([0-9][0-9.\s]*,[0-9]{2})\s*EUR\b/i);
     if(totalLine)finalTransferTotal=Math.max(finalTransferTotal,euroNumber(totalLine[1]));
   }

   // Row extraction can still place labels and numbers on adjacent rows.
   const transferFlat=transferRows.join(" ");
   for(const code of ["2040","2042"]){
     const re=new RegExp("\\b"+code+"\\b\\s+[^0-9]{0,80}?([0-9][0-9.\\s]*,[0-9]{2})\\s*EUR","i");
     const m=transferFlat.match(re);
     if(m){
       const label=code==="2040"?"International travel without overnight":"International travel with overnight";
       pushCategory(code,label,euroNumber(m[1]));
     }
   }
   const transferTotals=[...transferFlat.matchAll(/\bSum\s*total\b(?:\s*\/\s*transfer\s*payroll)?\s+([0-9][0-9.\s]*,[0-9]{2})\s*EUR\b/gi)]
     .map(m=>euroNumber(m[1])).filter(n=>n>0);
   if(transferTotals.length)finalTransferTotal=Math.max(finalTransferTotal,...transferTotals);
 }

 // Fallback for older extraction order / statement variants.
 if(!categories.length){
   for(const code of ["2040","2042"]){
     const re=new RegExp("\\b"+code+"\\b[\\s\\S]{0,180}?([0-9][0-9.\\s]*,[0-9]{2})\\s*EUR","gi");
     const vals=[...raw.matchAll(re)].map(m=>euroNumber(m[1])).filter(v=>v>0);
     if(vals.length){
       const label=code==="2040"?"International travel without overnight":"International travel with overnight";
       pushCategory(code,label,Math.max(...vals));
     }
   }
 }

 const monthlyCategoryTotal=money(categories.reduce((a,x)=>a+x.amount,0));

 // Generic fallback: the largest explicit total in the entire document.
 const allTotals=[...flat.matchAll(/\bSum\s*total\b(?:\s*\/\s*transfer\s*payroll)?\s+([0-9][0-9.\s]*,[0-9]{2})\s*EUR\b/gi)]
   .map(m=>euroNumber(m[1])).filter(n=>n>0);
 const explicitMax=allTotals.length?money(Math.max(...allTotals)):0;

 // Priority:
 // 1) explicit final transfer total
 // 2) sum of payroll accounts 2040 + 2042
 // 3) largest explicit total in document
 let total=money(finalTransferTotal || monthlyCategoryTotal || explicitMax);

 // If the statement clearly has both payroll accounts, their sum is a useful
 // integrity check. Prefer the explicit transfer total when the difference is only rounding.
 const account2040=money(categories.filter(x=>x.code==="2040").reduce((a,x)=>a+x.amount,0));
 const account2042=money(categories.filter(x=>x.code==="2042").reduce((a,x)=>a+x.amount,0));
 const accountTotal=money(account2040+account2042);
 if(accountTotal>0 && (!total || Math.abs(accountTotal-total)<=0.02))total=accountTotal;

 // Activity month = month represented by the trip dates.
 const dateMatches=[...flat.matchAll(/\b(\d{2}\.\d{2}\.20\d{2})\b/g)].map(m=>m[1]);
 const monthCounts={};
 dateMatches.forEach(d=>{const k=monthKeyFromDateString(d);if(k)monthCounts[k]=(monthCounts[k]||0)+1});
 const activityMonth=Object.entries(monthCounts).sort((a,b)=>b[1]-a[1])[0]?.[0]||"";

 // Payroll month appears in each trip row as "06 2026" in current EW statements.
 let payrollTransferMonth="";
 const payrollHits=[...flat.matchAll(/\bPayroll\b[\s\S]{0,80}?\b(0[1-9]|1[0-2])\s+(20\d{2})\b/gi)];
 if(payrollHits.length){
   const m=payrollHits[payrollHits.length-1];
   payrollTransferMonth=m[2]+"-"+m[1];
 }
 if(!payrollTransferMonth){
   const tripPayroll=[...rows.join(" ").matchAll(/\b(0[1-9]|1[0-2])\s+(20\d{2})\b/g)]
     .filter(m=>m[2].startsWith("20"));
   if(tripPayroll.length){
     // Prefer the month after activity month when it is present.
     const expected=activityMonth?nextMonthKey(activityMonth):"";
     const hit=tripPayroll.map(m=>m[2]+"-"+m[1]).find(x=>x===expected);
     if(hit)payrollTransferMonth=hit;
   }
 }
 if(!payrollTransferMonth&&activityMonth)payrollTransferMonth=nextMonthKey(activityMonth);

 const tripIds=[...flat.matchAll(/\b(7\d{8,})\b/g)].map(m=>m[1]);
 const tripCount=new Set(tripIds).size;
 const intlNoOvernight=account2040 || money(categories.filter(x=>/no\s*overn|without\s+overnight/i.test(x.label)).reduce((a,x)=>a+x.amount,0));
 const intlOvernight=account2042 || money(categories.filter(x=>(/with\s+ove|with\s+overnight/i.test(x.label)&&!/without/i.test(x.label))).reduce((a,x)=>a+x.amount,0));

 return {
   total,categories,activityMonth,payrollTransferMonth,tripCount,intlNoOvernight,intlOvernight,
   transferTotal:money(finalTransferTotal),accountTotal,
   parsed:total>0,
   parseMethod:finalTransferTotal>0?"transfer-payroll-total":accountTotal>0?"summary-codes":explicitMax>0?"explicit-total":"fallback",
   source:"Eurowings Travel Expenses"
 };
}
async function readTravelExpenses(file,password=""){
 if(!window.CLA_ROSTER_ENGINE?.pdfText)throw new Error("PDF reader unavailable");
 // Row-preserving extraction is essential because the statement's monthly total
 // sits below the trip table and must not be confused with an individual trip subtotal.
 const res=await window.CLA_ROSTER_ENGINE.pdfText(file,password,{layout:"rows"});
 return {...parseTravelExpensesText(res.text),fileName:file.name,pageCount:res.pages,text:res.text};
}

const EXPENSE_IATA_COUNTRY={
 PMI:"ES",MAD:"ES",BCN:"ES",AGP:"ES",ALC:"ES",VLC:"ES",SVQ:"ES",BIO:"ES",LPA:"ES",TFS:"ES",TFN:"ES",ACE:"ES",FUE:"ES",
 HAJ:"DE",FMO:"DE",STR:"DE",DUS:"DE",BER:"DE",MUC:"DE",NUE:"DE",LEJ:"DE",ERF:"DE",DRS:"DE",HAM:"DE",CGN:"DE",BRE:"DE",PAD:"DE",DTM:"DE",FKB:"DE",FMM:"DE",SCN:"DE",
 VIE:"AT",SZG:"AT",LNZ:"AT",GRZ:"AT",
 FAO:"PT",LIS:"PT",OPO:"PT",
 ZRH:"CH",BSL:"CH",GVA:"CH",
 PRG:"CZ",KRK:"PL",GOT:"SE",BIA:"FR",
 HRG:"EG"
};
const EXPENSE_RATES={
 intlNoOvernight:66.11,natNoOvernight:36.06,intlOvernight:91.35,natOvernight:53.34
};
function parseExpenseReportText(text){
 const raw=String(text||"").replace(/\u00a0/g," ");
 const rows=raw.split(/\r?\n/).map(x=>x.replace(/[ \t]+/g," ").trim()).filter(Boolean);
 const flat=rows.join(" ");

 let activityMonth="";
 const per=flat.match(/Period:\s*(\d{2})([A-Za-z]{3})(20\d{2})\s*-\s*(\d{2})([A-Za-z]{3})(20\d{2})/i);
 if(per){
   const mm={JAN:"01",FEB:"02",MAR:"03",APR:"04",MAY:"05",JUN:"06",JUL:"07",AUG:"08",SEP:"09",OCT:"10",NOV:"11",DEC:"12"};
   activityMonth=per[6]+"-"+mm[per[5].slice(0,3).toUpperCase()];
 }
 const profile=flat.match(/\b([A-Z]{3})\s*\/\s*[A-Z0-9]+\s*\/\s*\d+\s*\/\s*(FO|CPT|PU|FA)\b/i);
 const base=(profile?.[1]||"PMI").toUpperCase(),rank=(profile?.[2]||"").toUpperCase(),homeCountry=EXPENSE_IATA_COUNTRY[base]||"ES";

 const days=[];let current=null;
 const flush=()=>{if(current)days.push(current);current=null};
 for(const line of rows){
   const dm=line.match(/^(\d{2})\.[A-Za-z]{3}\b/i);
   if(dm){flush();current={day:Number(dm[1]),lines:[line],airports:new Set(),countries:new Set(),hotel:false,hasDuty:false};}
   else if(current)current.lines.push(line);
   if(!current)continue;
   for(const m of line.matchAll(/\b([A-Z]{3})\b/g)){
     const code=m[1];
     if(EXPENSE_IATA_COUNTRY[code]){
       current.airports.add(code);current.countries.add(EXPENSE_IATA_COUNTRY[code]);
     }
   }
   if(/\bH\s+[A-Z]{2}\s+[A-Z]{3}\b/.test(line))current.hotel=true;
   if(/\b(?:EW\d{3,4}|DH\/|STBY|OPC|REF|CBT|SIM|C\/I|C\/O)\b/i.test(line))current.hasDuty=true;
 }
 flush();

 const travelDays=[];
 for(const d of days){
   const airports=[...d.airports],countries=[...d.countries];
   const away=airports.some(a=>a!==base);
   if(!away)continue;
   const international=countries.some(cc=>cc!==homeCountry);
   const overnight=d.hotel || d.lines.some(l=>/\bC\/O\b.*\b([A-Z]{3})\b/i.test(l)&&!new RegExp("\\b"+base+"\\b").test(l));
   const key=international?(overnight?"intlOvernight":"intlNoOvernight"):(overnight?"natOvernight":"natNoOvernight");
   travelDays.push({day:d.day,airports,countries,international,overnight,key,rate:EXPENSE_RATES[key]});
 }
 const byType={intlNoOvernight:0,intlOvernight:0,natNoOvernight:0,natOvernight:0};
 travelDays.forEach(d=>byType[d.key]++);
 const calculated=money(travelDays.reduce((a,d)=>a+d.rate,0));

 // CLA minimum travel allowance for active cockpit months.
 const cockpit=rank==="FO"||rank==="CPT";
 const anyOperationalDuty=days.some(d=>d.hasDuty);
 const minimum=cockpit&&anyOperationalDuty?(rank==="CPT"?750:500):0;
 const total=money(Math.max(calculated,minimum||0));

 return {
   activityMonth,base,rank,homeCountry,days:travelDays,counts:byType,
   calculated,minimum,total,minimumApplied:minimum>0&&calculated<minimum,
   parsed:!!activityMonth,source:"Eurowings Expenses Report / Spesen"
 };
}
async function readExpenseReport(file,password=""){
 if(!window.CLA_ROSTER_ENGINE?.pdfText)throw new Error("PDF reader unavailable");
 const res=await window.CLA_ROSTER_ENGINE.pdfText(file,password,{layout:"rows"});
 return {...parseExpenseReportText(res.text),fileName:file.name,pageCount:res.pages,text:res.text};
}
function parsePayslipText(text){
 const raw=String(text||"").replace(/\u00a0/g," ");
 const rows=raw.split(/\r?\n/).map(x=>x.replace(/[ \t]+/g," ").trim()).filter(Boolean);
 const flat=rows.join(" ");

 function num(v){
   if(v==null)return null;
   const s=String(v).trim().replace(/\s/g,"");
   if(!s)return null;
   const normalized=s.includes(",")?s.replace(/\./g,"").replace(",","."):s;
   const n=Number(normalized);return Number.isFinite(n)?n:null;
 }
 function nums(line){
   return [...String(line||"").matchAll(/-?\d+(?:[.,]\d+)?/g)].map(m=>num(m[0])).filter(v=>v!=null);
 }
 function findRow(pattern){return rows.find(line=>pattern.test(line))||""}
 function lastNum(line){const a=nums(line);return a.length?a[a.length-1]:null}
 function lastAmount(pattern){return lastNum(findRow(pattern))}

 let payslipMonth="";
 const ppr=findRow(/PAYMENT\s+PERIOD/i);
 const ppm=ppr.match(/\b(0[1-9]|1[0-2])\s*[\/.-]\s*(20\d{2})\b/);
 if(ppm)payslipMonth=ppm[2]+"-"+ppm[1];
 if(!payslipMonth){
   const period=findRow(/^PERIOD\b/i)||flat;
   const m=period.match(/\b\d{1,2}[.\s]+(JAN|FEB|MAR|APR|MAY|JUN|JUL|AUG|SEP|OCT|NOV|DEC)[A-Z]*\s+(20\d{2})\b/i);
   if(m){
     const mm={JAN:"01",FEB:"02",MAR:"03",APR:"04",MAY:"05",JUN:"06",JUL:"07",AUG:"08",SEP:"09",OCT:"10",NOV:"11",DEC:"12"};
     payslipMonth=m[2]+"-"+mm[m[1].slice(0,3).toUpperCase()];
   }
 }
 if(!payslipMonth){
   const m=flat.match(/\b(0[1-9]|1[0-2])\s*[\/.-]\s*(20\d{2})\b/);
   if(m)payslipMonth=m[2]+"-"+m[1];
 }

 const gradeRow=findRow(/Pay\s*grade/i),gradeMatch=gradeRow.match(/([A-Z]\s*-\s*\d{1,2})/i);
 const payGrade=(gradeMatch?.[1]||"").replace(/\s+/g,"");
 const paymentRow=findRow(/Payment\s+obligation/i);
 const paymentMatch=paymentRow.match(/Payment\s+obligation\s+([0-9]+(?:[.,][0-9]+)?)/i);
 const paymentObligation=paymentMatch?num(paymentMatch[1]):lastAmount(/Payment\s+obligation/i);

 const claSalary=lastAmount(/^CLA\s+Salary\b/i);
 const fdt1=lastAmount(/^Flight\s+Duty\s+time\s*<\s*70\b/i);
 const adt1=lastAmount(/^Additional\s+Duty\s+Time\s*<\s*70\b/i);
 const fdt2=lastAmount(/^Flight\s+Duty\s+Time\s*70\s*-\s*110\b/i);
 const adt2=lastAmount(/^Addit(?:io\.|ional)?\s*Duty\s+Time\s*70\s*-\s*110\b/i);
 const fdt3=lastAmount(/^Flight\s+Duty\s+Time\s*>\s*110\b/i);
 const adt3=lastAmount(/^Additional\s+Duty\s+Time\s*>\s*110\b/i);

 const travelRows=rows.filter(x=>/Internat\.?\s*travel/i.test(x)).map(lastNum).filter(v=>v!=null&&v>0);
 const travelTotal=money(travelRows.reduce((a,v)=>a+v,0));

 let totalPayments=lastAmount(/Total\s+Payments/i);
 let totalDeductions=lastAmount(/Total\s+Deductions/i);
 let netAmount=lastAmount(/Net\s+amount/i);

 // Eurowings payslips often render the summary as:
 // "Total Payments   Total Deductions" on one visual row,
 // then "5743.93   1547.57" on the next row, and "Net amount" / "4196.36" below.
 // PDF extraction can therefore separate labels from their values.
 if(totalPayments==null || totalDeductions==null){
   const paired=flat.match(/Total\s+Payments\s+Total\s+Deductions[\s\S]{0,80}?([0-9][0-9.,]+)\s+([0-9][0-9.,]+)/i);
   if(paired){
     if(totalPayments==null)totalPayments=num(paired[1]);
     if(totalDeductions==null)totalDeductions=num(paired[2]);
   }
 }
 if(netAmount==null){
   const netFlat=flat.match(/Net\s+amount[\s\S]{0,50}?([0-9][0-9.,]+)/i);
   if(netFlat)netAmount=num(netFlat[1]);
 }

 // Row-neighbour fallback for PDFs where labels and values are split into separate text rows.
 function amountAfterRow(labelPattern,which){
   const idx=rows.findIndex(line=>labelPattern.test(line));
   if(idx<0)return null;
   for(let step=1;step<=3&&idx+step<rows.length;step++){
     const a=nums(rows[idx+step]);
     if(a.length){
       if(which==="first")return a[0];
       if(which==="second"&&a.length>1)return a[1];
       return a[a.length-1];
     }
   }
   return null;
 }
 if(totalPayments==null)totalPayments=amountAfterRow(/Total\s+Payments/i,"first");
 if(totalDeductions==null)totalDeductions=amountAfterRow(/Total\s+Deductions/i,"second");
 if(netAmount==null)netAmount=amountAfterRow(/Net\s+amount/i,"last");

 const ssNonIndustrial=lastAmount(/Employee\s+non-ind\.\s*risks/i);
 const ssUnemployment=lastAmount(/Employee\s+unemployment/i);
 const ssTraining=lastAmount(/Employee\s+occup\.\s*training/i);
 const solidarity=lastAmount(/Worker'?s\s+solidarity\s+fee/i);
 const taxMain=lastAmount(/Employment\s+tax\s+deduction/i);
 const taxReturn=lastAmount(/Employment\s+tax\s+return/i);

 const ssTotal=money([ssNonIndustrial,ssUnemployment,ssTraining,solidarity].filter(v=>v!=null).reduce((a,v)=>a+v,0));
 const taxTotal=money([taxMain,taxReturn].filter(v=>v!=null).reduce((a,v)=>a+v,0));
 const variableTotal=money([fdt1,adt1,fdt2,adt2,fdt3,adt3].filter(v=>v!=null).reduce((a,v)=>a+v,0));

 const contribRows=rows.filter(x=>/5101[.,]20|contribution|Monthly payment amount|Extra payment prorata amount/i.test(x));
 const candidates=contribRows.flatMap(nums).filter(v=>v>4000&&v<10000);
 const ssContributionBase=candidates.length?Math.max(...candidates):null;

 const taxRow=findRow(/Employment\s+tax\s+deduction/i),taxNums=nums(taxRow);
 const taxRate=taxNums.length>=2?taxNums[taxNums.length-2]:null;

 function nearbySmallAmount(anchorPattern,max=1000){
   const m=flat.match(anchorPattern);
   if(!m)return null;
   const idx=m.index??-1;
   if(idx<0)return null;
   const after=flat.slice(idx,idx+220);
   const candidates=nums(after).filter(v=>v>0&&v<max);
   return candidates.length?candidates[0]:null;
 }
 let extraPaymentProrata=lastAmount(/Extra\s+payment\s+prorata\s+amount/i);
 if(extraPaymentProrata==null)extraPaymentProrata=amountAfterRow(/Extra\s+payment\s+prorata\s+amount/i,"last");
 if(extraPaymentProrata==null){
   // Real EW payslips can split "Extra payment", "prorata amount" and the value
   // into separate positioned text fragments. Search the flattened neighbourhood.
   const m=flat.match(/Extra\s+payment[\s\S]{0,80}?prorata[\s\S]{0,80}?amount[\s\S]{0,80}?([0-9]+(?:[.,][0-9]{2}))/i);
   if(m)extraPaymentProrata=num(m[1]);
 }
 if(extraPaymentProrata==null)extraPaymentProrata=nearbySmallAmount(/Extra\s+payment/i,1000);

 let flightMonetaryBenefits=lastAmount(/Flight\s+monetary\s+benefits/i);
 if(flightMonetaryBenefits==null)flightMonetaryBenefits=amountAfterRow(/Flight\s+monetary\s+benefits/i,"last");
 if(flightMonetaryBenefits==null){
   const m=flat.match(/Flight\s+monetary\s+benefits[\s\S]{0,100}?([0-9]+(?:[.,][0-9]{2}))/i);
   if(m)flightMonetaryBenefits=num(m[1]);
 }

 let monthlyPaymentAmount=lastAmount(/Monthly\s+payment\s+amount/i);
 if(monthlyPaymentAmount==null)monthlyPaymentAmount=amountAfterRow(/Monthly\s+payment\s+amount/i,"last");
 if(monthlyPaymentAmount==null){
   const m=flat.match(/Monthly\s+payment\s+amount[\s\S]{0,100}?([0-9]{4,}(?:[.,][0-9]{2}))/i);
   if(m)monthlyPaymentAmount=num(m[1]);
 }
 let taxCashBase=null;
 const taxBaseMatch=taxRow.match(/Employment\s+tax\s+deduction\s+([0-9][0-9.,]+)/i);
 if(taxBaseMatch)taxCashBase=num(taxBaseMatch[1]);

 return {
   payslipMonth,payGrade,paymentObligation,claSalary,
   variable:{FDT1:fdt1,ADT1:adt1,FDT2:fdt2,ADT2:adt2,FDT3:fdt3,ADT3:adt3,total:variableTotal},
   travelRows,travelTotal,totalPayments,totalDeductions,netAmount,
   deductions:{ssNonIndustrial,ssUnemployment,ssTraining,solidarity,ssTotal,taxMain,taxReturn,taxTotal},
   ssContributionBase,taxRate,taxCashBase,extraPaymentProrata,flightMonetaryBenefits,monthlyPaymentAmount,
   parsed:!!(payslipMonth||netAmount||totalPayments),
   source:"Eurowings Payslip"
 };
}
async function readPayslip(file,password=""){
 if(!window.CLA_ROSTER_ENGINE?.pdfText)throw new Error("PDF reader unavailable");
 const res=await window.CLA_ROSTER_ENGINE.pdfText(file,password,{layout:"rows"});
 return {...parsePayslipText(res.text),fileName:file.name,pageCount:res.pages,text:res.text};
}
function reconcileEstimate(estimate,payslip){
 if(!estimate||!payslip)return null;
 const actual={
   fixed:payslip.claSalary,
   variable:payslip.variable?.total,
   travel:payslip.travelTotal,
   flightBenefits:payslip.flightMonetaryBenefits,
   extraProrata:payslip.extraPaymentProrata,
   gross:payslip.totalPayments,
   tax:payslip.deductions?.taxTotal,
   ss:payslip.deductions?.ssTotal,
   deductions:payslip.totalDeductions,
   net:payslip.netAmount
 };
 const predicted={
   fixed:estimate.fixed,variable:estimate.variable?.total,travel:estimate.perDiem,
   flightBenefits:estimate.flightMonetaryBenefits,extraProrata:estimate.extraPaymentProrata,
   gross:estimate.gross,tax:estimate.tax,ss:estimate.ss,
   deductions:money((estimate.tax||0)+(estimate.ss||0)),net:estimate.net
 };
 const rows=Object.keys(actual).map(key=>{
   const a=actual[key],p=predicted[key],difference=(a==null||p==null)?null:money(a-p);
   return {key,predicted:p,actual:a,difference};
 });
 return {rows,actual,predicted};
}
function estimate(cfg){
 const role=cfg.role,year=Number(cfg.year),grade=Number(cfg.grade),base=Number(cfg.baseOverride)||fullSalary(year,role,grade);
 if(!base)return {available:false,reason:"Salary table is not loaded for this crew role/year. Enter the full-time monthly basic salary manually."};
 const ct=contract(cfg.contractId),rem=Number(cfg.remunerationPct??ct.remuneration??100);
 const fixed=money(base*rem/100);
 const cockpit=role==="FO"||role==="CPT";
 const variable=cockpit?variableFromBuckets(base,cfg.buckets||{}):{rows:[],total:0,rates:null};
 const perDiem=money(cfg.perDiem||0),hotel=money(cfg.hotel||0),extraTaxable=money(cfg.extraTaxable||0),extraNonTaxable=money(cfg.extraNonTaxable||0);
 const flightMonetaryBenefits=money(cfg.flightMonetaryBenefits||0);
 const extraPaymentProrata=money(cfg.extraPaymentProrata||cfg.ssProrata||0);

 // Cash gross excludes non-cash flight monetary benefits and SS-only extra-payment prorata.
 const gross=money(fixed+variable.total+perDiem+hotel+extraTaxable+extraNonTaxable);
 const cashTaxable=money(fixed+variable.total+extraTaxable);
 const taxable=money(cashTaxable+flightMonetaryBenefits);
 const taxModel=TAX_MODELS.find(x=>x.id===cfg.taxModel)||TAX_MODELS[0];
 const taxRate=Number(cfg.taxRate??taxModel.rate??0);
 const tax=money(taxable*taxRate/100);

 // Spanish employee Social Security estimate. Manual basis remains available as an override.
 const ssMax=year===2026?5101.20:null;
 const manualSS=cfg.ssBase!==undefined&&cfg.ssBase!==null&&cfg.ssBase!==""?Number(cfg.ssBase):null;
 const ssProrata=extraPaymentProrata;
 const ssUncapped=money(cashTaxable+flightMonetaryBenefits+extraPaymentProrata);
 const ssBase=manualSS!==null?manualSS:(ssMax?Math.min(ssUncapped,ssMax):ssUncapped);
 const ssCore=money(ssBase*0.065); // 4.70% common + 0.15% MEI + 1.55% unemployment + 0.10% training

 let solidarity=0;
 if(year===2026 && ssUncapped>5101.20){
   const a=Math.max(0,Math.min(ssUncapped,5611.32)-5101.20);
   const b=Math.max(0,Math.min(ssUncapped,7651.80)-5611.32);
   const d=Math.max(0,ssUncapped-7651.80);
   solidarity=money(a*0.0019+b*0.0021+d*0.0024);
 }
 const ss=money(ssCore+solidarity);
 const net=money(gross-tax-ss);
 return {available:true,base,remunerationPct:rem,fixed,variable,variableSupported:cockpit,perDiem,hotel,extraTaxable,extraNonTaxable,flightMonetaryBenefits,extraPaymentProrata,gross,cashTaxable,taxable,taxRate,tax,ssBase,ssUncapped,ssProrata,ssCore,solidarity,ss,ssAuto:manualSS===null,net,contract:ct,taxModel};
}
window.CLA_PAY_ENGINE=Object.freeze({SALARIES,CONTRACTS,TAX_MODELS,RATE_PCT,EXPENSE_RATES,hmToDecimal,payrollHours,fullSalary,contract,monthlyService,unitRates,variableFromBuckets,parsePayReportText,readPayReport,euroNumber,monthKeyFromDateString,nextMonthKey,previousMonthKey,parseTravelExpensesText,readTravelExpenses,parseExpenseReportText,readExpenseReport,parsePayslipText,readPayslip,reconcileEstimate,estimate});
})();