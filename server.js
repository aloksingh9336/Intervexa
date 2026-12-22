import {interviewTurn} from './interviewer.js'
import {createServer} from 'node:http'
import {DatabaseSync} from 'node:sqlite'
import {readFileSync} from 'node:fs'
import {randomBytes,scryptSync,timingSafeEqual} from 'node:crypto'
import {evaluate, catalog} from './practice.js'

const db=new DatabaseSync(process.env.DB || 'intervexa.db')
db.exec(`
 PRAGMA foreign_keys=ON;
 CREATE TABLE IF NOT EXISTS users(id INTEGER PRIMARY KEY,email TEXT UNIQUE,salt TEXT,hash BLOB,profile TEXT DEFAULT '{}');
 CREATE TABLE IF NOT EXISTS sessions(token TEXT PRIMARY KEY,uid INTEGER REFERENCES users ON DELETE CASCADE,expires INTEGER);
 CREATE TABLE IF NOT EXISTS attempts(id INTEGER PRIMARY KEY,uid INTEGER REFERENCES users ON DELETE CASCADE,created INTEGER,result TEXT);
 CREATE INDEX IF NOT EXISTS history ON attempts(uid,id);
`)
const sql=s=>db.prepare(s)
const nonce=()=>randomBytes(32).toString('hex')
const check=(ok,message='Invalid input',status=400)=>{if(!ok)throw Object.assign(new Error(message),{status})}
const files={'/voice.js':'text/javascript','/':'text/html','/app.js':'text/javascript','/style.css':'text/css'}
let windowEnd=0, count=0
export async function handle(req,res){
 const send=data=>res.end(JSON.stringify(data))
 res.setHeader('Cache-Control','no-store')
 res.setHeader('Content-Security-Policy',"default-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'self'")
 res.setHeader('Content-Type','application/json')
 try{
  if(Object.hasOwn(files,req.url)){
   res.setHeader('Content-Type',files[req.url]+'; charset=utf-8')
   return res.end(readFileSync(req.url==='/'?'index.html':req.url.slice(1)))
  }
  check(req.url==='/api'&&req.method==='POST'&&req.headers['content-type']==='application/json','Invalid request',403)
  check(!req.headers.origin||req.headers.origin==='http://'+req.headers.host,'Invalid origin',403)
  if(Date.now()>windowEnd){count=0;windowEnd=Date.now()+60000}
  check(++count<=100,'Try again in a minute',429)
  let raw=''
  req.setEncoding('utf8')
  for await(const chunk of req){raw+=chunk;check(raw.length<=60000,'Maximum 60,000 characters')}
  const b=JSON.parse(raw)
  check(b&&typeof b==='object')
  const token=req.headers.cookie?.match(/(?:^|; )sid=([a-f0-9]{64})/)?.[1]||''
  const cookie=(value,age)=>res.setHeader('Set-Cookie','sid='+value+'; HttpOnly; SameSite=Strict; Path=/; Max-Age='+age)
  const {action,password}=b
  if(['register','login'].includes(action)){
   const email=String(b.email).trim().toLowerCase()
   check(/^\S+@\S+\.\S+$/.test(email)&&email.length<=254&&typeof password==='string'&&password.length>=10&&password.length<=128,'Enter a valid email and 10–128 character password')
   let user=sql('SELECT * FROM users WHERE email=?').get(email)
   const salt=user?.salt||nonce(), hash=scryptSync(password,salt,64)
   if(action==='register'){
    check(!user,'Email already registered')
    user={id:sql('INSERT INTO users(email,salt,hash) VALUES(?,?,?)').run(email,salt,hash).lastInsertRowid}
   }else check(user&&timingSafeEqual(hash,user.hash),'Incorrect login',401)
   const sid=nonce()
   sql('DELETE FROM sessions WHERE expires<=? OR token=?').run(Date.now(),token)
   sql('INSERT INTO sessions VALUES(?,?,?)').run(sid,user.id,Date.now()+86400000)
   cookie(sid,86400)
   return send({})
  }
  const user=sql('SELECT users.* FROM users JOIN sessions ON uid=id WHERE token=? AND expires>?').get(token,Date.now())
  const voiceAI=Boolean(process.env.OLLAMA_MODEL)
  if(action==='voice'){
   const reply=await interviewTurn(b,process.env.OLLAMA_MODEL)
   check(reply,'Invalid session. Start a new interview.')
   return send(reply)
  }
  if(!user&&action==='state')return send({catalog,voiceAI})
  check(user,'Sign in again',401)
  const {id,email}=user, profile=JSON.parse(user.profile)
  if(action==='logout'||action==='delete'){
   if(action==='delete'){
    check(typeof password==='string'&&timingSafeEqual(scryptSync(password,user.salt,64),user.hash),'Incorrect password')
    sql('DELETE FROM users WHERE id=?').run(id)
   }
   sql('DELETE FROM sessions WHERE token=?').run(token)
   cookie('',0)
  }else if(action==='profile'){
   check(b.profile&&Object.values(b.profile).every(v=>typeof v==='string'&&v.length<=500)&&b.profile.name?.trim()&&Object.hasOwn(catalog.roles,b.profile.role))
   sql('UPDATE users SET profile=? WHERE id=?').run(JSON.stringify(b.profile),id)
  }else if(action==='state'){
   const history=sql('SELECT created,result FROM attempts WHERE uid=? ORDER BY id DESC LIMIT 100').all(id).map(r=>({time:r.created,...JSON.parse(r.result)}))
   return send({voiceAI,email,profile,history,catalog,model:process.env.OLLAMA_MODEL})
  }else if(action==='coach'){
   check(process.env.OLLAMA_MODEL&&typeof b.question==='string'&&b.question.length<=2000)
   const response=await fetch('http://127.0.0.1:11434/api/generate',{method:'POST',body:JSON.stringify({model:process.env.OLLAMA_MODEL,stream:false,prompt:'Give practical interview coaching for '+profile.role+'. '+b.question}),signal:AbortSignal.timeout(45000)}).catch(()=>null)
   check(response?.ok,'Check Ollama and the installed model',503)
   return send({reply:(await response.json()).response})
  }else{
   const result=evaluate(b,profile)
   check(result,'Check your answer and try again')
   sql('INSERT INTO attempts(uid,created,result) VALUES(?,?,?)').run(id,Date.now(),JSON.stringify(result))
   return send(result)
  }
  send({})
 }catch(e){
  res.statusCode=e.status||(e instanceof SyntaxError?400:500)
  send({error:e.status?e.message:'Request failed'})
 }
}
if(import.meta.main)createServer(handle).listen(Number(process.env.PORT||3000),'127.0.0.1',function(){console.log('http://127.0.0.1:'+this.address().port)})
