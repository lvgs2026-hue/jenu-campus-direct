const http=require('node:http'),fs=require('node:fs'),path=require('node:path')
const {exchange,memory}=require('./rooms.cjs')
const root=path.join(__dirname,'dist')
const types={'.js':'text/javascript; charset=utf-8','.html':'text/html; charset=utf-8','.css':'text/css; charset=utf-8','.hdr':'application/octet-stream','.jpg':'image/jpeg','.png':'image/png'}
const files=new Map()
for(const file of fs.readdirSync(root)){
 const mime=types[path.extname(file)]
 if(mime&&/^[a-z0-9_.-]+$/i.test(file))files.set('/'+file,{mime,data:fs.readFileSync(path.join(root,file))})
}
const db=memory()
const server=http.createServer(async(req,res)=>{
 const json=(code,data)=>{res.writeHead(code,{'Content-Type':'application/json;charset=utf-8'});res.end(JSON.stringify(data))}
 const url=req.url.split('?')[0]
 res.setHeader('Cache-Control','no-store')
 res.setHeader('X-Content-Type-Options','nosniff')
 res.setHeader('Referrer-Policy','no-referrer')
 try{
  if(url==='/room'){
    if(req.method!=='POST')return json(405,{error:'请通过游戏大厅加入'})
    if(req.headers.origin&&new URL(req.headers.origin).host!==req.headers.host)return json(403,{error:'请通过游戏大厅加入'})
    if(!req.headers['content-type']?.startsWith('application/json'))return json(415,{error:'格式错误'})
    let raw='',size=0
    for await(const b of req){size+=b.length;if(size>2048)return json(413,{error:'请求过长'});raw+=b.toString('binary')}
    const data=JSON.parse(Buffer.from(raw,'binary').toString())
    return json(200,await exchange(db,data))
  }
  if(!['GET','HEAD'].includes(req.method))return json(405,{})
  const file=files.get(url==='/'?'/index.html':url)
  if(!file)return json(404,{})
  res.writeHead(200,{'Content-Type':file.mime,'Content-Length':file.data.length,'Cache-Control':file.mime.startsWith('image/')?'public,max-age=86400':'no-cache'})
  res.end(req.method==='GET'?file.data:undefined)
 }catch{if(!res.headersSent)json(400,{error:'请求无效'})}
})
server.requestTimeout=10000;server.headersTimeout=8000
if(require.main===module){
 const port=Number(process.env.PORT)||18759
 server.listen(port,process.env.GAME_BIND||(process.env.RENDER?'0.0.0.0':'127.0.0.1'),()=>console.log('Game ready on '+port))
}
module.exports=server

