function invalidateReportCaches(){
  if(typeof invalidateEquipmentRecordsCache === "function") invalidateEquipmentRecordsCache();
  if(typeof invalidateActivityCache === "function") invalidateActivityCache();
  if(typeof invalidateResultNotesCache === "function") invalidateResultNotesCache();
  if(typeof invalidatePmV23Caches === "function") invalidatePmV23Caches();
}

const PM_OFFLINE_QUEUE_KEY="pm_offline_queue_v46";
let __pmOfflineFlushing=false;
let __pmRealtimeChannel=null;
let __pmRealtimeRefreshTimer=null;
const __pmRecentSelfWrites=new Map();

function readPmOfflineQueue(){
  try{
    const parsed=JSON.parse(localStorage.getItem(PM_OFFLINE_QUEUE_KEY)||"[]");
    return Array.isArray(parsed)?parsed:[];
  }catch{return [];}
}
function writePmOfflineQueue(items){
  try{
    if(!items.length) localStorage.removeItem(PM_OFFLINE_QUEUE_KEY);
    else localStorage.setItem(PM_OFFLINE_QUEUE_KEY,JSON.stringify(items));
  }catch(e){console.warn("offline queue storage:",e);}
  if(typeof window.v46UpdateOfflineBadge==="function")window.v46UpdateOfflineBadge(items.length);
}
function enqueuePmOfflineRows(rows){
  const map=new Map();
  readPmOfflineQueue().forEach(r=>{if(r&&r.key)map.set(r.key,r);});
  const nowIso=new Date().toISOString();
  rows.forEach(r=>{map.set(r.key,{key:r.key,value:String(r.value??""),at:nowIso});});
  const list=[...map.values()];
  writePmOfflineQueue(list);
  return list.length;
}
function isNetworkSaveError(err){
  if(navigator.onLine===false)return true;
  const msg=String(err?.message||err||"");
  return /failed to fetch|networkerror|load failed|network request failed|fetch failed|timeout|err_internet|err_network/i.test(msg);
}
function markRecentSelfWrite(keys){
  const now=Date.now();
  keys.forEach(k=>__pmRecentSelfWrites.set(k,now));
  if(__pmRecentSelfWrites.size>400){
    for(const [k,ts] of __pmRecentSelfWrites){if(now-ts>15000)__pmRecentSelfWrites.delete(k);}
  }
}

async function flushPmOfflineQueue(silent=false){
  if(__pmOfflineFlushing || navigator.onLine===false || !currentUser || currentRole==="view")return 0;
  const items=readPmOfflineQueue();
  if(!items.length){
    if(typeof window.v46UpdateOfflineBadge==="function")window.v46UpdateOfflineBadge(0);
    return 0;
  }
  __pmOfflineFlushing=true;
  setLoading(true);
  try{
    const allowed=items.filter(r=>!(currentRole!=="administrator" && isPmTemplateConfigKey(r.key)));
    if(!allowed.length){writePmOfflineQueue([]);return 0;}
    const nowIso=new Date().toISOString();
    const payload=allowed.map(r=>({data_key:r.key,data_value:String(r.value??""),updated_by:currentUser.id,updated_at:nowIso}));
    markRecentSelfWrite(allowed.map(r=>r.key));
    for(let i=0;i<payload.length;i+=80){
      const {error}=await db.from("pm_data").upsert(payload.slice(i,i+80),{onConflict:"data_key"});
      if(error)throw error;
    }
    writePmOfflineQueue([]);
    if(!silent && typeof showPmToast==="function"){
      showPmToast(`ซิงค์ข้อมูลออฟไลน์ขึ้นระบบแล้ว ${allowed.length} รายการ`,"success",3600);
    }
    scheduleCurrentPageRefresh();
    return allowed.length;
  }catch(e){
    if(!silent && typeof showPmToast==="function"){
      showPmToast("ยังไม่สามารถซิงค์คิวออฟไลน์ได้: "+(e?.message||e),"warn",4200);
    }
    return 0;
  }finally{
    __pmOfflineFlushing=false;
    setLoading(false);
  }
}

function scheduleCurrentPageRefresh(){
  if(currentPage==="progress"&&typeof schedulePMProgressRefresh==="function")schedulePMProgressRefresh();
  if(currentPage==="history"&&typeof schedulePMHistoryRefresh==="function")schedulePMHistoryRefresh();
  if(currentPage==="activity"&&typeof scheduleActivityRefresh==="function")scheduleActivityRefresh();
  if(currentPage==="nextdue"&&typeof schedulePMNextDueRefresh==="function")schedulePMNextDueRefresh();
  if(currentPage==="resultNotes"&&typeof scheduleResultNoteRender==="function")scheduleResultNoteRender();
  if(currentPage.startsWith("v23-")&&typeof schedulePmV23Render==="function")schedulePmV23Render();
}

function initPmRealtimeSync(){
  if(!window.db || typeof db.channel!=="function" || !currentUser)return;
  stopPmRealtimeSync();
  try{
    __pmRealtimeChannel=db
      .channel("pm_data_live_v46")
      .on("postgres_changes",{event:"*",schema:"public",table:"pm_data"},payload=>{
        const row=payload.new||payload.old;
        const key=row?.data_key;
        if(!key)return;
        const selfTs=__pmRecentSelfWrites.get(key);
        if(selfTs && Date.now()-selfTs<4000)return;

        if(payload.eventType==="DELETE"){
          delete dbData[key];
          delete dbMeta[key];
        }else{
          dbData[key]=row.data_value??"";
          dbMeta[key]={by:row.updated_by||"",at:row.updated_at||new Date().toISOString()};
        }
        if(typeof invalidateProgressCache==="function")invalidateProgressCache(key);
        invalidateReportCaches();

        if(key.startsWith(PM_NAME_PREFIX)){
          pmNamesRefresh();
          return;
        }
        clearTimeout(__pmRealtimeRefreshTimer);
        __pmRealtimeRefreshTimer=setTimeout(()=>{
          if(typeof refreshPmHiddenSidebar==="function")refreshPmHiddenSidebar();
          if(typeof updateResultNoteSidebarCounts==="function")updateResultNoteSidebarCounts();
          if(currentPage==="form" && activeTankName && key.startsWith(activeTankName+"_")){
            const ae=document.activeElement;
            if(!ae || (ae.tagName!=="INPUT" && ae.tagName!=="TEXTAREA")){
              if(typeof renderForm==="function")renderForm();
            }
          }else{
            scheduleCurrentPageRefresh();
          }
        },350);
      })
      .subscribe(status=>{
        if(typeof window.v46UpdateRealtimeState==="function")window.v46UpdateRealtimeState(status);
      });
  }catch(e){
    console.warn("Realtime sync unavailable:",e);
  }
}

function stopPmRealtimeSync(){
  if(__pmRealtimeChannel && window.db){
    try{db.removeChannel(__pmRealtimeChannel);}catch{}
  }
  __pmRealtimeChannel=null;
}

window.addEventListener("online",()=>{
  if(currentUser && readPmOfflineQueue().length>0){
    setTimeout(()=>flushPmOfflineQueue(false),700);
  }
});

// ผู้ทำ PM: บันทึกชื่อผู้ใช้ที่แก้ไขฟอร์มของอุปกรณ์นั้นล่าสุด
function pmUserRowsForKeys(keys){
  if(currentPage!=="form"||!activeTankName||!currentUserName||!keys.length)return [];
  const p=activeTankName+"_";
  if(!keys.every(k=>String(k).startsWith(p)))return [];
  if(keys.every(k=>/_header_pmUser(At)?$/.test(k)||/_pmSection(?:Equipment|Description)$/.test(k)))return [];
  return [
    {key:`${activeTankName}_header_pmUser`,value:currentUserName},
    {key:`${activeTankName}_header_pmUserAt`,value:new Date().toISOString()}
  ];
}

async function loadDbData(){
  const pageSize = 1000;
  const allRows = [];

  for(let from = 0; ; from += pageSize){
    const {data,error} = await db
      .from("pm_data")
      .select("data_key,data_value,updated_by,updated_at")
      .order("data_key", {ascending:true})
      .range(from, from + pageSize - 1);

    if(error) throw error;
    if(!data || data.length === 0) break;
    allRows.push(...data);
    if(data.length < pageSize) break;
  }

  dbData = {};
  dbMeta = {};
  allRows.forEach(r => {
    if(r && r.data_key != null){
      dbData[r.data_key] = r.data_value ?? "";
      dbMeta[r.data_key] = {by:r.updated_by||"", at:r.updated_at||""};
    }
  });
  // Re-apply any unsynced offline items over loaded snapshot so local edits aren't lost
  const pendingOffline=readPmOfflineQueue();
  if(pendingOffline.length){
    pendingOffline.forEach(r=>{
      if(r&&r.key){
        dbData[r.key]=String(r.value??"");
        dbMeta[r.key]={by:currentUser?.id||"",at:r.at||new Date().toISOString()};
      }
    });
    if(typeof window.v46UpdateOfflineBadge==="function")window.v46UpdateOfflineBadge(pendingOffline.length);
  }
  const catalogRebuilt=typeof pmCatalogRebuild==="function"&&pmCatalogRebuild();
  if(!catalogRebuilt&&typeof pmIconApplySidebar==="function")pmIconApplySidebar();
  if(!catalogRebuilt&&typeof pmOrderAfterRefresh==="function")pmOrderAfterRefresh();
  invalidateReportCaches();
  await loadProfileNames();
  if(typeof invalidateProgressCache==="function")invalidateProgressCache();
  if(typeof refreshPmHiddenSidebar === "function") refreshPmHiddenSidebar();
  if(typeof updateResultNoteSidebarCounts === "function") updateResultNoteSidebarCounts();
}

let profileNamesLoaded = false;
async function loadProfileNames(force=false){
  if(profileNamesLoaded && !force){
    if(currentUser&&currentUserName&&!profileNames[currentUser.id])profileNames[currentUser.id]=currentUserName;
    return;
  }
  try{
    const {data,error}=await db.from("profiles").select("id,display_name,email");
    if(error||!data)return;
    data.forEach(p=>{ if(p&&p.id) profileNames[p.id]=String(p.display_name||p.email||"").trim(); });
    profileNamesLoaded = true;
  }catch(e){console.warn("loadProfileNames:",e)}
  if(currentUser&&currentUserName&&!profileNames[currentUser.id])profileNames[currentUser.id]=currentUserName;
}

function isPmTemplateConfigKey(key){
  return String(key??"").startsWith("__pm_catalog_") || /^.+_.+_(?:[0-9]+_(?:taskName|standard|package|hidden|deleted)|customMax|pmSectionEquipment|pmSectionDescription)$/.test(String(key??""));
}
function requirePmTemplateAdministrator(keys){
  if(currentRole!=="administrator" && keys.some(isPmTemplateConfigKey)){
    throw new Error("เฉพาะ Administrator เท่านั้นที่แก้ไขแม่แบบ PM หรือชื่ออุปกรณ์ได้");
  }
}

function _snapshotKeys(keys){
  return keys.map(k=>({
    key:k,
    hadData:Object.prototype.hasOwnProperty.call(dbData,k),
    val:dbData[k],
    hadMeta:Object.prototype.hasOwnProperty.call(dbMeta,k),
    meta:dbMeta[k]
  }));
}
function _restoreSnapshot(snaps){
  snaps.forEach(s=>{
    if(s.hadData)dbData[s.key]=s.val; else delete dbData[s.key];
    if(s.hadMeta)dbMeta[s.key]=s.meta; else delete dbMeta[s.key];
    if(typeof invalidateProgressCache==="function")invalidateProgressCache(s.key);
  });
  invalidateReportCaches();
}

async function saveDataToServer(key,value){
  if(currentRole==="view")return;
  requirePmTemplateAdministrator([key]);
  const extra=pmUserRowsForKeys([key]);
  const allRows=[{key,value}].concat(extra);
  const snapshot=_snapshotKeys(allRows.map(r=>r.key));
  const nowIso=new Date().toISOString();
  allRows.forEach(r=>{
    dbData[r.key]=String(r.value??"");
    dbMeta[r.key]={by:currentUser.id,at:nowIso};
    if(typeof invalidateProgressCache==="function")invalidateProgressCache(r.key);
  });
  invalidateReportCaches();

  if(navigator.onLine===false){
    const count=enqueuePmOfflineRows(allRows);
    if(typeof showPmToast==="function")showPmToast(`ออฟไลน์: เก็บไว้รอซิงค์ (${count} รายการ)`,"warn",2600);
    scheduleCurrentPageRefresh();
    return;
  }

  try{
    setLoading(true);
    markRecentSelfWrite(allRows.map(r=>r.key));
    const payload=allRows.map(r=>({data_key:r.key,data_value:String(r.value??""),updated_by:currentUser.id,updated_at:nowIso}));
    const {error}=await db.from("pm_data").upsert(payload,{onConflict:"data_key"});
    if(error)throw error;
    scheduleCurrentPageRefresh();
  }catch(e){
    if(isNetworkSaveError(e)){
      const count=enqueuePmOfflineRows(allRows);
      if(typeof showPmToast==="function")showPmToast(`เน็ตหลุด: บันทึกไว้ในเครื่องรอซิงค์อัตโนมัติ (${count} รายการ)`,"warn",4000);
      scheduleCurrentPageRefresh();
      return;
    }
    _restoreSnapshot(snapshot);
    if(typeof showPmToast==="function")showPmToast("บันทึกไม่สำเร็จ: "+e.message,"error",5000);
    throw e;
  }
  finally{setLoading(false)}
}

async function saveMany(rows){
  if(currentRole==="view"||!rows.length)return;
  requirePmTemplateAdministrator(rows.map(r=>r.key));
  const allRows=rows.concat(pmUserRowsForKeys(rows.map(r=>r.key)));
  const snapshot=_snapshotKeys(allRows.map(r=>r.key));
  const nowIso=new Date().toISOString();
  allRows.forEach(r=>{
    dbData[r.key]=String(r.value??"");
    dbMeta[r.key]={by:currentUser.id,at:nowIso};
    if(typeof invalidateProgressCache==="function")invalidateProgressCache(r.key);
  });
  invalidateReportCaches();

  if(navigator.onLine===false){
    const count=enqueuePmOfflineRows(allRows);
    if(typeof showPmToast==="function")showPmToast(`ออฟไลน์: เก็บไว้รอซิงค์ (${count} รายการ)`,"warn",3000);
    scheduleCurrentPageRefresh();
    return;
  }

  try{
    setLoading(true);
    markRecentSelfWrite(allRows.map(r=>r.key));
    const payload=allRows.map(r=>({data_key:r.key,data_value:String(r.value??""),updated_by:currentUser.id,updated_at:nowIso}));
    const {error}=await db.from("pm_data").upsert(payload,{onConflict:"data_key"});
    if(error)throw error;
    scheduleCurrentPageRefresh();
  }catch(e){
    if(isNetworkSaveError(e)){
      const count=enqueuePmOfflineRows(allRows);
      if(typeof showPmToast==="function")showPmToast(`เน็ตหลุด: บันทึกไว้ในเครื่องรอซิงค์อัตโนมัติ (${count} รายการ)`,"warn",4000);
      scheduleCurrentPageRefresh();
      return;
    }
    _restoreSnapshot(snapshot);
    if(typeof showPmToast==="function")showPmToast("บันทึกข้อมูลไม่สำเร็จ: "+e.message,"error",5000);
    throw e;
  }
  finally{setLoading(false)}
}
