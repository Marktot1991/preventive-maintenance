/* V42: administrator-controlled sidebar icons. Data keys are protected by the V38 catalogue trigger. */
const PM_ICON_PREFIX='__pm_catalog_icon_';
// Store solid icons as bare names for V41 compatibility; other free families as full classes.
// Only an icon family and one icon token are accepted (never HTML or utility classes).
function pmIconNormalize(raw){
  if(typeof raw!=='string'||raw.length>120)return null;
  const value=raw.trim().toLowerCase();
  if(!value||value==='default')return 'default';
  const match=value.match(/^(?:(fa-solid|fas|fa-regular|far|fa-brands|fab)\s+)?(?:fa-)?([a-z0-9]+(?:-[a-z0-9]+)*)$/);
  if(!match)return null;
  const name=match[2];
  if(!/^[a-z]/.test(name)||name.length>80||/^(?:constructor|prototype|default|solid|regular|brands|spin(?:-pulse|-reverse)?|pulse|beat(?:-fade)?|bounce|fade|flip(?:-horizontal|-vertical|-both)?|shake|fw|border|inverse|li|ul|stack(?:-1x|-2x)?|rotate-(?:90|180|270|by)|pull-(?:left|right)|xs|sm|lg|xl|[a-z]xs)$/.test(name))return null;
  const family=({far:'fa-regular','fa-regular':'fa-regular',fab:'fa-brands','fa-brands':'fa-brands'})[match[1]]||'fa-solid';
  return family==='fa-solid'?name:family+' fa-'+name;
}
function pmIconValid(icon){return typeof icon==='string'&&pmIconNormalize(icon)===icon;}
function pmIconClass(icon){return icon==='default'?'':icon.includes(' ')?icon:'fa-solid fa-'+icon;}
function pmIconKey(kind,id,group=''){
  // Custom form IDs are globally unique, so moving a form retains its icon.
  return PM_ICON_PREFIX+kind+'_'+(kind==='form'&&!/^pmf[a-f0-9]{32}$/.test(id)?encodeURIComponent(group)+'_':'')+encodeURIComponent(id);
}
function pmIconRead(key){if(!Object.hasOwn(dbData,key))return 'default';try{const v=JSON.parse(dbData[key]);return pmIconValid(v)?v:'default';}catch{return 'default';}}
function pmIconSetHeading(el,icon){
  if(!el)return;
  if(!Object.hasOwn(el.dataset,'pmOriginalIcon'))el.dataset.pmOriginalIcon=el.className;
  const next=icon==='default'?el.dataset.pmOriginalIcon:pmIconClass(icon);
  if(el.className!==next)el.className=next;
}
function pmIconApplySidebar(){
  document.querySelectorAll('#sidebar .pm-dept-section').forEach(section=>{
    pmIconSetHeading(section.querySelector('.pm-dept-toggle i:first-child'),pmIconRead(pmIconKey('dept',section.dataset.pmDept)));
  });
  document.querySelectorAll('#sidebar .pm-side-group').forEach(group=>{
    const g=group.dataset.pmSideGroup;
    pmIconSetHeading(group.querySelector('.tank-nav i:first-child'),pmIconRead(pmIconKey('group',g)));
    group.querySelectorAll('.pm-side-form-option').forEach(button=>{
      const code=button.querySelector('.pm-side-form-code');if(!code)return;
      const icon=pmIconRead(pmIconKey('form',button.dataset.tank,g));
      let mark=code.querySelector('.pm-v41-form-icon');
      if(icon==='default'){if(mark)mark.remove();return;}
      if(!mark){mark=document.createElement('i');mark.setAttribute('aria-hidden','true');code.prepend(mark);}
      mark.className='pm-v41-form-icon '+pmIconClass(icon);
    });
  });
}
let pmIconSelected='default';
const pmIconEl=id=>document.getElementById(id);
function pmIconOptions(select,items,preferred){
  select.replaceChildren();for(const [id,name] of items)select.add(new Option(name,id));
  if(items.some(([id])=>id===preferred))select.value=preferred;
  else if(items.length)select.value=items[0][0];
}
function pmIconRefreshPicker(){
  if(currentRole!=='administrator'||!pmIconEl('pmIconPanel')?.open)return;
  const dept=pmIconEl('pmIconDept');pmIconOptions(dept,Object.entries(pmSidebarDepartmentNames),dept.value||activeDepartment);
  pmIconFillGroups();
}
function pmIconFillGroups(){
  const kind=pmIconEl('pmIconKind').value,dept=pmIconEl('pmIconDept').value,sel=pmIconEl('pmIconGroup');
  const groups=Object.entries(pmSidebarGroupDepartment).filter(([g,d])=>d===dept&&(kind==='form'||g!==pmCatalogGroup(dept))).map(([g])=>[g,g===pmCatalogGroup(dept)?'ไม่ระบุกลุ่ม':pmProgressGroupLabels[g]||g]);
  pmIconOptions(sel,groups,sel.value);pmIconEl('pmIconGroupLabel').hidden=kind==='dept';pmIconEl('pmIconFormLabel').hidden=kind!=='form';
  pmIconFillForms();
}
function pmIconFillForms(){
  const g=pmIconEl('pmIconGroup').value,sel=pmIconEl('pmIconForm');
  pmIconOptions(sel,(tankGroupMapping[g]||[]).map(t=>[t,pmCustomForm(t)?.code||t]),sel.value);
  pmIconLoadSelection();
}
function pmIconTarget(){
  const kind=pmIconEl('pmIconKind').value,d=pmIconEl('pmIconDept').value,g=pmIconEl('pmIconGroup').value,t=pmIconEl('pmIconForm').value;
  if(!Object.hasOwn(pmSidebarDepartmentNames,d))return null;
  if(kind==='dept')return {key:pmIconKey(kind,d),label:pmSidebarDepartmentNames[d]};
  if(!Object.hasOwn(pmSidebarGroupDepartment,g)||pmSidebarGroupDepartment[g]!==d)return null;
  if(kind==='group'&&g!==pmCatalogGroup(d))return {key:pmIconKey(kind,g),label:pmProgressGroupLabels[g]||g};
  if(kind==='form'&&tankGroupMapping[g]?.includes(t))return {key:pmIconKey(kind,t,g),label:pmCustomForm(t)?.code||t};
  return null;
}
function pmIconMessage(message,error=false){const el=pmIconEl('pmIconStatus');el.textContent=message;el.classList.toggle('error',error);}
function pmIconLoadSelection(){
  const target=pmIconTarget();pmIconSelected=target?pmIconRead(target.key):'default';
  const input=pmIconEl('pmIconInput');input.value=pmIconClass(pmIconSelected);input.disabled=!target;
  pmIconUpdatePreview();pmIconMessage(target?'พิมพ์ชื่อหรือ class ของไอคอน แล้วกดบันทึก':'ไม่มีรายการให้เลือก');
}
function pmIconInputChanged(){
  if(currentRole!=='administrator'||pmCatalogSaving)return;
  pmIconSelected=pmIconNormalize(pmIconEl('pmIconInput').value);
  pmIconUpdatePreview();pmIconMessage('');
}
function pmIconHasGlyph(el){
  if(typeof getComputedStyle!=='function')return null;
  const content=getComputedStyle(el,'::before').content;
  return Boolean(content&&content!=='none'&&content!=='normal'&&content!=='""'&&content!=="''");
}
function pmIconUpdatePreview(){
  const target=pmIconTarget(),mark=pmIconEl('pmIconPreviewMark'),hint=pmIconEl('pmIconInputHint');
  const valid=pmIconSelected!==null&&pmIconValid(pmIconSelected);
  mark.className=valid&&pmIconSelected!=='default'?pmIconClass(pmIconSelected):'fa-solid fa-rotate-left';
  let unknown=false;
  if(valid&&pmIconSelected!=='default'&&pmIconHasGlyph(pmIconEl('pmIconFontProbe'))===true){unknown=pmIconHasGlyph(mark)===false;}
  hint.textContent=!valid?'รูปแบบไม่ถูกต้อง: ใช้ชื่อไอคอน หรือ class Font Awesome เพียงหนึ่งไอคอน':unknown?'ไม่พบไอคอนนี้ใน Font Awesome ที่โหลดอยู่':pmIconSelected==='default'?'เว้นว่างเพื่อใช้ไอคอนเดิม':'ตรวจสอบรูปตัวอย่างก่อนบันทึก (บางไอคอนต้องใช้ Pro)';
  hint.classList.toggle('error',!valid||unknown);
  pmIconEl('pmIconPreviewText').textContent=target?target.label+' · '+(valid?(pmIconSelected==='default'?'ค่าเดิม':pmIconClass(pmIconSelected)):'รูปแบบไม่ถูกต้อง'):'ไม่มีรายการ';
  pmIconEl('pmIconSave').disabled=!target||!valid||unknown||pmCatalogSaving;
  pmIconEl('pmIconReset').disabled=!target||pmCatalogSaving;
}
async function pmIconPersist(key,icon){
  if(currentRole!=='administrator'||!currentUser)throw new Error('เฉพาะ Administrator');
  if(!key.startsWith(PM_ICON_PREFIX)||!pmIconValid(icon))throw new Error('ไอคอนไม่ถูกต้อง');
  const value=JSON.stringify(icon),now=new Date().toISOString(),user=currentUser.id;
  const {error}=await db.from('pm_data').upsert({data_key:key,data_value:value,updated_by:user,updated_at:now},{onConflict:'data_key'});
  if(error)throw error;
  dbData[key]=value;dbMeta[key]={by:user,at:now};
}
async function pmIconSave(reset=false){
  if(pmCatalogSaving||currentRole!=='administrator'||!currentUser)return;
  const target=pmIconTarget();if(!target)return;
  if(!reset){pmIconInputChanged();if(pmIconEl('pmIconSave').disabled)return;}
  const icon=reset?'default':pmIconSelected;
  pmCatalogSaving=true;
  const controls=[...pmIconEl('pmCatalogDialog').querySelectorAll('button,input,select')],prior=controls.map(e=>e.disabled);controls.forEach(e=>e.disabled=true);
  pmIconMessage('กำลังบันทึก…');
  try{await pmIconPersist(target.key,icon);pmIconApplySidebar();pmIconSelected=icon;pmIconEl('pmIconInput').value=pmIconClass(icon);pmIconMessage('บันทึกไอคอนเรียบร้อย');}
  catch(e){pmIconMessage('บันทึกไม่สำเร็จ: '+(e.message||String(e)),true);}
  finally{controls.forEach((e,i)=>e.disabled=prior[i]);pmCatalogSaving=false;pmIconUpdatePreview();}
}
