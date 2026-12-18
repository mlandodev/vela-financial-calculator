const assert=require('node:assert/strict');
const {extraCalc,extraModes,methods}=require('../dist/methods.js');
let runs=0;
function run(mode,changes={}){
  runs++;
  const data={...extraModes[mode].defaults,...changes};
  return extraCalc(mode,data);
}
function eq(a,b){assert.ok(Math.abs(a-b)<1e-6, a+' ≠ '+b)}
eq(run('npv',{cost:100,rate:10,flows:[110]}).answer,0);
eq(run('npv',{cost:100,rate:10,flows:[110,-121,133.1]}).answer,0);
eq(run('npv',{cost:100,rate:0,flows:[100,-20,10]}).answer,-10);
eq(run('npv',{cost:1000,rate:10,flows:[100,200,300]}).answer,100/1.1+200/1.21+300/1.331-1000);
eq(run('npv',{cost:1000,rate:10,flows:[0,0,0]}).answer,-1000);
eq(run('fv',{principal:1000,payment:100,years:2,rate:10}).answer,1420);
eq(run('fv',{principal:1000,payment:100,years:2,rate:10,timing:'start'}).answer,1441);
eq(run('fv',{principal:0,payment:100,years:3,frequency:12,rate:0}).answer,3600);
eq(run('interest',{principal:1000,years:1.5,rate:10,kind:'simple'}).answer,150);
eq(run('interest',{principal:1000,years:2,rate:10,frequency:1}).answer,210);
eq(run('interest',{principal:1000,years:2,final:1210,frequency:1,solve:'rate'}).answer,10);
eq(run('interest',{principal:1000,years:2,final:1210,kind:'simple',solve:'rate'}).answer,10.5);
for(const frequency of [1,2,4,12,52,365]){
  for(const rate of [0,0.1,10,15]){
    let fv=50000;
    for(let i=0;i<frequency*5;i++)fv*=1+rate/100/frequency;
    eq(run('fv',{frequency,rate}).answer,fv);
    eq(run('interest',{frequency,rate}).answer,fv-50000);
    eq(run('interest',{frequency,solve:'rate',final:fv}).answer,rate);
    for(const timing of ['start','end']){
      let bal=50000;
      for(let i=0;i<frequency*5;i++)bal=(bal+(timing==='start'?100:0))*(1+rate/100/frequency)+(timing==='end'?100:0);
      eq(run('fv',{frequency,rate,payment:100,timing}).answer,bal);
    }
  }
}
for(const [method,expected] of Object.entries({straight:20000,diminishing:36000,double:48000,accelerated:36000,switch:48000,sum:100000/3,units:24000,hours:24000})){
  const d=run('dep',{method});
  eq(d.answer,expected);
  for(const [year,opening,exp,acc,book] of d.sheet){
    eq(opening-exp,book);eq(acc+book,120000);assert.ok(book>=20000);assert.ok(exp>=0);
    eq(run('dep',{year,method}).answer,exp);
  }
}
eq(run('dep',{method:'diminishing',rate:20,year:2}).answer,19200);
eq(run('dep',{method:'straight',year:5}).metrics[1],20000);
eq(run('dep',{method:'switch',residual:0,year:5}).metrics[1],0);
eq(run('dep',{method:'double',year:5}).metrics[1],20000);
eq(run('dep',{method:'sum',year:5}).metrics[1],20000);
eq(run('dep',{method:'hours',year:3,usage:[0,0,4000,0,0]}).answer,4000);
eq(run('dep',{method:'units',year:5}).metrics[1],20000);
eq(run('dep',{method:'diminishing',rate:100,year:2}).answer,0);
eq(run('dep',{method:'straight',residual:120000}).answer,0);
assert.ok(run('dep',{method:'units',capacity:100}).error);
assert.ok(run('dep',{residual:150000}).error);
eq(run('dep',{method:'diminishing',autoRate:true,cost:100000,residual:25000,life:2,year:1}).answer,50000);
eq(run('dep',{method:'diminishing',autoRate:true,year:5}).metrics[1],20000);
assert.ok(run('dep',{method:'diminishing',autoRate:true,residual:0}).error);
eq(run('fv',{frequency:12,years:1/12,rate:12,principal:1000}).answer,1010);
eq(run('interest',{kind:'simple',years:1/12,rate:12,principal:1000}).answer,10);
assert.ok(run('fv',{frequency:1,years:1/12}).error);
console.log(runs+' new scenarios passed');
