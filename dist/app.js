const $=s=>document.querySelector(s), all=s=>Array.from(document.querySelectorAll(s));
const icon=name=>'<svg aria-hidden="true"><use href="icons.svg#i'+name+'"/></svg>';
const symbols={ZAR:'R',USD:'$',EUR:'€',GBP:'£',NGN:'₦',KES:'KSh',INR:'₹'};
const modes={...extraModes,
  investment:{name:'Investment',labels:['Initial investment','Monthly contribution','Annual return','Investment period'],defaults:[50000,2500,10,180],max:[200000,10000,25,360],answer:'Projected value',title:'Growth over time'},
  loan:{name:'Loan',labels:['Loan amount','Extra monthly payment','Annual interest rate','Loan term'],defaults:[250000,0,11,60],max:[1000000,5000,25,240],answer:'Monthly repayment',title:'Loan balance'},
  goal:{name:'Savings goal',labels:['Current savings','Target amount','Annual return','Time to goal'],defaults:[10000,150000,8,60],max:[100000,500000,25,240],answer:'Monthly savings needed',title:'Progress towards goal'}
};
const state=Object.fromEntries(Object.entries(modes).map(([k,v])=>[k,fresh(k)]));
let studying=false,precision=2,practiceMode=false;
let mode='investment',currency='ZAR',result,table=false,saved=[],timer,viewIndex=-1;
const storageKey='vela.scenarios.v1';
try{
  saved=JSON.parse(localStorage.getItem(storageKey)||'[]').filter(savedValid);
  if(localStorage.getItem('vela.light')==='1')changeTheme(true);
}catch{}
function number(v,digits=2){return v.toLocaleString('en-US',{minimumFractionDigits:digits,maximumFractionDigits:digits})}
function money(v,digits=studying?precision:2){return (v<0?'−':'')+symbols[currency]+' '+number(Math.abs(v),digits)}
function compact(v){
  let [factor,suffix]=[[1e12,'T'],[1e9,'B'],[1e6,'M'],[1e3,'k'],[1,'']].find(([f])=>v>=f)||[1,''];
  return (v/factor).toLocaleString('en-US',{maximumFractionDigits:2})+suffix;
}
function toast(msg){clearTimeout(timer);$('#toast').textContent=msg;$('#toast').hidden=false;timer=setTimeout(()=>$('#toast').hidden=true,3200)}
function changeTheme(light){
  document.documentElement.classList.toggle('light',light);
  $('#theme').innerHTML=icon(light?'Moon':'Sun');
  $('#theme').title='Switch to '+(light?'dark':'light')+' theme';
  $('#theme').setAttribute('aria-label',$('#theme').title);
  try{localStorage.setItem('vela.light',light?'1':'0')}catch{}
}
$('#theme').onclick=()=>changeTheme(!document.documentElement.classList.contains('light'));
$('#currency').onchange=e=>{currency=e.target.value;render();toast('Currency labels changed. No exchange rate applied.')};
$('#reset').onclick=()=>{state[mode]=fresh(mode);render();toast('Default values restored')};

function render(){
  $('#symbol').textContent=symbols[currency];$('#code').textContent=currency;$('#currency').value=currency;
  all('nav button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===mode));
  const opt=modes[mode],data=state[mode],loan=mode==='loan';
  $('h1').textContent=mode==='npv'?'Net present value':opt.name;
  $('#details').textContent=Object.hasOwn(newModes,mode)?'Your inputs':opt.name+' details';
  $('#outputLabel').textContent=opt.answer;$('#chartTitle').textContent=opt.title;
  $('#lab1').textContent=loan?'Total repaid':'Total contributions';
  $('#lab2').textContent=loan?'Interest paid':'Interest earned';
  $('#series1').textContent=loan?'Remaining balance':'Total value';
  $('#series2').textContent=loan?'Original schedule':'Contributions';
  $('#fields').replaceChildren();
  $('#fields').classList.remove('extra');
  $('#hint').hidden=$('#warning').hidden=true;
  $('#results').classList.remove('problem');
  $('#save').disabled=$('#download').disabled=false;
  if(advanced(mode)){extraFields();update();return}
  opt.labels.forEach((label,i)=>{
    const box=document.createElement('div');box.className='field';
    const unit=i===3&&data.years?12:1;
    const min=i===3||(i===0&&loan)||(i===1&&mode==='goal')?1:0;
    const limit=i===3?600/unit:i===2?40:1000000000;
    const suffix=i===2?'%':i===3?'<span class="unit"><span>'+(data.years?'years':'months')+'</span>'+icon('ChevronDown')+'<select aria-label="Term unit"><option value="12">Years</option><option value="1">Months</option></select></span>':'';
    box.innerHTML='<div class="fieldHead"><label for="field'+i+'">'+label+'</label><div class="fieldBox '+(i<2?'money':i===3?'term':'rate')+'">'+(i<2?symbols[currency]:'')+'<input id="field'+i+'" type="text" inputmode="'+(i===3?'numeric':'decimal')+'" autocomplete="off" maxlength="18">'+suffix+'</div></div><input type="range" aria-label="'+label+' slider">';
    $('#fields').appendChild(box);
    const input=box.querySelector('input'),range=box.querySelector('input[type=range]');
    const format=x=>x.toLocaleString('en-US',{maximumFractionDigits:2});
    const get=()=>data.values[i]/unit;
    let sliderMax=opt.max[i]/unit;
    function sync(){
      const x=get();
      if(x>sliderMax)sliderMax=Math.min(limit,Math.ceil(x*1.2));
      range.min=min;range.max=sliderMax;range.step='any';range.value=x;
      range.style.setProperty('--pos',(x-min)/(range.max-min)*100+'%');
      range.setAttribute('aria-valuetext',i<2?money(x):x+(i===2?' percent':data.years?' years':' months'));
      input.style.width=Math.max(i===3?3:i===2?4:7.4,Math.min(12,format(x).length+.2))+'ch';
    }
    input.value=format(get());sync();
    function set(x){data.values[i]=x*unit;sync();update()}
    function invalid(flag){input.parentElement.classList.toggle('invalid',flag);input.setAttribute('aria-invalid',flag)}
    range.oninput=()=>{
      const step=i===3 ? 1 : i===2 ? 0.1 : i===1&&mode!=='goal'?50:500;
      const x=+range.value;
      let snapped=Math.max(min,Math.min(+range.max,Math.round(x/step)*step));
      if(x===+range.max)snapped=x;
      input.value=format(snapped);invalid(false);set(+snapped.toFixed(2));
    };
    range.onkeydown=e=>{
      if(!['ArrowRight','ArrowLeft','ArrowUp','ArrowDown'].includes(e.key))return;
      e.preventDefault();
      const d=['ArrowRight','ArrowUp'].includes(e.key)?1:-1;
      const step=i===3 ? 1 : i===2 ? 0.1 : i===1&&mode!=='goal'?50:500;
      const v=Math.min(limit,Math.max(min,+(get()+d*step).toFixed(2)));input.value=format(v);set(v);
    };
    let original=get();
    input.onfocus=()=>{original=get();input.value=String(original);input.select()};
    input.oninput=()=>{
      const s=input.value.trim().replace(/\s/g,'').replace(/,(?=\d{3}(?:,|\.|$))/g,'').replace(',','.');
      const valid=(i===3?/^\d+$/:/^(?:\d+\.?\d{0,2}|\.\d{1,2})$/).test(s)&&+s>=min&&+s<=limit;
      invalid(!valid);if(valid)set(+s);
    };
    input.onblur=()=>{
      if(input.getAttribute('aria-invalid')==='true'){set(original);toast('Use '+(i===3?'a whole number ':'a value ')+'between '+min+' and '+format(limit)+'. Previous valid value restored.');}
      input.value=format(get());invalid(false)
    };
    input.onkeydown=e=>{if(e.key==='Enter')input.blur()};
    if(i===3){
      const sel=box.querySelector('select');sel.value=unit;
      sel.onchange=()=>{if(+sel.value===12&&data.values[3]%12){sel.value=1;toast('Choose a multiple of 12 months to display whole years.');return}data.years=+sel.value===12;render()};
    }
  });
  update();
}
function update(){
  if(advanced(mode)){if(!extraUpdate()){refreshStudy();return}}
  else result=compute(mode,state[mode]);
  const out=$('#output'),text=answerText(result);
  out.textContent=text;
  if(text.includes('.')&&!result.percent&&!result.answerUnit){
    const [whole,decimal]=text.split('.');
    const small=document.createElement('span');small.className='cents';small.textContent='.'+decimal;
    out.textContent=whole;out.append(small);
  }
  result.metrics.forEach((v,i)=>{$('#val'+(i+1)).textContent=metricText(result,i)});
  refreshStudy();
  $('#chartTitle').textContent=mode==='loan'&&result.term<state.loan.values[3]?'Paid off in '+result.term+' months':modes[mode].title;
  if(table)drawTable();else draw();
  fit();
}
function fit(){
  const out=$('#output');out.style.fontSize='';
  const max=$('.mainlabel').clientWidth;
  if(out.scrollWidth>max)out.style.fontSize=(parseFloat(getComputedStyle(out).fontSize)*max/out.scrollWidth*.97)+'px';
  for(const v of all('.totals strong'))v.style.fontSize='';
  const row=$('.totals');
  if(row.scrollWidth>row.clientWidth)for(const v of all('.totals strong'))v.style.fontSize='.9rem'
}
function view(t){
  table=t;$('#chart').hidden=t;$('#schedule').hidden=!t;$('.legend').hidden=t;
  $('#graph').setAttribute('aria-pressed',!t);$('#table').setAttribute('aria-pressed',t);update();
}
$('#graph').onclick=()=>view(false);$('#table').onclick=()=>view(true);
function headers(){
  return result.heads||(mode==='loan'?['Month','Balance','Original balance','Interest to date','Payment']:['Month','Total value','Contributions','Interest to date','Deposit']);
}
function drawTable(){
  const sheet=result.sheet||result.rows;
  $('#schedule').innerHTML='<table><thead><tr>'+headers().map(h=>'<th scope="col">'+h+'</th>').join('')+'</tr></thead><tbody>'+sheet.map(row=>'<tr'+(result.highlight===row[0]?' class="selected"':'')+'>'+row.map((v,i)=>'<td>'+(i===0||i===result.rawColumn?v:money(v))+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
  const target=$('#schedule tr.selected');
  $('#schedule').scrollTop=target?Math.max(0,target.offsetTop-94):0;
}
$('#download').onclick=()=>{
  if(!result)return;
  const csv=[headers().map((h,i)=>i&&i!==result.rawColumn?h+' ('+currency+')':h).join(','),...(result.sheet||result.rows).map(row=>row.map((v,i)=>i&&i!==result.rawColumn?v.toFixed(2):v).join(','))].join('\r\n');
  const a=document.createElement('a');a.href=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));a.download='Vela-'+mode+'-'+currency+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),5000);
};
let geom;
const chart=$('#chart'), tooltip=$('#tooltip');
function draw(){
  if(!result||table||!chart.clientWidth)return;
  const w=chart.clientWidth,h=chart.clientHeight,rows=result.rows,n=rows.length-1;
  const values=rows.flatMap(r=>[r[1],r[2]]);
  const highest=Math.max(0,...values),lowest=Math.min(0,...values);
  const span=highest-lowest||100;
  const pow=10**Math.floor(Math.log10(span/4));
  const step=Math.ceil(span/4/pow*2)/2*pow;
  const low=Math.floor(lowest/step),high=Math.max(low+1,Math.ceil((highest||(!lowest?100:0))/step));
  const max=step*high,min=step*low;
  const tick=v=>(v<0?'−':'')+symbols[currency]+' '+compact(Math.abs(v));
  const left=Math.max(44,...Array.from({length:high-low+1},(_,i)=>tick((i+low)*step).length*7.5+9)),end=w-12,bottom=h-30;
  const x=i=>left+(end-left)*(result.numericAxis?rows[i][0]/rows[n][0]:i/n), y=v=>bottom-(bottom-14)*(v-min)/(max-min);
  geom={x,y,left,end,bottom,n};
  const line=k=>rows.map((r,i)=>(i?'L':'M')+x(i).toFixed(2)+' '+y(r[k]).toFixed(2)).join('');
  let svg='<defs><linearGradient id="area" x1="0" y1="0" x2="0" y2="1"><stop stop-color="var(--line)" stop-opacity=".35"/><stop offset="1" stop-color="var(--line)" stop-opacity=".015"/></linearGradient></defs>';
  for(let i=low;i<=high;i++){
    const yy=y(step*i);svg+='<path stroke="var(--track)" stroke-dasharray="'+(i?'3 5':'none')+'" opacity=".8" d="M'+left+' '+yy+' H'+end+'"/><text fill="var(--muted)" font-size="12" y="'+(yy+4)+'" x="0">'+tick(step*i)+'</text>';
  }
  const years=!result.unit&&n>=24&&n%12===0,units=years?n/12:n;
  const count=Math.min(w<440?3:5,units);
  for(let i=0;i<=count;i++){
    const v=Math.round(i*units/count);
    const tickText=result.numericAxis?compact(rows[n][0]*i/count):v?(result.short?result.short+' ':years?'Yr ':'Mo ')+rows[v*(years?12:1)][0]/(years?12:1):'Now';
    svg+='<text fill="var(--muted)" font-size="12" x="'+(i===count?end+5:x(v*(years?12:1)))+'" y="'+(h-4)+'" text-anchor="'+(i===count?'end':'middle')+'">'+tickText+'</text>';
  }
  const p=line(1);
  svg+='<path d="'+p+' L'+end+' '+y(0)+' H'+left+' Z" fill="url(#area)"/>';
  svg+='<path d="'+line(2)+'" fill="none" stroke="var(--faint)" stroke-width="2" stroke-dasharray="6 6"/>';
  svg+='<path d="'+p+'" fill="none" stroke="var(--line)" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"/>';
  svg+='<circle cx="'+end+'" cy="'+y(rows[n][1])+'" r="9" fill="var(--line)" opacity=".15"/><circle cx="'+end+'" cy="'+y(rows[n][1])+'" r="5" fill="var(--line)" stroke="var(--card)" stroke-width="2"/><g id="marker"></g>';
  if(result.highlight){
    const k=result.highlight,px=x(k);
    svg+='<path d="M'+px+' 12V'+bottom+'" stroke="var(--line)" stroke-dasharray="3 5" opacity=".55"/><circle cx="'+px+'" cy="'+y(rows[k][1])+'" r="5" fill="var(--line)" stroke="var(--card)" stroke-width="2"/>';
  }
  $('#canvas').innerHTML=svg;tooltip.hidden=true;viewIndex=-1;
}
function point(index){
  if(!geom||!result)return;
  const {x,y,n,bottom}=geom;
  viewIndex=Math.min(n,Math.max(0,index));
  const row=result.rows[viewIndex],px=x(viewIndex);
  $('#marker').innerHTML='<path d="M'+px+' 8 V'+bottom+'" stroke="var(--muted)" stroke-dasharray="3 4"/><circle cx="'+px+'" cy="'+y(row[1])+'" r="5" stroke="var(--card)" fill="var(--line)" stroke-width="2"/>';
  tooltip.hidden=false;
  tooltip.innerHTML='<b>'+(viewIndex?(result.unit||'Month')+' '+row[0]:'Now')+'</b><div>'+$('#series1').textContent+' · '+money(row[1])+'</div><div>'+$('#series2').textContent+' · '+money(row[2])+'</div>';
  tooltip.style.left=Math.max(0,Math.min(chart.clientWidth-tooltip.offsetWidth,px<chart.clientWidth*.5?px+12:px-tooltip.offsetWidth-12))+'px';
  tooltip.style.top=(y(row[1])<bottom*.52?bottom-tooltip.offsetHeight-8:4)+'px';
}
chart.onpointermove=chart.onpointerdown=e=>{if(geom&&result){
    const pos=e.clientX-chart.getBoundingClientRect().left;
    const index=result.numericAxis?result.rows.reduce((best,r,k)=>Math.abs(geom.x(k)-pos)<Math.abs(geom.x(best)-pos)?k:best,0):Math.round((pos-geom.left)/(geom.end-geom.left)*geom.n);
    point(index)
  }};
function hidePoint(){tooltip.hidden=true;if($('#marker'))$('#marker').replaceChildren();viewIndex=-1}
chart.onpointerleave=e=>{if(e.pointerType!=='touch')hidePoint()};chart.onblur=hidePoint;
chart.onkeydown=e=>{if(e.key==='Escape')hidePoint();if(['ArrowRight','ArrowLeft'].includes(e.key)){e.preventDefault();point(viewIndex<0?0:viewIndex+(e.key==='ArrowRight'?1:-1))}};
new ResizeObserver(()=>{draw();fit()}).observe($('.plot'));
const dialog=$('#modal'),content=$('#content');
function openDialog(title){
  $('#modalTitle').textContent=title;content.replaceChildren();if(!dialog.open)dialog.showModal();
}
$('#close').onclick=()=>dialog.close();
dialog.onclick=e=>{if(e.target===dialog){const r=dialog.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)dialog.close()}};
all('.info').forEach(b=>b.onclick=()=>{
  openDialog("How it's calculated");
  if(advanced(mode)){
    if(!result){content.textContent=$('#warning').textContent;return}
    content.innerHTML='<p class="formula"></p><p class="explanation"></p><p>Figures are rounded for display. Currency labels do not convert amounts.</p>';
    $('.formula').textContent=result.formula;$('.explanation').textContent=result.explanation;
    return
  }
  const desc={
    investment:'Each month, the opening balance earns interest. Your contribution is added at the end of the month. Total contributions include your initial investment.',
    loan:'The payment covers a fixed-rate loan over your chosen term. Extra payments reduce the balance sooner. The last payment is capped at the amount still owed. The original schedule shows the balance without extra payments.',
    goal:'The calculator finds the equal monthly deposit needed to reach your target. Deposits are added at month-end. If your current savings can reach the goal on their own, the required deposit is zero.'
  };
  const [a,b,r,n]=state[mode].values;
  content.innerHTML='<p>'+desc[mode]+'</p><p>The annual rate of '+r+'% is divided by 12 and applied monthly for '+n+' months. Values are rounded for display only.</p><p>These estimates assume a constant rate and exclude fees, taxes and inflation. Changing currency changes the label only.</p>';
});
function count(){$('#count').textContent=saved.length;$('#count').hidden=!saved.length}
function persist(){
  count();
  try{localStorage.setItem(storageKey,JSON.stringify(saved));return true}catch{return false}
}
$('#save').onclick=()=>{
  if(!result)return;
  openDialog('Save scenario');
  content.innerHTML='<form><label>Scenario name<input required maxlength="60" id="name" autocomplete="off"></label><p>Saved in this browser on this device.</p><button class="primary">Save scenario</button></form>';
  const name=$('#name');name.value=modes[mode].name+' '+(saved.length+1);name.focus();name.select();
  content.querySelector('form').onsubmit=e=>{
    e.preventDefault();if(!name.value.trim()){name.focus();return}
    saved.unshift({name:name.value.trim(),currency,mode,...(advanced(mode)?{data:structuredClone(state[mode])}:{values:[...state[mode].values],years:state[mode].years})});
    dialog.close();toast(persist()?'Scenario saved':'Storage unavailable. Saved for this session only.');
  };
};
function listSaved(){
  openDialog('Saved scenarios');
  if(!saved.length)content.innerHTML='<p>Save a scenario to revisit its inputs and results here.</p>';
  saved.forEach((s,i)=>{
    const row=document.createElement('div');row.className='record between';
    row.innerHTML='<button><strong></strong><small></small></button><button class="square">'+icon('Trash2')+'</button>';
    row.querySelector('strong').textContent=s.name;
    const calc=compute(s.mode,s.data||s);
    row.querySelector('small').textContent=(calc.answerLabel||modes[s.mode].answer)+' · '+answerText(calc,s.currency);
    row.firstChild.onclick=()=>{mode=s.mode;currency=s.currency;state[mode]=advanced(mode)?structuredClone(s.data):{values:[...s.values],years:s.years};dialog.close();render()};
    row.lastChild.setAttribute('aria-label','Delete '+s.name);
    row.lastChild.onclick=()=>{if(row.lastChild.textContent!=='Delete'){row.lastChild.textContent='Delete';row.lastChild.style.width='67px';return}saved.splice(i,1);if(!persist())toast('Browser storage unavailable');listSaved()};
    content.append(row);
  });
}
$('#saved').onclick=listSaved;
let curves='';
for(let i=0;i<60;i++){
  const t=i/59;
  curves+='<path stroke-width=".85" opacity="'+(.45+.45*Math.sin(t*3.14))+'" d="M0 '+(124+90*t)+' C210 '+(184+60*t)+' 268 '+(11+195*t)+' 430 '+(91+37*t)+' S592 '+(139-173*t)+' 732 '+(5+107*t)+'"/>';
}
$('#ribbons').innerHTML=curves;
count();
