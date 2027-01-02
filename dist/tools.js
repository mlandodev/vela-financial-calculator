const advanced=key=>Object.hasOwn(extraModes,key);
const fresh=key=>advanced(key)?structuredClone(modes[key].defaults):{values:[...modes[key].defaults],years:true};
function compute(key,data){return Object.hasOwn(newModes,key)?financialCalc(key,data):advanced(key)?extraCalc(key,data):calculate(key,data.values)}
function savedValid(o){
  if(!o||!Object.hasOwn(modes,o.mode)||!Object.hasOwn(symbols,o.currency))return false;
  if(!advanced(o.mode))return Array.isArray(o.values)&&o.values.length===4&&o.values.every(Number.isFinite)&&o.values[3]>0&&o.values[3]<=600;
  const d=o.data;
  if(!d||!Object.keys(extraModes[o.mode].defaults).every(k=>Object.hasOwn(d,k)))return false;
  if(o.mode==='dep')return Object.hasOwn(methods,d.method)&&Number.isInteger(d.life)&&d.life>=1&&d.life<=100&&Number.isInteger(d.year)&&d.year>=1&&d.year<=d.life&&Array.isArray(d.usage);
  if(['npv','irr','payback'].includes(o.mode))return Array.isArray(d.flows)&&d.flows.length>0&&d.flows.length<=100&&d.flows.every(Number.isFinite);
  if(Object.hasOwn(newModes,o.mode)){
    return Object.entries(newModes[o.mode].defaults).every(([k,v])=>typeof v==='number'?Number.isFinite(d[k]):typeof d[k]==='string')&&(!('years' in d)||(d.years>0&&d.years<=100))&&(!('frequency' in d)||Object.hasOwn(frequencies,d.frequency));
  }
  return Number.isFinite(d.years)&&d.years>0&&d.years<=100&&Object.hasOwn(frequencies,d.frequency);
}
function extraFields(){
  const root=$('#fields'), d=state[mode];
  root.classList.add('extra');
  function el(tag,cls,parent=root,txt=''){
    const node=document.createElement(tag);node.className=cls;node.textContent=txt;parent.append(node);return node;
  }
  function choice(key,label,options,numeric=false){
    const row=el('label','optRow'),caption=el('span','',row,label);
    const wrap=el('div','choice',row), select=el('select','',wrap);select.setAttribute('aria-label',label);
    for(const [k,v] of Object.entries(options))select.add(new Option(v,k));
    select.value=d[key];wrap.insertAdjacentHTML('beforeend',icon('ChevronDown'));
    select.onchange=()=>{d[key]=numeric?+select.value:select.value;render()};
  }
  function field(key,label,opts={}){
    const {parent=root,min=0,max=1e9,suffix='',obj=d,whole=false,isMoney=!suffix,done}=opts;
    const row=el('label','valueRow',parent);el('span','',row,label);
    const box=el('span','fieldBox',row);
    if(isMoney)el('span','',box,symbols[currency]);
    const input=el('input','',box);input.setAttribute('aria-label',label);
    input.type='text';input.inputMode=min<0?'text':whole?'numeric':'decimal';
    input.maxLength=18;input.autocomplete='off';
    if(suffix)el('span','',box,suffix);
    const format=()=>obj[key].toLocaleString('en-US',{maximumFractionDigits:6});
    input.value=format();
    input.onfocus=()=>{input.value=String(obj[key]);input.select()};
    function read(){
      const s=input.value.trim().replace(/\s/g,'').replace(/,(?=\d{3}(?:,|\.|$))/g,'').replace(',','.');
      const valid=(whole?/^\d+$/:isMoney?/^-?(?:\d+\.?\d{0,2}|\.\d{1,2})$/:/^-?(?:\d+\.?\d{0,6}|\.\d{1,6})$/).test(s)&&+s>=min&&+s<=max;
      input.setAttribute('aria-invalid',!valid);box.classList.toggle('invalid',!valid);
      if(!valid){input.dataset.error=label+' must be '+(whole?'a whole number ':'')+'between '+min+' and '+number(max,0)+'.';update();return false}
      obj[key]=+s;
      if(key==='life'){d.year=Math.min(d.year,d.life);while(d.usage.length<d.life)d.usage.push(0)}
      if(key!=='length')update();return true;
    }
    input.oninput=read;
    input.onkeydown=e=>{if(e.key==='Enter')input.blur()};
    input.onblur=()=>{if(input.getAttribute('aria-invalid')!=='true'){input.value=format();if(done)done()}};
    return input;
  }
  const pct={suffix:'%',max:100};
  if(['npv','irr','payback'].includes(mode)){
    if(mode==='payback')choice('kind','Method',{simple:'Simple',discounted:'Discounted'});
    field('cost','Initial outlay');
    if(mode==='npv'||d.kind==='discounted')field('rate','Discount rate',{...pct,min:-50,max:500});
    const caption=el('div','between subhead');el('span','',caption,'Annual cash flows');
    const add=el('button','quiet',caption);add.innerHTML=icon('Plus')+'Add year';add.disabled=d.flows.length>=100;
    add.onclick=()=>{d.flows.push(0);render();const last=$('#entries').lastChild.querySelector('input');last.focus({preventScroll:true});$('#entries').scrollTop=$('#entries').scrollHeight};
    const list=el('div','entries');list.id='entries';
    d.flows.forEach((flow,k)=>{
      const row=el('div','flow',list);
      field(k,'Year '+(k+1),{obj:d.flows,parent:row,min:-1e9});
      const del=el('button','quiet',row);del.innerHTML=icon('X');del.setAttribute('aria-label','Remove year '+(k+1));del.disabled=d.flows.length===1;
      del.onclick=()=>{
        d.flows.splice(k,1);
        render();
        // The removed button is gone. Focus the next amount, or the previous one at the end.
        const index=Math.min(k,d.flows.length-1);
        $('#entries').querySelectorAll('input')[index].focus();
      };
    });
    el('p','help',root,'Use a minus sign for future expenses. Include any resale value in the last year.');
  }else if(Object.hasOwn(newModes,mode)){advancedFields(mode,d,field,choice)}else if(mode==='dep'){
    const use=['units','hours'].includes(d.method);
    choice('method','Method',methods);
    field('cost','Asset cost',{min:0.01});field('residual','Residual value');
    field('life','Useful life',{min:1,max:100,whole:true,suffix:'years',done:()=>{
      if($('#reportYear').options.length!==d.life)render();
    }});
    if(d.method==='diminishing'){
      const toggle=el('label','checkLine');
      const check=el('input','',toggle);check.type='checkbox';check.checked=!!d.autoRate;
      el('span','',toggle,'Calculate the rate from residual value');
      check.onchange=()=>{d.autoRate=check.checked;render()};
      if(!d.autoRate)field('rate','Annual rate',pct);
    }
    if(use){
      const hours=d.method==='hours';
      field('capacity',hours?'Lifetime hours':'Lifetime units',{min:1,whole:true,isMoney:false});
      const holder=el('details','usage');el('summary','',holder,hours?'Hours by year':'Units by year');holder.open=true;
      const list=el('div','entries',holder);
      for(let k=0;k<d.life;k++)field(k,'Year '+(k+1),{obj:d.usage,parent:list,whole:!hours,isMoney:false});
    }
    choice('year','Reporting year',Object.fromEntries(Array.from({length:d.life},(_,i)=>[i+1,'Year '+(i+1)])),true);
    root.lastChild.querySelector('select').id='reportYear';
  }else{
    const fv=mode==='fv', solve=!fv&&d.solve==='rate', simple=!fv&&d.kind==='simple';
    if(!fv){
      choice('kind','Interest method',{compound:'Compound',simple:'Simple'});
      choice('solve','Calculate',{interest:'Interest earned',rate:'Annual rate'});
    }
    field('principal',fv?'Present value':'Principal',{min:solve ? 0.01 : 0});
    if(fv)field('payment','Deposit per period');
    if(solve)field('final','Final balance',{min:0.01});
    else field('rate','Annual rate',{...pct,min:fv?-50:0});
    const useMonths=!!d.months;
    const term={length:useMonths?Math.round(d.years*12):d.years};
    const entry=field('length','Term',{obj:term,suffix:useMonths?'months':'years',min:useMonths?1:0.001,max:useMonths?1200:100,whole:useMonths});
    const control=entry.oninput;
    entry.oninput=()=>{if(control()){d.years=term.length/(useMonths?12:1);update()}};
    const wrap=entry.nextElementSibling;
    wrap.className='unit';wrap.insertAdjacentHTML('beforeend',icon('ChevronDown'));
    const unit=el('select','',wrap);unit.setAttribute('aria-label','Term unit');
    unit.add(new Option('Years','years'));unit.add(new Option('Months','months'));
    unit.value=useMonths?'months':'years';
    unit.onchange=()=>{
      if(!useMonths&&Math.abs(d.years*12-Math.round(d.years*12))>1e-7){unit.value='years';toast('Enter a term equivalent to whole months.');return}
      d.months=!useMonths;render();
    };
    if(!simple)choice('frequency','Compounding',frequencies,true);
    if(fv)choice('timing','Deposits',{end:'End of period',start:'Start of period'});
  }
}
function extraUpdate(){
  const d=state[mode],bad=$('#fields input[aria-invalid=true]');
  let err=bad?.dataset.error;
  if(!err){result=compute(mode,d);err=result.error}
  if(!err&&(!Number.isFinite(result.answer)||!result.metrics.every(Number.isFinite)))err='These figures are too large to display. Try a shorter term.';
  $('#warning').hidden=!err;$('#warning').textContent=err||'';
  $('#pdf').disabled=$('#save').disabled=$('#download').disabled=!!err;
  $('#results').classList.toggle('problem',!!err);
  if(err){
    result=null;geom=null;$('#output').textContent='—';$('#val1').textContent=$('#val2').textContent='—';
    $('#hint').hidden=false;$('#hint').textContent=err;
    $('#canvas').replaceChildren();$('#schedule').replaceChildren();$('#tooltip').hidden=true;
    return false;
  }
  $('#lab1').textContent=result.labels[0];$('#lab2').textContent=result.labels[1];
  $('#series1').textContent=result.legend[0];$('#series2').textContent=result.legend[1];
  $('#outputLabel').textContent=result.answerLabel||modes[mode].answer;
  $('#hint').textContent=result.hint;$('#hint').hidden=false;
  return true;
}
