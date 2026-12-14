function esc(v){return String(v??"").replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;").replace(/"/g,"&quot;").replace(/'/g,"&#039;")}
function likeEsc(v){return String(v??"").replace(/[\\%_]/g,m=>"\\"+m)}
let _loadingCount=0;
function setLoading(on){
  const el=document.getElementById("loading");
  if(!el)return;
  _loadingCount=Math.max(0,_loadingCount+(on?1:-1));
  el.style.display=_loadingCount>0?"block":"none";
}
function hasPendingPmSaves(){
  if(_loadingCount>0)return true;
  try{
    const q=JSON.parse(localStorage.getItem("pm_offline_queue_v46")||"[]");
    return Array.isArray(q)&&q.length>0;
  }catch{return false}
}
window.addEventListener("beforeunload",e=>{
  if(hasPendingPmSaves()){
    e.preventDefault();
    e.returnValue="";
  }
});

function showPmToast(message,type="info",duration=3200){
  let stack=document.getElementById("v45ToastStack");
  if(!stack){
    stack=document.createElement("div");
    stack.id="v45ToastStack";
    stack.setAttribute("role","status");
    stack.setAttribute("aria-live","polite");
    document.body.appendChild(stack);
  }
  const icons={
    success:"fa-circle-check",
    error:"fa-circle-exclamation",
    warn:"fa-triangle-exclamation",
    info:"fa-circle-info"
  };
  const toast=document.createElement("div");
  toast.className=`v45-toast is-${type}`;
  const icon=document.createElement("i");
  icon.className=`fa-solid ${icons[type]||icons.info}`;
  icon.setAttribute("aria-hidden","true");
  const text=document.createElement("span");
  text.textContent=String(message??"");
  toast.append(icon,text);
  stack.appendChild(toast);
  requestAnimationFrame(()=>toast.classList.add("is-visible"));
  const remove=()=>{
    toast.classList.remove("is-visible");
    setTimeout(()=>toast.remove(),240);
  };
  const timer=setTimeout(remove,duration);
  toast.addEventListener("click",()=>{clearTimeout(timer);remove();});
}

function showPmInputDialog({title="ระบุข้อมูล",label="",placeholder="",defaultValue="",confirmText="บันทึก"}={}){
  return new Promise(resolve=>{
    const dlg=document.createElement("dialog");
    dlg.className="v46-modal-dialog";
    dlg.innerHTML=`
      <form method="dialog" class="v46-modal-box">
        <div class="v46-modal-head">
          <h3><i class="fa-solid fa-pen-to-square" aria-hidden="true"></i> ${esc(title)}</h3>
          <button type="button" class="v46-modal-close" aria-label="ปิด">&times;</button>
        </div>
        <div class="v46-modal-body">
          ${label?`<label class="v46-modal-label">${esc(label)}</label>`:""}
          <input type="text" class="v46-modal-input" maxlength="120" placeholder="${esc(placeholder)}">
        </div>
        <div class="v46-modal-foot">
          <button type="button" class="v46-btn secondary" data-act="cancel">ยกเลิก</button>
          <button type="submit" class="v46-btn primary">${esc(confirmText)}</button>
        </div>
      </form>`;
    document.body.appendChild(dlg);
    const inp=dlg.querySelector(".v46-modal-input");
    inp.value=defaultValue||"";
    let done=false;
    const finish=val=>{if(done)return;done=true;try{dlg.close();}catch{}dlg.remove();resolve(val);};
    dlg.querySelector(".v46-modal-close").onclick=()=>finish(null);
    dlg.querySelector("[data-act='cancel']").onclick=()=>finish(null);
    dlg.addEventListener("cancel",e=>{e.preventDefault();finish(null);});
    dlg.querySelector("form").addEventListener("submit",e=>{e.preventDefault();finish(inp.value);});
    dlg.showModal();
    requestAnimationFrame(()=>{inp.focus();inp.select();});
  });
}

function showPmPasswordRecoveryDialog(){
  return new Promise(resolve=>{
    const dlg=document.createElement("dialog");
    dlg.className="v46-modal-dialog";
    dlg.innerHTML=`
      <form method="dialog" class="v46-modal-box">
        <div class="v46-modal-head">
          <h3><i class="fa-solid fa-key" aria-hidden="true"></i> ตั้งรหัสผ่านใหม่</h3>
          <button type="button" class="v46-modal-close" aria-label="ปิด">&times;</button>
        </div>
        <div class="v46-modal-body">
          <label class="v46-modal-label" for="v46NewPass1">รหัสผ่านใหม่ (อย่างน้อย 6 ตัวอักษร)</label>
          <input id="v46NewPass1" type="password" class="v46-modal-input" autocomplete="new-password" minlength="6" placeholder="กรอกรหัสผ่านใหม่" required>
          <label class="v46-modal-label" for="v46NewPass2" style="margin-top:10px">ยืนยันรหัสผ่านใหม่</label>
          <input id="v46NewPass2" type="password" class="v46-modal-input" autocomplete="new-password" minlength="6" placeholder="กรอกรหัสผ่านใหม่อีกครั้ง" required>
          <p class="v46-modal-err" id="v46PassErr" hidden></p>
        </div>
        <div class="v46-modal-foot">
          <button type="button" class="v46-btn secondary" data-act="cancel">ยกเลิก</button>
          <button type="submit" class="v46-btn primary">บันทึกรหัสผ่าน</button>
        </div>
      </form>`;
    document.body.appendChild(dlg);
    const p1=dlg.querySelector("#v46NewPass1");
    const p2=dlg.querySelector("#v46NewPass2");
    const err=dlg.querySelector("#v46PassErr");
    let done=false;
    const finish=val=>{if(done)return;done=true;try{dlg.close();}catch{}dlg.remove();resolve(val);};
    dlg.querySelector(".v46-modal-close").onclick=()=>finish(null);
    dlg.querySelector("[data-act='cancel']").onclick=()=>finish(null);
    dlg.addEventListener("cancel",e=>{e.preventDefault();finish(null);});
    dlg.querySelector("form").addEventListener("submit",e=>{
      e.preventDefault();
      const v1=p1.value, v2=p2.value;
      if(v1.length<6){err.textContent="รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร";err.hidden=false;p1.focus();return;}
      if(v1!==v2){err.textContent="รหัสผ่านทั้งสองช่องไม่ตรงกัน";err.hidden=false;p2.focus();return;}
      finish(v1);
    });
    dlg.showModal();
    requestAnimationFrame(()=>p1.focus());
  });
}

function applyTheme(theme){
  const t=theme==="dark"?"dark":"light";
  document.documentElement.setAttribute("data-theme",t);
  try{localStorage.setItem("pmTheme",t)}catch{}
  updateThemeButtons(t);
}
function updateThemeButtons(t){
  document.querySelectorAll(".theme-toggle").forEach(b=>{
    const i=b.querySelector("i");
    const l=b.querySelector(".menu-label");
    if(i)i.className=t==="dark"?"fa-solid fa-sun":"fa-solid fa-moon";
    if(l)l.textContent=t==="dark"?"โหมดสว่าง":"โหมดมืด";
    b.setAttribute("title",t==="dark"?"เปลี่ยนเป็นโหมดสว่าง":"เปลี่ยนเป็นโหมดมืด");
    b.setAttribute("aria-label",t==="dark"?"เปลี่ยนเป็นโหมดสว่าง":"เปลี่ยนเป็นโหมดมืด");
  });
}
function toggleTheme(){applyTheme((document.documentElement.getAttribute("data-theme")||"light")==="dark"?"light":"dark")}
function initTheme(){updateThemeButtons(document.documentElement.dataset.theme)}
function showLoginError(msg){const e=document.getElementById("login-error");e.textContent=msg;e.style.display="block"}
function hideLoginError(){document.getElementById("login-error").style.display="none"}
function showApp(){document.getElementById("login-screen").classList.add("hidden");document.getElementById("app-container").classList.remove("hidden")}
function showLogin(){document.getElementById("login-screen").classList.remove("hidden");document.getElementById("app-container").classList.add("hidden")}
