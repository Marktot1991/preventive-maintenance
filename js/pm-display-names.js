/* V53. Store only a display override for each target in pm_data.
   Never use a displayed name as a form key, parent ID, or machine location. */
const PM_NAME_PREFIX='__pm_catalog_display_';
const pmBuiltInDeptNames={...pmSidebarDepartmentNames};
const pmBuiltInGroupNames={...pmProgressGroupLabels};
const pmSidebarGroupDefaults=Object.fromEntries([...document.querySelectorAll('.tank-nav[data-type]')]
  .map(button=>[button.dataset.type,button.querySelector('.menu-label').textContent]));
let pmOriginalDeptNames={...pmBuiltInDeptNames},pmOriginalGroupNames={...pmBuiltInGroupNames};
const pmFormNames=new Map();
const pmNameEl=id=>document.getElementById(id);
const pmNamesAllowed=()=>currentRole==='administrator'&&!!currentUser;

function pmNameKey(kind,id){
  return PM_NAME_PREFIX+kind+'_'+encodeURIComponent(id);
}
function pmReadName(kind,id){
  const raw=dbData[pmNameKey(kind,id)];
  if(!raw)return '';
  try{
    const value=JSON.parse(raw);
    return typeof value==='string'&&value.length<=(kind==='dept'?40:80)?value.trim():'';
  }catch{return '';}
}
function pmOriginalFormName(group,tank){
  const form=pmCustomForm(tank);
  if(form)return form.code;
  if(group==='slurry')return (slurryTankDescriptions[tank]||tank).split(/\s+/)[0]||tank;
  if(group==='selecta')return selectaMachineInfo[tank]?.code||tank;
  return tank;
}
function pmFormCode(group,tank){
  return pmFormNames.get(tank)||pmOriginalFormName(group,tank);
}
function pmFormSubtext(group,tank){
  const desc=pmCustomForm(tank)?.description;
  if(desc)return desc;
  if(group==='slurry')return tank;
  const original=pmOriginalEquipmentLabel(group,tank);
  return original===pmOriginalFormName(group,tank)?'':original;
}
function pmOriginalGroupName(group){
  return pmSidebarGroupDefaults[group]||pmOriginalGroupNames[group]||group;
}
function pmNameManageLabel(f){
  const code=pmFormCode(pmCatalogGroupForForm(f.id),f.id);
  return pmSidebarDepartmentNames[f.dept]+' / '+code+(code===f.code?'':' ('+f.code+')')+(f.description?' · '+f.description:'');
}
// Rebuild the catalogue from the actual data first. In particular, a name
// change must not break the match between EN and its Horizontal Mill group.
function pmNamesBeforeCatalog(){
  Object.assign(pmSidebarDepartmentNames,pmBuiltInDeptNames);
  Object.assign(pmProgressGroupLabels,pmBuiltInGroupNames);
  pmFormNames.clear();
}
function pmNamesAfterCatalog(){
  pmOriginalDeptNames={...pmSidebarDepartmentNames};
  pmOriginalGroupNames={...pmProgressGroupLabels};
  for(const [id,original] of Object.entries(pmOriginalDeptNames)){
    const name=pmReadName('dept',id)||original;
    pmSidebarDepartmentNames[id]=name;
    const section=document.querySelector('.pm-dept-section[data-pm-dept="'+id+'"]');
    if(section){
      section.querySelector('.pm-dept-label').textContent=name;
      section.querySelector('.pm-dept-toggle').title='แสดงหรือซ่อนฟอร์มแผนก '+name;
    }
    const note=document.querySelector('[data-result-dept="'+id+'"] .result-note-dept-name');
    if(note)note.textContent=name;
  }
  for(const d of PM_TREND_DEPTS)d.name=pmSidebarDepartmentNames[d.id];
  for(const d of RESULT_NOTE_DEPARTMENTS)d.label=pmSidebarDepartmentNames[d.id];
  for(const [group,tanks] of Object.entries(tankGroupMapping)){
    const dept=pmSidebarGroupDepartment[group];
    const direct=group===pmCatalogGroup(dept);
    const name=direct?'':pmReadName('group',group);
    pmProgressGroupLabels[group]=direct?'PM · '+pmSidebarDepartmentNames[dept]:name||pmOriginalGroupNames[group];
    const button=document.querySelector('.tank-nav[data-type="'+group+'"]');
    if(button){
      const text=name||pmOriginalGroupName(group);
      button.querySelector('.menu-label').textContent=text;
      button.title=text;
      button.parentElement.querySelector('.pm-side-form-list')?.setAttribute('aria-label','รายการฟอร์ม PM '+text);
    }
    for(const tank of tanks){
      const label=pmReadName('form',tank);
      if(label)pmFormNames.set(tank,label);
    }
  }
  // Update option text in place to retain selected IDs, including open filters.
  const relabel=(ids,labels)=>{
    for(const id of ids)for(const option of pmNameEl(id)?.options||[]){
      if(Object.hasOwn(labels,option.value))option.text=labels[option.value];
    }
  };
  relabel(['progressDeptFilter','historyDeptFilter','activityDeptFilter','nextDueDeptFilter',
    'resultNoteDeptFilter','pmV23Dept','pmCatalogDept','pmManageDept','pmIconDept'],pmSidebarDepartmentNames);
  relabel(['progressGroupFilter','historyGroupFilter','activityGroupFilter','nextDueGroupFilter',
    'pmV23Group','pmCatalogGroupSelect','pmManageGroupSelect','pmIconGroup','bulkNextDueGroup'],pmProgressGroupLabels);
  if(pmNameEl('pmCatalogDialog').open){
    const managed=pmCustomForms.get(pmNameEl('pmManageForm').value);
    if(managed)pmUpdateManagedGroupHint(managed,pmCatalogGroupForForm(managed.id));
  }
  for(const opt of pmNameEl('pmManageForm').options){
    const f=pmCustomForms.get(opt.value);
    if(f)opt.text=pmNameManageLabel(f);
  }
}
function pmNamesRefresh(){
  if(!pmCatalogRebuild())return;
  refreshPmHiddenSidebar();
  updateResultNoteSidebarCounts();
  if(currentPage==='form'){
    updateEquipmentSelect();updateSidebarActive();
    document.querySelectorAll('#checklist-container .pm-caption-form-name').forEach(el=>{
      el.textContent=pmFormCode(activeTankType,activeTankName);
    });
    document.dispatchEvent(new Event('pm:form-title'));
    if(typeof window.v44RefreshFormHud==='function')window.v44RefreshFormHud();
  }else pmCatalogRefreshPage();
  if(pmNameEl('pmQuickFindInput').value&&!pmNameEl('pmQuickFindResults').hidden)filterPmQuickFind();
}
function pmNameTarget(kind,dept,group,tank){
  if(!Object.hasOwn(pmSidebarDepartmentNames,dept))return null;
  if(kind==='dept')return {kind,id:dept,dept,original:pmOriginalDeptNames[dept],label:getDeptLabel(dept)};
  if(pmSidebarGroupDepartment[group]!==dept)return null;
  if(kind==='group'&&group!==pmCatalogGroup(dept)){
    return {kind,id:group,dept,original:pmOriginalGroupName(group),label:pmReadName(kind,group)||pmOriginalGroupName(group)};
  }
  if(kind==='form'&&tankGroupMapping[group]?.includes(tank)){
    return {kind,id:tank,dept,group,original:pmOriginalFormName(group,tank),label:pmFormCode(group,tank)};
  }
  return null;
}
function pmNameTaken(target,name){
  const norm=v=>String(v||'').normalize('NFC').toLowerCase().trim();
  const match=v=>norm(v)===norm(name);
  if(target.kind==='dept'){
    return Object.keys(pmSidebarDepartmentNames).some(d=>d!==target.id&&(match(getDeptLabel(d))||match(pmOriginalDeptNames[d])));
  }
  const groups=Object.keys(tankGroupMapping).filter(g=>pmSidebarGroupDepartment[g]===target.dept);
  if(target.kind==='group'){
    return groups.some(g=>g!==target.id&&(match(pmProgressGroupLabels[g])||match(pmOriginalGroupName(g))||match(pmOriginalGroupNames[g])));
  }
  return groups.some(g=>tankGroupMapping[g].some(t=>t!==target.id&&
    (match(pmFormCode(g,t))||match(pmOriginalFormName(g,t))||match(t))));
}
async function pmPersistDisplayName(target,input){
  if(!pmNamesAllowed()||!target)throw new Error('กรุณาเลือกรายการที่ต้องการแก้ไข');
  const name=input.trim(),{kind,id,original}=target;
  const limit=kind==='dept'?40:80;
  if(!name||name.length>limit)throw new Error('กรุณากรอกชื่อไม่เกิน '+limit+' ตัวอักษร');
  if(name!==original&&pmNameTaken(target,name))throw new Error('ชื่อนี้มีอยู่แล้ว กรุณาใช้ชื่ออื่น');
  const key=pmNameKey(kind,id),value=JSON.stringify(name===original?'':name);
  const deptInput=pmNameEl('pmManageDeptName');
  const syncDept=kind==='dept'&&pmNameEl('pmManageDept').value===id&&deptInput.value===target.label;
  if((dbData[key]||'""')===value)return;
  const user=currentUser.id,now=new Date().toISOString();
  const row={data_key:key,data_value:value,updated_at:now,updated_by:user};
  const {error}=await db.from('pm_data').upsert([row],{onConflict:'data_key'});
  if(error)throw error;
  if(currentUser?.id!==user)return;
  dbData[key]=value;dbMeta[key]={by:user,at:now};
  pmNamesRefresh();
  if(syncDept)deptInput.value=name;
}

let pmNameBusy=false,pmNameVersion='';
function pmNameMessage(msg,error=false){
  const status=pmNameEl('pmNameStatus');
  status.textContent=msg;status.classList.toggle('error',error);
}
function pmNamePickerTarget(){
  return pmNameTarget(pmNameEl('pmNameKind').value,pmNameEl('pmNameDept').value,
    pmNameEl('pmNameGroup').value,pmNameEl('pmNameForm').value);
}
function pmNamePopulate(select,options,value){
  select.replaceChildren(...options.map(([id,name])=>new Option(name,id)));
  if(!options.length)select.add(new Option('ไม่มีรายการ',''));
  if(options.some(([id])=>id===value))select.value=value;
}
function pmNamePick(group,tank){
  const kind=pmNameEl('pmNameKind').value,dept=pmNameEl('pmNameDept').value;
  const gs=pmNameEl('pmNameGroup'),fs=pmNameEl('pmNameForm');
  const direct=pmCatalogGroup(dept);
  const groups=Object.keys(tankGroupMapping).filter(g=>pmSidebarGroupDepartment[g]===dept&&(g!==direct||kind==='form'));
  pmNamePopulate(gs,groups.map(g=>[g,g===direct?'ไม่ระบุกลุ่ม':pmReadName('group',g)||pmOriginalGroupName(g)]),group||gs.value);
  pmNamePopulate(fs,(tankGroupMapping[gs.value]||[]).map(t=>[t,pmFormCode(gs.value,t)]),tank||fs.value);
  gs.parentElement.hidden=kind==='dept';
  fs.parentElement.hidden=kind!=='form';
  pmNameLoad();
}
function pmNameLoad(){
  const target=pmNamePickerTarget(),field=pmNameEl('pmNewName');
  field.maxLength=target?.kind==='dept'?40:80;
  field.value=target?.label||'';
  pmNameVersion=target?dbData[pmNameKey(target.kind,target.id)]||'':'';
  pmNameEl('pmNameOriginal').textContent=target?.original||'—';
  pmNameEl('pmNameReset').disabled=!target||!pmReadName(target.kind,target.id);
  pmNameEl('pmNameSave').disabled=field.disabled=!target;
  pmNameMessage(target?'':'ไม่มีรายการให้เปลี่ยนชื่อในแผนกนี้');
}
function openPmNames(kind,dept,group,tank){
  if(!pmNamesAllowed()||pmCatalogSaving||pmNameBusy||pmOrderDraft)return;
  const dialog=pmNameEl('pmNameDialog');
  if(!dept)dept=expandedPmSidebarDepartment||activeDepartment;
  if(!group)group=expandedPmSidebarCategory||activeTankType;
  if(!tank)tank=activeTankName;
  pmNameEl('pmNameKind').value=kind||(tankGroupMapping[group]?.includes(tank)&&pmSidebarGroupDepartment[group]===dept?'form':'dept');
  pmNamePopulate(pmNameEl('pmNameDept'),Object.entries(pmSidebarDepartmentNames),dept);
  pmNamePick(group,tank);
  dialog.showModal();
  pmNameEl('pmNewName').select();
}
async function pmNameSave(reset=false){
  if(!pmNamesAllowed()||pmNameBusy||pmCatalogSaving||!pmNameEl('pmNameDialog').open)return;
  const target=pmNamePickerTarget();
  if(!target)return;
  if((dbData[pmNameKey(target.kind,target.id)]||'')!==pmNameVersion){
    pmNameMessage('มีผู้แก้ไขชื่อนี้แล้ว กรุณาเปิดรายการอีกครั้ง',true);return;
  }
  const dialog=pmNameEl('pmNameDialog'),field=pmNameEl('pmNameFields');
  pmNameBusy=true;field.disabled=true;pmNameMessage('กำลังบันทึก…');
  try{
    await pmPersistDisplayName(target,reset?target.original:pmNameEl('pmNewName').value);
    dialog.close();
    showPmToast(reset?'คืนชื่อเดิมแล้ว':'บันทึกชื่อแล้ว','success');
  }catch(e){pmNameMessage(e.message||'บันทึกชื่อไม่สำเร็จ',true);}
  finally{pmNameBusy=false;field.disabled=false;}
}
function pmHandleNameShortcut(event){
  if(!pmNamesAllowed()||pmOrderDraft||pmOrderHold||event.defaultPrevented||event.pointerType==='touch')return;
  const button=event.target.closest('.pm-dept-toggle,.tank-nav,.pm-side-form-option');
  if(!button)return;
  const dept=button.closest('.pm-dept-section')?.dataset.pmDept;
  if(!dept)return;
  const group=button.closest('.pm-side-group')?.dataset.pmSideGroup;
  event.preventDefault();
  openPmNames(button.dataset.tank?'form':group?'group':'dept',dept,group,button.dataset.tank);
}
pmNameEl('sidebar').addEventListener('contextmenu',pmHandleNameShortcut);
pmNameEl('sidebar').addEventListener('keydown',e=>{if(e.key==='F2')pmHandleNameShortcut(e);});
