const $=s=>document.querySelector(s)
const escapeHTML=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;')
const button=(label,page=label)=>`<button data-page="${page}">${label}</button>`
let state,page='Home',index=0
const kinds=['Resume','Interview','Coding','Aptitude']
async function api(action,data={}){
 const response=await fetch('/api',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({...data,action})})
 const result=await response.json()
 if(result.error)throw Error(result.error)
 return result
}
function notify(e){$('aside').textContent=e.message}
async function refresh(next){
 state=await api('state')
 render(next||(state.email?'Dashboard':'Home'))
}
function render(next){
 $('aside').textContent=''
 const {email,profile:p={},catalog:c,history:h=[]}=state
 page=email?(!p.name?'Profile':next==='Home'?'Dashboard':next):next
 $('nav').innerHTML=(email?['Dashboard',...kinds,'Roadmap','Profile','Logout']:['Login','Register']).map(x=>button(x)).join('')
 document.querySelectorAll('nav button').forEach(b=>b.classList.toggle('active',b.dataset.page===page))
 const field=(key,label,type='text',required=false)=>`<label>${label}<input type="${type}" name="${key}" value="${escapeHTML(p[key])}" ${required?'required':''} maxlength="500"></label>`
 const form=(body,label,action=page)=>`<form data-action="${action}">${body}<button class="primary">${label}</button></form>`
 const scores=kinds.map(k=>h.find(r=>r.action===k)?.score)
 const total=Math.round(scores.reduce((n,x)=>n+(x||0),0)/4)
 const gaps=(c.roles[p.role]||[]).filter(skill=>!p.skills?.toLowerCase().split(/[,;\n]/).some(s=>s.trim()===skill.toLowerCase()))
 let html=''
 if(page==='Home'){
 html=`<section class="hero"><div><small>YOUR AI CO-PILOT FOR CAREER SUCCESS</small><h1>Prepare smarter.<br>Interview better.<br><em>Get hired.</em></h1><p>Turn a job description into a practice plan. Refine your resume, rehearse answers and track what improves.</p>${button('Get started free →','Register')} ${button('Try mock interview','Interview')}</div>
 <article class="preview"><small>INTERVIEW STUDIO &nbsp; / &nbsp; PREVIEW</small><h2 id="prompt">${c.Interview[index]}</h2><div class="wave">${'<i></i>'.repeat(42)}</div><button id="next">Another question ↻</button></article></section>
 <section class="grid">${['01 · Map your skills','02 · Rehearse aloud','03 · Track your growth'].map((x,i)=>`<article><h3>${x}</h3><p>${['Compare your resume with the role you want.','Try technical and behavioral prompts.','Compare your latest scores and past attempts.'][i]}</p></article>`).join('')}</section>
 <details><summary>Do I need an AI key?</summary>Practice works offline. Optional coaching uses Ollama.</details><details><summary>What gets saved?</summary>Profiles and score reports stay in the local database. Raw answers and resumes are discarded.</details><footer>Intervexa · <a href="https://github.com/aloksingh9336/Intervexa/issues">Contact via GitHub Issues</a></footer>`
 }else if(['Login','Register'].includes(page)){
 html='<article class="narrow"><h2>'+page+'</h2>'+form(field('email','Email','email',true)+field('password','Password · at least 10 characters','password',true),page)+'</article>'
 }else if(page==='Profile'){
 html='<h2>Build your practice plan</h2>'+form('<div class="grid">'+Object.entries({name:'Full name',college:'College',degree:'Degree and branch',year:'Graduation year',skills:'Skills, comma separated',companies:'Target companies',experience:'Experience level',goals:'Preparation goals',minutes:'Daily minutes'}).map(([k,v])=>field(k,v,['minutes','year'].includes(k)?'number':'text',k==='name')).join('')+'<label>Target role<select name="role">'+Object.keys(c.roles).map(x=>`<option ${x===p.role?'selected':''}>${x}</option>`).join('')+'</select></label></div>','Save profile')+'<details><summary>Delete my account and history</summary>'+form(field('password','Confirm password','password',true),'Permanently delete','delete')+'</details>'
 }else if(page==='Dashboard'){
 html=`<small>${escapeHTML(p.role)} · PRACTICE DASHBOARD</small><h2>Welcome, ${escapeHTML(p.name)}</h2><article class="banner"><strong>${total} / 100</strong><p>Preparation score · Average of the latest four category scores, with missing categories counted as zero. Based on the last 100 attempts.</p>${button('Continue practice →',kinds[scores.indexOf(undefined)]||kinds[scores.indexOf(Math.min(...scores))])}</article>
 <section class="grid">${kinds.map((k,i)=>`<article>${button(k+' ↗',k)}<h2>${scores[i]??'—'}</h2><progress max="100" value="${scores[i]||0}"></progress></article>`).join('')}</section>
 <h3>Practice history · ${h.length} attempts</h3>${h.map(x=>`<details><summary>${x.score}% · ${escapeHTML(x.title)} · ${new Date(x.time).toLocaleDateString()}</summary>${escapeHTML(x.feedback)}</details>`).join('')||'Start a session to see your first report.'}`
 }else if(page==='Roadmap'){
 html='<h2>'+escapeHTML(p.role)+' roadmap</h2>'+ (gaps.length?gaps.map((x,i)=>`<article>Day ${i+1} · <b>${x}</b><p>Spend ${escapeHTML(p.minutes||30)} minutes building a small example in ${x}. Explain one trade-off and add a test.</p></article>`).join(''):'Your listed skills cover the role checklist. Test them in an interview.')+button('Update skills','Profile')+(state.model?form('<label>Ask your local coach<textarea name="question" required></textarea></label>','Ask Ollama','coach'):'<p>Demo mode · Set OLLAMA_MODEL to enable local AI coaching.</p>')
 }else{
 const list=c[page]
 html='<small>DEMO MODE · RULE-BASED PRACTICE</small><h2>'+page+'</h2>'+(list?'<h3>'+list[index]+'</h3><button id="next">Next question →</button>':'')+
 (page==='Interview'&&window.speechSynthesis?'<button id="speak">Listen</button>':'')+
 form((page==='Resume'?'<label>Job description (optional)<textarea name="job"></textarea></label>':'')+'<label>'+({Resume:'Paste resume text · minimum 50 characters',Coding:'Write pseudocode · keyword feedback only, no execution',Aptitude:'Numeric answer'}[page]||'Your answer')+'<textarea required name="answer" rows="7"></textarea></label>',email?'Review attempt':'Review as guest')+'<p>Scores estimate keyword coverage or numeric accuracy. They do not predict hiring outcomes.</p>'
 }
 $('main').innerHTML=html+'<output aria-live="polite"></output>'
}
document.onclick=async e=>{
 const b=e.target.closest('button')
 if(!b)return
 try{
 if(b.id==='theme'){document.body.classList.toggle('dark');return}
 if(b.id==='speak')speechSynthesis.speak(new SpeechSynthesisUtterance(state.catalog.Interview[index]))
 if(b.id==='next'){index=(index+1)%state.catalog[page==='Home'?'Interview':page].length;render(page)}
 if(b.dataset.page){
 index=0
 if(b.dataset.page==='Logout'){await api('logout');await refresh()}
 else render(b.dataset.page)
 }
 }catch(e){notify(e)}
}
document.onsubmit=async e=>{
 e.preventDefault()
 const action=e.target.dataset.action,data=Object.fromEntries(new FormData(e.target))
 $('aside').textContent=''
 e.submitter.disabled=true
 try{
 if(!state.email&&action==='Interview'){
 $('output').textContent='You wrote '+data.answer.trim().split(/\s+/).length+' words. Review the situation, your action and the result. Register to save scored attempts.'
 return
 }
 const r=await api(kinds.includes(action)?action:action.toLowerCase(),action==='Profile'?{profile:data}:{...data,index})
 if(kinds.includes(action)||action==='coach'){
 if(page!==action&&action!=='coach')return
 $('output').textContent=r.reply||r.score+'% · '+r.feedback
 if(r.feedback)state.history=[{...r,time:Date.now()},...state.history].slice(0,100)
 $('output').scrollIntoView({block:'nearest'})
 }else await refresh()
 }catch(err){notify(err)}finally{e.submitter.disabled=false}
}
refresh().catch(notify)
