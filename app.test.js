import test from 'node:test'
import assert from 'node:assert/strict'
import {Readable} from 'node:stream'
import {evaluate} from './practice.js'

test('resume matching rewards relevant evidence',()=>{
 const data={action:'Resume',answer:'Education, projects, skills, experience. Reduced costs by 20% with SQL.'}
 assert.equal(evaluate({...data,job:'SQL'},{}).score,100)
 assert.ok(evaluate({...data,job:'Docker'},{}).score<100)
})
test('student journey and isolation',{timeout:15000},async t=>{
 process.env.DB=':memory:'
 const {handle}=await import('./server.js')
 let cookie=''
 const api=async(action,data={},status=200)=>{
  const req=Object.assign(Readable.from([JSON.stringify({action,...data})]),{
   method:'POST',url:'/api',headers:{cookie,'content-type':'application/json'}
  })
  let body
  const res={statusCode:200,setHeader(key,value){
   if(key==='Set-Cookie')cookie=value.split(';')[0]
  },end(value){body=JSON.parse(value)}}
  await handle(req,res)
  assert.equal(res.statusCode,status,JSON.stringify(body))
  return body
 }
 const credentials={email:'a@example.org',password:'test-password'}
 await api('profile',{},401)
 await api('register',credentials)
 await api('profile',{profile:{name:'A',role:'Data analyst'}})
 assert.equal((await api('state')).profile.name,'A')
 assert.equal((await api('Aptitude',{index:0,answer:'96'})).score,100)
 await api('Interview',{index:1,answer:'Measure latency and profile a query'})
 await api('Coding',{index:0,answer:'return set'})
 await api('logout')
 await api('register',{...credentials,email:'b@example.org'})
 assert.equal((await api('state')).history.length,0)
 await api('login',credentials)
 assert.equal((await api('state')).history.length,3)
 await api('delete',credentials)
 await api('login',credentials,401)
})
