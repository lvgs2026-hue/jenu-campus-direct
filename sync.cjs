// Both transports use the same ordered scene history. One authority per room.
function fresh(){return {rev:0,round:[0,0],cuts:[[],[]]}}
function valid(a){return Array.isArray(a)&&[0,1].includes(a[0])&&Number.isSafeInteger(a[1])&&(a.length===2||a.length===5&&a.slice(2).every(x=>Number.isFinite(x)&&Math.abs(x)<1000))}
function commit(s,a){
 if(!valid(a))return false
 const [k,r,...hit]=a
 if(r!==s.round[k])return false
 if(!hit.length){s.round[k]++;s.cuts[k]=[]}
 else if(s.cuts[k].length<180)s.cuts[k].push(hit)
 else return false
 s.rev++;return true
}
function check(s){return s&&Number.isSafeInteger(s.rev)&&[0,1].every(k=>Number.isSafeInteger(s.round?.[k])&&Array.isArray(s.cuts?.[k])&&s.cuts[k].length<=180&&s.cuts[k].every(p=>Array.isArray(p)&&p.length===3&&valid([k,0,...p])))}
module.exports={fresh,commit,check}
