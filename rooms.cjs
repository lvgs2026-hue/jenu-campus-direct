const {fresh,commit,snapshot}=require('./sync.cjs')
const {randomInt,randomUUID}=require('node:crypto')
const timeout=45000
function player(d){
  if(!d||!Number.isFinite(d.x)||!Number.isFinite(d.z)||Math.abs(d.x)>650||Math.abs(d.z)>650||![0,1].includes(d.s))return
  const num=(v,m)=>Number.isFinite(v)?Math.max(-m,Math.min(m,v)):0
  const b=Array.isArray(d.b)&&d.b.length===7&&d.b.every(Number.isFinite)?d.b:null
  return {x:d.x,z:d.z,y:num(d.y,49),a:num(d.a,1e5),s:d.s,p:num(d.p,16),j:num(d.j,3),n:typeof d.n==='string'?d.n.slice(0,10):'同学',b,w:!!d.w,g:!!d.g,v:num(d.v,1)}
}
// A private per-visit key stays with each player. Invitees only receive public avatar IDs.
function apply(prev,input,now=Date.now()){
  const {op,key,rev,cmd}=input,d=player(input.d)
  if(!d||typeof key!=='string'||!/^[0-9a-f]{32}$/.test(key)||!['create','join','leave','sync'].includes(op))return {error:'请求格式错误'}
  const live=(prev?.players||[]).filter(p=>p.at>now-timeout)
  if(op==='create'&&live.length)return {collision:true}
  if(op!=='create'&&!live.length)return {error:'房间不存在或已关闭'}
  const state=op==='create'?{scene:fresh(),players:[]}:prev
  state.players=live
  let member=live.find(p=>p.key===key)
  if(op==='leave'){
    if(!member)return {error:'已离开房间'}
    state.players=live.filter(p=>p!==member)
    if(!state.players.length)state.scene=fresh()
    return {state,reply:{left:true}}
  }
  if(!member){
    if(op==='sync')return {error:'已离开房间，请重新加入'}
    if(live.length>=12)return {error:'房间已满'}
    member={id:randomUUID(),key,ack:0}
    live.push(member)
  }
  member.at=now
  member.d=d
  if(op==='sync'&&cmd&&Number.isSafeInteger(cmd.id)&&cmd.id>member.ack){
    if(cmd.a?.[0]===d.s){
      const scene=state.scene,k=d.s
      state.scene={...scene,round:scene.round.slice(),cuts:scene.cuts.slice()}
      state.scene.cuts[k]=scene.cuts[k].slice()
      commit(state.scene,cmd.a,now)
    }
    member.ack=cmd.id
  }
  return {state,reply:{ack:member.ack,list:live.filter(p=>p!==member).map(p=>({...p.d,id:p.id})),snap:snapshot(state.scene,rev)}}
}
async function exchange(store,input){
  for(let step=0;step<7;step++){
    const code=input.op==='create'?String(randomInt(100000,1000000)):input.room
    if(typeof code!=='string'||!/^\d{6}$/.test(code))return {error:'房间号格式错误'}
    const item=await store.read(code)
    const result=apply(item?.data,input)
    if(result.error)return {error:result.error}
    if(result.collision)continue
    if(await store.write(code,result.state,item?.etag))return {code,...result.reply}
  }
  return {busy:true}
}
function memory(){
  const rooms=new Map()
  setInterval(()=>{for(const [k,item] of rooms)if(!item.data.players.some(p=>p.at>Date.now()-timeout))rooms.delete(k)},30000).unref()
  return {
    async read(code){
      const entry=rooms.get(code)
      if(entry)return {etag:entry.etag,data:{scene:entry.data.scene,players:structuredClone(entry.data.players)}}
    },
    async write(code,data,etag){
      if(rooms.get(code)?.etag!==etag)return false
      if(!etag&&rooms.size>=150)throw Error('busy')
      rooms.set(code,{etag:randomUUID(),data});return true
    }
  }
}
module.exports={exchange,memory}
