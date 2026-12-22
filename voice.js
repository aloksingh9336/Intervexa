// Transcripts are scoped to the current interview, never written to browser storage.
const Recognition=window.SpeechRecognition||window.webkitSpeechRecognition
const synth=window.speechSynthesis
let session=null
function leaveStudio(){
 const old=session
 session=null
 old?.mic?.abort()
 synth?.cancel()
}
function studio(){
 session={turns:[],question:state.catalog.Interview[index],muted:false,started:false}
 return `<section class="studio">
 <div class="stage"><small id="engine">${state.voiceAI?'OLLAMA AI · LOCAL MODEL':'PRACTICE MODE · RULE-BASED'}</small>
 <div class="mira" aria-hidden="true"><span>••</span></div>
 <h2>Mira</h2><div id="status" role="status">Voice interviewer</div>
 <div class="sound" aria-hidden="true">${'<i></i>'.repeat(13)}</div>
 <button id="play">${synth?'Start interview':'Start text interview'}</button>
 ${synth?'<button id="mute">Mute</button>':''}
 <p id="notice"></p></div>
 <div class="conversation"><div class="actions"><small id="round">QUESTION 1 / 3</small>
 <button id="exit">End interview</button></div>
 <h3 id="prompt"></h3><p id="advice"></p>
 <div id="response">
 <label>Answer in your own words<textarea id="transcript" rows="5" maxlength="3000" placeholder="Speak or type here. Edit before sending."></textarea></label>
 <div class="actions"><button id="mic" ${Recognition?'':'disabled'}>🎙 Speak</button>
 <select id="accent" aria-label="Speech language"><option value="en-IN">English (India)</option><option value="en-US">English (US)</option><option value="en-GB">English (UK)</option></select>
 <button class="primary" id="send">Send answer →</button></div>
 <p>${Recognition?'Your browser may send audio to its speech service. Select Speak to allow microphone access.':'Speech input unavailable here. Try Chrome or type your answer.'} Intervexa sends edited answers to the local server for feedback. This round is unsaved.</p></div>
 <div id="recap"></div></div></section>`
}
function stopTalking(){
 if(session)session.speech=null
 synth?.cancel()
 $('.stage')?.classList.remove('talking')
}
function say(text){
 const s=session
 stopTalking()
 $('#status').textContent=s.done?'Session complete':'Your turn'
 if(!synth||s.muted)return
 const utterance=new SpeechSynthesisUtterance(text)
 s.speech=utterance
 utterance.lang=$('#accent').value
 utterance.rate=0.96
 utterance.onstart=()=>{
  if(session!==s||s.speech!==utterance)return
  $('#status').textContent='Mira is speaking'
  $('.stage').classList.add('talking')
 }
 utterance.onend=utterance.onerror=e=>{
  if(session!==s||s.speech!==utterance)return
  $('.stage').classList.remove('talking')
  $('#status').textContent=e.error?'Audio unavailable · read on screen':s.done?'Session complete':'Your turn'
 }
 synth.speak(utterance)
}
function microphone(){
 const s=session
 if(s.mic){s.mic.stop();return}
 stopTalking()
 const field=$('#transcript'),prefix=field.value.trim()
 const mic=new Recognition()
 s.mic=mic
 mic.lang=$('#accent').value
 mic.continuous=true
 mic.interimResults=true
 $('#notice').textContent=''
 $('#status').textContent='Listening…'
 $('#mic').textContent='■ Stop microphone'
 field.readOnly=true
 for(const id of ['#send','#play','#accent'])$(id).disabled=true
 mic.onresult=e=>{
  if(s!==session||s.mic!==mic)return
  const text=[prefix,...Array.from(e.results,r=>r[0].transcript)].join(' ').trim()
  field.value=text.slice(0,3000)
  if(text.length>3000)$('#notice').textContent='Transcript limited to 3,000 characters.'
 }
 mic.onerror=e=>{
  if(session===s)$('#notice').textContent='Microphone error ('+e.error+'). Check permissions or type your answer.'
 }
 mic.onend=()=>{
  if(session!==s||s.mic!==mic)return
  s.mic=null
  field.readOnly=false
  $('#mic').textContent='🎙 Speak'
  $('#status').textContent='Review your answer'
  for(const id of ['#send','#play','#accent'])$(id).disabled=false
 }
 try{mic.start()}catch{mic.onend();$('#notice').textContent='Unable to start microphone. Please type instead.'}
}
async function sendTurn(){
 const s=session,field=$('#transcript'),answer=field.value.trim()
 if(!answer){field.focus();$('#notice').textContent='Speak or type an answer first.';return}
 stopTalking()
 $('#notice').textContent=''
 $('#status').textContent='Reviewing your answer…'
 const turns=[...s.turns,{question:s.question,answer}]
 field.readOnly=true
 for(const id of ['#send','#play','#mic'])$(id).disabled=true
 try{
  const r=await api('voice',{index,turns})
  if(session!==s)return
  s.turns=turns
  s.question=r.question
  s.done=!r.question
  s.started=true
  field.value=''
  $('#engine').textContent=r.source
  $('#advice').textContent=r.feedback
  $('#prompt').textContent=r.question||'Interview complete'
  $('#round').textContent=s.done?'SESSION REVIEW':'QUESTION '+(turns.length+1)+' / 3'
  $('#play').textContent='Replay'
  if(s.done){
   $('#response').hidden=true
   $('#recap').innerHTML=turns.map(t=>'<details><summary>'+escapeHTML(t.question)+'</summary>'+escapeHTML(t.answer)+'</details>').join('')+'<button id="again">New interview →</button>'
  }
  say(r.feedback+' '+r.question)
 }catch(e){
  if(session===s){$('#status').textContent='Please retry';$('#notice').textContent=e.message}
 }finally{
  if(session===s){
   field.readOnly=false
   $('#send').disabled=$('#play').disabled=false
   $('#mic').disabled=!Recognition
  }
 }
}
function studioAction(id){
 const s=session
 if(id==='play'){
  say((s.started?'':'Hi, I am Mira. Let’s begin. ')+(s.question||$('#advice').textContent))
  s.started=true
  $('#play').textContent='Replay'
 }
 if(id==='mute'){
  s.muted=!s.muted
  $('#mute').textContent=s.muted?'Unmute':'Mute'
  if(s.muted){stopTalking();if(!s.mic)$('#status').textContent='Voice muted'}
 }
 if(id==='mic')microphone()
 if(id==='send')return sendTurn()
 if(id==='exit')render('Interview')
 if(id==='again'){index=(index+1)%state.catalog.Interview.length;render('Studio')}
}
window.addEventListener('pagehide',leaveStudio)
