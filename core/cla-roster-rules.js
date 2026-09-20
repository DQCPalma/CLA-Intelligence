(function(){
"use strict";
function evaluate(summary,profile={},options={}){
  const flags=[],wings=String(profile.model||"").includes("Wings"),extended=!!options.extendedDuty,reduced=!!options.reducedLimits,heavy=!!options.fiveDayHeavy,overnightException=!!options.overnightRequested;
  let verified=0,risk=0,review=0,info=0;
  const add=(type,title,body,source,meta={})=>{flags.push({type,title,body,source,meta});if(type==="good")verified++;else if(type==="risk")risk++;else if(type==="review")review++;else info++};

  if(summary.coveragePct<70)add("review","Roster parsing confidence is limited",`Only ${summary.coverageDays} of ${summary.totalDays} calendar days were reconstructed from the PDF. The engine will not treat missing days as CLA violations.`,"Parser confidence");
  else add("good","Roster structure reconstructed",`${summary.coverageDays} of ${summary.totalDays} calendar days were understood from the imported roster.`,"Flight Intelligence roster parser");

  if(wings){
    summary.offDays<12?add("risk","Monthly OFF below Wings Pattern minimum",`Detected ${summary.offDays} OFF day(s). Wings Pattern provides 12 OFF days per month.`,"CLA Annex 30.9.5 / 30.9.9"):add("good","Wings monthly OFF minimum met",`Detected ${summary.offDays} OFF day(s).`,"CLA Annex 30.9.5 / 30.9.9");
    summary.homeOffDays<10?add("review","Check home-base OFF allocation",`The parser identified ${summary.homeOffDays} OFF day(s) as home-base OFF. Wings Pattern requires 10 at home base, but a monthly PDF may not encode every location explicitly.`,"CLA Annex 30.9.5"):add("good","Home-base OFF requirement appears met",`Detected ${summary.homeOffDays} home-base OFF day(s).`,"CLA Annex 30.9.5");
    summary.standbyDays>6?add("risk","Standby limit exceeded",`Detected ${summary.standbyDays} Standby days. Wings Pattern allows a maximum of 6 per month.`,"CLA Annex 30.9.3(d)"):add("good","Standby count within Wings limit",`Detected ${summary.standbyDays} Standby day(s).`,"CLA Annex 30.9.3(d)");
    summary.reserveDays>0?add("risk","Reserve duty detected on Wings Pattern",`Detected ${summary.reserveDays} Reserve day(s). Reserve cannot be planned for Wings Pattern.`,"CLA Annex 30.9.4"):add("good","No Reserve detected","The roster contains no recognised Reserve duty.","CLA Annex 30.9.4");
  }else{
    if(summary.offDays)add("good","OFF days reconstructed",`Detected ${summary.offDays} OFF day(s), including ${summary.requestedOffDays} requested O_M day(s).`,"CLA Art. 22 / Art. 18.1");
    if(summary.standbyDays)add("info","Standby duties identified",`Detected ${summary.standbyDays} Standby day(s). General Article 19 rules apply.`,"CLA Art. 19");
    if(summary.reserveDays)add("info","Reserve duties identified",`Detected ${summary.reserveDays} Reserve day(s). General Article 20 rules apply.`,"CLA Art. 20");
  }

  const dutyLimit=reduced?5:6;
  for(const block of summary.dutyBlocks){
    if(block.length>7)add("risk","Duty block exceeds seven days",`${block.start}–${block.end}: ${block.length} consecutive duty days.`,"CLA Art. 17(e)",{dates:[block.start,block.end]});
    else if(block.length===7&&!extended)add("risk","Seven-day block without extended-duty opt-in",`${block.start}–${block.end}: seven consecutive duty days were reconstructed.`,"CLA Art. 17(e)");
    else if(block.length>dutyLimit&&!(block.length===7&&extended))add("risk","Duty block above applicable limit",`${block.start}–${block.end}: ${block.length} duty days; selected limit is ${dutyLimit}.`,"CLA Art. 17(e) / 17(p)");
    else if(block.length>=5)add("good","Duty block length compliant",`${block.start}–${block.end}: ${block.length} consecutive duty days.`,"CLA Art. 17(e)");

    if(block.length>=5){
      const required=block.length>=7?4:block.length===6?3:(heavy?3:2);
      if(block.afterOff<required)add("risk","Insufficient OFF after duty block",`${block.start}–${block.end}: ${block.length}-day block followed by ${block.afterOff} detected OFF day(s); applicable minimum is ${required}.`,"CLA Art. 17(e)");
      else add("good","Post-block OFF requirement met",`${block.length}-day block followed by ${block.afterOff} OFF day(s).`,"CLA Art. 17(e)");
    }
    if(block.sectors>22)add("risk","Scheduled sector cap exceeded",`${block.start}–${block.end}: ${block.sectors} scheduled sectors were reconstructed; CLA cap is 22 subject to irregularity exception.`,"CLA Art. 17(g)");
  }
  if(summary.maxSectorsInBlock<=22&&summary.sectors)add("good","Sector-block cap clear",`Maximum reconstructed sectors in a consecutive duty block: ${summary.maxSectorsInBlock}.`,"CLA Art. 17(g)");

  const nightLimit=reduced?8:10;
  if(summary.confirmedNightsOut){
    if(summary.confirmedNightsOut>nightLimit&&!overnightException){
      summary.confirmedNightsOut>10?add("review","Possible additional OFF entitlement",`At least ${summary.confirmedNightsOut} nights out were confirmed from consecutive outbase rotations. Above 10, additional nights normally create additional OFF unless an exception applies.`,"CLA Art. 17(g)(iii)"):add("risk","Reduced nights-out limit exceeded",`At least ${summary.confirmedNightsOut} nights out were confirmed against the selected limit of 8.`,"CLA Art. 17(g)(iii) / 17(p)");
    }else add("good","Confirmed nights-out count within limit",`At least ${summary.confirmedNightsOut} nights out were confirmed from routing continuity.`,"CLA Art. 17(g)(iii)");
    if(summary.maxConsecutiveConfirmedNightsOut>7)add("risk","Consecutive nights-out limit exceeded",`Confirmed sequence: ${summary.maxConsecutiveConfirmedNightsOut} nights out in a row.`,"CLA Art. 17(g)(iii)");
  }else add("info","Nights out not fully inferred","No outbase overnight could be confirmed solely from routing continuity. This is not treated as zero nights out.","CLA Art. 17(g)(iii)");

  if(!wings&&summary.requestedOffDays){
    const dayMap=Object.fromEntries(summary.days.map(d=>[d.date,d]));
    for(const d of summary.days.filter(x=>x.codes.includes("O_M"))){
      const next=new Date(d.date+"T12:00:00Z");next.setUTCDate(next.getUTCDate()+1);const key=next.toISOString().slice(0,10),n=dayMap[key];
      if(n?.firstLocalTime&&n.firstLocalTime<"06:00")add("risk","Duty starts before 06:00 local after requested OFF",`${d.date} is O_M; first detected duty on ${key} is ${n.firstTime} UTC = ${n.firstLocalTime} local at home base.`,"CLA Art. 17(i)");
      else if(n?.firstLocalTime)add("good","Post-O_M local-time protection met",`${d.date} is O_M; next detected duty starts ${n.firstTime} UTC = ${n.firstLocalTime} local at home base.`,"CLA Art. 17(i)");
    }
  }

  // Annual leave / special paid leave / leave-OFF protections are expressly local-time rules.
  const dayMap=Object.fromEntries(summary.days.map(d=>[d.date,d]));
  const protectedLeave=d=>d.state==="vacation"||d.codes.includes("SU")||d.codes.includes("O_U")||d.codes.includes("O_V");
  for(const d of summary.days.filter(protectedLeave)){
    const prevDate=new Date(d.date+"T12:00:00Z");prevDate.setUTCDate(prevDate.getUTCDate()-1);const prev=dayMap[prevDate.toISOString().slice(0,10)];
    const nextDate=new Date(d.date+"T12:00:00Z");nextDate.setUTCDate(nextDate.getUTCDate()+1);const next=dayMap[nextDate.toISOString().slice(0,10)];
    if(prev?.state==="duty"&&prev.lastLocalTime){
      prev.lastLocalTime>"20:00"?add("risk","Duty ends after 20:00 local before protected leave",`${prev.date}: last detected duty end is ${prev.lastTime} UTC = ${prev.lastLocalTime} local at home base.`,"CLA Art. 17(h)"):add("good","Pre-leave local-time limit met",`${prev.date}: last detected duty end is ${prev.lastLocalTime} local.`,"CLA Art. 17(h)");
    }
    if(next?.state==="duty"&&next.firstLocalTime){
      next.firstLocalTime<"06:00"?add("risk","Duty starts before 06:00 local after protected leave",`${next.date}: first detected duty starts ${next.firstTime} UTC = ${next.firstLocalTime} local at home base.`,"CLA Art. 17(h)"):add("good","Post-leave local-time limit met",`${next.date}: first detected duty starts ${next.firstLocalTime} local.`,"CLA Art. 17(h)");
    }
  }

  return {flags,verified,risk,review,info,status:risk?"risk":review?"review":"ok"};
}
window.CLA_ROSTER_RULES=Object.freeze({evaluate});
})();