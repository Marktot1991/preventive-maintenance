/* V43: shared Sidebar layout, independent of form/group membership and PM results. */
const PM_SIDEBAR_ORDER_KEY='__pm_catalog_sidebar_order_v43';
const PM_SIDEBAR_HOLD_MS=3000;
let pmOrderDefaults=null,pmOrderDraft=null,pmOrderSelection=null,pmOrderHold=null,pmOrderDrag=null,pmOrderSuppress=null,pmOrderSaving=false,pmOrderOwner=null;
const pmOrderNav=()=>document.querySelector('#sidebar .sidebar-menu');
const pmOrderAllowed=()=>currentRole==='administrator'&&!!currentUser;
const pmOrderToolbar=()=>document.getElementById('pmSidebarOrderToolbar');
function pmOrderClean(raw){
  const out=Object.create(null);
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return out;
  for(const [scope,ids] of Object.entries(raw)){
    if(!/^(?:top|dept:[a-zA-Z0-9_-]+|group:[a-zA-Z0-9_-]+)$/.test(scope)||!Array.isArray(ids))continue;
    out[scope]=[...new Set(ids.filter(id=>typeof id==='string'&&id.length<=200))];
  }
  return out;
}
function pmOrderRead(){try{return pmOrderClean(JSON.parse(dbData[PM_SIDEBAR_ORDER_KEY]||'{}'));}catch{return pmOrderClean(null);}}
function pmOrderMerge(preferred,defaults){const allowed=new Set(defaults);const ordered=[...new Set((preferred||[]).filter(id=>allowed.has(id)))];const seen=new Set(ordered);return ordered.concat(defaults.filter(id=>!seen.has(id)));}
function pmOrderMove(ids,source,target,after=false){if(source===target||!ids.includes(source)||!ids.includes(target))return ids.slice();const result=ids.filter(id=>id!==source);result.splice(result.indexOf(target)+(after?1:0),0,source);return result;}
function pmOrderTopEntry(el){
  if(el.matches('.pm-dept-section'))return {id:'dept:'+el.dataset.pmDept,node:el,button:el.querySelector('.pm-dept-toggle'),nodes:[el]};
  if(!el.matches('button.sidebar-link'))return null;
  const id=el.id||el.dataset.pmOrderNav;if(!id)return null;
  const panelId=({navPMResultNote:'resultNoteDeptMenu',navPMHidden:'pmHiddenSidebarPanel'})[id];
  const panel=panelId?document.getElementById(panelId):null;
  return {id:'nav:'+id,node:el,button:el,nodes:panel?[el,panel]:[el]};
}
function pmOrderScopes(){
  const nav=pmOrderNav(),scopes=new Map();if(!nav)return scopes;
  const top=[...nav.children].map(pmOrderTopEntry).filter(Boolean);
  scopes.set('top',{parent:nav,entries:top});
  for(const section of nav.querySelectorAll('.pm-dept-section')){
    const dept=section.dataset.pmDept,body=section.querySelector('.pm-dept-body');if(!body)continue;
    const groups=[...body.children].filter(el=>el.matches('.pm-side-group'));
    scopes.set('dept:'+dept,{parent:body,entries:groups.map(el=>({id:el.dataset.pmSideGroup,node:el,button:el.querySelector('.tank-nav'),nodes:[el]}))});
    for(const group of groups){
      const list=group.querySelector('.pm-side-form-list');if(!list)continue;
      scopes.set('group:'+group.dataset.pmSideGroup,{parent:list,entries:[...list.children].filter(el=>el.matches('.pm-side-form-option')).map(el=>({id:el.dataset.tank,node:el,button:el,nodes:[el]}))});
    }
  }
  return scopes;
}
function pmOrderCanonical(scope,entries){
  const ids=entries.map(e=>e.id),available=new Set(ids);
  if(scope.startsWith('group:'))return pmOrderMerge([], (tankGroupMapping[scope.slice(6)]||[]).filter(id=>available.has(id)).concat(ids.filter(id=>!(tankGroupMapping[scope.slice(6)]||[]).includes(id))));
  const base=pmOrderDefaults?.get(scope)||[];
  if(scope==='top'){
    const rest=ids.filter(id=>!base.includes(id));
    const addedDepts=rest.filter(id=>id.startsWith('dept:')).sort((a,b)=>String(pmSidebarDepartmentNames[a.slice(5)]||a).localeCompare(String(pmSidebarDepartmentNames[b.slice(5)]||b),'th'));
    const initial=base.filter(id=>available.has(id));let pos=initial.indexOf('nav:navPmCatalog');if(pos<0)pos=initial.length;initial.splice(pos,0,...addedDepts);
    return initial.concat(rest.filter(id=>!id.startsWith('dept:')));
  }
  // The built-in group order is captured once, before any saved layout is applied.
  return pmOrderMerge(base,ids);
}
function pmOrderApply(order=pmOrderDraft||pmOrderRead()){
  const scopes=pmOrderScopes();if(!scopes.size)return;
  if(!pmOrderDefaults)pmOrderDefaults=new Map([...scopes].map(([s,v])=>[s,v.entries.map(e=>e.id)]));
  for(const [scope,{parent,entries}] of scopes){
    const wanted=pmOrderMerge(order[scope],pmOrderCanonical(scope,entries));
    const byId=new Map(entries.map(e=>[e.id,e]));
    const nodes=wanted.flatMap(id=>byId.get(id).nodes);
    if(scope==='top'){
      const divider=[...parent.children].find(e=>e.matches('.sidebar-divider'));
      if(divider){const anchor=byId.get('nav:navPmCatalog')?.node;const i=nodes.indexOf(anchor);nodes.splice(i<0?nodes.length:i,0,divider);}
    }
    const managed=new Set(nodes),actual=[...parent.children].filter(el=>managed.has(el));
    if(nodes.some((el,i)=>actual[i]!==el)){
      // Moving existing elements preserves listeners, expanded state and PM data.
      for(const node of nodes)parent.append(node);
    }
  }
  if(pmOrderDraft)pmOrderDecorate();
}
function pmOrderAfterRefresh(){
  if(pmOrderDraft&&(!pmOrderAllowed()||pmOrderOwner!==currentUser.id))pmOrderExit();
  pmOrderApply();
}
function pmOrderEntry(button){
  if(!button)return null;
  if(button.matches('.pm-dept-toggle'))return {scope:'top',id:'dept:'+button.closest('.pm-dept-section').dataset.pmDept,button};
  if(button.matches('.tank-nav')){const group=button.closest('.pm-side-group');return {scope:'dept:'+group.closest('.pm-dept-section').dataset.pmDept,id:group.dataset.pmSideGroup,button};}
  if(button.matches('.pm-side-form-option'))return {scope:'group:'+button.closest('.pm-side-group').dataset.pmSideGroup,id:button.dataset.tank,button};
  if(button.parentElement===pmOrderNav()){const e=pmOrderTopEntry(button);if(e)return {scope:'top',id:e.id,button};}
  return null;
}
function pmOrderButton(target){return target instanceof Element?target.closest('#sidebar .sidebar-menu button'):null;}
function pmOrderStatus(text,error=false){const el=document.getElementById('pmSidebarOrderStatus');if(el){el.textContent=text;el.classList.toggle('error',error);}}
function pmOrderDecorate(){
  if(!pmOrderDraft)return;
  for(const [scope,{entries}] of pmOrderScopes())for(const entry of entries){
    const button=entry.button;if(!button)continue;
    let handle=button.querySelector('.pm-order-grip');
    if(!handle){handle=document.createElement('span');handle.className='pm-order-grip';handle.title='ลากเพื่อจัดเรียง';handle.setAttribute('aria-hidden','true');handle.textContent='⠿';button.append(handle);}
    button.classList.toggle('pm-order-selected',pmOrderSelection?.scope===scope&&pmOrderSelection.id===entry.id);
  }
}
function pmOrderSelect(entry){
  pmOrderSelection=entry?{scope:entry.scope,id:entry.id}:null;pmOrderDecorate();
  pmOrderStatus(entry?'ลากที่ ⠿ หรือใช้ปุ่มขึ้น/ลง':'เลือกหัวข้อที่ต้องการจัดเรียง');
  const toolbar=pmOrderToolbar();if(toolbar)for(const b of toolbar.querySelectorAll('[data-pm-order-step]'))b.disabled=!entry||pmOrderSaving;
}
function pmOrderEnter(entry){
  if(!pmOrderAllowed()||pmOrderSaving)return;
  if(!pmOrderDraft){pmOrderDraft=pmOrderRead();pmOrderOwner=currentUser.id;ensurePmSidebarUncollapsed();document.body.classList.add('pm-order-mode');pmOrderToolbar().hidden=false;}
  pmOrderSelect(entry);
}
function pmOrderExit(){
  pmOrderCancelHold();pmOrderEndDrag(false);pmOrderDraft=null;pmOrderSelection=null;pmOrderOwner=null;
  document.body.classList.remove('pm-order-mode');const toolbar=pmOrderToolbar();if(toolbar)toolbar.hidden=true;
  document.querySelectorAll('#sidebar .pm-order-grip').forEach(el=>el.remove());
  document.querySelectorAll('#sidebar .pm-order-selected').forEach(el=>el.classList.remove('pm-order-selected'));
  pmOrderApply(pmOrderRead());
}
function pmOrderChange(source,target,after){
  if(!pmOrderDraft||!pmOrderAllowed()||pmOrderSaving||source.scope!==target.scope)return;
  const entries=pmOrderScopes().get(source.scope)?.entries;if(!entries)return;
  const ids=entries.map(e=>e.id),next=pmOrderMove(ids,source.id,target.id,after);
  if(next.some((id,i)=>id!==ids[i])){pmOrderDraft[source.scope]=next;pmOrderSelection={scope:source.scope,id:source.id};pmOrderApply();pmOrderStatus('ยังไม่ได้บันทึก · กดบันทึกเมื่อจัดเรียงเสร็จ');}
}
function pmOrderStep(direction){
  if(!pmOrderSelection||!pmOrderDraft||pmOrderSaving)return;
  const source=pmOrderSelection,entries=pmOrderScopes().get(source.scope)?.entries||[],i=entries.findIndex(e=>e.id===source.id);
  if(i<0||!entries[i+direction])return;
  pmOrderChange(source,{scope:source.scope,id:entries[i+direction].id},direction>0);
  entries[i].button?.scrollIntoView({block:'nearest'});
}
function pmOrderReset(){if(!pmOrderAllowed()||!pmOrderDraft||pmOrderSaving)return;pmOrderDraft=pmOrderClean(null);pmOrderApply();pmOrderStatus('คืนลำดับเดิมแล้ว · กดบันทึกเพื่อยืนยัน');}
async function pmOrderPersist(order){
  if(!pmOrderAllowed())throw new Error('เฉพาะ Administrator');
  const value=JSON.stringify(pmOrderClean(order)),user=currentUser.id,now=new Date().toISOString();
  const {error}=await db.from('pm_data').upsert({data_key:PM_SIDEBAR_ORDER_KEY,data_value:value,updated_by:user,updated_at:now},{onConflict:'data_key'});
  if(error)throw error;
  if(currentUser?.id===user){dbData[PM_SIDEBAR_ORDER_KEY]=value;dbMeta[PM_SIDEBAR_ORDER_KEY]={by:user,at:now};}
}
async function pmOrderSave(){
  if(!pmOrderAllowed()||!pmOrderDraft||pmOrderSaving||pmOrderOwner!==currentUser.id)return;
  pmOrderEndDrag(false);pmOrderSaving=true;const toolbar=pmOrderToolbar(),controls=[...toolbar.querySelectorAll('button')];controls.forEach(b=>b.disabled=true);pmOrderStatus('กำลังบันทึก…');
  try{await pmOrderPersist(pmOrderDraft);pmOrderExit();}
  catch(e){pmOrderStatus('บันทึกไม่สำเร็จ: '+(e.message||String(e)),true);}
  finally{pmOrderSaving=false;controls.forEach(b=>b.disabled=false);}
}
function pmOrderCancelHold(){if(pmOrderHold){clearTimeout(pmOrderHold.timer);pmOrderHold.button.classList.remove('pm-order-holding');pmOrderHold=null;}}
function pmOrderStartHold(e,entry){
  pmOrderCancelHold();const button=entry.button;
  const hold={id:e.pointerId,x:e.clientX,y:e.clientY,button,timer:null};pmOrderHold=hold;button.classList.add('pm-order-holding');
  hold.timer=setTimeout(()=>{
    if(pmOrderHold!==hold||!button.isConnected||!pmOrderAllowed())return;
    pmOrderSuppress={button,until:Infinity,pointerId:e.pointerId};pmOrderCancelHold();pmOrderEnter(entry);
  },PM_SIDEBAR_HOLD_MS);
}
function pmOrderStartDrag(e,entry,handle){
  if(pmOrderSaving)return;e.preventDefault();e.stopPropagation();pmOrderSelect(entry);
  pmOrderDrag={source:entry,id:e.pointerId,handle,target:null,after:false,x:e.clientX,y:e.clientY,raf:0};
  entry.button.classList.add('pm-order-dragging');try{handle.setPointerCapture(e.pointerId);}catch{}
  pmOrderDrag.raf=requestAnimationFrame(pmOrderDragTick);
}
function pmOrderDropTarget(){
  const d=pmOrderDrag;if(!d)return;
  const target=pmOrderEntry(pmOrderButton(document.elementFromPoint(d.x,d.y)));
  const valid=target&&target.scope===d.source.scope&&target.id!==d.source.id?target:null;
  const after=valid?d.y>valid.button.getBoundingClientRect().top+valid.button.getBoundingClientRect().height/2:false;
  if(d.target?.button===valid?.button&&d.after===after)return;
  if(d.target)d.target.button.classList.remove('pm-order-before','pm-order-after');
  d.target=valid;d.after=after;if(valid)valid.button.classList.add(after?'pm-order-after':'pm-order-before');
}
function pmOrderDragTick(){
  const d=pmOrderDrag;if(!d)return;
  const sidebar=document.querySelector('#sidebar .sidebar-scroll');
  const list=d.source.button.closest('.pm-side-form-list');
  const scrollables=[list,sidebar].filter(Boolean);
  for(const el of scrollables){
    const r=el.getBoundingClientRect();if(d.x<r.left||d.x>r.right||d.y<r.top-14||d.y>r.bottom+14)continue;
    const speed=d.y<r.top+30?-7:d.y>r.bottom-30?7:0;
    if(speed){const old=el.scrollTop;el.scrollTop+=speed;if(old!==el.scrollTop)break;}
  }
  pmOrderDropTarget();d.raf=requestAnimationFrame(pmOrderDragTick);
}
function pmOrderEndDrag(commit){
  const d=pmOrderDrag;if(!d)return;pmOrderDrag=null;cancelAnimationFrame(d.raf);
  d.source.button.classList.remove('pm-order-dragging');d.target?.button.classList.remove('pm-order-before','pm-order-after');
  try{if(d.handle.hasPointerCapture(d.id))d.handle.releasePointerCapture(d.id);}catch{}
  if(commit&&d.target)pmOrderChange(d.source,d.target,d.after);
}
function pmOrderPointerDown(e){
  if(!e.isPrimary||e.button!==0)return;
  pmOrderSuppress=null;
  if(!pmOrderAllowed())return;
  const entry=pmOrderEntry(pmOrderButton(e.target));if(!entry||entry.button.disabled)return;
  if(pmOrderDraft){const grip=e.target.closest('.pm-order-grip');if(grip)pmOrderStartDrag(e,entry,grip);return;}
  pmOrderStartHold(e,entry);
}
function pmOrderPointerMove(e){
  if(pmOrderHold?.id===e.pointerId&&Math.hypot(e.clientX-pmOrderHold.x,e.clientY-pmOrderHold.y)>9)pmOrderCancelHold();
  if(pmOrderDrag?.id===e.pointerId){pmOrderDrag.x=e.clientX;pmOrderDrag.y=e.clientY;}
}
function pmOrderPointerEnd(e){
  if(pmOrderHold?.id===e.pointerId)pmOrderCancelHold();
  if(pmOrderSuppress?.pointerId===e.pointerId&&pmOrderSuppress.until===Infinity)pmOrderSuppress.until=Date.now()+700;
  if(pmOrderDrag?.id===e.pointerId){if(e.type==='pointerup'){pmOrderDrag.x=e.clientX;pmOrderDrag.y=e.clientY;pmOrderDropTarget();pmOrderSuppress={button:pmOrderDrag.source.button,until:Date.now()+700,pointerId:e.pointerId};}pmOrderEndDrag(e.type==='pointerup');}
}
function pmOrderClick(e){
  // A long press can shift the layout under the pointer when the toolbar opens.
  // Swallow the corresponding release-click even if it lands on another control.
  if(pmOrderSuppress&&Date.now()<=pmOrderSuppress.until&&e.detail>0){
    pmOrderSuppress=null;e.preventDefault();e.stopImmediatePropagation();return;
  }
  const button=pmOrderButton(e.target);if(!button||!pmOrderDraft)return;
  if(!pmOrderAllowed()){pmOrderExit();return;}
  const entry=pmOrderEntry(button);
  const expand=entry&&button.matches('.pm-dept-toggle,.tank-nav')&&!e.target.closest('.pm-order-grip');
  if(entry&&!pmOrderSaving)pmOrderSelect(entry);
  // Only expand hierarchy in edit mode. Never open a form, clear data or invoke page actions.
  if(!expand||pmOrderSaving){e.preventDefault();e.stopImmediatePropagation();}
}
function pmOrderInstall(){
  document.addEventListener('pointerdown',pmOrderPointerDown,true);document.addEventListener('pointermove',pmOrderPointerMove,true);
  document.addEventListener('pointerup',pmOrderPointerEnd,true);document.addEventListener('pointercancel',pmOrderPointerEnd,true);
  document.addEventListener('click',pmOrderClick,true);
  document.addEventListener('contextmenu',e=>{if(pmOrderAllowed()&&pmOrderEntry(pmOrderButton(e.target))&&(pmOrderHold||pmOrderDraft)){e.preventDefault();}},true);
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&pmOrderDraft&&!pmOrderSaving){e.preventDefault();pmOrderExit();}});
  window.addEventListener('blur',()=>{pmOrderCancelHold();pmOrderEndDrag(false);if(pmOrderSuppress)pmOrderSuppress.until=Date.now()+700;});
  document.addEventListener('visibilitychange',()=>{if(document.hidden){pmOrderCancelHold();pmOrderEndDrag(false);}});
}
if(typeof document.addEventListener==='function')document.addEventListener('DOMContentLoaded',pmOrderInstall);
