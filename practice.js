export const catalog={roles:{'Frontend developer':['HTML','CSS','JavaScript','React','TypeScript','Git'],'Backend developer':['SQL','Python','REST','Git','Docker','Testing'],'Data analyst':['SQL','Python','Excel','Statistics','Tableau'],'ML engineer':['Python','SQL','Pandas','Scikit-learn','Docker']}}

const interviews=[
 ['Describe a difficult project you delivered. What changed because of your work?', ['challenge|problem|needed','i built|i designed|i implemented','result|improved|reduced','\\d']],
 ['How would you investigate a slow API?', ['latency|metric|time','profile|trace|logs','index|cache|query','test|measure|benchmark']],
 ['How would you make a web form accessible?', ['label','keyboard|tab','focus','error|aria']],
 ['How do you check whether a model generalizes?', ['split|validation','test','overfit|leakage','precision|recall|accuracy']],
 ['Tell me about a disagreement on your team.', ['disagree|conflict','listen|heard|asked','decided|agreed','learned|result']]
]
const quiz=[
 ['A price rises 20% then falls 20%. What percentage of the original remains?',96,'Multiply 1.2 by 0.8.'],
 ['A train covers 180 km in 2.5 hours. Speed in km/h?',72,'Divide distance by time.'],
 ['How many comparisons at worst in binary search on 15 sorted values?',4,'The search interval shrinks from 15 to 7, 3, 1 and then 0.'],
 ['A bag has 3 red and 9 blue balls. Chance of red as a percentage?',25,'Divide 3 by 12 and multiply by 100.']
]
catalog.Interview=interviews.map(q=>q[0])
catalog.Aptitude=quiz.map(q=>q[0])
catalog.Coding=['Find duplicate values in an array. Explain time and space costs.','Check whether brackets are balanced. Handle malformed input.']
const words=s=>new Set(s.toLowerCase().match(/[a-z][a-z0-9+#-]*/g)||[])
export function evaluate({action,answer,job='',index},profile){
 if(typeof answer!=='string'||!answer.trim()||typeof job!=='string')return
 let checks,title,extra=''
 if(action==='Resume'){
  if(answer.trim().length<50)return
  const tokens=words(answer)
  const target=[...words(job.trim()||catalog.roles[profile.role]?.join(' ')||'')].filter(w=>!['and','the','for','with','your','our','you','to','in','a','of','is'].includes(w))
  const missing=target.filter(w=>!tokens.has(w))
  checks=['education','experience|internship','project','skills','\\d+%|\\d+ users'].map(s=>[s,new RegExp(s,'i').test(answer)])
  title='Resume match'
  extra='Missing terms: '+(missing.slice(0,20).join(', ')||'none')+'. Only include skills you can demonstrate.'
  if(target.length)checks.push(...target.map(w=>[w,tokens.has(w)]))
 }else{
  if(!Number.isInteger(index)||!['Interview','Aptitude','Coding'].includes(action)||!catalog[action][index])return
  title=catalog[action][index]
  if(action==='Aptitude'){
   const [,correct,hint]=quiz[index]
   return {action,title,score:Number(answer)===correct?100:0,feedback:hint+' Answer: '+correct}
  }
  const patterns=action==='Interview'?interviews[index][1]:[['set|map|sort','for|while','return','O\\('],['stack|push','pop','length|empty','return']][index]
  checks=patterns.map(s=>[s,new RegExp(s,'i').test(answer)])
  extra='Pattern coverage only. Review correctness with a peer.'
 }
 const hits=checks.filter(c=>c[1]).length
 const gaps=checks.slice(0,action==='Resume'?5:checks.length).filter(c=>!c[1]).map(c=>c[0].replaceAll('|',' / ').replace('\\d+%','percentage').replace('\\d','number').replace('O\\(','complexity'))
 return {action,title,score:Math.round(100*hits/checks.length),feedback:hits+' of '+checks.length+' checks met. '+(gaps.length?'Review: '+gaps.join(', ')+'. ':'')+extra}
}
