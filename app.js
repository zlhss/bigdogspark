const app=document.querySelector('.app');
const dogImage=document.querySelector('#dogImage');
const timeLeftEl=document.querySelector('#timeLeft');
const dogCountEl=document.querySelector('#dogCount');
const statusText=document.querySelector('#statusText');
const speechText=document.querySelector('#speechText');
const resultText=document.querySelector('#resultText');
const startButton=document.querySelector('#startButton');
const manualButton=document.querySelector('#manualButton');
const soundButton=document.querySelector('#soundButton');
const resetButton=document.querySelector('#resetButton');
const dogMedia=document.querySelector('#dogMedia');
const calmImage='./cd354cc64bdda81e14bcf616d72d749d1560313106.png';
const barkImage='./cd0f0a55b35814bc17abf8ab9c17cbab3546955112253811.png';
const dogSound='./叫_大狗叫自用音效%20-%20Original.mp4';
const challengeMs=5000;
const normalCount=10;
const dogWords=['大狗','大够','大苟','打狗'];
let recognition,shouldListen=false,timerId,endAt=0,finalCount=0,livePeak=0,manualCount=0,done=false;
let seenFinal=new Set(),audioContext,audioBuffer,audioPromise,activeSource,activeGain,finishTimer;
let lastCount=0,lastRate=1,lastVolume=1,lastDuration=1;
function compact(t){return t.replace(/[\s,，.。!！?？、;；:："'“”‘’]/g,'')}
function countWords(t){const s=compact(t);let n=0;for(const w of dogWords){let i=s.indexOf(w);while(i!==-1){n++;i=s.indexOf(w,i+w.length)}}return n}
function count(){return Math.max(finalCount,livePeak)+manualCount}
function setPhase(p){app.dataset.phase=p}
function updateCount(){dogCountEl.textContent=String(count())}
function revealManual(){manualButton.classList.remove('is-hidden')}
function stopSource(){if(activeSource){try{activeSource.onended=null;activeSource.stop()}catch{}try{activeSource.disconnect()}catch{}}try{activeGain?.disconnect()}catch{}activeSource=null;activeGain=null}
function resetChallenge(){clearInterval(timerId);clearTimeout(finishTimer);stopRecognition();stopSource();finalCount=0;livePeak=0;manualCount=0;done=false;seenFinal=new Set();dogMedia.pause();dogMedia.currentTime=0;dogMedia.playbackRate=1;dogMedia.volume=1;dogMedia.loop=false;dogMedia.muted=false;dogImage.src=calmImage;timeLeftEl.textContent='5.0';speechText.textContent='';resultText.textContent='';statusText.textContent='准备开始';startButton.disabled=false;startButton.classList.remove('is-hidden');resetButton.classList.add('is-hidden');soundButton.classList.add('is-hidden');manualButton.classList.add('is-hidden');updateCount();setPhase('idle')}
function setupRecognition(){const SR=window.SpeechRecognition||window.webkitSpeechRecognition;if(!SR){statusText.textContent='浏览器听不清，改用手动计数';revealManual();return null}const r=new SR();r.lang='zh-CN';r.continuous=true;r.interimResults=true;r.maxAlternatives=1;r.onresult=e=>{let interim='';for(let i=e.resultIndex;i<e.results.length;i++){const res=e.results[i],txt=res[0]?.transcript||'';if(res.isFinal){if(!seenFinal.has(i)){finalCount+=countWords(txt);seenFinal.add(i)}}else interim+=txt}livePeak=Math.max(livePeak,finalCount+countWords(interim));if(interim.trim())speechText.textContent=interim.trim();updateCount()};r.onerror=e=>{if(e.error==='not-allowed'||e.error==='service-not-allowed'){statusText.textContent='麦克风没打开，改用手动计数';shouldListen=false}revealManual()};r.onend=()=>{if(shouldListen){try{r.start()}catch{revealManual()}}};return r}
function startRecognition(){if(!recognition)recognition=setupRecognition();if(!recognition)return;shouldListen=true;try{recognition.start()}catch{revealManual()}}
function stopRecognition(){shouldListen=false;if(recognition){try{recognition.stop()}catch{}}}
function ctx(){const AC=window.AudioContext||window.webkitAudioContext;if(!AC)return null;if(!audioContext)audioContext=new AC();if(audioContext.state==='suspended')audioContext.resume().catch(()=>{});return audioContext}
function loadAudio(){if(audioBuffer)return Promise.resolve(audioBuffer);if(audioPromise)return audioPromise;const c=ctx();if(!c)return Promise.resolve(null);audioPromise=fetch(dogSound).then(r=>r.ok?r.arrayBuffer():Promise.reject()).then(b=>c.decodeAudioData(b)).then(b=>audioBuffer=b).catch(()=>null);return audioPromise}
function primeMedia(){ctx();loadAudio();dogMedia.loop=true;dogMedia.muted=true;dogMedia.playbackRate=1;dogMedia.currentTime=0;dogMedia.play().catch(()=>dogMedia.muted=false)}
function mediaDuration(){return audioBuffer?.duration||(Number.isFinite(dogMedia.duration)&&dogMedia.duration>0?dogMedia.duration:1)}
function playback(countValue){const c=Math.max(0,countValue),extra=Math.max(0,c-normalCount),stretch=extra>0?1+extra*.35:1,rate=1/stretch,volume=Math.min(1,c/normalCount);dogMedia.playbackRate=rate;dogMedia.volume=volume;for(const k of ['preservesPitch','mozPreservesPitch','webkitPreservesPitch'])if(k in dogMedia)dogMedia[k]=false;return{rate,stretch,volume,shouldPlay:volume>0,duration:mediaDuration()/rate}}
function describe(c,p){if(!p.shouldPlay)return'0 次，没有声音';const v=Math.round(p.volume*100);if(c<normalCount)return`${c} 次，音量 ${v}%，正常速度`;if(c===normalCount)return`${c} 次，正常音量，正常速度`;return`${c} 次，正常音量，声音拉长 ${p.stretch.toFixed(2)} 倍，约 ${p.duration.toFixed(1)} 秒`}
function finishPlayback(){clearTimeout(finishTimer);if(app.dataset.phase!=='playing')return;setPhase('done');statusText.textContent='结束';manualButton.classList.add('is-hidden');resetButton.classList.remove('is-hidden')}
function scheduleFinish(s){clearTimeout(finishTimer);finishTimer=setTimeout(finishPlayback,Math.max(400,s*1000+350))}
async function playWebAudio(rate,volume){const c=ctx(),buffer=await loadAudio();if(!c||!buffer)return false;if(c.state==='suspended')await c.resume();stopSource();const source=c.createBufferSource(),gain=c.createGain();source.buffer=buffer;source.playbackRate.value=rate;gain.gain.value=volume;source.connect(gain);gain.connect(c.destination);source.onended=()=>{if(activeSource===source){activeSource=null;activeGain=null}finishPlayback()};activeSource=source;activeGain=gain;source.start(0);return true}
function showSoundFallback(c){resultText.textContent=`${c} 次，声音已按规则处理，点播放声音`;soundButton.classList.remove('is-hidden');resetButton.classList.remove('is-hidden')}
function playMediaFallback(c,show=true){dogMedia.loop=false;dogMedia.currentTime=0;dogMedia.muted=false;dogMedia.playbackRate=lastRate;dogMedia.volume=lastVolume;if(dogMedia.paused)dogMedia.play().catch(()=>{if(show)showSoundFallback(c)})}
function updateTimer(){const remain=Math.max(0,endAt-Date.now());timeLeftEl.textContent=(remain/1000).toFixed(1);if(remain<=0&&!done)finishChallenge()}
function startChallenge(){resetChallenge();primeMedia();setPhase('listening');statusText.textContent='喊大狗';speechText.textContent='';resultText.textContent='';startButton.disabled=true;startButton.classList.add('is-hidden');startRecognition();endAt=Date.now()+challengeMs;updateTimer();timerId=setInterval(updateTimer,80)}
function finishChallenge(){done=true;clearInterval(timerId);stopRecognition();const c=count(),p=playback(c);lastCount=c;lastRate=p.rate;lastVolume=p.volume;lastDuration=p.duration;dogImage.src=barkImage;timeLeftEl.textContent='0.0';statusText.textContent=c>0?'大狗开叫':'没有声音';speechText.textContent='';resultText.textContent=describe(c,p);resetButton.classList.add('is-hidden');soundButton.classList.add('is-hidden');manualButton.classList.add('is-hidden');setPhase('playing');dogMedia.loop=false;dogMedia.pause();dogMedia.currentTime=0;dogMedia.muted=false;if(!p.shouldPlay){finishPlayback();return}scheduleFinish(lastDuration);playWebAudio(p.rate,p.volume).then(ok=>{if(!ok)playMediaFallback(c)})}
dogMedia.addEventListener('ended',()=>{if(app.dataset.phase==='playing')finishPlayback()});
manualButton.addEventListener('click',()=>{if(app.dataset.phase==='listening'){manualCount++;updateCount()}});
soundButton.addEventListener('click',()=>{soundButton.classList.add('is-hidden');resetButton.classList.add('is-hidden');setPhase('playing');scheduleFinish(lastDuration);playWebAudio(lastRate,lastVolume).then(ok=>{if(!ok)playMediaFallback(lastCount,true)})});
startButton.addEventListener('click',startChallenge);
resetButton.addEventListener('click',resetChallenge);
resetChallenge();
