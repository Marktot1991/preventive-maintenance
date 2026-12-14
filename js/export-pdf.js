/* ---------- GROUP PDF EXPORT ---------- */
let _printGroupCleanupTimer = null;

function syncPrintInputState(sourceRoot, cloneRoot){
  if(!cloneRoot){ cloneRoot = sourceRoot; sourceRoot = null; }
  if(sourceRoot){
    const srcTAs = sourceRoot.querySelectorAll("textarea");
    const dstTAs = cloneRoot.querySelectorAll("textarea");
    srcTAs.forEach((ta, i)=>{ if(dstTAs[i]) dstTAs[i].textContent = ta.value ?? ""; });

    const srcSels = sourceRoot.querySelectorAll("select");
    const dstSels = cloneRoot.querySelectorAll("select");
    srcSels.forEach((sel, i)=>{
      const dst = dstSels[i];
      if(!dst) return;
      Array.from(dst.options).forEach((opt, idx)=>{
        if(idx === sel.selectedIndex) opt.setAttribute("selected","selected");
        else opt.removeAttribute("selected");
      });
    });
  }

  cloneRoot.querySelectorAll("input").forEach(input=>{
    if(input.type==="radio"){
      const isChecked = input.checked || input.getAttribute("data-checked")==="true" || input.hasAttribute("checked");
      if(!isChecked){
        input.remove();
        return;
      }
      const indicator=document.createElement("span");
      const isOk=input.classList.contains("radio-ok");
      indicator.className="print-status-radio "+(isOk?"status-ok":"status-no")+" selected";
      indicator.setAttribute("aria-hidden","true");
      input.replaceWith(indicator);
    }else if(input.type==="checkbox"){
      if(input.checked) input.setAttribute("checked","checked");
      else input.removeAttribute("checked");
    }else{
      input.setAttribute("value",input.value??"");
    }
  });
}

function exportCurrentGroupPDF(){
  const groupType=activeTankType;
  const tanks=[...(tankGroupMapping[groupType]||[])];
  if(!groupType || !tanks.length){
    if(typeof showPmToast==="function")showPmToast("กรุณาเลือกกรุ๊ปอุปกรณ์ก่อนส่งออก PDF","warn");
    else alert("กรุณาเลือกกรุ๊ปอุปกรณ์ก่อนส่งออก PDF");
    return;
  }

  const printRoot=document.getElementById("print-group-container");
  if(!printRoot)return;

  const savedTankType=activeTankType;
  const savedTankName=activeTankName;
  const savedDept=activeDepartment;
  const savedPmEditMode=pmTemplateEditMode;
  pmTemplateEditMode=false;

  const uniqueTanks=[...new Set(tanks)];
  printRoot.innerHTML="";

  const groupLabel=pmReadName("group",groupType)||{
    selecta:"Selecta",
    fmu:"Flow Meter Unit",
    deluting:"Letdown Tanks",
    delicel:"Delicel Tanks",
    additive:"Additive Tanks",
    updown:"Up Down Mixer",
    tankfarm2:"Tank Farm 2",
    surpressor:"Surpressor",
    silo:"Silo Powder",
    hopper:"Hopper Powder",
    diverter:"2-Way Diverter",
    slurry:"Slurry",
    filling:"Filling",
    thinning:"Thinning Tank",
    reactor:"Reactor",
    wwt_flow:"WWT Flow Meter",
    wwt_cond:"WWT Conductivity",
    pigline:"Pigline"
  }[groupType]||pmProgressGroupLabels[groupType]||groupType;

  uniqueTanks.forEach((tank)=>{
    activeTankType=groupType;
    activeTankName=tank;

    renderForm();

    const source=document.querySelector("#pm-form-page .page-container")||document.querySelector(".page-container");
    if(!source)return;

    const item=document.createElement("section");
    item.className="print-group-item";
    item.setAttribute("data-tank",tank);

    const clone=source.cloneNode(true);
    clone.querySelectorAll("#pm-template-edit-toolbar, .pm-template-toolbar, .pm-add-task-panel, .pm-template-row-actions, .v48-deck, .v49-mobile-scroll-hint").forEach((el)=>el.remove());
    syncPrintInputState(source, clone);
    item.appendChild(clone);
    printRoot.appendChild(item);
  });

  activeTankType=savedTankType;
  activeTankName=savedTankName;
  activeDepartment=savedDept;
  pmTemplateEditMode=savedPmEditMode;

  updateEquipmentSelect();
  updateSidebarForDept();
  updateSidebarActive();
  renderForm();

  if(typeof logExport==="function"){
    const deptName=getDeptLabel(savedDept);
    logExport({type:"PDF / พิมพ์ A4",department:deptName,groupType:groupType,groupLabel:groupLabel,tanks:uniqueTanks,
      detail:"ส่งออกทั้งกรุ๊ป "+groupLabel+" ("+uniqueTanks.length+" ถัง/อุปกรณ์)"});
  }

  document.body.classList.add("printing-group");
  const cleanup=()=>{
    if(_printGroupCleanupTimer){
      clearTimeout(_printGroupCleanupTimer);
      _printGroupCleanupTimer=null;
    }
    document.body.classList.remove("printing-group");
    printRoot.innerHTML="";
  };
  if(_printGroupCleanupTimer)clearTimeout(_printGroupCleanupTimer);
  window.addEventListener("afterprint",cleanup,{once:true});
  _printGroupCleanupTimer=setTimeout(cleanup,60000);

  window.print();
}
