/* All-date cumulative PM trend using current OK checklist results and last saved timestamps.
   No new database writes or schema changes. Not an immutable historical log. */
const PM_TREND_DEPTS = [
  {id:'em1',name:'EM1',shape:'circle'}, {id:'em2',name:'EM2',shape:'square'},
  {id:'resin',name:'Resin PD1',shape:'diamond'}, {id:'wwt',name:'WWT',shape:'triangle'}
];
const PM_TREND_SHORT = ['ม.ค.','ก.พ.','มี.ค.','เม.ย.','พ.ค.','มิ.ย.','ก.ค.','ส.ค.','ก.ย.','ต.ค.','พ.ย.','ธ.ค.'];
const pmTrendDateFormatter = new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Bangkok',year:'numeric',month:'2-digit',day:'2-digit'});
function pmTrendDate(value){
  if(!value)return '';
  const d = value instanceof Date ? value : new Date(value);
  if(!Number.isFinite(d.getTime()))return '';
  const p = Object.fromEntries(pmTrendDateFormatter.formatToParts(d).map(x=>[x.type,x.value]));
  return `${p.year}-${p.month}-${p.day}`;
}
function pmTrendFormatPct(p){return `${Math.round(p*10)/10}%`;}
// Use the whole currently available checklist set, irrespective of PM Date or Next Due Date.
// Historical points are a reconstruction of current OK results, not saved historical snapshots.
function buildPMDepartmentTrend(rows,today,okKeysFor,meta){
  const groups=PM_TREND_DEPTS.map(d=>({...d,total:0,ok:0,forms:0,dates:[],undated:0}));
  const byDept=new Map(groups.map(g=>[g.id,g]));
  const seen=new Set();
  let earliest='';
  const dateCache=new Map();
  for(const r of rows){
    const group=byDept.get(r.dept),identity=`${r.groupType}|${r.tank}`;
    if(!group||!r.total||seen.has(identity))continue;
    seen.add(identity);group.total+=r.total;group.forms++;group.ok+=r.ok||0;
    for(const key of new Set(okKeysFor(r))){
      const at=meta[key]?.at;
      if(!dateCache.has(at))dateCache.set(at,pmTrendDate(at));
      const date=dateCache.get(at);
      if(!date||date>today)continue;
      group.dates.push(date);
      if(!earliest||date<earliest)earliest=date;
    }
  }
  for(const g of groups){g.dates.sort();g.undated=Math.max(0,g.ok-g.dates.length);}
  const day=86400000, todayMs=Date.parse(today+'T00:00:00Z');
  const formatDate=d=>{const [y,m,n]=d.split('-').map(Number);return `${n} ${PM_TREND_SHORT[m-1]} ${String(y+543).slice(-2)}`;};
  const periods=[];
  if(earliest){
    // At most five readable points, automatically spanning all recorded dates to today.
    const firstMs=Date.parse(earliest+'T00:00:00Z');
    const span=Math.round((todayMs-firstMs)/day);
    if(span>0){
      const steps=Math.min(4,span);
      for(let i=0;i<steps;i++){
        const cutoff=new Date(firstMs+Math.round(i*span/steps)*day).toISOString().slice(0,10);
        periods.push({cutoff,label:formatDate(cutoff),available:true});
      }
    }
  }
  periods.push({cutoff:today,label:'ปัจจุบัน',available:true,current:true});
  for(const g of groups){
    let pos=0;
    g.points=periods.map(p=>{
      if(!g.total)return null;
      while(pos<g.dates.length&&g.dates[pos]<=p.cutoff)pos++;
      const count=p.current?g.ok:Math.min(g.ok,pos);
      return {count,percent:count/g.total*100};
    });
  }
  return {periods,groups,earliest};
}
function pmTrendMarker(shape,x,y){
  const a=5;
  if(shape==='square')return `<rect x="${x-a}" y="${y-a}" width="10" height="10" rx="1"/>`;
  if(shape==='diamond')return `<path d="M ${x} ${y-6} L ${x+6} ${y} L ${x} ${y+6} L ${x-6} ${y} Z"/>`;
  if(shape==='triangle')return `<path d="M ${x} ${y-6} L ${x+6} ${y+5} L ${x-6} ${y+5} Z"/>`;
  return `<circle cx="${x}" cy="${y}" r="5.2"/>`;
}
function pmTrendChartSVG(groups,weeks){
  const W=1000,H=Math.max(330,groups.length*23+75),L=66,R=240,T=23,B=48;
  const x=i=>weeks.length===1?(L+W-R)/2:L+12+i*(W-L-R-12)/(weeks.length-1);
  const y=p=>T+(100-p)/100*(H-T-B);
  const end=X=>Number(X.toFixed(2));
  let grid='',labels='',lines='',markers='',ends='',pointLabels='';
  const pointColumns=weeks.map(()=>[]);
  for(let p=0;p<=100;p+=20){
    grid+=`<line class="pm-trend-grid" x1="${L}" y1="${y(p)}" x2="${W-R+7}" y2="${y(p)}"/><text class="pm-trend-axis" x="${L-12}" y="${y(p)+4}" text-anchor="end">${p}%</text>`;
  }
  weeks.forEach((w,i)=>{
    labels+=`<text class="pm-trend-axis${w.available?'':' pm-trend-future'}" x="${x(i)}" y="${H-19}" text-anchor="middle">${w.label}</text>`;
  });
  const final=[];
  for(const g of groups){
    const pts=g.points.map((p,i)=>p?{...p,i,x:end(x(i)),y:end(y(p.percent))}:null).filter(Boolean);
    if(!pts.length)continue;
    lines+=`<polyline class="pm-trend-line pm-trend-${g.id}" points="${pts.map(p=>`${p.x},${p.y}`).join(' ')}"/>`;
    for(const p of pts){
      const desc=`${g.name} · ${weeks[p.i].label} · ${p.count.toLocaleString()} / ${g.total.toLocaleString()} จุด OK (${pmTrendFormatPct(p.percent)})`;
      markers+=`<g class="pm-trend-marker pm-trend-${g.id}"><title>${esc(desc)}</title><circle class="pm-trend-hit" cx="${p.x}" cy="${p.y}" r="12"/>${pmTrendMarker(g.shape,p.x,p.y)}</g>`;
    }
    const last=pts[pts.length-1];final.push({g,p:last,labelY:last.y});
    for(const p of pts.slice(0,-1))pointColumns[p.i].push({g,p,labelY:p.y});
  }
  // Permanent percentages at every recorded date point; last point already has a named end label.
  // Separate labels vertically when multiple departments have the same or similar value.
  for(const col of pointColumns){
    col.sort((a,b)=>a.p.y-b.p.y);
    const gap=19,lo=T-7,hi=H-B-3;
    col.forEach((v,i)=>{v.labelY=Math.max(lo,v.p.y-7,i?col[i-1].labelY+gap:lo);});
    for(let i=col.length-1;i>=0;i--)col[i].labelY=Math.min(col[i].labelY,i===col.length-1?hi:col[i+1].labelY-gap);
    for(const {g,p,labelY} of col){
      pointLabels+=`<g class="pm-trend-${g.id}"><path class="pm-trend-point-leader" d="M ${p.x+6} ${p.y} L ${p.x+12} ${labelY}"/><text class="pm-trend-point-value" x="${p.x+15}" y="${labelY+4}">${pmTrendFormatPct(p.percent)}</text></g>`;
    }
  }
  // Resolve end-label collisions, including when all departments are at 0% or 100%.
  final.sort((a,b)=>a.p.y-b.p.y);
  const spacing=21;
  final.forEach((v,i)=>{v.labelY=Math.max(T,v.p.y,i?final[i-1].labelY+spacing:T);});
  for(let i=final.length-1;i>=0;i--){final[i].labelY=Math.min(final[i].labelY,i===final.length-1?H-B:final[i+1].labelY-spacing);}
  for(const {g,p,labelY} of final){
    ends+=`<g class="pm-trend-${g.id}"><path class="pm-trend-leader" d="M ${p.x+7} ${p.y} L ${p.x+19} ${labelY} L ${p.x+25} ${labelY}"/><text class="pm-trend-end" x="${p.x+31}" y="${labelY+4.5}">${esc(g.name)}  ${pmTrendFormatPct(p.percent)}</text></g>`;
  }
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="เปอร์เซ็นต์ผล OK สะสมรายแผนก แกนตั้ง 0 ถึง 100 เปอร์เซ็นต์"><title>ผล OK สะสมรายแผนก</title>${grid}${labels}${lines}${markers}${pointLabels}${ends}</svg>`;
}
// Overall current OK rate: all checklist points in filtered equipment, regardless of dates.
function buildPMDepartmentOKSummary(rows){
  const groups=PM_TREND_DEPTS.map(d=>({...d,total:0,ok:0}));
  const byDept=new Map(groups.map(g=>[g.id,g]));
  const seen=new Set();
  for(const r of rows){
    const group=byDept.get(r.dept), identity=`${r.groupType}|${r.tank}`;
    if(!group||!r.total||seen.has(identity))continue;
    seen.add(identity);group.total+=r.total;group.ok+=r.ok||0;
  }
  return groups.map(g=>({...g,percent:g.total?100*g.ok/g.total:null}));
}
function renderPMDepartmentTrend(rows){
  const plot=document.getElementById('pmDeptTrendPlot');
  if(!plot)return;
  const today=pmTrendDate(new Date());
  const records=rows||getProgressRows();
  const {periods,groups,earliest}=buildPMDepartmentTrend(records,today,r=>(calculateTankProgress(r.groupType,r.tank).checkedKeys||[]).filter(key=>dbData[key]==='OK'),dbMeta);
  const selectedDept=document.getElementById('progressDeptFilter')?.value||'all';
  const visible=groups.filter(g=>selectedDept==='all'||g.id===selectedDept);
  const overall=buildPMDepartmentOKSummary(records).filter(g=>selectedDept==='all'||g.id===selectedDept);
  document.getElementById('pmDeptTrendSubtitle').textContent='ทุกช่วงเวลา · ผล OK สะสมเทียบกับจุดตรวจทั้งหมดของแต่ละแผนก';
  document.getElementById('pmDeptTrendLegend').innerHTML=overall.map(g=>{
    const hasTotal=g.total>0;
    return `<div class="pm-trend-summary pm-trend-${g.id}"><div class="pm-trend-summary-name"><svg viewBox="0 0 26 16" aria-hidden="true"><path class="pm-trend-line" d="M 1 8 H 25"/>${pmTrendMarker(g.shape,13,8)}</svg><span>${esc(g.name)}</span></div><strong class="pm-trend-summary-value${hasTotal?'':' pm-trend-summary-unavailable'}">${hasTotal?pmTrendFormatPct(g.percent):'ไม่มีรายการ'}</strong><div class="pm-trend-summary-track" aria-hidden="true"><i style="width:${hasTotal?g.percent:0}%"></i></div><small>${hasTotal?`OK ${g.ok.toLocaleString()} / ${g.total.toLocaleString()} จุด`:'ไม่มีจุดตรวจตามตัวกรอง'}</small></div>`;
  }).join('');
  const hasPoint=visible.some(g=>g.points.some(Boolean));
  plot.innerHTML=hasPoint?pmTrendChartSVG(visible,periods):'<div class="pm-trend-empty">ไม่มีจุดตรวจตามตัวกรองที่เลือก</div>';
  const undated=visible.reduce((sum,g)=>sum+g.undated,0);
  document.getElementById('pmDeptTrendNote').textContent='นับทุกฟอร์มตามตัวกรอง ไม่จำกัด PM Date / Next Due Date · จุดปัจจุบัน = OK ทั้งหมด ÷ จุดตรวจทั้งหมด × 100 (ไม่รวม NO เป็นผลสำเร็จ) · จุดย้อนหลังคำนวณจากวันที่บันทึกล่าสุดของผล OK ที่ยังมีอยู่ ไม่ใช่ประวัติที่บันทึกแยก'+(undated?` · ${undated.toLocaleString()} จุด OK ไม่มีวันที่ที่ใช้ได้ จึงรวมเฉพาะจุดปัจจุบัน`:'')+(!earliest?' · ไม่มีวันที่ผล OK สำหรับสร้างเส้นย้อนหลัง จึงแสดงเฉพาะค่าปัจจุบัน':'');
  document.getElementById('pmDeptTrendTable').innerHTML=`<table><thead><tr><th scope="col">แผนก</th><th scope="col">จุดตรวจทั้งหมด</th>${periods.map(p=>`<th scope="col">${p.label}</th>`).join('')}</tr></thead><tbody>${visible.map(g=>`<tr><th scope="row">${esc(g.name)}</th><td>${g.total.toLocaleString()}</td>${g.points.map(p=>`<td>${p?`OK ${p.count.toLocaleString()} / ${g.total.toLocaleString()}<small>${pmTrendFormatPct(p.percent)}</small>`:'—'}</td>`).join('')}</tr>`).join('')}</tbody></table>`;
}
