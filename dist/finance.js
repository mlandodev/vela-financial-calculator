function calculate(mode, values){
  const [start,second,annual,n]=values;
  const rate=annual/1200;
  const factor=rate ? Math.expm1(n*Math.log1p(rate))/rate : n;
  const loan=mode==='loan', goal=mode==='goal';
  const required=loan?(rate ? start*rate/(-Math.expm1(-n*Math.log1p(rate))) : start/n):0;
  const monthly=loan?Math.min(required+second,start*(1+rate)):goal?Math.max(0,(second-start)/factor-start*rate):second;
  let balance=start, invested=start, interest=0, paid=0,term=n;
  const rows=[[0,start,loan?start:invested,0,0]];
  for(let m=1;m<=n;m++){
    const earned=balance*rate;
    interest+=earned;
    let cash=monthly;
    if(loan){
      // Evaluate the outstanding annuity directly to avoid accumulating
      // rounding errors over long terms. Deduct the value of extra payments.
      const base=rate ? required*(-Math.expm1(-(n-m)*Math.log1p(rate)))/rate : required*(n-m);
      const extras=second*(rate ? Math.expm1(m*Math.log1p(rate))/rate : m);
      const next=Math.max(0,base-extras);
      cash=next>1e-7 ? monthly : balance+earned;
      balance=next>1e-7 ? next : 0;
      paid+=cash;
      if(!balance && term===n)term=m;
      rows.push([m,balance,base,interest,cash]);
    }else{
      invested+=cash;
      balance=invested+interest;
      rows.push([m,balance,invested,interest,cash]);
    }
  }
  return {rows,term,monthly,answer:loan||goal?monthly:balance,metrics:loan?[paid,interest]:[invested,interest]};
}
if(typeof module!=='undefined')module.exports=calculate;
