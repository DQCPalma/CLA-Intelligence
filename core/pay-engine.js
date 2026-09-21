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
 const s=String(text||"").replace(/\u00a0/g," ").replace(/[ \t]+/g," ");
 const period=s.match(/Period:\s*(\d{2}\.\d{2}\.\d{4})\s*-\s*(\d{2}\.\d{2}\.\d{4})/i);
 const rank=s.match(/Rank:\s*(CPT|FO|PU|FA)/i);
 const buckets={};
 const accountMap={"0280":"FDT1","0285":"FDT2","0290":"FDT3","0281":"ADT1","0286":"ADT2","0291":"ADT3"};
 Object.entries(accountMap).forEach(([acc,key])=>{
   const re=new RegExp(acc+"\\s+(-?\\d{1,3}:\\d{2})h?\\s+(-?\\d{1,3}:\\d{2})h?\\s+(?:FDT|ADD\\s*DT)\\s*[123]","i");
   const m=s.match(re);if(m)buckets[key]=m[2];
 });
 const day=(acc,label)=>{const re=new RegExp(acc+"\\s+([0-9.]+)d\\s+([0-9.]+)d\\s+"+label.replace(" ","\\s*"),"i"),m=s.match(re);return m?Number(m[2]):0};
 return {
   periodStart:period?.[1]||"",periodEnd:period?.[2]||"",rank:(rank?.[1]||"").toUpperCase(),
   buckets,
   vacationDays:day("0100","Vacation"),
   offDays:day("0902","Off"),
   sickDays:day("9002","Sick Leave"),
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
function parseTravelExpensesText(text){
 const raw=String(text||"").replace(/\u00a0/g," ");
 const compact=raw.replace(/[ \t]+/g," ");
 const flat=compact.replace(/\s+/g," ").trim();
 const rows=compact.split(/\r?\n/).map(x=>x.trim()).filter(Boolean);
 const categories=[];
 const seen=new Set();

 function pushCategory(code,label,amount){
   const key=code+"|"+amount;
   if(seen.has(key))return;
   seen.add(key);
   categories.push({code,label:String(label||"").trim().replace(/\s+/g," "),amount:money(amount)});
 }

 // Read payroll-summary account rows only from the transfer-payroll section.
 // This avoids confusing calendar years (e.g. 2026) with payroll account codes.
 const transferIx=flat.toLowerCase().lastIndexOf("transfer payroll");
 const summaryFlat=transferIx>=0?flat.slice(transferIx):flat;
 for(const m of summaryFlat.matchAll(/\b(\d{4})\s+([A-Za-zÀ-ÿ][A-Za-zÀ-ÿ0-9.\/\- ()]{2,90}?)\s+([0-9][0-9.\s]*,[0-9]{2})\s*EUR\b/gi)){
   const code=m[1],label=m[2].trim(),amount=euroNumber(m[3]);
   if(amount>0)pushCategory(code,label,amount);
 }

 // Secondary: line-by-line, again restricted to rows after the transfer-payroll heading when available.
 const transferRow=rows.findIndex(line=>/transfer\s+payroll/i.test(line));
 const summaryRows=transferRow>=0?rows.slice(transferRow):rows;
 const codeRe=/^(\d{4})\s+(.+?)\s+([0-9][0-9.\s]*,[0-9]{2})\s*EUR\b/i;
 summaryRows.forEach(line=>{const m=line.match(codeRe);if(m)pushCategory(m[1],m[2],euroNumber(m[3]))});

 // Find every explicit "Sum total" amount and take the final one.
 const totals=[];
 for(const m of flat.matchAll(/\bSum\s*total(?:\s*\/\s*transfer\s*payroll)?\s+([0-9][0-9.\s]*,[0-9]{2})\s*EUR\b/gi)){
   const n=euroNumber(m[1]);if(n>0)totals.push(n);
 }
 let total=totals.length?money(totals[totals.length-1]):0;

 // Strong fallback: the payroll-transfer summary lines themselves are authoritative.
 if(!total&&categories.length){
   total=money(categories.reduce((a,x)=>a+x.amount,0));
 }

 // Fallback for broken PDF reading order: inspect the section after "transfer payroll".
 if(!total){
   const ix=flat.toLowerCase().lastIndexOf("transfer payroll");
   if(ix>=0){
     const tail=flat.slice(ix,ix+900);
     const vals=[...tail.matchAll(/([0-9][0-9.\s]*,[0-9]{2})\s*EUR\b/g)].map(m=>euroNumber(m[1])).filter(n=>n>0);
     if(vals.length)total=money(vals[vals.length-1]);
   }
 }

 let payrollMonth="";
 const payrollMatches=[...flat.matchAll(/\bPayroll\s*(0[1-9]|1[0-2])[\s\/.-]*(20\d{2})\b/gi)];
 if(payrollMatches.length){const m=payrollMatches[payrollMatches.length-1];payrollMonth=m[2]+"-"+m[1]}
 if(!payrollMonth){
   const loose=[...flat.matchAll(/\b(0[1-9]|1[0-2])\s+(20\d{2})\b/g)];
   if(loose.length){const m=loose[loose.length-1];payrollMonth=m[2]+"-"+m[1]}
 }

 const tripIds=[...flat.matchAll(/\b(7\d{8,})\b/g)].map(m=>m[1]);
 const tripCount=new Set(tripIds).size;
 const intlNoOvernight=money(categories.filter(x=>/internat.*(?:no\s*overn|without\s+overnight)/i.test(x.label)).reduce((a,x)=>a+x.amount,0));
 const intlOvernight=money(categories.filter(x=>/internat.*(?:with\s+ove|with\s+overnight)/i.test(x.label)&&!/without/i.test(x.label)).reduce((a,x)=>a+x.amount,0));

 return {
   total,categories,payrollMonth,tripCount,intlNoOvernight,intlOvernight,
   parsed:total>0,
   parseMethod:totals.length?"explicit-total":categories.length?"summary-codes":"fallback",
   source:"Eurowings Travel Expenses"
 };
}
async function readTravelExpenses(file,password=""){
 if(!window.CLA_ROSTER_ENGINE?.pdfText)throw new Error("PDF reader unavailable");
 const res=await window.CLA_ROSTER_ENGINE.pdfText(file,password);
 return {...parseTravelExpensesText(res.text),fileName:file.name,pageCount:res.pages,text:res.text};
}
function estimate(cfg){
 const role=cfg.role,year=Number(cfg.year),grade=Number(cfg.grade),base=Number(cfg.baseOverride)||fullSalary(year,role,grade);
 if(!base)return {available:false,reason:"Salary table is not loaded for this crew role/year. Enter the full-time monthly basic salary manually."};
 const ct=contract(cfg.contractId),rem=Number(cfg.remunerationPct??ct.remuneration??100);
 const fixed=money(base*rem/100);
 const cockpit=role==="FO"||role==="CPT";
 const variable=cockpit?variableFromBuckets(base,cfg.buckets||{}):{rows:[],total:0,rates:null};
 const perDiem=money(cfg.perDiem||0),hotel=money(cfg.hotel||0),extraTaxable=money(cfg.extraTaxable||0),extraNonTaxable=money(cfg.extraNonTaxable||0);
 const gross=money(fixed+variable.total+perDiem+hotel+extraTaxable+extraNonTaxable);
 const taxable=money(fixed+variable.total+extraTaxable);
 const taxModel=TAX_MODELS.find(x=>x.id===cfg.taxModel)||TAX_MODELS[0];
 const taxRate=Number(cfg.taxRate??taxModel.rate??0);
 const tax=money(taxable*taxRate/100);
 const ssBase=cfg.ssBase!==undefined&&cfg.ssBase!==null&&cfg.ssBase!==""?Number(cfg.ssBase):null;
 const ss=ssBase===null?null:money(Math.min(ssBase,year===2026?5101.20:ssBase)*0.065);
 const net=ss===null?null:money(gross-tax-ss);
 return {available:true,base,remunerationPct:rem,fixed,variable,variableSupported:cockpit,perDiem,hotel,extraTaxable,extraNonTaxable,gross,taxable,taxRate,tax,ssBase,ss,net,contract:ct,taxModel};
}
window.CLA_PAY_ENGINE=Object.freeze({SALARIES,CONTRACTS,TAX_MODELS,RATE_PCT,hmToDecimal,payrollHours,fullSalary,contract,monthlyService,unitRates,variableFromBuckets,parsePayReportText,readPayReport,euroNumber,parseTravelExpensesText,readTravelExpenses,estimate});
})();