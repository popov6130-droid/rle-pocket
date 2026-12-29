if('serviceWorker' in navigator)navigator.serviceWorker.register('./sw.js').catch(()=>{})
const form=document.querySelector('form'),msg=document.querySelector('#status'),pick=document.querySelector('#pick')
function loadDB(mode,action){return new Promise((resolve,reject)=>{
let op=indexedDB.open('training-local',1)
op.onupgradeneeded=()=>op.result.createObjectStore('books')
op.onerror=()=>reject(op.error)
op.onsuccess=()=>{let db=op.result,tx=db.transaction('books',mode),r=action(tx.objectStore('books'))
tx.oncomplete=()=>{resolve(r.result);db.close()}
tx.onabort=()=>reject(tx.error)}
})}
function show(data){run(data);form.hidden=true;document.querySelector('main').hidden=false}
loadDB('readonly',s=>s.get('deck')).then(data=>{if(data)show(data)}).catch(()=>msg.textContent='Не удалось открыть хранилище. Разреши локальное хранение данных.')
form.onsubmit=e=>{e.preventDefault();pick.click()}
pick.onchange=async()=>{
if(!pick.files.length)return
try{
msg.textContent='Открываем материалы…'
let raw=await pick.files[0].arrayBuffer()
let hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',raw)),x=>x.toString(16).padStart(2,'0')).join('')
if(hash!=='8d1df230dc7efb42d16cb6f8e16258d6fadbf90bd6bfd3b52a6a555a648de707'){msg.textContent='Выбери исходный файл RLE-141.json.';return}
let data=JSON.parse(new TextDecoder().decode(raw))
await loadDB('readwrite',s=>s.put(data,'deck'))
show(data)
}catch(e){msg.textContent='Проверь файл и наличие свободного места на устройстве.'}
finally{pick.value=''}
}
function run(data){

const tokens=s=>s.match(/[\p{L}\p{M}]+|\p{N}+|[^\s]/gu)||[]
function compare(a,b){
let n=a.length,m=b.length,D=Array.from({length:n+1},()=>new Uint16Array(m+1))
for(let i=0;i<=n;i++)for(let j=0;j<=m;j++)D[i][j]=!i?j:!j?i:Math.min(D[i-1][j]+1,D[i][j-1]+1,D[i-1][j-1]+(a[i-1]!==b[j-1]))
let i=n,j=m,out=[]
while(i||j){let v=D[i][j];if(i&&j&&a[i-1]===b[j-1]){out.push(['span',a[--i]]);j--}
else if(i&&j&&v===D[i-1][j-1]+1){out.push(['ins',a[--i]],['del',b[--j]])}
else if(i&&v===D[i-1][j]+1)out.push(['ins',a[--i]])
else out.push(['del',b[--j]])}
return {out:out.reverse(),errors:D[n][m],pct:Math.max(0,100*(1-D[n][m]/n))}}
const $=id=>document.getElementById(id),groups=['Ограничения','Осмотр и кабина','Запуск','Особые случаи · 6.1–6.15','Особые случаи · 6.16–6.24','Особые случаи · 6.25–6.40','Топливо, масло, запуск','Электроснабжение','Другие системы'],grades=['Ошибка','Неточно','Точно'],key='rle-int-v1',map=new Map(data.map(x=>[x.p,x]))
let S={rows:[],fix:{},pace:3,day:1,filter:'day',p:50},timer,card,chunk=-1,items=[],phase,queue=[],score=null
try{S=JSON.parse(localStorage.getItem(key))||S}catch{}
// Stable ids for saved attempts. Non-negative indexes refer to OCR fragments.
const FREE=-2, ORAL=-1
const preferred=()=>S.freeMode?FREE:ORAL
const onlyFree=x=>[54,64,65,106].includes(x.p)
const hint=document.createElement('p')
hint.className='meta'
hint.textContent='Пиши только то, что хочешь запомнить. После ответа сверься со сканом и оцени себя.'
$('chunks').after(hint)
const written=document.createElement('div')
written.style.cssText='white-space:pre-wrap;overflow-wrap:anywhere;background:white;border-radius:12px;padding:14px;margin-bottom:12px;max-height:32vh;overflow:auto'
$('review').prepend(written)
function save(){try{localStorage.setItem(key,JSON.stringify(S))}catch{$('notice').textContent='Автосохранение недоступно. Скачай резервную копию.'}}
function button(text,fn,parent){let b=document.createElement('button');b.textContent=text;b.onclick=fn;$(parent).append(b);return b}
const id=()=>card.p+'/'+chunk,last=()=>new Map(S.rows.map(r=>[r.id,r])),due=()=>[...last().values()].filter(r=>r.due<=Date.now()).sort((a,b)=>a.due-b.due)
const date=t=>new Date(t).toLocaleDateString('ru-RU')
function chunks(c){let res=[];c.a.forEach(([img,lines],i)=>{
let start=0
for(let j=0;j<lines.length;j++){
let str=lines[j][1],next=lines[j+1]?.[1]||''
if(j===lines.length-1||((j-start>=4&&/[.;!?]$/.test(str)||j-start>=8&&/^(?:[-•]|\d+\.)/.test(next)||j-start>=12&&!str.endsWith('-'))&&lines.length-j>3&&lines[j+1][0]>lines[j][0]+8)){
let text=lines.slice(start,j+1).map(l=>l[1]).join(' ').replace(/([а-яё])- ([а-яё])/g,'$1$2')
res.push({i,y:Math.max(0,lines[start][0]-5),end:lines[j+1]?lines[j+1][0]-4:1000,text});start=j+1
}}});return res}
function panel(){
let m=last(),d=due(),seen=new Set(S.rows.filter(r=>r.c===preferred()).map(r=>r.p)),exact=[...m.values()].filter(r=>r.grade===2&&r.c===preferred()).length
let retention=S.rows.filter(r=>r.delay>=20*3600000)
$('stats').innerHTML=[[seen.size+' / '+data.length,S.freeMode?'Листов · всё сразу':'Листов проверено устно'],[exact,S.freeMode?'Точно · всё сразу':'Точно · весь лист'],[d.length,'Пора повторить'],[retention.length?retention.filter(r=>r.grade===2).length+' / '+retention.length:'—','Точно после ≥ 20 ч']].map(([x,y])=>'<div><b>'+x+'</b><small>'+y+'</small></div>').join('')
$('bar').style.width=seen.size/data.length*100+'%'
$('due').textContent='Повторить · '+d.length;$('due').disabled=!d.length
$('day').replaceChildren();for(let i=1;i<=S.pace;i++)$('day').add(new Option(i,i))
$('day').value=S.day;$('pace').value=S.pace;$('filter').value=S.filter
let study=[]
// Keep consecutive pages of the same topic together within each study block.
let lanes=[data.filter(x=>x.g<3),data.filter(x=>x.g>=3&&x.g<=5),data.filter(x=>x.g>5)]
let offset=0
for(let j=0;j<S.pace;j++){
 let target=Math.floor((j+1)*data.length/S.pace)-offset,day=[]
 for(let i of [0,2,1]){let lane=lanes[i],n=i===1?target-day.length:Math.round(lane.length/(S.pace-j));day.push(...lane.splice(0,n))}
 offset+=day.length;if(j===S.day-1)study=day
}
if(S.pace===3){
 const by=(...gs)=>data.filter(x=>gs.includes(x.g)),em=data.filter(x=>x.g>=3&&x.g<=5)
 study=[[...by(0,1),...em.slice(0,19)],[...by(2,6),...em.slice(19,42)],[...by(7,8),...em.slice(42)]][S.day-1]
}
queue=S.filter==='day'?study:S.filter==='all'?data:data.filter(x=>x.g===+S.filter)
$('count').textContent=queue.filter(x=>seen.has(x.p)).length+' из '+queue.length+(S.freeMode?' · всё сразу':' проверено устно')
$('list').replaceChildren()
queue.forEach((x,i)=>{let r=m.get(x.p+'/'+preferred()),b=button((r?['! ','≈ ','✓ '][r.grade]:'')+x.t,()=>{openCard(x);pageView('work')},'list');b.className=x.p===S.p?'active':'';let s=document.createElement('small');s.textContent=(S.filter==='day'?'Занятие '+(1+Math.floor(i*3/queue.length))+' · ':'')+'Кн. '+(1+Math.floor(x.p/1000))+' / '+x.p%1000;b.append(s)})
let active=$('list').querySelector('.active');if(active)$('list').scrollTop=active.offsetTop-$('list').firstChild.offsetTop
$('hist').replaceChildren();$('graph').replaceChildren();let days={}
for(let r of S.rows){let k=date(r.t);days[k]??=new Map();if(!days[k].has(r.id))days[k].set(r.id,r.grade)}
for(let [k,v] of Object.entries(days)){let n=[...v.values()].filter(a=>a===2).length;$('graph').insertAdjacentHTML('beforeend','<small>'+k+'　·　'+n+' из '+v.size+'</small><div class=meter><div style="width:'+100*n/v.size+'%"></div></div>')}
for(let r of S.rows.slice(-150).reverse()){let e=document.createElement('div');e.textContent=new Date(r.t).toLocaleString('ru-RU')+' · '+map.get(r.p).t+' / '+r.p%1000+' · '+(r.c===FREE?'Всё сразу':r.c===ORAL?'лист':'фр. '+(r.c+1))+' · '+grades[r.grade]+(r.score==null?'':' · совпадение '+Number(r.score).toFixed(1)+'%');$('hist').append(e)}
}
function openCard(x,c=preferred(),blind=false){
hint.hidden=c!==FREE||blind
written.hidden=true
written.textContent=''
$('typed').placeholder=c===FREE?'Напиши нужные части листа в любом порядке…':'Восстанови текст по памяти…'
$('typed').style.minHeight=c===FREE?'32vh':'160px'
if(!blind){repeating=false;S.freeMode=c===FREE}clearInterval(timer);card=x;chunk=c;S.p=x.p;items=chunks(x);score=null;phase='read';$('grades').hidden=true;$('timing').hidden=false;$('zoom').hidden=false
$('time').textContent='';$('typed').value='';$('answer').hidden=$('review').hidden=true;$('clock').hidden=$('scan').hidden=false;$('start').disabled=false;$('edit').open=false
let book=1+Math.floor(x.p/1000),page=x.p%1000
$('ref').textContent='Книга '+book+'　 /　PDF '+page;$('title').textContent=x.t
let related=data.filter(y=>y.t===x.t),pos=related.indexOf(x),r=last().get(id())
$('context').textContent=groups[x.g]+' · Лист '+(pos+1)+' из '+related.length+(r?' · Повтор '+new Date(r.due).toLocaleString('ru-RU'):'')+(related.length>1?' · Сверяй продолжения по соседним листам.':'')
$('oral').className=c===ORAL?'active':''
$('type').className=c!==ORAL?'active':''
$('chunks').replaceChildren()
if(c!==ORAL){
  function mode(label,index){
    const btn=button(label,()=>{if(index!==chunk)openCard(x,index)},'chunks')
    btn.className=index===c?'active':''
    btn.setAttribute('aria-pressed',String(index===c))
  }
  mode('Всё сразу',FREE)
  if(!onlyFree(x))items.forEach((v,i)=>mode(i+1,i))
}
$('scan').replaceChildren();x.a.forEach(([img],i)=>{let div=document.createElement('div');div.className='paper';let el=new Image();el.alt='Фрагмент РЛЭ, страница '+page;el.src='data:image/jpeg;base64,'+img;div.append(el);if(c>=0&&items[c].i===i){let mark=document.createElement('div');mark.className='mark';mark.style.top=items[c].y/10+'%';mark.style.height=(items[c].end-items[c].y)/10+'%';div.append(mark)}$('scan').append(div)})
$('zoom').textContent='Увеличить';$('scan').scrollTop=0;$('scan').scrollLeft=0
panel();save();if(blind)hide();else if(c>=0)requestAnimationFrame(()=>{let mark=document.querySelector('.mark');if(mark)$('scan').scrollTop=mark.getBoundingClientRect().top-$('scan').getBoundingClientRect().top-35})
$('prev').disabled=queue.indexOf(x)<=0;$('next').disabled=queue.indexOf(x)===queue.length-1
}
function hide(){clearInterval(timer);hint.hidden=true;phase='answer';$('timing').hidden=$('zoom').hidden=true;window.scrollTo(0,0);$('time').textContent='';$('clock').hidden=$('scan').hidden=true;$('answer').hidden=false;$('typed').hidden=chunk===ORAL;$('question').textContent=chunk===FREE?'Запиши по памяти только нужные части листа. Пропуски не оцениваются.':chunk===ORAL?'Восстанови лист вслух. Назови условия, числа, единицы и исключения.':'Запиши фрагмент '+(chunk+1)+' по памяти. Если забыл, оставь пропуск.';$('check').textContent=chunk<0?'Свериться со сканом':'Сравнить и показать скан';if(chunk!==ORAL)$('typed').focus()}
function diff(){
let a=tokens($('correct').value),b=tokens($('typed').value)
$('diff').replaceChildren();score=null
if(!a.length||Math.max(a.length,b.length)>1400){$('accuracy').textContent='Проверь вручную по скану';return}
let r=compare(a,b);score=r.pct;$('accuracy').textContent='Совпадение с текстом сравнения — '+score.toFixed(1)+'%'
for(let [tag,s] of r.out){let el=document.createElement(tag);el.textContent=s;$('diff').append(el,' ')}
}
function advance(){let n=queue.indexOf(card)+1;if(n<queue.length)openCard(queue[n]);else{$('notice').textContent='Конец подборки. Выбери следующий день или повторение.';openCard(card)}}
function grade(g){
if(!repeating)S.freeMode=chunk===FREE
let t=Date.now(),r=last().get(id()),streak=g===2?(r?.streak||0)+1:0
let due=t+60000*(g===0?10:g===1?60:1440*[1,3,7,14,30][Math.min(4,streak-1)])
S.rows.push({id:id(),p:card.p,c:chunk,grade:g,t,streak,due,score,delay:r?t-r.t:0})
$('notice').textContent='Записано · '+grades[g]+' · Следующая проверка '+new Date(due).toLocaleString('ru-RU')
if(repeating){if(!repeat()) {repeating=false;openCard(card,chunk)}}else if(chunk>=0&&chunk+1<items.length)openCard(card,chunk+1);else advance()
window.scrollTo(0,0)
}
let repeating=false
function repeat(){let r=due()[0];if(!r)return false;S.filter='all';repeating=true;openCard(map.get(r.p),r.c,true);return true}
$('due').onclick=()=>{repeat();pageView('work')}
$('hide').onclick=hide;$('check').onclick=()=>{phase='review';
$('typed').blur()
if(chunk===FREE){
  written.hidden=false
  written.textContent='Твой ответ\n'+($('typed').value.trim()||'Ответ не введён')
  written.scrollTop=0
  window.scrollTo(0,0)
}
$('grades').hidden=$('zoom').hidden=false;$('answer').hidden=true;$('review').hidden=$('scan').hidden=false;$('compare').hidden=chunk<0;if(chunk>=0){let mark=document.querySelector('.mark');if(mark)$('scan').scrollTop+=mark.getBoundingClientRect().top-$('scan').getBoundingClientRect().top-35;$('correct').value=S.fix[id()]??items[chunk].text;diff()}}
$('recalc').onclick=()=>{if(!$('correct').value.trim())return;S.fix[id()]=$('correct').value;save();diff();$('edit').open=false}
grades.forEach((g,i)=>button(g,()=>grade(i),'grades'))
$('start').onclick=()=>{let n=+$('limit').value;if(!n){$('time').textContent='Без таймера';return}let end=Date.now()+n*1000;$('start').disabled=true;$('time').textContent=n+' с';timer=setInterval(()=>{n=Math.ceil((end-Date.now())/1000);$('time').textContent=n+' с';if(n<=0)hide()},200)}
$('zoom').onclick=()=>{let large=$('zoom').textContent==='Увеличить';for(let el of document.querySelectorAll('.paper'))el.style.width=large?'1120px':'100%';$('zoom').textContent=large?'По ширине':'Увеличить'}
$('oral').onclick=()=>{if(chunk!==ORAL){S.freeMode=false;openCard(card,ORAL)}}
$('type').onclick=()=>{if(chunk===ORAL)openCard(card,FREE)}
$('next').onclick=advance;$('prev').onclick=()=>openCard(queue[queue.indexOf(card)-1])
function resume(){repeating=false;panel();let m=last();openCard(queue.find(x=>!m.has(x.p+'/'+preferred()))||queue[0])}
$('resume').onclick=()=>{resume();pageView('work')}
for(let i=1;i<=7;i++)$('pace').add(new Option(i,i))
$('filter').add(new Option('План на день','day'));$('filter').add(new Option('Все темы','all'));groups.forEach((g,i)=>$('filter').add(new Option(g,i)))
$('pace').onchange=()=>{S.pace=+$('pace').value;S.day=1;S.filter='day';resume()}
$('day').onchange=()=>{S.day=+$('day').value;S.filter='day';resume()}
$('filter').onchange=()=>{S.filter=$('filter').value;resume()}
$('backup').onclick=()=>{let a=document.createElement('a');a.href=URL.createObjectURL(new Blob([JSON.stringify(S)],{type:'application/json'}));a.download='РЛЭ-прогресс-'+Date.now()+'.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),2000)}
$('restore').onclick=()=>$('file').click()
$('file').onchange=async()=>{try{let obj=JSON.parse(await $('file').files[0].text());if(!map.has(obj.p)||!obj.fix||!Number.isInteger(obj.pace)||obj.pace<1||obj.pace>7||!obj.rows.every(r=>map.has(r.p)&&Number.isInteger(r.c)&&r.c>=FREE&&r.c<chunks(map.get(r.p)).length&&[0,1,2].includes(r.grade)))throw Error();if(confirm('Заменить текущий журнал резервной копией?')){S=obj;openCard(map.get(S.p))}}catch{alert('Не удалось прочитать копию журнала.')} $('file').value=''}
openCard(map.get(S.p));setInterval(()=>{if(phase==='read')panel()},60000)
function pageView(id){
 for(let b of document.querySelectorAll('nav button')){
 let on=b.dataset.page===id;b.classList.toggle('active',on);$(b.dataset.page).hidden=!on
 }
 if(id==='program')panel()
 window.scrollTo(0,0)
}
document.querySelectorAll('nav button').forEach(b=>b.onclick=()=>pageView(b.dataset.page))
$('limit').onchange=()=>{$('start').hidden=!+$('limit').value}
$('limit').onchange()
pageView('work')
}
