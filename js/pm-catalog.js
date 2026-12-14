/* V37 — persisted form catalogue; stable IDs independent of display names. */
const PM_CATALOG_PREFIX='__pm_catalog_';
const pmCustomForms=new Map(),pmCustomDepts=new Set(),pmCustomGroups=new Set();
const pmCatalogColors=['#e879a9','#88cc58','#36b5e5','#f0ce54','#ae91ff','#f07a73','#7cd5bd','#bd9d75'];
const pmCatalogLight=['#ad2864','#477d19','#0878a6','#8c6600','#6843b0','#b43832','#087a60','#865a33'];
function pmCatalogID(prefix){return prefix+crypto.randomUUID().replace(/-/g,'');}
function pmCatalogGroup(dept){return 'pmcustom_'+dept;}
// V40: existing group IDs or custom group IDs stored on the form; no new DB keys.
const pmCatalogBuiltInLists=new Map(),pmCatalogFormGroups=new Map();
function pmCatalogGroupForForm(id){return pmCatalogFormGroups.get(id);}
function pmCatalogResolveGroup(f,enamelDept){
  if(f.groupId===pmHorizontalMill.groupId && f.dept===enamelDept)return f.groupId;
  if(pmCatalogBuiltInLists.has(f.groupId)&&pmSidebarGroupDepartment[f.groupId]===f.dept)return f.groupId;
  if(typeof f.groupId==='string'&&/^pmg[a-f0-9]{32}$/.test(f.groupId)&&typeof f.groupName==='string'&&f.groupName.trim()&&f.groupName.length<=80){
    if(!pmCustomGroups.has(f.groupId)||pmSidebarGroupDepartment[f.groupId]===f.dept)return f.groupId;
  }
  return pmCatalogGroup(f.dept); // V37–39 forms without a group remain accessible.
}
function pmCatalogGroupOptions(dept){
  return Object.entries(pmSidebarGroupDepartment).filter(([g,d])=>d===dept&&g!==pmCatalogGroup(dept)).map(([g])=>[g,pmProgressGroupLabels[g]||g]);
}
function pmCatalogFillGroupSelect(selectId,nameId,dept,selected='',allowUngrouped=false){
  const sel=document.getElementById(selectId),input=document.getElementById(nameId);
  const options=pmCatalogGroupOptions(dept);
  sel.replaceChildren(new Option('-- เลือกกลุ่มฟอร์ม --',''));
  for(const [id,label] of options)sel.add(new Option(label,id));
  if(allowUngrouped)sel.add(new Option('ไม่ระบุกลุ่ม (แสดงใต้แผนก)','__ungrouped'));
  sel.add(new Option('+ สร้างกลุ่มใหม่','__new'));
  sel.value=[...sel.options].some(o=>o.value===selected)?selected:'';
  if(!selected&&!options.length&&!allowUngrouped)sel.value='__new';
  input.value='';pmCatalogToggleGroupInput(selectId,nameId);
}
function pmCatalogToggleGroupInput(selectId,nameId){
  const input=document.getElementById(nameId),show=document.getElementById(selectId).value==='__new';
  input.closest('label').hidden=!show;input.disabled=!show;
}
function pmCatalogCreateGroupSelection(){pmCatalogFillGroupSelect('pmCatalogGroupSelect','pmCatalogGroupName',document.getElementById('pmCatalogDept').value);}
function pmCatalogReadGroup(dept,selectId,nameId,allowUngrouped=false){
  const selection=document.getElementById(selectId).value,options=pmCatalogGroupOptions(dept);
  if(selection==='__ungrouped'&&allowUngrouped)return {groupId:null,groupName:null};
  if(selection==='__new'){
    const name=document.getElementById(nameId).value.trim();
    if(!name||name.length>80)throw new Error('กรุณากรอกชื่อกลุ่มฟอร์ม (ไม่เกิน 80 ตัวอักษร)');
    const existing=options.find(([,label])=>label.trim().toLocaleLowerCase()===name.toLocaleLowerCase());
    if(existing)return {groupId:existing[0],groupName:pmOriginalGroupNames[existing[0]]||existing[1]};
    if(pmNameTaken({kind:'group',dept},name))throw new Error('ชื่อกลุ่มนี้ถูกใช้อยู่ กรุณาเลือกกลุ่มเดิมหรือใช้ชื่ออื่น');
    return {groupId:pmCatalogID('pmg'),groupName:name};
  }
  const option=options.find(([id])=>id===selection);
  if(!option)throw new Error('กรุณาเลือกกลุ่มฟอร์มหรือสร้างกลุ่มใหม่');
  return {groupId:option[0],groupName:pmOriginalGroupNames[option[0]]||option[1]};
}
function pmCatalogDeptTitle(dept){
  const name=pmOriginalDeptNames[dept]||pmSidebarDepartmentNames[dept];
  return name?.trim().toLowerCase()==='en'?'Enamel':name;
}
function pmCustomForm(tank){return pmCustomForms.get(tank)||pmHorizontalMill.forms.get(tank);}
// Both persisted and bundled forms use the same navigation and report indexes.
// Keep only persisted forms in the catalogue's move/delete controls.
function pmCatalogAttachForm(id,dept,group,label){
  pmCatalogFormGroups.set(id,group);
  if(pmCatalogBuiltInLists.has(group)){
    if(tankGroupMapping[group]===pmCatalogBuiltInLists.get(group))tankGroupMapping[group]=[...tankGroupMapping[group]];
  }else if(!pmCustomGroups.has(group)){
    pmCustomGroups.add(group);
    tankGroupMapping[group]=[];
    pmSidebarGroupDepartment[group]=dept;
    pmProgressDeptByGroup[group]=dept;
    pmProgressGroupLabels[group]=label;
  }
  tankGroupMapping[group].push(id);
}
function pmCatalogAttachMills(dept){
  const {forms,groupName,groupId}=pmHorizontalMill;
  const normalize=value=>String(value||'').trim().toLowerCase();
  const group=pmCatalogGroupOptions(dept).find(([,name])=>normalize(name)===normalize(groupName))?.[0]||groupId;
  const existing=new Set();
  for(const f of pmCustomForms.values()){
    if(f.dept!==dept)continue;
    existing.add(normalize(f.code));
    existing.add(normalize(f.location));
  }
  for(const f of forms.values()){
    // An existing EN form retains its original key, PM history and template.
    if(existing.has(normalize(f.location))||existing.has(normalize(f.code)))continue;
    pmCatalogAttachForm(f.id,dept,group,groupName);
  }
}
function pmCatalogRefresh(){
  pmNamesBeforeCatalog();
  // Restore built-in membership before reattaching dynamic forms, avoiding duplicates.
  if(!pmCatalogBuiltInLists.size)for(const [g,tanks] of Object.entries(tankGroupMapping))pmCatalogBuiltInLists.set(g,tanks);
  for(const [g,tanks] of pmCatalogBuiltInLists)tankGroupMapping[g]=tanks;
  pmCatalogFormGroups.clear();
  for(const g of pmCustomGroups){delete tankGroupMapping[g];delete pmSidebarGroupDepartment[g];delete pmProgressDeptByGroup[g];delete pmProgressGroupLabels[g];}
  for(const d of pmCustomDepts){delete pmSidebarDepartmentNames[d];}
  for(const arr of [PM_TREND_DEPTS,RESULT_NOTE_DEPARTMENTS]){for(let i=arr.length-1;i>=0;i--)if(pmCustomDepts.has(arr[i].id))arr.splice(i,1);}
  document.querySelectorAll('[data-pm-catalog-node]').forEach(e=>e.remove());
  pmCustomForms.clear();pmCustomDepts.clear();pmCustomGroups.clear();
  const entries=[];
  for(const [key,value] of Object.entries(dbData)){
    if(!key.startsWith(PM_CATALOG_PREFIX)||key.startsWith(PM_NAME_PREFIX)||key.startsWith('__pm_catalog_icon_')||key==='__pm_catalog_sidebar_order_v43')continue;
    try{const r=JSON.parse(value);if(r&&typeof r==='object'&&key===PM_CATALOG_PREFIX+r.id)entries.push(r);}catch(e){console.warn('Invalid PM catalogue entry',key);}
  }
  const styles=[];
  const depts=entries.filter(r=>r.kind==='department'&&/^pmd[a-f0-9]{32}$/.test(r.id)&&typeof r.name==='string'&&r.name.trim()).sort((a,b)=>a.name.localeCompare(b.name,'th'));
  const enamel=pmHorizontalMill.departmentFor(depts);
  if(enamel===pmHorizontalMill.defaultDept)depts.push(enamel);
  for(const d of depts){
    pmCustomDepts.add(d.id);pmSidebarDepartmentNames[d.id]=d.name;
    const i=pmCustomDepts.size-1,idx=i%pmCatalogColors.length;
    PM_TREND_DEPTS.push({id:d.id,name:d.name,shape:['circle','square','diamond','triangle'][i%4]});
    RESULT_NOTE_DEPARTMENTS.push({id:d.id,label:d.name,subtitle:pmCatalogDeptTitle(d.id),icon:'fa-industry'});
    styles.push(`.pm-trend-${d.id}{--trend-series:${pmCatalogColors[idx]}}html[data-theme="light"] .pm-trend-${d.id}{--trend-series:${pmCatalogLight[idx]}}`);
    const section=document.createElement('section');section.className='pm-dept-section';section.dataset.pmDept=d.id;section.dataset.pmCatalogNode='1';
    section.innerHTML=`<button type="button" class="pm-dept-toggle" aria-expanded="false" aria-controls="pm-dept-body-${d.id}" onclick="togglePmSidebarDepartment('${d.id}')"><i class="fa-solid fa-industry"></i><span class="pm-dept-label">${esc(d.name)}</span><i class="fa-solid fa-chevron-down pm-dept-chevron"></i></button><div class="pm-dept-body" id="pm-dept-body-${d.id}" hidden></div>`;
    document.getElementById('navPmCatalog').before(section);
    const rn=document.createElement('div');rn.className='result-note-dept-section';rn.dataset.pmCatalogNode='1';
    rn.innerHTML=`<button type="button" class="result-note-dept-link" data-result-dept="${d.id}" onclick="toggleResultNoteDepartment('${d.id}')" aria-expanded="false"><i class="fa-solid fa-industry"></i><span class="result-note-dept-name">${esc(d.name)}</span><i class="fa-solid fa-chevron-down result-note-dept-chevron"></i></button><div id="resultNoteForms-${d.id}" class="result-note-form-submenu" hidden><div id="resultNoteSideList-${d.id}" class="result-note-side-form-list"></div></div>`;
    document.getElementById('resultNoteDeptMenu').append(rn);
  }
  for(const f of entries.filter(r=>r.kind==='form').sort((a,b)=>String(a.code).localeCompare(String(b.code),'th'))){
    if(!/^pmf[a-f0-9]{32}$/.test(f.id)||!Object.hasOwn(pmSidebarDepartmentNames,f.dept)||typeof f.code!=='string'||!Array.isArray(f.sections)||!f.sections.length)continue;
    if(!f.sections.every(s=>s&&typeof s.eq==='string'&&typeof s.desc==='string'&&Array.isArray(s.tasks)&&s.tasks.every(t=>t&&typeof t.n==='string')))continue;
    pmCustomForms.set(f.id,f);
    const g=pmCatalogResolveGroup(f,enamel.id);
    const label=g===pmCatalogGroup(f.dept)?`PM · ${pmSidebarDepartmentNames[f.dept]}`:
      g===pmHorizontalMill.groupId?pmHorizontalMill.groupName:String(f.groupName||'').trim();
    pmCatalogAttachForm(f.id,f.dept,g,label);
  }
  pmCatalogAttachMills(enamel.id);
  // An empty department still appears in the sidebar and department filters.
  for(const g of pmCustomGroups){
    const dept=pmSidebarGroupDepartment[g],group=document.createElement('div'),direct=g===pmCatalogGroup(dept);group.className='pm-side-group'+(direct?' pm-catalog-direct':'');group.dataset.pmSideGroup=g;group.dataset.pmCatalogNode='1';
    const label=esc(pmProgressGroupLabels[g]);
    group.innerHTML=direct?`<div class="pm-side-form-panel"><div class="pm-side-form-list"></div></div>`:`<button type="button" class="sidebar-link tank-nav" data-type="${g}" onclick="togglePmSidebarCategory('${g}')" aria-expanded="false" aria-controls="pm-side-forms-${g}"><i class="fa-solid fa-folder"></i><span class="menu-label">${label}</span><i class="fa-solid fa-chevron-down pm-side-chevron" aria-hidden="true"></i></button><div class="pm-side-form-panel" id="pm-side-forms-${g}" hidden><div class="pm-side-form-list" role="group" aria-label="${label}"></div></div>`;
    document.getElementById('pm-dept-body-'+dept).append(group);
    const sel=document.createElement('select');sel.id=g+'Select';sel.dataset.pmCatalogNode='1';sel.add(new Option('-- เลือกฟอร์ม --',''));for(const id of tankGroupMapping[g])sel.add(new Option(pmCustomForm(id).code,id));document.getElementById('legacy-controls').append(sel);
    if(activeTankType===g&&tankGroupMapping[g].includes(activeTankName))sel.value=activeTankName;
  }
  for(const [g] of pmCatalogBuiltInLists){
    const sel=document.getElementById(g+'Select');if(!sel)continue;
    for(const id of tankGroupMapping[g])if(pmCustomForms.has(id)){const opt=new Option(pmCustomForms.get(id).code,id);opt.dataset.pmCatalogNode='1';sel.add(opt);}
  }
  const movedGroup=pmCatalogGroupForForm(activeTankName);
  if(movedGroup&&(activeTankType!==movedGroup||activeDepartment!==pmSidebarGroupDepartment[movedGroup])){
    activeTankType=movedGroup;activeDepartment=pmSidebarGroupDepartment[movedGroup];
    if(currentPage==='form'){expandedPmSidebarDepartment=activeDepartment;expandedPmSidebarCategory=movedGroup;}
  }
  if(movedGroup){const sel=document.getElementById(movedGroup+'Select');if(sel)sel.value=activeTankName;}
  for(const id of ['progressDeptFilter','historyDeptFilter','nextDueDeptFilter','activityDeptFilter','resultNoteDeptFilter','pmV23Dept']){
    const sel=document.getElementById(id);if(!sel)continue;
    // Options removed earlier may have reset selection; preserve if possible through caller.
    for(const d of depts){const opt=new Option(d.name,d.id);opt.dataset.pmCatalogNode='1';sel.add(opt);}
  }
  const css=document.createElement('style');css.dataset.pmCatalogNode='1';css.textContent=styles.join('\n');document.head.append(css);
  pmNamesAfterCatalog();
  initPmSidebarDropdowns();updateSidebarActive();
}
let pmCatalogSnapshot=null;
function pmCatalogRebuild(){
  const snapshot=JSON.stringify(Object.keys(dbData).filter(k=>k.startsWith(PM_CATALOG_PREFIX)&&!k.startsWith('__pm_catalog_icon_')&&k!=='__pm_catalog_sidebar_order_v43').sort().map(k=>[k,dbData[k]]));
  if(snapshot===pmCatalogSnapshot)return false;
  const ids=['progressDeptFilter','historyDeptFilter','nextDueDeptFilter','activityDeptFilter','resultNoteDeptFilter','pmV23Dept'];
  const old=ids.map(id=>document.getElementById(id)?.value);
  pmCatalogRefresh();ids.forEach((id,i)=>{const s=document.getElementById(id);if(s&&[...s.options].some(o=>o.value===old[i]))s.value=old[i];});
  __activityTankIndex=null;__pmQuickFindIndex=null;
  invalidateProgressCache();invalidateReportCaches();
  pmCatalogSnapshot=snapshot;
  if(typeof pmIconRefreshPicker==='function')pmIconRefreshPicker();
  return true;
}
function openPmCatalog(){
  if(currentRole!=='administrator')return;
  const dlg=document.getElementById('pmCatalogDialog');
  document.getElementById('pmCatalogDeptName').value='';document.getElementById('pmCatalogCode').value='';document.getElementById('pmCatalogDescription').value='';document.getElementById('pmCatalogLocation').value='';
  document.getElementById('pmCatalogDepartmentText').value='';
  const selectedForm=currentPage==='form'&&pmCustomForms.has(activeTankName)?activeTankName:'';
  pmCatalogFillDeptSelect();pmCatalogFillManagement(null,selectedForm);pmManageMessage('');document.getElementById('pmCatalogSections').replaceChildren();pmCatalogAddSection();pmCatalogMessage('');dlg.showModal();if(typeof pmIconRefreshPicker==='function')pmIconRefreshPicker();
}
function pmCatalogFillDeptSelect(selected){const s=document.getElementById('pmCatalogDept');const old=selected||s.value;s.replaceChildren();for(const [id,name] of Object.entries(pmSidebarDepartmentNames))s.add(new Option(name,id));s.value=Object.hasOwn(pmSidebarDepartmentNames,old)?old:activeDepartment;if(!s.value)s.selectedIndex=0;pmCatalogCreateGroupSelection();}
function pmCatalogMessage(msg,error=false){const el=document.getElementById('pmCatalogMessage');el.textContent=msg;el.classList.toggle('error',error);}
function pmCatalogAddSection(){
  const host=document.getElementById('pmCatalogSections');if(host.children.length>=20)return pmCatalogMessage('เพิ่มได้สูงสุด 20 ชุดอุปกรณ์ต่อฟอร์ม',true);
  const section=document.createElement('div');section.className='pm-catalog-section';section.innerHTML=`<div class="pm-catalog-section-head"><strong>ชุดอุปกรณ์ / Equipment</strong><button type="button" class="pm-catalog-secondary" onclick="if(document.getElementById('pmCatalogSections').children.length>1)this.closest('.pm-catalog-section').remove()">ลบชุด</button></div><div class="pm-catalog-fields"><label>Equipment *<input data-field="eq" maxlength="100" placeholder="เช่น IPGI013005"></label><label>Description *<input data-field="desc" maxlength="150" placeholder="Pressure Gauge"></label></div><div class="pm-catalog-task-head"><span>รายการตรวจ PM *</span><span>Standard</span><span>Package</span><span></span></div><div class="pm-catalog-tasks"></div><button type="button" class="pm-catalog-secondary" onclick="pmCatalogAddTask(this.closest('.pm-catalog-section'))">+ เพิ่มรายการตรวจ</button>`;host.append(section);pmCatalogAddTask(section);
}
function pmCatalogAddTask(section){const host=section.querySelector('.pm-catalog-tasks');if(host.children.length>=100)return pmCatalogMessage('เพิ่มได้สูงสุด 100 รายการต่อชุด',true);const row=document.createElement('div');row.className='pm-catalog-task';row.innerHTML=`<input data-field="n" aria-label="รายการตรวจ" maxlength="500" placeholder="รายการตรวจ PM"><input data-field="s" aria-label="Standard" maxlength="500" placeholder="มาตรฐาน"><input data-field="p" aria-label="Package" maxlength="40" placeholder="6M"><button type="button" class="pm-catalog-secondary" aria-label="ลบรายการ" onclick="if(this.parentElement.parentElement.children.length>1)this.parentElement.remove()">×</button>`;host.append(row);}
let pmCatalogSaving=false;
async function pmCatalogInsert(record){
  if(currentRole!=='administrator'||!currentUser)throw new Error('เฉพาะ Administrator');
  const key=PM_CATALOG_PREFIX+record.id,value=JSON.stringify(record),now=new Date().toISOString();
  const {error}=await db.from('pm_data').insert({data_key:key,data_value:value,updated_by:currentUser.id,updated_at:now});
  if(error)throw error;
  dbData[key]=value;dbMeta[key]={by:currentUser.id,at:now};pmCatalogRebuild();
  if(typeof refreshPmHiddenSidebar==='function')refreshPmHiddenSidebar();if(typeof updateResultNoteSidebarCounts==='function')updateResultNoteSidebarCounts();
}
async function pmCatalogRun(action){if(pmCatalogSaving||currentRole!=='administrator')return;pmCatalogSaving=true;const dlg=document.getElementById('pmCatalogDialog');const buttons=[...dlg.querySelectorAll('button')];buttons.forEach(b=>b.disabled=true);try{await action();}catch(e){pmCatalogMessage(e.message||String(e),true);}finally{pmCatalogSaving=false;buttons.forEach(b=>b.disabled=false);}}
function pmCatalogCreateDept(){return pmCatalogRun(async()=>{const input=document.getElementById('pmCatalogDeptName'),name=input.value.trim();if(!name)throw new Error('กรุณากรอกชื่อแผนก');if(pmNameTaken({kind:'dept'},name))throw new Error('มีชื่อแผนกนี้แล้ว');const id=pmCatalogID('pmd');await pmCatalogInsert({kind:'department',id,name});input.value='';pmCatalogFillDeptSelect(id);pmCatalogFillManagement(id);pmCatalogMessage('เพิ่มแผนกเรียบร้อย สามารถสร้างฟอร์มได้เลย');if(currentPage==='progress'){renderProgressGroupOptions();renderPMProgress();}});}
function pmReadDepartmentText(id){
  const text=document.getElementById(id).value.trim().replace(/^Department\s*[:：]\s*/i,'');
  if(text.length>100)throw new Error('ชื่อ Department ต้องไม่เกิน 100 ตัวอักษร');
  return text;
}
function pmCatalogCreateForm(){return pmCatalogRun(async()=>{
  const val=id=>document.getElementById(id).value.trim();
  const dept=val('pmCatalogDept'),code=val('pmCatalogCode'),description=val('pmCatalogDescription'),location=val('pmCatalogLocation');
  const departmentText=pmReadDepartmentText('pmCatalogDepartmentText');
  if(!Object.hasOwn(pmSidebarDepartmentNames,dept)||!code)throw new Error('กรุณาเลือกแผนกและกรอกรหัส / ชื่อฟอร์ม');
  if(Object.entries(tankGroupMapping).some(([g,tanks])=>pmSidebarGroupDepartment[g]===dept&&
    tanks.some(t=>[t,pmCustomForm(t)?.code,pmFormCode(g,t),pmOriginalFormName(g,t)].some(v=>v?.toLowerCase()===code.toLowerCase()))))
    throw new Error('รหัสฟอร์มนี้มีอยู่แล้วในแผนก');
  const group=pmCatalogReadGroup(dept,'pmCatalogGroupSelect','pmCatalogGroupName');
  const sections=[...document.querySelectorAll('#pmCatalogSections .pm-catalog-section')].map(section=>{
    const field=(root,k)=>root.querySelector(`[data-field="${k}"]`).value.trim();
    const eq=field(section,'eq'),desc=field(section,'desc');
    if(!eq||!desc)throw new Error('กรุณากรอก Equipment และ Description ทุกชุด');
    const tasks=[...section.querySelectorAll('.pm-catalog-task')].map((r,i)=>{
      const n=field(r,'n');
      if(!n)throw new Error('กรุณากรอกชื่อรายการตรวจทุกแถว');
      return {i:i+1,n,s:field(r,'s'),p:field(r,'p')};
    });
    return {eq,desc,tasks};
  });
  const id=pmCatalogID('pmf');
  await pmCatalogInsert({kind:'form',id,dept,departmentText,code,description,location,sections,...group});
  document.getElementById('pmCatalogDialog').close();
  pmTemplateEditMode=false;
  openEquipmentForm(dept,pmCatalogGroupForForm(id),id);
});}

// V38 — manage only user-created departments and forms; stable IDs never change.
function pmCatalogFillManagement(preferred,preferredForm){
  const dept=document.getElementById('pmManageDept'),form=document.getElementById('pmManageForm');
  const oldDept=preferred||dept.value,oldForm=preferredForm??form.value;
  dept.replaceChildren(new Option('-- เลือกแผนกที่สร้างเอง --',''));
  for(const id of pmCustomDepts)if(id!==pmHorizontalMill.defaultDept.id)dept.add(new Option(pmSidebarDepartmentNames[id],id));
  dept.value=pmCustomDepts.has(oldDept)?oldDept:'';
  form.replaceChildren(new Option('-- เลือกฟอร์มที่สร้างเอง --',''));
  for(const f of pmCustomForms.values())form.add(new Option(pmNameManageLabel(f),f.id));
  form.value=pmCustomForms.has(oldForm)?oldForm:'';
  pmCatalogManagementSelection();pmCatalogManageFormSelection();
}
function pmCatalogManagementSelection(){const id=document.getElementById('pmManageDept').value;document.getElementById('pmManageDeptName').value=pmCustomDepts.has(id)?pmSidebarDepartmentNames[id]:'';}
function pmCatalogManageFormSelection(){
  const f=pmCustomForms.get(document.getElementById('pmManageForm').value);
  const g=f?pmCatalogGroupForForm(f.id):'';
  const field=document.getElementById('pmManageDepartmentText');
  field.readOnly=!f;
  field.placeholder=f?'เว้นว่างเพื่อแสดงขีด (-)':'เลือกฟอร์มที่สร้างเองก่อน';
  field.value=f?pmFormDepartmentText(f.dept,f.id):'';
  pmManageMessage('');
  pmCatalogFillGroupSelect('pmManageGroupSelect','pmManageGroupName',f?.dept||'',f?(g===pmCatalogGroup(f.dept)?'__ungrouped':g):'',true);
  pmUpdateManagedGroupHint(f,g);
}
function pmUpdateManagedGroupHint(f,g){
  document.getElementById('pmManageFormGroupHint').textContent=f?`แผนก ${pmSidebarDepartmentNames[f.dept]} · กลุ่มปัจจุบัน: ${g===pmCatalogGroup(f.dept)?'ไม่ระบุกลุ่ม':pmProgressGroupLabels[g]}`:'เลือกฟอร์มที่สร้างเองก่อน';
}
function pmCatalogSaveFormSettings(){return pmCatalogManageRun(async()=>{
  const id=document.getElementById('pmManageForm').value,f=pmCustomForms.get(id);
  if(!f)throw new Error('กรุณาเลือกฟอร์มที่สร้างเอง');
  const group=pmCatalogReadGroup(f.dept,'pmManageGroupSelect','pmManageGroupName',true);
  const departmentText=pmReadDepartmentText('pmManageDepartmentText');
  const key=PM_CATALOG_PREFIX+id,old=dbData[key];
  if(!old||JSON.stringify(JSON.parse(old))!==JSON.stringify(f))throw new Error('ข้อมูลฟอร์มเปลี่ยนไป กรุณารีเฟรชก่อนบันทึก');
  const groupChanged=(f.groupId||null)!==group.groupId;
  const textChanged=departmentText!==pmFormDepartmentText(f.dept,id);
  if(!groupChanged&&!textChanged)return pmManageMessage('ยังไม่มีการเปลี่ยนแปลง');
  // Keep legacy records untouched on unrelated edits and save both changes together.
  const updated={...f};
  if(groupChanged)Object.assign(updated,group);
  if(textChanged)updated.departmentText=departmentText;
  const value=JSON.stringify(updated);
  const {data,error}=await db.from('pm_data').update({data_value:value,updated_by:currentUser.id}).eq('data_key',key).eq('data_value',old).select('data_key');
  if(error)throw error;if(!data?.length)throw new Error('ข้อมูลอาจถูกเปลี่ยนโดยผู้ใช้อื่น กรุณารีเฟรช');
  await pmCatalogAfterManage();pmManageMessage('บันทึกการตั้งค่าฟอร์มแล้ว ผลตรวจเดิมยังอยู่');
});}
function pmManageMessage(msg,error=false){const el=document.getElementById('pmManageMessage');el.textContent=msg;el.classList.toggle('error',error);}
async function pmCatalogManageRun(action){
  if(pmCatalogSaving||currentRole!=='administrator'||!currentUser)return;
  pmCatalogSaving=true;const dlg=document.getElementById('pmCatalogDialog');const controls=[...dlg.querySelectorAll('button,input,select')];const prior=controls.map(e=>e.disabled);controls.forEach(e=>e.disabled=true);
  pmManageMessage('');try{await action();}catch(e){pmManageMessage(e.message||String(e),true);}finally{controls.forEach((e,i)=>e.disabled=prior[i]);pmCatalogToggleGroupInput('pmManageGroupSelect','pmManageGroupName');pmCatalogToggleGroupInput('pmCatalogGroupSelect','pmCatalogGroupName');pmCatalogSaving=false;}
}
function pmCatalogRefreshPage(){
  if(currentPage==='form'){updateEquipmentSelect();updateSidebarActive();renderForm();}
  else if(currentPage==='progress')showPMProgress();
  else if(currentPage==='history')showPMHistory();
  else if(currentPage==='nextdue'){renderNextDueGroupOptions();renderBulkNextDueGroupOptions();renderPMNextDue();}
  else if(currentPage==='activity')showPMActivityLog();
  else if(currentPage==='resultNotes')renderResultNotes();
  else if(currentPage.startsWith('v23-'))renderPmV23Page();
}
async function pmCatalogAfterManage(){
  await loadDbData();
  if((activeTankName.startsWith('pmf')&&!pmCustomForms.has(activeTankName))||!Object.hasOwn(pmSidebarDepartmentNames,activeDepartment)){
    activeTankName='';activeTankType='';pmTemplateEditMode=false;
    if(!Object.hasOwn(pmSidebarDepartmentNames,activeDepartment))activeDepartment='em2';
    if(!Object.hasOwn(pmSidebarDepartmentNames,expandedPmSidebarDepartment))expandedPmSidebarDepartment=activeDepartment;
    expandedPmSidebarCategory=null;updateEquipmentSelect();
  }
  pmCatalogFillDeptSelect();pmCatalogFillManagement();pmCatalogRefreshPage();
}
function pmCatalogRenameDept(){return pmCatalogManageRun(async()=>{
  const id=document.getElementById('pmManageDept').value;
  if(!pmCustomDepts.has(id))throw new Error('เลือกแผนกที่สร้างเอง');
  await pmPersistDisplayName(pmNameTarget('dept',id),document.getElementById('pmManageDeptName').value);
  pmCatalogManagementSelection();pmManageMessage('บันทึกชื่อแผนกที่แสดงแล้ว');
});}
function pmCatalogDeleteDept(){return pmCatalogManageRun(async()=>{
  const id=document.getElementById('pmManageDept').value;
  if(!pmCustomDepts.has(id))throw new Error('กรุณาเลือกแผนกที่สร้างเอง');
  if([...pmCustomForms.values()].some(f=>f.dept===id))throw new Error('กรุณาลบฟอร์มในแผนกนี้ก่อน เพื่อป้องกันการลบผลตรวจโดยไม่ตั้งใจ');
  if(!confirm(`ลบแผนก "${pmSidebarDepartmentNames[id]}" ถาวรใช่หรือไม่?`))return;
  const {error}=await db.rpc('pm_v38_delete_catalog',{p_id:id});if(error)throw error;
  await pmCatalogAfterManage();pmManageMessage('ลบแผนกเรียบร้อย');
});}
function pmCatalogDeleteForm(){return pmCatalogManageRun(async()=>{
  const id=document.getElementById('pmManageForm').value,f=pmCustomForms.get(id);
  if(!f)throw new Error('กรุณาเลือกฟอร์มที่สร้างเอง');
  if(!confirm(`ลบฟอร์ม "${f.code}" ในแผนก ${pmSidebarDepartmentNames[f.dept]} ถาวร?\n\nผล OK/NO, Result Note, วันที่ PM และรายการตรวจทั้งหมดของฟอร์มนี้จะถูกลบ ไม่สามารถกู้คืนได้`))return;
  const {error}=await db.rpc('pm_v38_delete_catalog',{p_id:id});if(error)throw error;
  await pmCatalogAfterManage();pmManageMessage('ลบฟอร์มเรียบร้อย และอัปเดต PM Progress แล้ว');
});}
