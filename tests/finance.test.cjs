const assert = require('node:assert/strict');
const calculate = require('../dist/finance.js');
function matches(a,b){assert.ok(Math.abs(a-b)<0.0001+Math.abs(b)*1e-10, a+' differs from '+b)}
for (const months of [1,2,12,60,180,360,600]) {
 for (const annual of [0,0.01,8,10,11,40]) {
  const r=annual/1200, f=(1+r)**months;
  const inv=calculate('investment',[50000,2500,annual,months]);
  matches(inv.answer,50000*f+2500*(r?(f-1)/r:months));
  const goal=calculate('goal',[1000,500000,annual,months]);
  matches(goal.rows.at(-1)[1],Math.max(1000*f,500000));
  for(const extra of [0,50,10000,1e9]) {
   const loan=calculate('loan',[250000,extra,annual,months]);
   matches(loan.answer,Math.min(250000*(1+r),(r?250000*r*f/(f-1):250000/months)+extra));
   matches(loan.metrics[0],250000+loan.metrics[1]);
   assert.equal(loan.rows.at(-1)[1],0);
   for(let m=1;m<=months;m++){
    const row=loan.rows[m], prev=loan.rows[m-1];
    matches(row[1],prev[1]*(1+r)-row[4]);
    assert.ok(row[1]>=0 && row[1]<=row[2]);
   }
  }
 }
}
const stress=calculate('loan',[1e9,0,40,600]);
matches(stress.rows.at(-1)[4],stress.monthly);
assert.equal(calculate('goal',[8000,1000,0,12]).answer,0);
console.log('254 financial scenarios passed');
