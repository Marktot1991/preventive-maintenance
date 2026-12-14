/* PM Work Center V23 — read-only, data-driven reports over existing pm_data.
   Reuses collectAllEquipmentRecords/calculateTankProgress and openEquipmentForm.
   No new Supabase tables or privileges required. */

const PM_V23_VIEWS = {
  pending: { title: "Pending PM", icon: "fa-clipboard-list", subtitle: "งาน PM ที่ยังตรวจไม่ครบ แยกงานกำลังทำและงานที่ยังไม่เริ่ม" },
  overdue: { title: "PM Overdue", icon: "fa-triangle-exclamation", subtitle: "อุปกรณ์ที่เดือน Next Due ผ่านไปแล้ว จัดลำดับตามความเร่งด่วน" },
  abnormal: { title: "Abnormal Report", icon: "fa-shield-halved", subtitle: "จุดตรวจที่เลือก NO พร้อมรายการตรวจ มาตรฐาน และ Result Note" },
  calendar: { title: "PM Calendar", icon: "fa-calendar-days", subtitle: "ปฏิทินรายเดือนอิง Next Due Date ของอุปกรณ์ (ระบบบันทึกเฉพาะเดือน/ปี)" }
};
const PM_V23_MONTHS = ["ม.ค.","ก.พ.","มี.ค.","เม.ย.","พ.ค.","มิ.ย.","ก.ค.","ส.ค.","ก.ย.","ต.ค.","พ.ย.","ธ.ค."];
let pmV23View="pending";
let pmV23Year=new Date().getFullYear();
let pmV23Month=new Date().getMonth()+1;
let __pmV23AbnormalCache=null;
let __pmV23RenderTimeout=null;
let __pmQuickFindIndex=null;

function invalidatePmV23Caches(){ __pmV23AbnormalCache=null; }
function pmV23MonthKey(year,month){ return `${year}-${String(month).padStart(2,"0")}`; }
function pmV23SelectedKey(){ return pmV23MonthKey(pmV23Year,pmV23Month); }
function pmV23SearchText(record){
  return [record.tank,pmOriginalFormName(record.groupType,record.tank),record.displayTank,pmCustomForm(record.tank)?.description,record.groupType,record.groupLabel,record.deptLabel,record.orderNo,record.desc,record.pmUser].join(" ").toLocaleLowerCase();
}
function pmV23CountSummary(parts){
  return parts.map(([label,value,sub,kind])=>`<div class="pm-v23-stat ${kind||""}"><div class="pm-v23-stat-label">${esc(label)}</div><strong>${Number(value).toLocaleString("th-TH")}</strong><small>${esc(sub||"")}</small></div>`).join("");
}
function pmV23RecordButton(record,label){
  const b=document.createElement("button");
  b.type="button";
  b.className="pm-v23-open";
  b.textContent=label||"เปิดฟอร์ม";
  b.title=`เปิดฟอร์ม ${record.tank}`;
  b.addEventListener("click",()=>openEquipmentForm(record.dept,record.groupType,record.tank));
  return b;
}
function pmV23SetHeader(title,text){
  const l=document.getElementById("pmV23ListTitle");
  const c=document.getElementById("pmV23ListCount");
  if(l)l.textContent=title;
  if(c)c.textContent=text;
}
function pmV23Empty(text){
  const node=document.createElement("div");
  node.className="pm-v23-empty";
  node.innerHTML='<i class="fa-solid fa-circle-info" aria-hidden="true"></i>';
  const copy=document.createElement("span"); copy.textContent=text;
  node.appendChild(copy);
  return node;
}
function pmV23Row(record,detailLines,badgeText,badgeClass,extraText){
  const row=document.createElement("article");row.className="pm-v23-row";row.dataset.deptName=record.deptLabel;
  const main=document.createElement("div");main.className="pm-v23-row-main";
  const title=document.createElement("strong");title.textContent=pmFormNames.get(record.tank)||record.tank;
  const location=document.createElement("small");location.textContent=`${record.deptLabel} · ${record.groupLabel}`;
  const secondary=document.createElement("span");secondary.textContent=pmFormNames.has(record.tank)?pmOriginalFormName(record.groupType,record.tank):record.displayTank===record.tank?(record.desc||""):record.displayTank;
  main.append(title,location);
  if(secondary.textContent)main.appendChild(secondary);
  const info=document.createElement("div");info.className="pm-v23-row-detail";
  detailLines.forEach(s=>{if(s){const x=document.createElement("span");x.textContent=s;info.appendChild(x);}});
  const status=document.createElement("div");status.className="pm-v23-row-status";
  if(badgeText){const chip=document.createElement("span");chip.className=`pm-v23-badge ${badgeClass||""}`;chip.textContent=badgeText;status.appendChild(chip);}
  if(extraText){const x=document.createElement("small");x.textContent=extraText;status.appendChild(x);}
  status.appendChild(pmV23RecordButton(record));
  row.append(main,info,status);
  return row;
}
function pmV23Filters(){
  return {
    dept:document.getElementById("pmV23Dept")?.value||"all",
    group:document.getElementById("pmV23Group")?.value||"all",
    q:(document.getElementById("pmV23Search")?.value||"").trim().toLocaleLowerCase()
  };
}
function pmV23Matches(record,filters,includeNote=""){
  return (filters.dept==="all"||record.dept===filters.dept) &&
    (filters.group==="all"||record.groupType===filters.group) &&
    (!filters.q || `${pmV23SearchText(record)} ${includeNote}`.toLocaleLowerCase().includes(filters.q));
}
function populatePmV23Groups(){
  const select=document.getElementById("pmV23Group");if(!select)return;
  const value=select.value||"all";
  select.replaceChildren(new Option("ทุกกลุ่มอุปกรณ์","all"));
  Object.entries(pmProgressGroupLabels).forEach(([type,label])=>select.add(new Option(label,type)));
  select.value=[...select.options].some(o=>o.value===value)?value:"all";
}
function syncPmV23Nav(){
  for(const [page,id] of [["pending","navPendingPM"],["overdue","navPMOverdue"],["abnormal","navAbnormalReport"],["calendar","navPMCalendar"]]){
    const nav=document.getElementById(id);
    if(nav){const active=currentPage==="v23-"+page;nav.classList.toggle("active",active);if(active)nav.setAttribute("aria-current","page");else nav.removeAttribute("aria-current");}
  }
}
function showPmV23Page(view){
  if(!PM_V23_VIEWS[view])return;
  pmV23View=view;
  currentPage="v23-"+view;
  setAllMainPagesHidden();
  const page=document.getElementById("pm-v23-page");
  if(page)page.classList.remove("hidden");
  const eq=document.querySelector(".topbar-equipment");
  if(eq)eq.style.display="none";
  const title=document.getElementById("topbarPageTitle");
  if(title){title.style.display="flex";title.innerHTML=`<i class="fa-solid ${PM_V23_VIEWS[view].icon}"></i><span>${esc(PM_V23_VIEWS[view].title)}</span>`;}
  const heading=document.getElementById("pmV23Title");if(heading)heading.textContent=PM_V23_VIEWS[view].title;
  const subtitle=document.getElementById("pmV23Subtitle");if(subtitle)subtitle.textContent=PM_V23_VIEWS[view].subtitle;
  const hero=document.getElementById("pmV23HeroIcon");if(hero)hero.innerHTML=`<i class="fa-solid ${PM_V23_VIEWS[view].icon}"></i>`;
  const pend=document.getElementById("pmV23PendingStatus");if(pend)pend.hidden=view!=="pending";
  const c=document.getElementById("pmV23CalendarControls");if(c)c.hidden=view!=="calendar";
  const g=document.getElementById("pmV23CalendarGrid");if(g)g.hidden=view!=="calendar";
  populatePmV23Groups();
  updateSidebarActive();
  renderPmV23Page();
  if(window.innerWidth<=720)document.body.classList.remove("sidebar-open");
}
function schedulePmV23Render(){
  clearTimeout(__pmV23RenderTimeout);
  __pmV23RenderTimeout=setTimeout(()=>{if(currentPage.startsWith("v23-"))renderPmV23Page();},180);
}
async function refreshPmV23Page(){
  const btn=document.getElementById("pmV23Refresh");if(btn)btn.disabled=true;
  try{await loadDbData();renderPmV23Page();}
  catch(err){showPmToast("ไม่สามารถรีเฟรชข้อมูล PM: "+err.message, "error", 4500);}
  finally{if(btn)btn.disabled=false;}
}
function renderPmV23Page(){
  if(currentPage!=="v23-"+pmV23View)return;
  const list=document.getElementById("pmV23List");
  const summary=document.getElementById("pmV23Summary");
  const explainer=document.getElementById("pmV23Explainer");
  if(!list||!summary)return;
  const all=collectAllEquipmentRecords();
  const f=pmV23Filters();
  list.replaceChildren();
  if(pmV23View==="pending"){
    if(explainer)explainer.textContent="นับจากรายการตรวจที่มีชื่อและยังแสดงในฟอร์ม (OK หรือ NO = ตรวจแล้ว) รวมทั้งงานที่ยังไม่เริ่ม; ไม่รวมฟอร์มที่ครบ 100%";
    const base=all.filter(r=>r.total>0 && r.done<r.total && pmV23Matches(r,f));
    const partial=base.filter(r=>r.done>0);
    const notstarted=base.filter(r=>r.done===0);
    summary.innerHTML=pmV23CountSummary([["งานค้างทั้งหมด",base.length,"ฟอร์มที่ยังไม่ครบ",""],["เริ่มแล้ว",partial.length,"ตรวจบางส่วน","warn"],["ยังไม่เริ่ม",notstarted.length,"ไม่มี OK/NO",""],["จุดที่ยังไม่ตรวจ",base.reduce((sum,r)=>sum+(r.total-r.done),0),"รายการ","warn"]]);
    const mode=document.getElementById("pmV23PendingStatus")?.value||"all";
    const selected=(mode==="partial"?partial:mode==="notstarted"?notstarted:base).sort((a,b)=>b.percent-a.percent || a.tank.localeCompare(b.tank,"th"));
    pmV23SetHeader("งาน PM ที่ยังตรวจไม่ครบ",`${selected.length} ฟอร์ม`);
    if(!selected.length)list.appendChild(pmV23Empty("ไม่พบงานค้างตามตัวกรองที่เลือก"));
    selected.forEach(r=>list.appendChild(pmV23Row(r,[`ตรวจแล้ว ${r.done}/${r.total} จุด`,`OK ${r.ok} · NO ${r.no}`,`ยังไม่ตรวจ ${r.total-r.done} จุด`],r.done?`${r.percent}% · กำลังตรวจ`:"ยังไม่เริ่ม",r.done?"warn":"muted",r.pmNextDate?`Next Due ${r.pmNextDateFormatted}`:"ยังไม่กำหนด Next Due")));
  }else if(pmV23View==="overdue"){
    if(explainer)explainer.textContent="เกินกำหนดเมื่อ Next Due เป็นเดือนก่อนเดือนปัจจุบัน (เปรียบเทียบระดับเดือน ไม่ใช่จำนวนวัน); รายการที่ไม่มี Next Due จะไม่ถูกนับเป็น Overdue";
    const base=all.filter(r=>r.dueInfo.code==="overdue" && pmV23Matches(r,f))
      .sort((a,b)=>a.pmNextDate.localeCompare(b.pmNextDate) || a.tank.localeCompare(b.tank,"th"));
    summary.innerHTML=pmV23CountSummary([["อุปกรณ์เกินกำหนด",base.length,"ฟอร์ม","danger"],["เกินตั้งแต่ 3 เดือน",base.filter(r=>r.dueInfo.diff<=-3).length,"ฟอร์ม","warn"],["ตรวจครบแล้วแต่ยังเกินกำหนด",base.filter(r=>r.total>0 && r.done===r.total).length,"ตรวจสอบ Next Due",""],["ยังไม่กำหนด Next Due",all.filter(r=>r.dueInfo.code==="unset"&&pmV23Matches(r,f)).length,"ไม่นับเป็น Overdue",""]]);
    pmV23SetHeader("รายการที่เกินกำหนด",`${base.length} ฟอร์ม`);
    if(!base.length)list.appendChild(pmV23Empty("ไม่พบอุปกรณ์เกินกำหนดตามตัวกรอง"));
    base.forEach(r=>list.appendChild(pmV23Row(r,[`Next Due ${r.pmNextDateFormatted}`,`PM ครั้งล่าสุด ${r.pmDateFormatted}`,`ความคืบหน้า ${r.done}/${r.total} จุด`],r.dueInfo.label,"danger",r.no?`พบ NO ${r.no} จุด`:"")));
  }else if(pmV23View==="abnormal"){
    if(explainer)explainer.textContent="แสดงเฉพาะจุดตรวจที่เลือก NO อยู่ในปัจจุบัน ไม่รวมจุดที่ซ่อน; Result Note แสดงข้อความที่ผู้ตรวจบันทึกไว้ ไม่ใช่สถานะการซ่อมเสร็จ";
    const base=collectPmV23AbnormalRows().filter(x=>pmV23Matches(x.record,f,`${x.taskName} ${x.standard} ${x.note} ${x.equipment}`));
    summary.innerHTML=pmV23CountSummary([["จุดตรวจผิดปกติ",base.length,"ผล NO ปัจจุบัน","danger"],["ฟอร์มที่มี NO",new Set(base.map(x=>x.record.groupType+"|"+x.record.tank)).size,"ฟอร์ม","warn"],["มี Result Note",base.filter(x=>x.note).length,"จุดตรวจ",""],["ยังไม่มี Result Note",base.filter(x=>!x.note).length,"ควรระบุรายละเอียด","warn"]]);
    pmV23SetHeader("รายละเอียดรายการตรวจ NO",`${base.length} จุด`);
    if(!base.length)list.appendChild(pmV23Empty("ไม่พบรายการตรวจ NO ตามตัวกรอง"));
    base.forEach(x=>{
      const row=pmV23Row(x.record,[`อุปกรณ์: ${x.equipment||"—"}`,`รายการ: ${x.taskName||`ข้อ ${x.itemNumber}`}`,`มาตรฐาน: ${x.standard||"—"}`],"NO · ผิดปกติ","danger",x.updatedAt?`อัปเดต ${fmtActivityTime(x.updatedAt)}`:"");
      const note=document.createElement("div");note.className="pm-v23-note";note.textContent=x.note?`Result Note: ${x.note}`:"Result Note: ยังไม่ได้บันทึกข้อความ";
      row.querySelector(".pm-v23-row-detail").appendChild(note);
      list.appendChild(row);
    });
  }else if(pmV23View==="calendar"){
    if(explainer)explainer.textContent="ข้อมูล Next Due ระบุเพียงเดือน/ปี จึงแสดงปฏิทิน 12 เดือนและรายการของเดือนที่เลือก ไม่สามารถระบุวันนัดตรวจที่แน่นอนได้";
    const base=all.filter(r=>pmV23Matches(r,f));
    const scheduled=base.filter(r=>r.pmNextDate && r.dueInfo.code!=="unset");
    const unscheduled=base.length-scheduled.length;
    const monthKey=pmV23SelectedKey();
    const selected=scheduled.filter(r=>r.pmNextDate===monthKey).sort((a,b)=>a.tank.localeCompare(b.tank,"th"));
    const yearScheduled=scheduled.filter(r=>r.pmNextDate.startsWith(pmV23Year+"-"));
    summary.innerHTML=pmV23CountSummary([["กำหนดในปีนี้",yearScheduled.length,"ฟอร์มในปีที่แสดง",""],["เดือนที่เลือก",selected.length,`${PM_V23_MONTHS[pmV23Month-1]} ${pmV23Year}`,""],["เกินกำหนดถึงปัจจุบัน",scheduled.filter(r=>r.dueInfo.code==="overdue").length,"ฟอร์ม","danger"],["ยังไม่กำหนดเดือน",unscheduled,"ฟอร์ม",""]]);
    renderPmV23CalendarGrid(scheduled);
    pmV23SetHeader(`กำหนด PM เดือน ${PM_V23_MONTHS[pmV23Month-1]} ${pmV23Year}`,`${selected.length} ฟอร์ม`);
    if(!selected.length)list.appendChild(pmV23Empty("ไม่มีฟอร์มที่ตั้ง Next Due สำหรับเดือนที่เลือก"));
    selected.forEach(r=>list.appendChild(pmV23Row(r,[`กำหนด ${r.pmNextDateFormatted}`,`ตรวจแล้ว ${r.done}/${r.total} จุด`,r.no?`NO ${r.no} จุด`:""],r.dueInfo.label,r.dueInfo.code==="overdue"?"danger":r.dueInfo.code==="duenow"?"warn":"good","")));
  }
}
function renderPmV23CalendarGrid(records){
  const grid=document.getElementById("pmV23CalendarGrid");
  if(!grid)return;
  const yearLabel=document.getElementById("pmV23CalendarYearLabel");if(yearLabel)yearLabel.textContent=`ปี ${pmV23Year}`;
  grid.replaceChildren();
  const todayKey=pmV23MonthKey(new Date().getFullYear(),new Date().getMonth()+1);
  const months=new Map();
  for(const record of records){
    if(!months.has(record.pmNextDate))months.set(record.pmNextDate,[]);
    months.get(record.pmNextDate).push(record);
  }
  PM_V23_MONTHS.forEach((label,idx)=>{
    const m=idx+1,key=pmV23MonthKey(pmV23Year,m),forms=months.get(key)||[];
    const b=document.createElement("button");b.type="button";
    b.className="pm-v23-month"+(pmV23Month===m?" selected":"")+(key<todayKey?" past":"")+(key===todayKey?" current":"");
    b.setAttribute("aria-pressed",String(pmV23Month===m));
    b.innerHTML=`<span>${esc(label)}</span>`;
    const names=[...new Set(forms.map(form=>form.groupLabel||form.groupType))];
    for(const name of names.sort((a,b)=>a.localeCompare(b,"th"))){
      const group=document.createElement("span");
      group.className="pm-calendar-group";
      group.textContent=name;
      b.appendChild(group);
    }
    if(!names.length)b.insertAdjacentHTML("beforeend","<small>ไม่มีรายการ</small>");
    b.addEventListener("click",()=>{pmV23Month=m;renderPmV23Page();});
    grid.appendChild(b);
  });
}
function changePmV23CalendarYear(delta){pmV23Year+=delta;renderPmV23Page();}
function resetPmV23Calendar(){const n=new Date();pmV23Year=n.getFullYear();pmV23Month=n.getMonth()+1;renderPmV23Page();}

/* Only parse forms whose saved values contain NO; parse the real checklist to
   exclude hidden/missing tasks and recover the default task name/standard. */
function collectPmV23AbnormalRows(){
  if(__pmV23AbnormalCache)return __pmV23AbnormalCache;
  const index=new Map(collectAllEquipmentRecords().map(r=>[r.tank,r]));
  const byTank=new Map();
  Object.entries(dbData||{}).forEach(([key,value])=>{
    if(value!=="NO"||!key.endsWith("_radio"))return;
    const split=activitySplitKey(key);
    if(!split||!index.has(split.tank)||!/^(.+)_(\d+)_radio$/.test(split.rest))return;
    const prefix=key.slice(0,-6);
    if(dbData[prefix+"_hidden"]==="1"||dbData[prefix+"_deleted"]==="1")return;
    if(!byTank.has(split.tank))byTank.set(split.tank,new Set());
    byTank.get(split.tank).add(key);
  });
  const result=[];
  for(const [tank,noKeys] of byTank){
    const record=index.get(tank);
    const seen=new Set();
    visitActivePmTasks(record.groupType,tank,(key,taskName,equipment,desc,original,itemNumber,prefix)=>{
      if(!noKeys.has(key)||seen.has(key))return;
      seen.add(key);
      const standard=String(dbData[prefix+"_standard"]||original?.s||"").trim();
      const note=String(dbData[prefix+"_note"]||"").trim();
      result.push({record,equipment,itemNumber,taskName,standard,note,updatedAt:dbMeta[key]?.at||""});
    });
  }
  result.sort((a,b)=>b.updatedAt.localeCompare(a.updatedAt)||a.record.tank.localeCompare(b.record.tank,"th"));
  __pmV23AbnormalCache=result;
  return result;
}

/* Find any PM form in the sidebar without opening multiple accordions. */
function getPmQuickFindIndex(){
  if(__pmQuickFindIndex)return __pmQuickFindIndex;
  const result=[];
  Object.entries(tankGroupMapping).forEach(([type,tanks])=>{
    const dept=pmProgressDeptByGroup[type]||"em2";
    for(const tank of new Set(tanks||[])){
      const label=pmFormCode(type,tank);
      const subtitle=pmFormSubtext(type,tank)||pmOriginalEquipmentLabel(type,tank);
      result.push({type,tank,dept,label,subtitle,group:pmProgressGroupLabels[type]||type,hay:`${label} ${pmOriginalFormName(type,tank)} ${pmOriginalDeptNames[dept]} ${pmOriginalGroupName(type)} ${tank} ${subtitle} ${pmProgressGroupLabels[type]||type} ${getDeptLabel(dept)}`.toLocaleLowerCase()});
    }
  });
  __pmQuickFindIndex=result;
  return result;
}
function filterPmQuickFind(){
  const input=document.getElementById("pmQuickFindInput");
  const holder=document.getElementById("pmQuickFindResults");
  if(!input||!holder)return;
  const value=input.value.trim().toLocaleLowerCase();
  holder.replaceChildren();
  if(!value){holder.hidden=true;return;}
  const rows=getPmQuickFindIndex().filter(r=>r.hay.includes(value)).slice(0,25);
  rows.forEach(r=>{
    const btn=document.createElement("button");btn.type="button";btn.className="pm-quick-find-option";btn.setAttribute("role","option");
    const title=document.createElement("strong");title.textContent=r.label;
    const detail=document.createElement("small");detail.textContent=`${getDeptLabel(r.dept)} · ${r.group}`;
    const desc=document.createElement("span");desc.textContent=r.subtitle===r.label?"":r.subtitle;
    btn.append(title,detail);if(desc.textContent)btn.append(desc);
    btn.addEventListener("click",()=>{
      input.value="";holder.hidden=true;openEquipmentForm(r.dept,r.type,r.tank);
      if(window.innerWidth<=720)document.body.classList.remove("sidebar-open");
    });
    holder.appendChild(btn);
  });
  if(!rows.length)holder.appendChild(pmV23Empty("ไม่พบฟอร์มที่ตรงกับคำค้น"));
  holder.hidden=false;
}
function handlePmQuickFindKey(e){
  if(e.key==="Escape"){
    e.currentTarget.value="";
    const results=document.getElementById("pmQuickFindResults");if(results)results.hidden=true;
    e.currentTarget.blur();
  }else if(e.key==="Enter"){
    const first=document.querySelector("#pmQuickFindResults button.pm-quick-find-option");
    if(first){e.preventDefault();first.click();}
  }
}
function resetPmV23Ui(){
  const search=document.getElementById("pmQuickFindInput");if(search)search.value="";
  const result=document.getElementById("pmQuickFindResults");if(result){result.hidden=true;result.replaceChildren();}
  ["pmV23Dept","pmV23Group","pmV23PendingStatus"].forEach(id=>{const s=document.getElementById(id);if(s)s.value="all";});
  const filter=document.getElementById("pmV23Search");if(filter)filter.value="";
  const today=new Date();pmV23Year=today.getFullYear();pmV23Month=today.getMonth()+1;pmV23View="pending";
}
document.addEventListener("click",e=>{
  if(!e.target.closest?.("#pmQuickFindBox")){
    const holder=document.getElementById("pmQuickFindResults");if(holder)holder.hidden=true;
  }
});
document.addEventListener("keydown",e=>{
  if((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k"&&document.getElementById("app-container")&&!document.getElementById("app-container").classList.contains("hidden")){
    e.preventDefault();
    if(window.innerWidth<=720)document.body.classList.add("sidebar-open");
    else if(document.body.classList.contains("sidebar-collapsed"))toggleSidebar();
    document.getElementById("pmQuickFindInput")?.focus();
  }
});
