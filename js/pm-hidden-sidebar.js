/* V34 — Administrator-only index of currently hidden, valid PM checklist rows. */
let pmHiddenForms = [];
let pmHiddenSidebarOpen = false;
const pmHiddenExpandedDepts = new Set();
function canViewPmHiddenSidebar(){ return currentRole === 'administrator' && !!currentUser; }
function collectPmHiddenForms(){
  if(!canViewPmHiddenSidebar()) return [];
  const hiddenKeys=Object.keys(dbData).filter(k=>k.endsWith('_hidden') && dbData[k]==='1');
  if(!hiddenKeys.length)return [];
  const forms=[];
  const saved=[activeDepartment,activeTankType,activeTankName];
  try{
    for(const [type,tanks] of Object.entries(tankGroupMapping)){
      const dept=pmSidebarGroupDepartment[type];
      for(const tank of new Set(tanks||[])){
        if(!hiddenKeys.some(k=>k.startsWith(tank+'_')))continue;
        activeDepartment=dept;activeTankType=type;activeTankName=tank;
        const items=new Map();
        buildFormModel((eq,desc,tasks,section,formTank)=>{
          const list=Array.isArray(tasks)?tasks:[];
          const limit=pmSectionMaxRows(formTank,section,list.length);
          for(let i=0;i<limit;i++){
            const n=i+1, key=pmTemplateKey(formTank,section,n,'hidden');
            if(dbData[key]!=='1'||dbData[pmTemplateKey(formTank,section,n,'deleted')]==='1')continue;
            const name=String(dbData[pmTemplateKey(formTank,section,n,'taskName')]||list[i]?.n||'').trim();
            if(name)items.set(key,{eq,desc,name,n});
          }
        });
        if(items.size)forms.push({dept,type,tank,items:[...items.values()]});
      }
    }
  }finally{[activeDepartment,activeTankType,activeTankName]=saved;}
  return forms;
}
function refreshPmHiddenSidebar(){
  const nav=document.getElementById('navPMHidden'),panel=document.getElementById('pmHiddenSidebarPanel');
  if(!nav||!panel)return;
  const allowed=canViewPmHiddenSidebar();
  nav.hidden=!allowed;
  if(!allowed){
    pmHiddenForms=[];pmHiddenSidebarOpen=false;pmHiddenExpandedDepts.clear();
    document.getElementById('pmHiddenSearch').value='';
    document.getElementById('pmHiddenFormList').replaceChildren();
    document.getElementById('pmHiddenSummary').textContent='';
    document.getElementById('pmHiddenFormCount').textContent='0';
  }else{
    pmHiddenForms=collectPmHiddenForms();
    document.getElementById('pmHiddenFormCount').textContent=String(pmHiddenForms.length);
    const count=pmHiddenForms.reduce((sum,f)=>sum+f.items.length,0);
    document.getElementById('pmHiddenSummary').textContent=`${pmHiddenForms.length} ฟอร์ม · ซ่อน ${count} รายการ`;
    if(pmHiddenSidebarOpen)renderPmHiddenSidebarList();
  }
  panel.hidden=!allowed||!pmHiddenSidebarOpen;
  nav.setAttribute('aria-expanded',String(allowed&&pmHiddenSidebarOpen));
}
function togglePmHiddenSidebar(){
  if(!canViewPmHiddenSidebar())return;
  ensurePmSidebarUncollapsed();
  pmHiddenSidebarOpen=!pmHiddenSidebarOpen;
  refreshPmHiddenSidebar();
}
function openPmHiddenForm(type,tank){
  if(!canViewPmHiddenSidebar()||!pmHiddenForms.some(f=>f.type===type&&f.tank===tank))return;
  choosePmSidebarEquipment(type,tank);
  if(currentPage!=='form'||activeTankType!==type||activeTankName!==tank)return;
  // Administrator can immediately see the hidden rows, without restoring them.
  pmTemplateEditMode=true;
  renderForm();
  const row=document.querySelector('#checklist-container .pm-template-hidden-row');
  if(row)row.scrollIntoView({block:'center',behavior:'auto'});
}
function renderPmHiddenSidebarList(){
  if(!canViewPmHiddenSidebar())return;
  const root=document.getElementById('pmHiddenFormList');
  const q=document.getElementById('pmHiddenSearch').value.trim().toLowerCase();
  const matching=pmHiddenForms.filter(f=>!q||[f.tank,pmOriginalFormName(f.type,f.tank),getPmSidebarEquipmentLabel(f.type,f.tank),pmSidebarDepartmentNames[f.dept],pmProgressGroupLabels[f.type],...f.items.flatMap(i=>[i.eq,i.desc,i.name])].join(' ').toLowerCase().includes(q));
  const frag=document.createDocumentFragment();
  for(const [dept,label] of Object.entries(pmSidebarDepartmentNames)){
    const forms=matching.filter(f=>f.dept===dept);
    if(!forms.length)continue;
    const details=document.createElement('details');details.className='pm-hidden-dept';
    details.open=!!q||pmHiddenExpandedDepts.has(dept);
    details.addEventListener('toggle',()=>{if(!document.getElementById('pmHiddenSearch').value.trim()){if(details.open)pmHiddenExpandedDepts.add(dept);else pmHiddenExpandedDepts.delete(dept);}});
    const summary=document.createElement('summary');summary.textContent=`${label} (${forms.length} ฟอร์ม)`;details.append(summary);
    for(const f of forms){
      const button=document.createElement('button');button.type='button';button.className='pm-hidden-form-option';
      const top=document.createElement('span');top.className='pm-hidden-form-top';
      const name=document.createElement('strong');name.textContent=getPmSidebarEquipmentLabel(f.type,f.tank);
      const count=document.createElement('span');count.className='pm-hidden-count';count.textContent=`${f.items.length}`;count.setAttribute('aria-label',`ซ่อน ${f.items.length} รายการ`);
      top.append(name,count);
      const sub=document.createElement('small');sub.textContent=pmProgressGroupLabels[f.type]+(name.textContent!==f.tank?' · '+f.tank:'')+' · ซ่อน '+f.items.length+' รายการ';
      button.append(top,sub);button.title=f.items.map(i=>`${i.eq} / ${i.desc}: ${i.name}`).join('\n');
      button.addEventListener('click',()=>openPmHiddenForm(f.type,f.tank));details.append(button);
    }
    frag.append(details);
  }
  if(!matching.length){const empty=document.createElement('p');empty.className='pm-hidden-empty';empty.textContent=q?'ไม่พบฟอร์มที่ตรงกับคำค้น':'ไม่มีฟอร์มที่ซ่อนรายการ';frag.append(empty);}
  root.replaceChildren(frag);
}
document.getElementById('pmHiddenSearch')?.addEventListener('input',renderPmHiddenSidebarList);
