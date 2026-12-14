/* Set the palette before the first paint, including in the separate guide tab. */
function readPmTheme(){
  try{
    const saved=localStorage.getItem("pmTheme");
    if(saved==="light"||saved==="dark")return saved;
  }catch{}
  return matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";
}
function restorePmTheme(){
  document.documentElement.dataset.theme=readPmTheme();
}
restorePmTheme();
window.addEventListener("storage",event=>{
  if(event.key!=="pmTheme" && event.key!==null)return;
  restorePmTheme();
  if(typeof updateThemeButtons==="function")updateThemeButtons(document.documentElement.dataset.theme);
});
