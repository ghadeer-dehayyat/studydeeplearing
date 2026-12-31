"use strict";
(()=>{
const summaries=[
["Dataset and objective","Binary classification: real (0) or spoof (1). 8,000 balanced ASVspoof 2019 LA clips: 4,800 training, 1,600 validation, and 1,600 test. Test attacks are unseen during training."],
["Audio preprocessing and padding","16 kHz mono audio is unified to four seconds (64,000 samples). Repeated padding duplicates the waveform; zero padding appends zeros. Padding can introduce artifacts."],
["Log-Mel features","With 64 Mel bands, hop length 160 and centered frames, each 4-second recording becomes a 64 × 401 log-Mel spectrogram."],
["Normalization","Standardize with training-only mean −17.5068 and standard deviation 19.2671. Reuse these statistics for validation and test; do not fit on them."],
["Dataset and DataLoader","A batch contains 32 examples shaped (32, 1, 64, 401), and integer class labels shaped (32,)."],
["CNN feature extractor","Three convolution blocks (32, 64, 128 channels) learn local time–frequency patterns. The last pooling uses (2, 1) to retain temporal resolution."],
["Reshaping to a sequence","The CNN output (B, 128, 8, 100) is permuted to (B, 100, 128, 8), then reshaped to (B, 100, 1024) for the LSTM."],
["Bidirectional LSTM","128 hidden units per direction yield 256 features per frame with both past and future context. This is not a causal streaming model."],
["Classification head","Temporal mean pooling produces 256 features; the classifier maps 256 → 64 → 2 logits. Total trainable parameters: 1,291,394."],
["Training","AdamW with learning rate 0.001 and weight decay 1e−4, cross-entropy, batch size 32, up to 20 epochs, patience 5, gradient clipping at 5."],
["Validation and early stopping","The best checkpoint is epoch 7 (validation loss 0.0490, accuracy 98.50%). Training ended at epoch 12 after five epochs without improvement."],
["Evaluation","Test: accuracy 90%, precision 98.19%, recall 81.50%, F1 89.07%, ROC-AUC 0.9821, EER 7.00%. TN=788, FP=12, FN=148, TP=652."],
["Generalization","The validation–test accuracy gap is 8.5 percentage points. Low attack-specific recall (e.g., A17: 26.23%) shows that aggregate performance hides important weaknesses."]
];
const stages=[
["01","Waveform","64,000","عينة صوتية","مدة 4 ثوانٍ × 16,000 عينة/ثانية. الموجة تمثل سعة الإشارة مع الزمن.",""],
["02","Log-Mel","64 × 401","تردد × زمن","نحوّل الصوت إلى تمثيل زمني–ترددي؛ هذه هي الصورة التي تستقبلها CNN.",""],
["03","CNN","128 × 8 × 100","C × F × T","ثلاث كتل تصغر التردد والزمن تدريجيًا مع زيادة عدد القنوات.",""],
["04","BiLSTM","100 × 256","T × features","نحوّل إلى 100 خطوة × 1024 ميزة؛ ثم تجمع BiLSTM سياق الاتجاهين.",""],
["05","Classifier","2 logits","Real / Fake","Mean pooling على الزمن ثم 256 → 64 → 2. المخرجات logits وليست احتمالات مباشرة.",""]
];
let summaryOn=storage.get("study-summary-en",false),soundOff=storage.get("study-sound-off",false);
let ctx,analyser,active=[],raf=0,challenge=null,score=0,rounds=0;
function stopSound(){cancelAnimationFrame(raf);active.forEach(n=>{try{n.stop()}catch{}});active=[];}
function audioContext(){if(!ctx){const A=window.AudioContext||window.webkitAudioContext;if(!A)throw Error("Audio unavailable");ctx=new A();analyser=ctx.createAnalyser();analyser.fftSize=1024;analyser.smoothingTimeConstant=.12;analyser.connect(ctx.destination)}return ctx}
async function signal(vary,button){
 if(soundOff){$("#audio-status").textContent="الصوت متوقف؛ فعّليه من زر الصوت.";return false}
 stopSound();try{
 const c=audioContext();await c.resume();
 const t=c.currentTime,osc=c.createOscillator(),vol=c.createGain(),f=c.createBiquadFilter();
 osc.type="sawtooth";osc.frequency.value=160;f.type="lowpass";f.frequency.value=2400;f.Q.value=.7;
 vol.gain.setValueAtTime(0,t);vol.gain.linearRampToValueAtTime(.12,t+.04);vol.gain.setValueAtTime(.12,t+1.7);vol.gain.linearRampToValueAtTime(0,t+1.8);
 if(vary){for(let i=0;i<=18;i++)osc.frequency.linearRampToValueAtTime(160+25*Math.sin(i*.87)+8*Math.sin(i*2.1),t+i*.1)}
 osc.connect(f).connect(vol).connect(analyser);osc.start(t);osc.stop(t+1.8);active=[osc];
 drawSpectrum();$("#audio-status").textContent="يتم تشغيل إشارة اصطناعية تعليمية…";osc.onended=()=>{if(active.includes(osc)&&$("#audio-status"))$("#audio-status").textContent="انتهى تشغيل الإشارة."};return true;
 }catch(e){if($("#audio-status"))$("#audio-status").textContent="لا يمكن تشغيل الصوت في هذا المتصفح.";return false}
}
function drawSpectrum(){
 const cv=$("#spec"),g=cv?.getContext("2d");if(!g)return;
 const w=cv.width,h=cv.height, bins=new Uint8Array(analyser.frequencyBinCount),duration=1.8,start=performance.now();let last=0;
 g.fillStyle="#10192b";g.fillRect(0,0,w,h);
 const maxHz=4000,binHz=ctx.sampleRate/analyser.fftSize,hi=Math.min(bins.length-1,Math.floor(maxHz/binHz));
 function frame(now){if(!cv.isConnected)return;const x=Math.min(w,Math.floor((now-start)/1000/duration*w));analyser.getByteFrequencyData(bins);
 for(let y=0;y<h;y++){const i=Math.min(hi,Math.floor((h-1-y)/h*hi)),v=bins[i]/255;g.fillStyle=`hsl(${245-v*173} 86% ${8+v*60}%)`;g.fillRect(last,y,Math.max(1,x-last),1)}
 last=x;if(x<w)raf=requestAnimationFrame(frame)}
 raf=requestAnimationFrame(frame);
}
function soundLab(){
 challenge=null;$("#breadcrumb").textContent="معمل الصوت";
 root.innerHTML=`<div class="content-wrap"><header class="lesson-title"><div class="eyebrow">AUDIO LAB</div><h1>شاهدي الصوت، مش بس تسمعيه</h1><p>اتبعي أبعاد مشروعك خطوة بخطوة، وجرّبي إشارة ثابتة وأخرى متغيّرة لفهم أثر التردد على التمثيل الطيفي.</p></header>
 <section class="panel"><h2>رحلة الإشارة داخل CNN-BiLSTM</h2><div class="pipeline" aria-label="مراحل النموذج">${stages.map((s,i)=>`<button class="stage ${i===0?"current":""}" data-stage="${i}" aria-pressed="${i===0}"><span>${s[1]}</span><strong>${s[2]}</strong><small>${s[3]}</small></button>`).join("")}</div><div class="note" id="stage-info" aria-live="polite">${stages[0][4]}</div></section>
 <section class="panel"><h2>مختبر التردد</h2><p>اسمعي الإشارتين ولاحظي الفرق في شكل الطيف. هذه إشارات صناعية بسيطة، وليست كلامًا حقيقيًا أو عينات Deepfake.</p><div class="button-row"><button data-signal="steady">▶ تردد ثابت</button><button data-signal="vary">▶ تردد متغيّر</button><button id="stop-audio">■ إيقاف</button></div>
 <div class="spec-wrap"><div class="spec-axis" aria-hidden="true"><span>4 kHz</span><span>2 kHz</span><span>0</span></div><canvas id="spec" width="720" height="240" aria-label="طيف ترددي تعليمي على مقياس خطي، من صفر إلى أربعة كيلوهرتز"></canvas></div><div class="spec-time"><span>0 s</span><span>0.9 s</span><span>1.8 s</span></div><p class="small">تمثيل FFT لحظي بمقياس تردد خطي؛ ليس Log-Mel المستخدم في الموديل.</p><p id="audio-status" class="small" aria-live="polite">اختاري إشارة للتشغيل.</p>
 <div class="challenge"><h3>تحدي السمع</h3><p>خمني إذا كانت الإشارة ثابتة أو متغيّرة. التحدي يختبر ملاحظتك للتردد، وليس قدرتك على كشف الصوت المزيف.</p><div class="button-row"><button id="new-challenge" class="primary">شغّلي إشارة مجهولة</button><button data-guess="steady" disabled>ثابتة</button><button data-guess="vary" disabled>متغيّرة</button></div><p id="game-score" aria-live="polite">${score} / ${rounds}</p></div>
 </section><div class="note"><strong>للمناقشة:</strong> ثبات التردد أو تغيره وحده ليس دليلًا على التزييف. النموذج يتعلم آثارًا طيفية وزمنية متعددة من الداتا، وقد لا يعمم على مصادر جديدة.</div><a class="action-link" href="#lesson-3">راجعي درس Log-Mel ←</a></div>`;
 $("#stop-audio").onclick=()=>{stopSound();$("#audio-status").textContent="تم إيقاف الصوت."};
 root.querySelectorAll("[data-stage]").forEach(b=>b.onclick=()=>{root.querySelectorAll("[data-stage]").forEach(x=>{x.classList.toggle("current",x===b);x.setAttribute("aria-pressed",String(x===b))});$("#stage-info").textContent=stages[+b.dataset.stage][4]});
 root.querySelectorAll("[data-signal]").forEach(b=>b.onclick=()=>signal(b.dataset.signal==="vary"));
 $("#new-challenge").onclick=async()=>{const v=Math.random()<.5?"steady":"vary";challenge=null;root.querySelectorAll("[data-guess]").forEach(b=>b.disabled=true);if(await signal(v==="vary")){challenge=v;$("#game-score").textContent="ما نوع الإشارة؟";root.querySelectorAll("[data-guess]").forEach(b=>b.disabled=false)}};
 root.querySelectorAll("[data-guess]").forEach(b=>b.onclick=()=>{if(!challenge)return;const ok=b.dataset.guess===challenge;rounds++;score+=Number(ok);$("#game-score").textContent=(ok?"صحيح!":"راجعي الفرق بين الإشارتين.")+" · "+score+" / "+rounds;challenge=null;root.querySelectorAll("[data-guess]").forEach(x=>x.disabled=true)});
}
const oral=L.map((l,i)=>({i,q:l.oral[0],a:l.oral[1],tag:l.en}));
let ratings=storage.get("study-oral-ratings",{}),session=null;
function makeSession(items){const queue=items.map(x=>x.i);for(let i=queue.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[queue[i],queue[j]]=[queue[j],queue[i]]}session={queue,pos:0,results:[],shown:false};reviewPage()}
function reviewPage(){
 $("#breadcrumb").textContent="محاكاة المناقشة";
 const weak=oral.filter(x=>ratings[x.i]==="review"),mastered=oral.filter(x=>ratings[x.i]==="known").length;
 if(!session){root.innerHTML=`<div class="content-wrap"><header class="lesson-title"><div class="eyebrow">VIVA PRACTICE</div><h1>جاهزة للمناقشة؟</h1><p>اختبري نفسكِ بأسئلة مفتوحة بدون خيارات. حاولي الإجابة بصوت مرتفع، ثم قارني إجابتك بالحل النموذجي وحددي مستوى فهمك.</p></header><div class="stats study-stats">${stat(oral.length,"أسئلة شفوية")}${stat(mastered,"متقنة")}${stat(weak.length,"تحتاج مراجعة")}${stat(oral.length-mastered-weak.length,"غير مجربة")}</div>
 <div class="lesson-grid review-grid"><button class="lesson-card review-start" data-review="all"><h3>مناقشة كاملة</h3><p>13 سؤالًا من كل مراحل المشروع بترتيب عشوائي.</p><span class="action-link">ابدئي الجلسة ←</span></button><button class="lesson-card review-start" data-review="quick"><h3>مناقشة سريعة</h3><p>6 أسئلة عشوائية لاختبار جاهزيتك قبل العرض.</p><span class="action-link">ابدئي الجلسة ←</span></button><button class="lesson-card review-start" data-review="weak" ${weak.length?"":"disabled"}><h3>راجعي نقاط الضعف</h3><p>${weak.length?weak.length+" سؤالًا بحاجة إلى مراجعة.":"لا توجد أسئلة معلّمة للمراجعة بعد."}</p><span class="action-link">ابدئي الجلسة ←</span></button></div><p class="note">التقييم ذاتي وليس تصحيحًا آليًا؛ تُحفظ النتائج في هذا المتصفح فقط.</p></div>`;
 root.querySelectorAll("[data-review]").forEach(b=>b.onclick=()=>{if(b.dataset.review==="weak")makeSession(weak);else if(b.dataset.review==="quick"){const list=[...oral];for(let i=list.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[list[i],list[j]]=[list[j],list[i]]}makeSession(list.slice(0,6))}else makeSession(oral)});return}
 if(session.pos===session.queue.length){
 const known=session.results.filter(x=>x.rating==="known").length,miss=session.results.filter(x=>x.rating==="review");
 root.innerHTML=`<div class="content-wrap"><header class="lesson-title"><h1>خلصتي المناقشة!</h1><p>هذي نتيجة تقييمك الذاتي.</p></header><div class="stats study-stats">${stat(session.queue.length,"أسئلة")}${stat(known,"متقنة")}${stat(miss.length,"تحتاج مراجعة")}</div><section class="panel"><h2>${miss.length?"نقاط التركيز للمراجعة":"أحسنتِ!"}</h2>${miss.length?miss.map(x=>`<a class="search-result" href="#lesson-${x.i+1}"><strong>${esc(oral[x.i].q)}</strong><small>${esc(oral[x.i].tag)}</small></a>`).join(""):"<p>راجعي نتائجك وكرري الجلسة عند الحاجة.</p>"}<div class="button-row"><button id="review-home" class="primary">اختاري جلسة جديدة</button></div></section></div>`;$("#review-home").onclick=()=>{session=null;reviewPage()};return}
 const q=oral[session.queue[session.pos]];
 root.innerHTML=`<div class="content-wrap"><header class="lesson-title"><div class="eyebrow">سؤال ${session.pos+1} من ${session.queue.length} · ${esc(q.tag)}</div><div class="review-progress" role="progressbar" aria-valuemin="0" aria-valuemax="${session.queue.length}" aria-valuenow="${session.pos}"><span style="width:${session.pos/session.queue.length*100}%"></span></div><h1>جاوبي بدون النظر إلى الكود</h1></header><section class="panel review-question"><h2>${esc(q.q)}</h2><p class="small">اشرحي الفكرة وكأنك في المناقشة. لا يلزم أن تكون كلماتك مطابقة للحل.</p><textarea id="review-note" placeholder="اختياري: اكتبي إجابتك أو نقاطك هنا…" aria-label="إجابتك"></textarea><button id="reveal-oral" class="primary" aria-expanded="false">اكشفي الإجابة النموذجية</button><div id="oral-key" hidden><h3>الإجابة النموذجية</h3><p>${esc(q.a)}</p><h3>قيّمي فهمك بصدق</h3><div class="button-row"><button data-rating="review">أحتاج مراجعة</button><button class="primary" data-rating="known">فهمت وأقدر أشرحها ✓</button></div></div></section><button id="quit-review">العودة إلى اختيار الجلسة</button></div>`;
 $("#reveal-oral").onclick=()=>{$("#oral-key").hidden=false;$("#reveal-oral").setAttribute("aria-expanded","true");$("#reveal-oral").hidden=true;session.shown=true};
 root.querySelectorAll("[data-rating]").forEach(b=>b.onclick=()=>{if(!session.shown)return;const rating=b.dataset.rating;ratings[q.i]=rating;storage.set("study-oral-ratings",ratings);session.results.push({i:q.i,rating});session.pos++;session.shown=false;reviewPage()});
 $("#quit-review").onclick=()=>{if(confirm("إنهاء الجلسة؟ التقييمات المكتملة تبقى محفوظة.")){session=null;reviewPage()}};
}
const oldNav=nav;nav=function(){oldNav();const n=$("#navigation");n.insertAdjacentHTML("beforeend",`<a class="nav-item ${location.hash==="#review"?"active":""}" href="#review"><span class="index">◎</span><span class="nav-title">محاكاة المناقشة</span></a><a class="nav-item ${location.hash==="#play"?"active":""}" href="#play"><span class="index">≈</span><span class="nav-title">معمل الصوت</span></a>`);n.querySelectorAll("a.active").forEach(a=>a.setAttribute("aria-current","page"))};
window.EXTRA_ROUTES={"#play":soundLab,"#review":reviewPage};
function addSummary(h){
 root.querySelector("#english-summary")?.remove();
 const match=h.match(/^#lesson-(\d+)$/);if(!summaryOn||!match)return;
 const i=+match[1]-1,s=summaries[i];if(!s)return;
 root.querySelector(".lesson-title")?.insertAdjacentHTML("afterend",`<section id="english-summary" class="panel english-summary" dir="ltr" lang="en"><h2>${esc(s[0])}</h2><p>${esc(s[1])}</p><small>English revision summary · the detailed Arabic lesson remains below.</small></section>`);
}
window.afterStudyRoute=h=>{if(h!=="#play")stopSound();if(h==="#home"){$(".hero").insertAdjacentHTML("afterend",'<div class="study-actions"><a class="study-shortcut" href="#review"><span class="shortcut-icon">◎</span><div><strong>محاكاة المناقشة</strong><span>تمرّني شفهيًا وراجعي نقاط ضعفك.</span></div><span class="shortcut-arrow">←</span></a><a class="study-shortcut" href="#play"><span class="shortcut-icon">≈</span><div><strong>معمل الصوت</strong><span>استكشفي الصوت وأبعاد النموذج.</span></div><span class="shortcut-arrow">←</span></a></div>')}addSummary(h)};
$(".top-actions").insertAdjacentHTML("beforeend",'<button id="lang-summary" class="icon-button" aria-label="إظهار ملخص إنجليزي" title="ملخص إنجليزي">EN</button><button id="sound-toggle" class="icon-button" aria-label="تبديل الصوت" title="تبديل الصوت">🔊</button>');
function topState(){$("#lang-summary").setAttribute("aria-pressed",String(summaryOn));$("#lang-summary").classList.toggle("selected",summaryOn);$("#sound-toggle").textContent=soundOff?"🔇":"🔊";$("#sound-toggle").setAttribute("aria-pressed",String(!soundOff));$("#sound-toggle").setAttribute("aria-label",soundOff?"تفعيل الصوت":"إيقاف الصوت")}
$("#lang-summary").onclick=()=>{summaryOn=!summaryOn;storage.set("study-summary-en",summaryOn);topState();addSummary(location.hash||"#home");if(summaryOn&&!/^#lesson-\d+$/.test(location.hash))location.hash="#lesson-1"};
$("#sound-toggle").onclick=()=>{soundOff=!soundOff;storage.set("study-sound-off",soundOff);if(soundOff)stopSound();topState();if($("#audio-status"))$("#audio-status").textContent=soundOff?"الصوت متوقف.":"الصوت فعّال."};
function search(q){const query=q.trim().toLowerCase(),result=L.map((l,i)=>({l,i})).filter(({l,i})=>JSON.stringify(l).toLowerCase().includes(query)||summaries[i]?.join(" ").toLowerCase().includes(query));$("#search-results").innerHTML=query?(result.length?result.map(({l,i})=>`<a href="#lesson-${i+1}" class="search-result"><strong>${esc(l.title)}</strong><small>${esc(l.en)} · ${l.time}</small></a>`).join(""):"<p>لم نجد نتائج؛ جرّبي LSTM أو EER أو كلمة عربية.</p>"):"<p>اكتبي المصطلح الذي تريدين مراجعته.</p>"}
$("#search-mobile").onclick=()=>{$("#dialog-search").value="";search("");$("#search-dialog").showModal();$("#dialog-search").focus()};
$("#search-form").onsubmit=e=>{e.preventDefault();search($("#dialog-search").value)};
$("#search").addEventListener("keydown",e=>{if(e.key==="Enter"){$("#dialog-search").value=e.target.value;search(e.target.value)}});
topState();route();
})();
