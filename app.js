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
 leaveStudio()
 clearInterval(timer)
 window.speechSynthesis?.cancel()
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
 html=landing()
 }else if(['Login','Register'].includes(page)){
 html='<article class="narrow"><h2>'+page+'</h2>'+form(field('email','Email','email',true)+field('password','Password · at least 10 characters','password',true),page)+'</article>'
 }else if(page==='Studio'){
 html=studio()
 }else if(page==='Profile'){
 html='<h2>Build your practice plan</h2>'+form('<div class="grid">'+Object.entries({name:'Full name',college:'College',degree:'Degree and branch',year:'Graduation year',skills:'Skills, comma separated',companies:'Target companies',experience:'Experience level',goals:'Preparation goals',minutes:'Daily minutes'}).map(([k,v])=>field(k,v,['minutes','year'].includes(k)?'number':'text',k==='name')).join('')+'<label>Target role<select name="role">'+Object.keys(c.roles).map(x=>`<option ${x===p.role?'selected':''}>${x}</option>`).join('')+'</select></label></div>','Save profile')+'<details><summary>Delete my account and history</summary>'+form(field('password','Confirm password','password',true),'Permanently delete','delete')+'</details>'
 }else if(page==='Dashboard'){
 html=dashboard(p,h,scores,total)
 }else if(page==='Roadmap'){
 html='<h2>'+escapeHTML(p.role)+' roadmap</h2>'+ (gaps.length?gaps.map((x,i)=>`<article>Day ${i+1} · <b>${x}</b><p>Spend ${escapeHTML(p.minutes||30)} minutes building a small example in ${x}. Explain one trade-off and add a test.</p></article>`).join(''):'Your listed skills cover the role checklist. Test them in an interview.')+button('Update skills','Profile')+(state.model?form('<label>Ask your local coach<textarea name="question" required></textarea></label>','Ask Ollama','coach'):'<p>Demo mode · Set OLLAMA_MODEL to enable local AI coaching.</p>')
 }else{
 const list=c[page]
 html=(page==='Interview'?'<article class="invite"><b>Meet Mira · Voice interview</b><p>Choose a question below, then practise two follow-ups with spoken feedback.</p><button class="primary" data-page="Studio">Start voice interview →</button></article>':'')+practiceTools(list)+'<small>DEMO MODE · RULE-BASED PRACTICE</small><h2>'+page+'</h2>'+(list?'<h3>'+list[index]+'</h3><button id="next">Next question →</button>':'')+
 (page==='Interview'&&window.speechSynthesis?'<button id="speak">Listen</button>':'')+
 form((page==='Resume'?'<label>Job description (optional)<textarea name="job"></textarea></label>':'')+'<label>'+({Resume:'Paste resume text · minimum 50 characters',Coding:'Write pseudocode · keyword feedback only, no execution',Aptitude:'Numeric answer'}[page]||'Your answer')+'<textarea required name="answer" rows="7"></textarea></label><p id="count">0 words</p>',email?'Review attempt':'Review as guest')+'<p>Scores estimate keyword coverage or numeric accuracy. They do not predict hiring outcomes.</p>'
 }
 $('main').innerHTML=html+'<output aria-live="polite"></output>'
 if(session){$("#prompt").textContent=session.question;window.scrollTo(0,0)}
}
document.onclick=async e=>{
 const b=e.target.closest('button')
 if(!b)return
 try{
 if(session&&b.id!=='theme'&&!b.dataset.page)return await studioAction(b.id)
 if(b.id==='theme'){localStorage.setItem('theme',document.body.classList.toggle('dark')?'dark':'light');return}
 if(b.id==='reset'){clearInterval(timer);$('#clock').disabled=false;$('#clock').textContent='Start 02:00'}
 if(b.id==='clock'){deadline=Date.now()+120000;b.disabled=true;tick();timer=setInterval(tick,250)}
 if(b.id==='speak')speechSynthesis.speak(new SpeechSynthesisUtterance(state.catalog.Interview[index]))
 if(b.id==='next'){index=(index+1)%state.catalog[page==='Home'?'Interview':page].length;render(page)}
 if(b.dataset.page){
 if(b.dataset.page!=='Studio')index=0
 if(b.dataset.page==='Logout'){await api('logout');await refresh()}
 else render(b.dataset.page)
 }
 }catch(e){notify(e)}
}
document.onsubmit=async e=>{
 e.preventDefault()
 const action=e.target.dataset.action,data=Object.fromEntries(new FormData(e.target))
 $('aside').textContent=''
 clearInterval(timer)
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
const icons={
 Resume:'M5 3h10l4 4v14H5z M14 3v6h5 M9 13h6 M9 17h4',
 Interview:'M9 5a3 3 0 0 1 6 0v7a3 3 0 0 1-6 0z M5 11a7 7 0 0 0 14 0 M12 18v4',
 Coding:'M7 6l-6 6 6 6 M17 6l6 6-6 6 M14 3l-4 18',
 Aptitude:'M12 2l10 6-10 6L2 8z M2 13l10 6 10-6 M2 17l10 6 10-6'
}
function icon(k){
 return `<span class="icon ${k}"><svg width="23" height="23" viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.8" fill="none" stroke-linejoin="round" stroke-linecap="round" aria-hidden="true"><path d="${icons[k]}"/></svg></span>`
}
function summit(){
 return `<svg class="scene" viewBox="0 0 530 440" aria-hidden="true">
 <defs>
 <linearGradient id="sky" x2=".3" y2="1"><stop stop-color="#392098"/><stop offset=".55" stop-color="#9174fd"/><stop offset="1" stop-color="#ffbda6"/></linearGradient>
 <linearGradient id="ice" x2=".9" y2=".7"><stop stop-color="white"/><stop offset="1" stop-color="#a293ff"/></linearGradient>
 <linearGradient id="rock" x2=".1" y2="1"><stop stop-color="#6351dc"/><stop offset="1" stop-color="#20185e"/></linearGradient>
 <clipPath id="rounded"><rect width="530" height="440" rx="36"/></clipPath></defs>
 <g clip-path="url(#rounded)"><rect width="530" height="440" fill="url(#sky)"/>
 <g fill="none" stroke="#ffffff36">${[115,152,190,232,280].map(r=>`<circle cx="335" cy="208" r="${r}"/>`).join('')}</g>
 <circle cx="335" cy="208" r="90" fill="#ffe7c6"/>
 ${Array.from({length:37},(_,i)=>`<circle cx="${i*193%530}" cy="${i*47%208}" r="${1+i%3*.4}" fill="#fff" opacity=".65"/>`).join('')}
 <path fill="#a496f6" d="M0 228l72-37 74 78 54-31 105 61 138-101 87 59v183H0Z"/>
 <path fill="#7363dc" d="M0 307l120-77 81 67 95 25 172-61 62 18v161H0Z"/>
 <path fill="url(#rock)" d="M0 418l182-143 53-12 91-108 94 116 110 83v86H0Z"/>
 <path fill="url(#ice)" d="M326 155l-91 108-53 12-133 105 130-70 66-16-21 32 65-55 25-66 39 20-11-29 44 33Z"/>
 <path fill="#342477" d="M326 155l37 104 72 77-28-53 123 95v62H0v-42l142-46 109 28 63-52 40-18-49-50Z"/>
 <path fill="#1a164e" d="M0 350l113 43 77 4 71 43H0M530 309L390 386l-41 5-72 49h253"/>
 <path d="M53 294Q85 140 221 124" fill="none" stroke="#fff" stroke-width="2" stroke-dasharray="6 7"/>
 <g class="plane"><path d="M184 110l85-20-47 58-6-25Z" fill="white"/><path d="M216 123l53-33-56 25Z" fill="#8debe9"/></g>
 <path stroke="white" stroke-width="3" d="M326 156V81"/><path fill="#5ff4db" d="M327 81l58 15-58 18Z"/>
 </g></svg>`
}
const descriptions=['Find missing keywords and strengthen your resume.','Rehearse real questions with a two-minute timer.','Plan algorithms and check your pseudocode.','Test quantitative reasoning with worked answers.']
function modules(scores){
 return '<section class="tiles">'+kinds.map((k,i)=>`<button class="tile" data-page="${state.email?k:k==='Interview'?k:'Register'}">${icon(k)}<span class="arrow">↗</span><b>${k}</b><span>${descriptions[i]}</span>${scores?`<progress max="100" value="${scores[i]||0}"></progress>${scores[i]===undefined?'Start practice':scores[i]+'% latest'}`:''}</button>`).join('')+'</section>'
}
function landing(){
 return `<section class="intro"><div><small class="pill">✦ &nbsp; STUDENT CAREER STUDIO</small>
 <h1>Prepare smarter.<br>Interview better.<br><em>Get hired.</em></h1>
 <p>From your first resume to your final round. Build a plan for your target role and practise at your own pace.</p>
 <div class="actions"><button class="primary" data-page="Register">Get started free &nbsp; →</button>${button('▷  Voice interview','Studio')}</div></div>
 <div class="art">${summit()}<div class="floating">${icon('Interview')}<div><b>Meet Mira</b><br>Voice interviewer</div><button data-page="Studio" aria-label="Start practice">▶</button></div></div></section>
 <small>YOUR TOOLKIT</small><h2>One place to practise</h2>${modules()}
 <details><summary>Can I practise without an account?</summary>Try a guest interview anytime. Register to save scores and get a role-specific roadmap.</details>
 <details><summary>How is my data used?</summary>Scores use local checks. Your profile and reports stay on this server. Raw answers and resume text are discarded.</details>
 <footer>Intervexa · <a href="https://github.com/aloksingh9336/Intervexa/issues">Contact via GitHub Issues</a></footer>`
}
function activity(history){
 const counts=new Map()
 for(const item of history){
  const day=new Date(item.time).toDateString()
  counts.set(day,(counts.get(day)||0)+1)
 }
 const date=new Date()
 let streak=0
 if(!counts.has(date.toDateString()))date.setDate(date.getDate()-1)
 while(counts.has(date.toDateString())){streak++;date.setDate(date.getDate()-1)}
 const bars=Array.from({length:7},(_,i)=>{
  const d=new Date()
  d.setDate(d.getDate()-6+i)
  const n=counts.get(d.toDateString())||0
  return `<div title="${d.toDateString()}"><b>${n}</b><svg width="20" height="70" aria-hidden="true"><rect rx="6" width="20" height="70" fill="var(--line)"/><rect rx="6" width="20" y="${70-Math.min(n,5)*14}" height="${Math.min(n,5)*14}" fill="var(--accent)"/></svg>${d.toLocaleDateString('en',{weekday:'short'})}</div>`
 }).join('')
 return `<article><small>LAST 7 DAYS</small><h3>${streak} day streak</h3><div class="bars">${bars}</div><p>Daily attempts · goal of 5</p></article>`
}
function dashboard(p,h,scores,total){
 const target=kinds[scores.indexOf(undefined)]||kinds[scores.indexOf(Math.min(...scores))]
 return `<small>${escapeHTML(p.role)} · DASHBOARD</small><h2>Welcome, ${escapeHTML(p.name)}</h2>
 <section class="overview"><article class="focus"><div><small>TODAY’S FOCUS</small><h2>${target} practice</h2><p>${descriptions[kinds.indexOf(target)]}</p>${button('Start session →',target)}</div>
 <div class="ring"><svg viewBox="0 0 120 120"><circle cx="60" cy="60" r="52" fill="none" stroke="#ffffff30" stroke-width="9"/><circle cx="60" cy="60" r="52" fill="none" stroke="#6ef5db" stroke-width="9" pathLength="100" stroke-dasharray="${total} 100" transform="rotate(-90 60 60)"/></svg><b>${total}%</b>Readiness</div></article>${activity(h)}</section>
 <details><summary>How is readiness calculated?</summary>Average of the latest score in each category, counting unattempted categories as zero. All metrics use the latest 100 attempts. Streaks count consecutive practice days ending today or yesterday.</details>
 <h3>Practice studio</h3>${modules(scores)}
 <h3>History · ${h.length} attempts</h3><label>Filter by topic<select id="filter"><option>All</option>${kinds.map(k=>'<option>'+k+'</option>').join('')}</select></label>
 ${h.map(x=>`<details data-category="${x.action}"><summary>${x.score}% · ${escapeHTML(x.title)} · ${new Date(x.time).toLocaleDateString()}</summary>${escapeHTML(x.feedback)}</details>`).join('')||'Your first report will appear here.'}`
}

let timer,deadline
function practiceTools(list){
 const hint={Interview:'Give a specific example. Explain your decision, the trade-off and how you measured success.',Coding:'Try an empty input, a single element and repeated values. State the runtime and memory cost.',Aptitude:'Write down the units first. Estimate the result before calculating.',Resume:'Match the job description with evidence. Include a measurable outcome for a project.'}
 return `<div class="actions">${icon(page)}${list?`<label>Question <select id="question">${list.map((_,i)=>`<option value="${i}" ${index===i?'selected':''}>${i+1} of ${list.length}</option>`).join('')}</select></label>`:''}
 ${page==='Interview'?'<button id="clock">Start 02:00</button><button id="reset">Reset</button>':''}</div><details><summary>Practice tip</summary>${hint[page]}</details>`
}
document.onchange=e=>{
 if(e.target.id==='question'){index=Number(e.target.value);render(page)}
 if(e.target.id==='filter')document.querySelectorAll('[data-category]').forEach(row=>row.hidden=e.target.value!=='All'&&row.dataset.category!==e.target.value)
}
document.oninput=e=>{
 if(e.target.name==='answer')$('#count').textContent=(e.target.value.match(/\S+/g)||[]).length+' words'
}
function tick(){
 const seconds=Math.max(0,Math.ceil((deadline-Date.now())/1000))
 $('#clock').textContent=seconds?'0'+Math.floor(seconds/60)+':'+String(seconds%60).padStart(2,'0'):'Time up · finish your answer'
 if(!seconds)clearInterval(timer)
}
if(localStorage.getItem('theme')==='dark')document.body.classList.add('dark')

refresh().catch(notify)
