// Both transports use the same ordered scene history. One authority per room.
function fresh(){return {rev:0,round:[0,0],cuts:[[],[]]}}
function valid(a){return Array.isArray(a)&&[0,1].includes(a[0])&&Number.isSafeInteger(a[1])&&(a.length===2||a.length===5&&a.slice(2).every(x=>Number.isFinite(x)&&Math.abs(x)<1000))}
function commit(s,a,now=Date.now()){
 if(!valid(a))return false
 const [k,r,...hit]=a
 if(r!==s.round[k])return false
 if(!hit.length){s.round[k]++;s.cuts[k]=[]}
 else s.cuts[k].push([...hit,Math.max(now,s.cuts[k].at(-1)?.[3]||0)])
 s.rev++;return true
}
function check(s){return s&&Number.isSafeInteger(s.rev)&&[0,1].every(k=>Number.isSafeInteger(s.round?.[k])&&Array.isArray(s.cuts?.[k])&&s.cuts[k].every(p=>Array.isArray(p)&&(p.length===3||p.length===4&&Number.isSafeInteger(p[3])&&p[3]>=0)&&valid([k,0,...p.slice(0,3)])))}
// Each campus has an independent reset epoch. Only send the unseen suffix.
function cursor(s){return [s.rev,...s.round,...s.cuts.map(a=>a.length)]}
function snapshot(s,c){
 if(!Array.isArray(c)||c.length!==5||!c.every(n=>Number.isSafeInteger(n)&&n>=0))return c===s.rev?undefined:s
 const base=s.cuts.map((a,k)=>s.round[k]===c[1+k]&&c[3+k]<=a.length?c[3+k]:0)
 if(s.rev===c[0]&&base.every((n,i)=>n===s.cuts[i].length))return
 return {rev:s.rev,round:s.round,base,cuts:s.cuts.map((a,i)=>a.slice(base[i]))}
}
function merge(old,s){
 if(!check(s)||s.rev<=old.rev)return
 if(!s.base)return s
 for(let i=0;i<2;i++){
   if(s.base[i]!==0&&(s.round[i]!==old.round[i]||s.base[i]!==old.cuts[i].length))return
 }
 const cuts=s.cuts.map((delta,i)=>{
   if(!s.base[i])return delta
   const list=old.cuts[i]
   for(const p of delta)list.push(p)
   return list
 })
 return {rev:s.rev,round:s.round,cuts}
}
module.exports={fresh,commit,check,cursor,snapshot,merge}
