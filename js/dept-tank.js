function switchDept(dept, preventClear) {
  const changedDepartment = activeDepartment !== dept;
  activeDepartment = dept;
  if(typeof expandedPmSidebarDepartment !== "undefined")expandedPmSidebarDepartment=dept;
  if(changedDepartment && typeof expandedPmSidebarCategory !== "undefined")expandedPmSidebarCategory=null;
  if(!preventClear)pmTemplateEditMode=false;
  document.getElementById("em1-controls").classList.add("hidden");
  document.getElementById("em2-controls").classList.add("hidden");
  document.getElementById("resin-controls").classList.add("hidden");
  document.getElementById("wwt-controls").classList.add("hidden");
  if(dept === 'resin'){
    document.getElementById("resin-controls").classList.remove("hidden");
  } else if(dept === 'wwt'){
    document.getElementById("wwt-controls").classList.remove("hidden");
    document.getElementById("resin-controls").classList.remove("hidden");
  } else if(dept === 'em1'){
    document.getElementById("em1-controls").classList.remove("hidden");
  } else {
    document.getElementById("em2-controls").classList.remove("hidden");
  }
  if(!preventClear) { activeTankType = ""; activeTankName = ""; }
  ["deluting","delicel","additive","updown","tankfarm2","surpressor","silo","hopper","diverter","slurry","thinning","reactor","fmu","wwt_flow","wwt_cond","pigline","filling","selecta"].forEach(t=>{const e=document.getElementById(t+"Select");if(e)e.value=""});
  if(!preventClear){
    updateEquipmentSelect();
    updateSidebarActive();
    renderForm();
  }
}

function switchTank(type){
  const el=document.getElementById(type+"Select");if(!el||!el.value)return;
  activeTankType=type;activeTankName=el.value;
  pmTemplateEditMode=false;
  ["deluting","delicel","additive","updown","tankfarm2","surpressor","silo","hopper","diverter","slurry","thinning","reactor","fmu","wwt_flow","wwt_cond","pigline","filling","selecta"].forEach(t=>{if(t!==type){const e=document.getElementById(t+"Select");if(e)e.value=""}});
  updateEquipmentSelect();
  updateSidebarActive();
  renderForm();
}

async function saveHeader(id){
  const el=document.getElementById(id);
  if(currentRole!=="view"&&activeTankName&&el)await saveDataToServer(`${activeTankName}_header_${id}`,el.value);
}

async function toggleRadio(e,radio,key,value){
  if(currentRole==="view"){e.preventDefault();return false}
  const groupRadios=Array.from(document.getElementsByName(radio.name));
  const prevState=groupRadios.map(r=>({el:r,checked:r.checked,dc:r.getAttribute("data-checked")}));
  const wasChecked=radio.getAttribute("data-checked")==="true";

  if(wasChecked){
    radio.checked = false;
    radio.setAttribute("data-checked","false");
  }else{
    groupRadios.forEach(r=>{r.setAttribute("data-checked","false")});
    radio.checked = true;
    radio.setAttribute("data-checked","true");
  }
  if(typeof window.v44RefreshFormHud==="function")window.v44RefreshFormHud();

  try{
    await saveDataToServer(key,wasChecked?"":value);
    return true;
  }catch(err){
    prevState.forEach(s=>{
      s.el.checked=s.checked;
      s.el.setAttribute("data-checked",s.dc||"false");
    });
    if(typeof window.v44RefreshFormHud==="function")window.v44RefreshFormHud();
    return false;
  }
}

async function deleteTankInspectionData(tank){
  const prefix=tank+"_";
  const keys=Object.keys(dbData).filter(k=>k.startsWith(prefix)&&!isPmTemplateConfigKey(k));
  for(let i=0;i<keys.length;i+=60){
    const {error}=await db.from("pm_data").delete().in("data_key",keys.slice(i,i+60));
    if(error)throw error;
  }
}

async function clearCurrentTankData(){
  if(currentRole==="view"||!activeTankName)return;
  if(!confirm(`ล้างผลตรวจถัง ${getTankDisplayLabel(activeTankType,activeTankName)} บน Supabase ใช่หรือไม่?\n\nรายการแม่แบบ PM ที่ปรับแต่งไว้จะยังคงอยู่`))return;
  setLoading(true);
  try{
    await loadDbData();
    await deleteTankInspectionData(activeTankName);
    await loadDbData();renderForm();
    if(typeof showPmToast==="function")showPmToast("ล้างผลตรวจถังเรียบร้อย (เก็บแม่แบบ PM ไว้)","success");
    else alert("ล้างผลตรวจถังเรียบร้อย (เก็บรายการ PM ที่ปรับแต่งไว้)");
  }catch(e){
    if(typeof showPmToast==="function")showPmToast("เกิดข้อผิดพลาด: "+e.message,"error",5000);
    else alert("เกิดข้อผิดพลาด: "+e.message);
  }finally{setLoading(false)}
}

async function clearCurrentGroupData(){
  if(currentRole==="view"||!activeTankType)return;
  const tanks=tankGroupMapping[activeTankType]||[];
  if(!tanks.length)return;
  if(!confirm(`⚠️ ล้างผลตรวจกรุ๊ป ${pmProgressGroupLabels[activeTankType]||activeTankType} จำนวน ${tanks.length} อุปกรณ์?\n\nรายการแม่แบบ PM ที่ปรับแต่งไว้จะยังคงอยู่ แต่ผลตรวจที่ล้างไม่สามารถกู้คืนได้`))return;
  setLoading(true);
  try{
    await loadDbData();
    for(const tank of tanks)await deleteTankInspectionData(tank);
    await loadDbData();renderForm();
    if(typeof showPmToast==="function")showPmToast("ล้างผลตรวจทั้งกรุ๊ปเรียบร้อย (เก็บแม่แบบ PM ไว้)","success");
    else alert("ล้างผลตรวจทั้งกรุ๊ปเรียบร้อย (เก็บรายการ PM ที่ปรับแต่งไว้)");
  }catch(e){
    if(typeof showPmToast==="function")showPmToast("เกิดข้อผิดพลาด: "+e.message,"error",5000);
    else alert("เกิดข้อผิดพลาด: "+e.message);
  }finally{setLoading(false)}
}

async function saveGroupDate(id){
  if(currentRole==="view"||!activeTankType)return;
  const el=document.getElementById(id);
  if(!el)return;
  const value=el.value,tanks=tankGroupMapping[activeTankType]||[];
  await saveMany(tanks.map(t=>({key:`${t}_header_${id}`,value})));
}
