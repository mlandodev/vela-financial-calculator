const methods={
  straight:'Straight-line', diminishing:'Diminishing balance', double:'Double-declining balance',
  accelerated:'150% declining balance', switch:'Declining to straight-line',
  sum:'Sum-of-the-years’ digits', units:'Units of production', hours:'Machine hours'
};
const extraModes={
  npv:{name:'NPV',title:'Cumulative cash flow',answer:'Net present value (NPV)',defaults:{cost:100000,rate:10,flows:[30000,35000,40000,45000]}},
  fv:{name:'Future value',title:'Growth over time',answer:'Future value (FV)',defaults:{principal:50000,payment:0,rate:10,years:5,frequency:1,timing:'end'}},
  interest:{name:'Interest',title:'Balance over time',answer:'Interest earned',defaults:{kind:'compound',solve:'interest',principal:50000,final:75000,rate:10,years:5,frequency:12}},
  dep:{name:'Depreciation',title:'Asset value over time',answer:'Depreciation',defaults:{method:'straight',cost:120000,residual:20000,life:5,rate:30,year:1,capacity:100000,usage:[24000,22000,20000,18000,16000]}}
};
const annualLabels={unit:'Year',short:'Yr'};
function npvCalc(d){
  let net=-d.cost,nominal=-d.cost,discounted=0;
  const rows=[[0,net,nominal]],sheet=[[0,-d.cost,-d.cost,net]];
  d.flows.forEach((amount,i)=>{
    const value=amount===0?0:amount/(1+d.rate/100)**(i+1);
    discounted+=value;nominal+=amount;net=discounted-d.cost;
    // Discounting and summing introduce roundoff that scales with the amounts and period count.
    // Payback uses the sign of this balance, so avoid a fixed currency cutoff.
    const tolerance=Number.EPSILON*(i+2)*Math.max(d.cost,Math.abs(discounted));
    if(Math.abs(net)<tolerance)net=0;
    rows.push([i+1,net,nominal]);sheet.push([i+1,amount,value,net]);
  });
  return {...annualLabels,rows,sheet,answer:net,metrics:[d.cost,discounted],labels:['Initial outlay','PV of future flows'],legend:['Discounted','Undiscounted'],heads:['Year','Net cash flow','Present value','Running NPV'],
    hint:'Year 0 is today. The first cash flow occurs at the end of year 1.',
    formula:'NPV = −C₀ + Σ CFₜ ÷ (1 + r)ᵗ',
    explanation:'The initial outlay is subtracted today. Each future net cash flow is divided by (1 + the annual discount rate) raised to its year number. Enter costs as negative amounts and include any disposal proceeds in the final year.'};
}
const frequencies={1:'Annually',2:'Half-yearly',4:'Quarterly',12:'Monthly',52:'Weekly',365:'Daily'};
function growthCalc(mode,d){
  const fv=mode==='fv',simple=!fv&&d.kind==='simple',rateMode=!fv&&d.solve==='rate';
  const freq=simple?1:d.frequency, n=Math.round(d.years*freq);
  const years=d.years;
  if(!simple&&(n<1||Math.abs(years*freq-n)>1e-7))return {error:'Choose a term with a whole number of compounding periods.'};
  if(!simple&&n>1200&&!Number.isInteger(years))return {error:'Use whole years for schedules longer than 1,200 periods.'};
  let annual=d.rate/100;
  if(rateMode){
    annual=simple?(d.final/d.principal-1)/years:freq*Math.expm1(Math.log(d.final/d.principal)/n);
  }
  const i=annual/freq, pay=fv?d.payment:0, start=fv&&d.timing==='start';
  const rows=[[0,d.principal,d.principal]],sheet=[[0,d.principal,0,0,d.principal]];
  // Group very frequent compounding by year for the chart and table.
  const byYear=freq>12&&Number.isInteger(years);
  const step=byYear?freq:1;
  let balance=d.principal, paid=balance;
  const count=simple?Math.ceil(years):n;
  for(let k=1;k<=count;k+=step){
    const t=simple?Math.min(k,years):k+step-1;
    const opening=balance;
    const scale=simple?0:Math.expm1(t*Math.log1p(i));
    balance=simple?d.principal*(1+annual*t):d.principal*Math.exp(t*Math.log1p(i))+pay*(i?scale/i:t)*(start?1+i:1);
    if(rateMode && t===(simple?years:n))balance=d.final;
    paid=d.principal+pay*t;
    const index=byYear?t/freq:t;
    rows.push([index,balance,paid]);
    sheet.push([index,opening,pay*step,balance-opening-pay*step,balance]);
  }
  const period=byYear?'Year':({1:'Year',2:'Half-year',4:'Quarter',12:'Month',52:'Week',365:'Day'})[freq];
  const short=byYear?'Yr':({1:'Yr',2:'H',4:'Q',12:'Mo',52:'Wk',365:'Day'})[freq];
  const earned=balance-paid;
  const formula=fv&&pay&&i===0?'FV = P + PMT × n':
    rateMode?(simple?'r = (FV ÷ P − 1) ÷ t':'r = m × [(FV ÷ P)^(1 ÷ n) − 1]'):simple?'I = P × r × t':fv&&pay?'FV = P(1 + i)ⁿ + PMT × [(1 + i)ⁿ − 1] ÷ i'+(start?' × (1 + i)':''):fv?'FV = P × (1 + i)ⁿ':'I = P × [(1 + i)ⁿ − 1]';
  return {rows,sheet,unit:period,short,answer:rateMode?annual*100:fv?balance:earned,percent:rateMode,answerLabel:rateMode?'Annual interest rate':extraModes[mode].answer,
    metrics:fv?[paid,earned]:[rateMode?earned:d.principal,balance],
    labels:fv?['Total contributions','Interest earned']:[rateMode?'Interest earned':'Principal','Final balance'],
    legend:['Total value',fv?'Contributions':'Principal'],heads:[period,'Opening balance','Deposits','Interest','Closing balance'],
    hint:simple?'Simple interest is calculated only on the original principal.':(byYear?'Annual totals shown. ':'')+freq+' compounding '+(freq===1?'period':'periods')+' per year'+(pay?' with deposits at the '+(start?'start':'end')+' of each period.':'.'),
    formula,explanation:simple?'P is the original principal, r is the annual rate as a decimal and t is the number of years. FV is the final balance.':'P is the opening principal. The annual nominal rate r is divided by m compounding periods each year to give the periodic rate i. There are n periods in total. '+(fv?'PMT is the deposit each period. At 0% interest, future value equals the principal plus all deposits.':'The final balance FV assumes no additional deposits or withdrawals.')};
}
function depreciationCalc(d){
  const {cost,residual,life,method,year}=d;
  if(residual>cost)return {error:'Residual value cannot exceed asset cost.'};
  const use=method==='hours'||method==='units',qty=method==='hours'?'Hours':'Units';
  const base=cost-residual;
  const derived=method==='diminishing'&&d.autoRate;
  if(derived&&residual===0)return {error:'A calculated diminishing rate needs a positive residual value. Enter a rate manually for a zero residual.'};
  const rate=derived?-Math.expm1(Math.log(residual/cost)/life):method==='diminishing'?d.rate/100:method==='accelerated'?1.5/life:2/life;
  const rows=[[0,cost,0]],sheet=[];
  let balance=cost, total=0;
  for(let j=1;j<=life;j++){
    const opening=balance,remaining=opening-residual,left=life-j+1;
    let expense;
    if(use){
      const amount=d.usage[j-1];
      if(!Number.isFinite(amount)||amount<0)return {error:'Enter a non-negative amount for each year of use.'};
      total+=amount;
      if(total>d.capacity+1e-7)return {error:'Total '+qty.toLowerCase()+' exceed the estimated lifetime capacity.'};
      expense=base*amount/d.capacity;
    }else if(method==='straight')expense=base/life;
    else if(method==='sum')expense=base*left/(life*(life+1)/2);
    else if(method==='switch')expense=Math.max(opening*rate,remaining/left);
    else expense=opening*rate;
    expense=Math.max(0,Math.min(expense,remaining));
    balance=Math.max(residual,opening-expense);
    if(Math.abs(balance-residual)<1e-7)balance=residual;
    rows.push([j,balance,cost-balance]);
    sheet.push([j,opening,opening-balance,cost-balance,balance,...(use?[d.usage[j-1]]:[])]);
  }
  const selected=sheet[year-1];
  const formulas={straight:'(Cost − residual value) ÷ useful life',diminishing:'Opening book value × annual rate',double:'Opening book value × 2 ÷ useful life',accelerated:'Opening book value × 1.5 ÷ useful life',switch:'Higher of double-declining and remaining straight-line expense',sum:'(Cost − residual value) × remaining years ÷ sum of years',units:'(Cost − residual value) × annual units ÷ lifetime units',hours:'(Cost − residual value) × annual hours ÷ lifetime hours'};
  return {...annualLabels,rows,sheet,answer:selected[2],answerLabel:'Depreciation · Year '+year,metrics:[selected[3],selected[4]],labels:['Accumulated depreciation','Closing book value'],legend:['Book value','Accumulated depreciation'],heads:['Year','Opening value','Expense','Accumulated','Closing value',...(use?[qty]:[])],rawColumn:use?5:-1,
    highlight:year,hint:derived?'Annual rate of '+(rate*100).toFixed(4)+'% calculated from cost, residual value and useful life.':balance>residual+0.005?(use?'Unused capacity leaves book value above residual value.':'The fixed rate leaves book value above residual value. No final write-off is assumed.'):'Depreciation stops at residual value. Each row covers one full year.',
    formula:derived?'Rate = 1 − (residual value ÷ cost)^(1 ÷ useful life)':formulas[method],explanation:(derived?'Multiply the opening book value by this rate. ':'')+'The annual charge cannot reduce book value below residual value. Accumulated depreciation is the sum of charges through the selected year. '+(method==='sum'?'The denominator is useful life × (useful life + 1) ÷ 2. ':use?'Enter actual usage separately for each year. ':'')+'This schedule assumes full years, with no impairment, revaluation or changes in estimates.'};
}
function extraCalc(mode,data){
  if(mode==='npv')return npvCalc(data);
  if(mode==='dep')return depreciationCalc(data);
  return growthCalc(mode,data);
}
if(typeof module!=='undefined')module.exports={extraCalc,extraModes,methods};
