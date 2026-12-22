import test from 'node:test'
import assert from 'node:assert/strict'
import {interviewTurn} from './interviewer.js'
import {catalog} from './practice.js'
const first={question:catalog.Interview[0],answer:'I made a dashboard'}
test('three turns adapt and end without repeating the first probe',async()=>{
 const turns=[first]
 const a=await interviewTurn({index:0,turns})
 assert.match(a.question,/example/)
 turns.push({question:a.question,answer:'I reduced latency by 20 percent'})
 const b=await interviewTurn({index:0,turns})
 assert.notEqual(a.question,b.question)
 turns.push({question:b.question,answer:'I chose caching'})
 assert.equal((await interviewTurn({index:0,turns})).question,'')
 assert.equal(await interviewTurn({index:0,turns:[...turns,first]}),null)
})
test('model response and outage fallback',async()=>{
 const data={index:0,turns:[first]}
 const mock=async()=>({ok:true,json:async()=>({response:JSON.stringify({feedback:'Explain your choice.',question:'Why a dashboard?'})})})
 assert.equal((await interviewTurn(data,'mock',mock)).question,'Why a dashboard?')
 assert.match((await interviewTurn(data,'mock',async()=>({ok:false}))).source,/unavailable/)
 assert.equal(await interviewTurn({index:0,turns:[{...first,answer:' '}]}),null)
})
