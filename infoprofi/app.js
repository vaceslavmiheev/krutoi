const online=location.protocol!=='file:';let account=null,remote={};
if(online){try{const x=new XMLHttpRequest();x.open('GET','/api/state',false);x.send();const r=JSON.parse(x.responseText);account=r.name;remote=r.data||{}}catch(e){}}
var saveChain=Promise.resolve();
function sync(){if(account){const snapshot=JSON.stringify({finance:state,pet:petState});saveChain=saveChain.then(()=>fetch('/api/state',{method:'POST',headers:{'Content-Type':'application/json'},body:snapshot})).then(r=>{if(!r.ok)throw Error()}).catch(()=>{document.getElementById('account-info').textContent='Ошибка сохранения на сервере';});}}


const KEY='personal-finance-static-v1';
const colors=['#247d5b','#8bc5a8','#d8a36f','#8c9ec4','#d68b80','#b8a1ce','#b8c5bd'];
const money=n=>new Intl.NumberFormat('ru-RU',{style:'currency',currency:'RUB',maximumFractionDigits:2}).format(n);
let fxData={rates:{RUB:1},date:null,stale:true};
try{const cached=JSON.parse(localStorage.getItem('finance-fx-v22'));if(cached?.rates?.USD>0&&cached?.rates?.CNY>0)fxData={...cached,stale:true}}catch(e){}
let displayFX='RUB';
try{const v=localStorage.getItem('finance-display-fx');if(['RUB','USD','CNY'].includes(v)&&fxData.rates[v]>0)displayFX=v}catch(e){}
function displayAmount(n){return new Intl.NumberFormat('ru-RU',{style:'currency',currency:displayFX,maximumFractionDigits:2}).format(n/fxData.rates[displayFX])}
function updateFXControls(){document.querySelectorAll('[data-fx]').forEach(b=>{b.disabled=!(fxData.rates[b.dataset.fx]>0);b.setAttribute('aria-pressed',String(b.dataset.fx===displayFX));b.classList.toggle('fx-selected',b.dataset.fx===displayFX)});const el=document.getElementById('fx-status');if(el)el.textContent=fxData.date?'ЦБ РФ · курс от '+fxData.date.split('-').reverse().join('.')+(fxData.stale?' · сохранённый курс':'')+' · пересчёт только для просмотра':'Курсы пока недоступны. Подключите интернет и запустите сервер.';}
function setDisplayFX(c){if(!['RUB','USD','CNY'].includes(c)||!(fxData.rates[c]>0))return;displayFX=c;try{localStorage.setItem('finance-display-fx',c)}catch(e){}updateFXControls();render()}
const today=new Date();document.getElementById('today').textContent=today.toLocaleDateString('ru-RU',{day:'numeric',month:'long',year:'numeric'});
document.getElementById('tx-date').value=localDate(today);
function localDate(d){const y=d.getFullYear(),m=String(d.getMonth()+1).padStart(2,'0'),day=String(d.getDate()).padStart(2,'0');return `${y}-${m}-${day}`}
function loadData(){if(account)return remote.finance||{transactions:[],budgets:[]};try{return JSON.parse(localStorage.getItem(KEY))||null}catch(e){return null}}
let state=loadData()||{transactions:[
{id:1,title:'Зарплата',amount:85000,kind:'income',category:'Зарплата',date:localDate(today),note:''},
{id:2,title:'Покупка продуктов',amount:4200,kind:'expense',category:'Продукты',date:localDate(today),note:''},
{id:3,title:'Проездной',amount:1800,kind:'expense',category:'Транспорт',date:localDate(today),note:''},
{id:4,title:'Подписка',amount:590,kind:'expense',category:'Развлечения',date:localDate(today),note:''},
{id:5,title:'Подработка',amount:12000,kind:'income',category:'Дополнительный доход',date:localDate(today),note:''}],
budgets:[{category:'Продукты',limit:20000},{category:'Транспорт',limit:7000},{category:'Развлечения',limit:5000},{category:'Жильё',limit:30000}]};
function persist(){if(account){if(petReady)sync()}else localStorage.setItem(KEY,JSON.stringify(state))}
function esc(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function sameMonth(date){const d=new Date(date+'T00:00:00');return d.getMonth()===today.getMonth()&&d.getFullYear()===today.getFullYear()}
function render(){
 const month=state.transactions.filter(t=>sameMonth(t.date));
 const inc=month.filter(t=>t.kind==='income').reduce((s,t)=>s+t.amount,0),exp=month.filter(t=>t.kind==='expense').reduce((s,t)=>s+t.amount,0);
 document.getElementById('balance').textContent=money(inc-exp);document.getElementById('income').textContent=money(inc);document.getElementById('expense').textContent=money(exp);
 document.getElementById('budget-list').innerHTML=state.budgets.length?state.budgets.map(b=>{const spent=month.filter(t=>t.kind==='expense'&&t.category===b.category).reduce((s,t)=>s+t.amount,0),pct=Math.min(100,spent/b.limit*100),over=spent>b.limit;return `<div><div class="budget-meta"><b>${esc(b.category)}</b><span>${money(spent)} / ${money(b.limit)}</span></div><div class="track"><div class="fill ${over?'over':''}" style="width:${pct}%"></div></div><div class="budget-foot">${over?'Превышен месячный лимит':`Использовано ${Math.round(pct)}% бюджета`}</div></div>`}).join(''):'<p class="empty">Бюджеты пока не добавлены.</p>';
 const sorted=[...state.transactions].sort((a,b)=>b.date.localeCompare(a.date)||b.id-a.id);
 document.getElementById('tx-body').innerHTML=sorted.length?sorted.filter(t=>(t.title+" "+t.category).toLowerCase().includes(document.getElementById("tx-search").value.toLowerCase())).map(t=>`<tr><td><span class="tx-symbol ${t.kind}">${t.kind==='income'?'↙':'↗'}</span>${esc(t.title)}</td><td>${esc(t.category)}</td><td>${new Date(t.date+'T00:00:00').toLocaleDateString('ru-RU')}</td><td class="amount ${t.kind}">${t.kind==='income'?'+':'−'}${displayAmount(t.amount)}${t.currency&&t.currency!=='RUB'?`<small class="fx-detail">${t.originalAmount} ${esc(t.currency)}</small>`:''}</td><td><button class="text-btn" onclick="editTransaction(${t.id})">Изменить</button> <button class="delete" title="Удалить операцию" onclick="removeTransaction(${t.id})">×</button></td></tr>`).join(''):'<tr><td colspan="5">Операций пока нет</td></tr>';
 renderChart(month.filter(t=>t.kind==='expense'));const extra=document.getElementById('analytics-extra');if(extra)extra.innerHTML='<div class="analytics-metric"><small>Доля сбережений</small><b>'+(inc?Math.round((inc-exp)/inc*100)+'%':'Нет доходов')+'</b></div><div class="analytics-metric"><small>Средние расходы в день</small><b>'+money(exp/Math.max(1,today.getDate()))+'</b></div>';
}
function renderChart(expenses){
 const chart=document.getElementById('chart'), groups=new Map();
 expenses.forEach(t=>groups.set(t.category,(groups.get(t.category)||0)+t.amount));
 const rows=[...groups].filter(([,n])=>n>0).sort((a,b)=>b[1]-a[1]);
 const total=rows.reduce((s,r)=>s+r[1],0), ring=2*Math.PI*85;
 const palette=['#38b991','#8f9cf5','#f1b85a','#e68eaf','#59b8dc','#a7c86a','#a58bd5','#ed9072'];
 let offset=0;
 chart.innerHTML='<circle cx="110" cy="110" r="85" fill="none" stroke="var(--track)" stroke-width="29"/>'+rows.map(([category,amount],i)=>{
 const length=amount/total*ring, gap=rows.length===1?0:Math.min(3,length*.24);
 const result=`<circle cx="110" cy="110" r="85" fill="none" stroke="${palette[i%palette.length]}" stroke-width="29" stroke-dasharray="${Math.max(0,length-gap)} ${ring-Math.max(0,length-gap)}" stroke-dashoffset="${-offset}" transform="rotate(-90 110 110)"><title>${esc(category)}: ${money(amount)}</title></circle>`;offset+=length;return result;
 }).join('');
 const totalEl=document.getElementById('chart-total');totalEl.textContent=money(total);totalEl.title=money(total);
 document.getElementById('legend').innerHTML=rows.length?rows.map(([category,amount],i)=>`<div class="legend-item"><i class="dot" style="background:${palette[i%palette.length]}"></i><div class="legend-name"><span>${esc(category)}</span><small>${money(amount)}</small></div><b>${Math.round(amount/total*100)}%</b></div>`).join(''):'<p class="empty">Расходов пока нет. Добавьте первую операцию.</p>';
}
function openModal(id){document.getElementById(id).classList.add('show')}function closeModal(id){document.getElementById(id).classList.remove('show');if(id==='tx-modal'){editing=null;document.querySelector('#tx-modal form').reset();document.getElementById('tx-date').value=localDate(today);currencyChanged()}}
async function saveTransaction(e){e.preventDefault();const title=document.getElementById('tx-title').value.trim(),amount=Number(document.getElementById('tx-amount').value),date=document.getElementById('tx-date').value;if(!title||!Number.isFinite(amount)||amount<=0||!date){alert('Проверьте название, сумму и дату.');return}
 const currency=document.getElementById('tx-currency').value,rate=currency==='RUB'?1:Number(document.getElementById('tx-rate').value);if(!Number.isFinite(rate)||rate<=0){alert('Курс недоступен. Дождитесь загрузки официальных курсов.');return}const entry={id:editing||Date.now(),title,amount:Math.round(amount*rate*100)/100,originalAmount:amount,currency,rate,rateDate:currency==='RUB'?date:(editing&&state.transactions.find(t=>t.id===editing)?.currency===currency?state.transactions.find(t=>t.id===editing)?.rateDate||null:fxData.date),kind:document.getElementById('tx-kind').value,category:document.getElementById('tx-category').value,date,note:document.getElementById('tx-note').value.trim()};if(editing){state.transactions=state.transactions.map(t=>t.id===editing?entry:t);editing=null}else{state.transactions.push(entry);if(entry.kind==='income')rewardIncome();}persist();e.target.reset();document.getElementById('tx-date').value=localDate(today);closeModal('tx-modal');render()}
function removeTransaction(id){if(confirm('Удалить эту операцию?')){state.transactions=state.transactions.filter(t=>t.id!==id);persist();render()}}
function saveBudget(e){e.preventDefault();const category=document.getElementById('budget-category').value.trim(),limit=Number(document.getElementById('budget-limit').value);if(!category||!Number.isFinite(limit)||limit<=0){alert('Введите категорию и положительный лимит.');return}const old=state.budgets.find(b=>b.category.toLowerCase()===category.toLowerCase());if(old)old.limit=limit;else state.budgets.push({category,limit});persist();e.target.reset();closeModal('budget-modal');render()}
function exportData(){const blob=new Blob([JSON.stringify(state,null,2)],{type:'application/json'}),url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='мои-финансы-резервная-копия.json';a.click();URL.revokeObjectURL(url)}
document.querySelectorAll('.modal-backdrop').forEach(m=>m.addEventListener('click',e=>{if(e.target===m)closeModal(m.id)}));
document.querySelectorAll('.nav').forEach(a=>a.addEventListener('click',()=>{document.querySelectorAll('.nav').forEach(n=>n.classList.remove('active'));a.classList.add('active')}));
persist();render();

;

var petReady;const petKey='finance-pet-v2';
let petState={xp:0,total:0,days:[],last:null,feeds:0,incomes:0,skin:0,name:'Пятачок'};
try{Object.assign(petState,account?(remote.pet||{}):JSON.parse(localStorage.getItem(petKey)||'{}'))}catch(e){}
if(typeof petState.name!=='string'||!petState.name.trim())petState.name='Пятачок';
const day=localDate(new Date());
if(petState.last && (Date.parse(day)-Date.parse(petState.last))/86400000>=3)petState.sadDay=day;
let sad=petState.sadDay===day;
function earn(n){petState.xp+=n;petState.total+=n}
if(!petState.days.includes(day)){petState.days.push(day);earn(20)}
petState.last=day;
const petRules=[['Первый визит','Открой приложение впервые.',()=>true,()=>1,1],['Три дня посещений','Посети приложение в 3 разных дня.',()=>petState.days.length>=3,()=>petState.days.length,3],['Первый доход','Добавь одну новую операцию с доходом.',()=>petState.incomes>=1,()=>petState.incomes,1],['Три дохода','Добавь 3 новые операции с доходом.',()=>petState.incomes>=3,()=>petState.incomes,3],['Пять кормлений','Покорми питомца 5 раз.',()=>petState.feeds>=5,()=>petState.feeds,5],
 ['Защитник','Пройди 3 локации финансового мира.',()=>(state.ladder?.highest||0)>=3,()=>state.ladder?.highest||0,3],
 ['Исследователь','Изучи все 6 уроков академии.',()=>state.academy?.read?.length===6,()=>state.academy?.read?.length||0,6],
 ['Мастер города','Пройди 6 локаций финансового мира.',()=> (state.ladder?.highest||0)>=6,()=>state.ladder?.highest||0,6],
 ['Заботливый друг','Покорми питомца 10 раз.',()=>petState.feeds>=10,()=>petState.feeds,10],
 ['Вершина','Пройди все 8 локаций финансового мира.',()=>state.ladder?.highest===8,()=>state.ladder?.highest||0,8]];
const skinNames=['Классика','Деним и очки','Золотой король','Деловой костюм','Звёздный праздник','Финансовый герой','Космонавт','Ниндзя','Лесной уют','Чемпион'];
function petCostume(skin,uid){
 const body=[
 '',
 '<path d="M245 128Q310 111 345 160L354 219Q328 275 264 280L224 253 236 191Z" fill="#386ab1" stroke="#244b80" stroke-width="2"/><path d="M280 136L287 269M305 168l28 6M310 180l25 6" fill="none" stroke="#b5d8fa" stroke-width="2.5"/><rect x="296" y="185" width="35" height="25" rx="4" fill="#adc8e6" opacity=".8"/><path d="M288 202l-8 20" stroke="#eff4ff" stroke-width="3"/>',
 '<path d="M241 128Q313 116 345 150L354 209 342 253 298 275 248 251 227 187Z" fill="#9d3958" stroke="#eec66c" stroke-width="5"/><path d="M252 157L279 250M319 142l-4 107" stroke="#d56d7c" opacity=".7" stroke-width="4"/><path d="M250 251q46 29 86-3" stroke="#fff1bc" stroke-width="7" stroke-dasharray="4 7" fill="none"/>',
 '<path d="M244 127Q312 119 345 157L354 215Q334 268 268 278L232 253Z" fill="#263c59" stroke="#172c46" stroke-width="2"/><path d="M254 141l-18 50 26 37 34-82-32 99-13 25" fill="#526982" stroke="#7894a7" stroke-width="2"/><path d="M269 239l32-9 10 18-34 9" fill="#1c2a3a"/><path d="M296 230l12-3" stroke="#efe8dc" stroke-width="4"/>',
 '<path d="M242 128Q310 112 345 159L354 216Q331 270 265 280L226 253Z" fill="#6c4ac4" stroke="#a795ed" stroke-width="2"/><g fill="#f3ce78"><path d="m295 155 5 10 11 1-8 8 2 11-10-5-10 5 2-11-8-8 11-1Z"/><circle cx="331" cy="207" r="5"/><circle cx="282" cy="237" r="4"/></g><path d="M248 253l91-16" stroke="#d9b8f5" stroke-width="6" stroke-dasharray="9 7"/>',
 '<path d="M245 123Q316 111 353 164L365 269 322 249 282 278 251 253Z" fill="#237e69" stroke="#c9f5bd" stroke-width="2"/><path d="M278 135q27 52 22 107" stroke="#5bc3a0" fill="none" stroke-width="5"/><path d="M317 175l17 7v15q-4 11-17 17-11-6-16-17v-15z" fill="#dcf5b5"/><path d="m310 193 6 6 10-13" stroke="#236e52" fill="none" stroke-width="3" stroke-linecap="round"/>',
 '<path d="M239 130Q311 112 348 160L354 214Q331 270 265 278L229 253Z" fill="#eef6fa" stroke="#7399b2" stroke-width="3"/><path d="M280 137l8 40m-23 80 75-20" stroke="#f08e5d" stroke-width="8"/><rect x="294" y="171" width="41" height="31" rx="6" fill="#31586f"/><path d="M300 180h27m-27 8h14" stroke="#9be2db" stroke-width="3"/><circle cx="326" cy="191" r="3" fill="#fbbf69"/>',
 '<path d="M240 129Q313 112 348 158L355 214Q330 270 267 278L228 253Z" fill="#282d3c" stroke="#1b1f29" stroke-width="2"/><path d="M254 136l61 131M243 244l104-39" stroke="#b94e60" stroke-width="10"/><path d="M254 136l61 131" stroke="#d96b78" stroke-width="2"/>',
 '<path d="M241 129Q310 114 347 157L354 215Q329 270 266 279L230 252Z" fill="#487b53" stroke="#c4e3b1" stroke-width="3"/><path d="M273 148l17 121m-3-109l50 18m-45 0 53 18m-49 0 44 14m-42 2 34 12" stroke="#80ab72" stroke-width="3"/><path d="M310 169q22-30 30 4-6 27-26 20z" fill="#d0df99"/>',
 '<path d="M241 128Q313 114 347 157L354 215Q332 270 268 280L230 254Z" fill="#284c80" stroke="#edc775" stroke-width="4"/><path d="M272 139l18 128m13-115 35 13" stroke="#87b8d7" stroke-width="5"/><path d="M310 174l7 14 15 2-11 11 2 16-13-8-14 8 3-16-11-11 15-2z" fill="#f6d77e"/>'
 ][skin]||'';
 const head=[
 '',
 '<g fill="#283241" stroke="#131d28" stroke-width="3"><rect x="100" y="149" width="42" height="26" rx="11"/><rect x="181" y="149" width="42" height="26" rx="11"/><path d="M142 158q19-7 39 0" fill="none"/></g><path d="M107 154h20m61 0h19" stroke="#bce1ee" opacity=".5" stroke-width="3" stroke-linecap="round"/>',
 `<path d="M129 104 L115 61 L141 78 L163 50 L185 78 L211 61 L199 106Z" fill="url(#${uid}-gold)" stroke="#ae793a" stroke-width="2"/><ellipse cx="164" cy="90" rx="7" ry="8" fill="#52acb6"/><path d="M138 256l25 10 25-10-6 22h-38z" fill="#9b3c58" stroke="#e9c366" stroke-width="3"/>`,
 '<path d="M135 255 163 275 190 255 182 291h-39z" fill="#f6f7f5"/><path d="M159 266h9l5 8-10 19-9-18z" fill="#c14c63"/><path d="M138 256l25 16 24-16" stroke="#324960" stroke-width="3" fill="none"/>',
 '<path d="M126 104 164 34 202 104Z" fill="#6f51ca" stroke="#a998ef" stroke-width="2"/><path d="M145 70h35m-48 21h62" stroke="#fee19d" stroke-width="7"/><circle cx="164" cy="34" r="10" fill="#f9d078"/>',
 '<path d="M132 256l30 11 28-11-5 20-23 8-24-9z" fill="#205e57"/><circle cx="162" cy="269" r="9" fill="#c9ee9a"/><path d="M157 269l4 4 7-9" fill="none" stroke="#20654d" stroke-width="2.5"/>',
 '<ellipse cx="164" cy="172" rx="111" ry="107" fill="#c5e7ee" opacity=".13" stroke="#e5f6fa" stroke-width="9"/><path d="M82 112q25-33 63-40" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="6" stroke-linecap="round"/><path d="M123 268h82l-9 17h-65z" fill="#a2c6d8" stroke="#eaf7fc" stroke-width="2"/>',
 '<path d="M70 151Q166 124 267 151l-5 19q-95-20-190 0z" fill="#2a2b36"/><rect x="148" y="137" width="36" height="22" rx="5" fill="#87919f"/><path d="m157 148 7-4 7 4-7 4z" fill="#313a4b"/><path d="M252 154q35-2 43 21l-34-4z" fill="#a73d50"/>',
 '<path d="M125 85q36-29 75 0l9 23q-46-13-92 0z" fill="#457b56" stroke="#b6d6a5" stroke-width="3"/><path d="M124 99q42-13 80 0" fill="none" stroke="#bad9a6" stroke-width="4"/><path d="M133 253q32 20 64-1l-9 23-25 5-28-13z" fill="#7aa968"/>',
 '<path d="M123 104 114 67 143 84 164 52 186 84 211 67 203 104z" fill="#f3cf75" stroke="#ac7d34" stroke-width="3"/><path d="M140 255l22 21 24-21" fill="none" stroke="#f0c974" stroke-width="6"/><circle cx="162" cy="280" r="13" fill="#f9d67d" stroke="#b78d42" stroke-width="2"/><path d="m162 272 2.5 5.5 6 .5-4.5 4 1.5 6-5.5-3-5.5 3 1.5-6-4.5-4 6-.5z" fill="#ac7b2c"/>'
 ][skin]||'';
 return {body,head};
}

function petArt(skin=petState.skin,unhappy=sad,uid='pet-main'){
 const [light,mid,shadow,nose]=[
 ['#ffd9d4','#eea2aa','#ae6477','#f7a4ae'],
 ['#ffd9d4','#eea2aa','#ae6477','#f7a4ae'],
 ['#fff0ae','#edb951','#ae752f','#e9b55b'],
 ['#ffd9d4','#eea2aa','#ae6477','#f7a4ae'],
 ['#e9d8ff','#bfa4ec','#7f6ba8','#d7b6ec'],
 ['#d4f4cf','#9bd7a6','#528c70','#bde8b0'],
 ['#e4f6fd','#a7d2ef','#658cac','#c4e5f4'],
 ['#d6d8e6','#9a9daf','#676a85','#b6bacb'],
 ['#fff0cc','#e8c28c','#b28556','#f5d6a2'],
 ['#fff3b7','#efc96b','#b98d47','#f4dd93']
 ][skin]||['#ffd9d4','#eea2aa','#ae6477','#f7a4ae'];
 const outfit=petCostume(skin,uid);
 return `<svg viewBox="0 0 420 340" role="img" aria-label="${esc(skinNames[skin]||'Классика')}, объёмная свинка-копилка">
 <defs>
 <radialGradient id="${uid}-body" cx=".28" cy=".2" r=".86"><stop stop-color="${light}"/><stop offset=".48" stop-color="${mid}"/><stop offset="1" stop-color="${shadow}"/></radialGradient>
 <radialGradient id="${uid}-face" cx=".34" cy=".23" r=".84"><stop stop-color="#fff3eb"/><stop offset=".22" stop-color="${light}"/><stop offset=".63" stop-color="${mid}"/><stop offset="1" stop-color="${shadow}"/></radialGradient>
 <linearGradient id="${uid}-leg" x1="0" x2=".8" y1="0" y2="1"><stop stop-color="${light}"/><stop offset="1" stop-color="${shadow}"/></linearGradient>
 <linearGradient id="${uid}-ear" x1=".15" x2=".85" y1="0" y2="1"><stop stop-color="${light}"/><stop offset="1" stop-color="${shadow}"/></linearGradient>
 <radialGradient id="${uid}-nose" cx=".38" cy=".22" r=".9"><stop stop-color="#ffe4dc"/><stop offset=".5" stop-color="${nose}"/><stop offset="1" stop-color="${shadow}"/></radialGradient>
 <radialGradient id="${uid}-blush"><stop stop-color="#ee7e94" stop-opacity=".6"/><stop offset="1" stop-color="#ee7e94" stop-opacity="0"/></radialGradient>
 <radialGradient id="${uid}-shadow"><stop stop-color="#5a304d" stop-opacity=".34"/><stop offset="1" stop-color="#5a304d" stop-opacity="0"/></radialGradient>
 <linearGradient id="${uid}-hoof" x1="0" x2="0" y1="0" y2="1"><stop stop-color="#946575"/><stop offset="1" stop-color="#654452"/></linearGradient>
 <linearGradient id="${uid}-gold" x1="0" x2="1" y1="0" y2="1"><stop stop-color="#fff1a7"/><stop offset=".5" stop-color="#e9b84d"/><stop offset="1" stop-color="#ba8131"/></linearGradient>
 </defs>
 <ellipse cx="225" cy="301" rx="157" ry="24" fill="url(#${uid}-shadow)"/>
 <g class="pet-body">
 <path d="M342 170 C369 172 386 158 379 142 C374 130 359 132 359 143 C359 152 372 153 379 146" fill="none" stroke="${shadow}" stroke-width="9" stroke-linecap="round"/><path d="M342 168 C371 168 382 156 376 143" fill="none" stroke="${light}" stroke-opacity=".55" stroke-width="3" stroke-linecap="round"/>
 <path d="M218 238 Q244 232 255 253 L249 287 Q240 299 217 287 L212 258Z" fill="url(#${uid}-leg)"/><path d="M218 278 Q233 284 251 278 L248 289 Q232 302 216 288Z" fill="url(#${uid}-hoof)"/>
 <path d="M310 232 Q339 226 342 251 L336 286 Q328 298 305 287 L302 253Z" fill="url(#${uid}-leg)"/><path d="M304 278 Q320 285 337 277 L336 287 Q327 299 305 287Z" fill="url(#${uid}-hoof)"/>
 <ellipse cx="244" cy="180" rx="119" ry="104" fill="url(#${uid}-body)"/>${outfit.body}
 <ellipse cx="267" cy="91" rx="27" ry="7" transform="rotate(8 267 91)" fill="${shadow}" opacity=".7"/><rect x="244" y="87" width="46" height="7" rx="3.5" transform="rotate(8 267 91)" fill="#6c4457"/><path d="M247 91l39 6" stroke="${light}" opacity=".65" stroke-width="2" stroke-linecap="round"/>
 <path d="M274 104 Q316 115 333 151" fill="none" stroke="#fff" stroke-width="10" stroke-opacity=".18" stroke-linecap="round"/>
 <path d="M137 238 Q162 230 179 252 L173 287 Q167 303 140 294 Q130 289 133 273Z" fill="url(#${uid}-leg)"/><path d="M134 282 Q153 289 175 280 L173 291 Q158 304 137 294Z" fill="url(#${uid}-hoof)"/><path d="M157 289l-1 8" stroke="#523746" stroke-width="2"/>
 <path d="M250 242 Q276 235 285 256 L279 292 Q265 307 244 295 L242 267Z" fill="url(#${uid}-leg)"/><path d="M244 283 Q263 292 281 283 L279 294 Q266 308 245 295Z" fill="url(#${uid}-hoof)"/><path d="M262 293l-1 7" stroke="#523746" stroke-width="2"/>
 <!-- sculpted upright ears and rounded cheeks -->
 <path d="M98 142 C70 118 63 77 79 66 C91 57 132 82 149 113Z" fill="url(#${uid}-ear)"/><path d="M101 127 C81 103 77 79 84 78 C96 78 124 98 133 115Z" fill="#c7748b" opacity=".66"/>
 <path d="M192 116 C207 84 240 60 255 70 C272 83 255 126 237 146Z" fill="url(#${uid}-ear)"/><path d="M207 116 C226 92 245 80 251 80 C255 92 242 120 231 130Z" fill="#c7748b" opacity=".58"/>
 <ellipse cx="169" cy="180" rx="99" ry="91" fill="url(#${uid}-face)"/>
 <ellipse cx="109" cy="199" rx="25" ry="16" fill="url(#${uid}-blush)"/><ellipse cx="230" cy="198" rx="27" ry="17" fill="url(#${uid}-blush)"/>
 <path d="M108 143 Q118 ${unhappy?135:129} 132 143 M190 143 Q204 ${unhappy?131:129} 218 143" fill="none" stroke="${shadow}" stroke-width="4" stroke-linecap="round" opacity=".85"/>
 <g class="pet-eyes"><ellipse cx="120" cy="162" rx="12.5" ry="16" fill="#fdf9f4"/><ellipse cx="203" cy="163" rx="13.5" ry="17" fill="#fdf9f4"/><ellipse cx="122" cy="165" rx="9" ry="12.5" fill="#4a343e"/><ellipse cx="201" cy="166" rx="9.5" ry="13" fill="#4a343e"/><circle cx="124" cy="160" r="3.8" fill="#fff"/><circle cx="203" cy="161" r="4" fill="#fff"/><circle cx="119" cy="171" r="1.5" fill="#b9a5a9"/><circle cx="198" cy="172" r="1.5" fill="#b9a5a9"/></g>
 <ellipse cx="163" cy="204" rx="47" ry="34" fill="${shadow}" opacity=".27"/><ellipse cx="162" cy="199" rx="44" ry="31" fill="url(#${uid}-nose)"/><ellipse cx="145" cy="198" rx="8" ry="12" transform="rotate(8 145 198)" fill="#955568"/><ellipse cx="180" cy="198" rx="8" ry="12" transform="rotate(-8 180 198)" fill="#955568"/><path d="M137 181 Q160 172 183 181" fill="none" stroke="#fff6f5" stroke-width="4" stroke-opacity=".6" stroke-linecap="round"/>
 ${unhappy?'<path d="M147 246 Q165 230 183 246" fill="none" stroke="#96586b" stroke-width="4" stroke-linecap="round"/><path d="M117 178 C104 196 107 207 117 207 C129 207 129 196 117 178Z" fill="#85cdf7" opacity=".85"/><path d="M113 194l-1 6" stroke="#edffff" stroke-width="2.5" stroke-linecap="round"/>':'<path d="M148 234 Q165 247 182 234" fill="none" stroke="#92566d" stroke-width="4" stroke-linecap="round"/>'}
 ${outfit.head}
 </g></svg>`;
}
function drawPet(){
 if(account){petReady=true;sync()}else localStorage.setItem(petKey,JSON.stringify(petState));
 document.getElementById('pet-name').textContent=petState.name;const nameInput=document.getElementById('pet-name-input');if(document.activeElement!==nameInput)nameInput.value=petState.name;
 const pet=document.getElementById('pet');pet.innerHTML=petArt();pet.className=sad?'':'pet-happy';
 document.getElementById('mood').textContent=sad?'Я скучал по тебе!':'Рад тебя видеть!';
 document.getElementById('xp').textContent=petState.xp+' XP · Уровень '+(1+Math.floor(petState.total/100))+' · +20 XP за день, +30 XP за доход';
 document.getElementById('pet-level-fill').style.width=petState.total%100+'%';
 document.getElementById('ach').innerHTML=petRules.map((r,i)=>badgeCard(r[0],r[1]+' Скин: «'+skinNames[i]+'».',r[2](),r[3](),r[4],'common')).join('');
 document.getElementById('skins').innerHTML=petRules.map((r,i)=>`<button class="skin-card ${petState.skin===i?'selected':''}" ${r[2]()?'':'disabled'} onclick="choosePet(${i})"><span class="skin-portrait">${petArt(i,false,'skin-'+i)}</span><b>${skinNames[i]}</b><small>${petState.skin===i?'Выбран':r[2]()?'Применить':r[1]}</small></button>`).join('');
 updateSidebar();
}
function savePetName(e){e.preventDefault();const input=document.getElementById('pet-name-input'),name=input.value.trim().replace(/[\x00-\x1f\x7f]/g,'').slice(0,24);if(!name){document.getElementById('petmsg').textContent='Введи имя питомца.';return}petState.name=name;input.value=name;drawPet();document.getElementById('petmsg').textContent='Имя сохранено!';}
function choosePet(i){if(petRules[i]&&petRules[i][2]()){petState.skin=i;drawPet()}}
function feedPet(){if(petState.xp<10){document.getElementById('petmsg').textContent='Не хватает XP';return}petState.xp-=10;petState.feeds++;sad=false;petState.sadDay=null;drawPet();document.getElementById('petmsg').textContent='Спасибо! Теперь я сыт и счастлив.'}
function rewardIncome(){petState.incomes++;earn(30);drawPet()}
drawPet();

;

(()=>{const ids=['overview','transactions','budgets','analytics','piggy','savings','academy','profile','leaderboard','worldcase','worldgame'];const grid=document.querySelector('.content-grid');const titles={overview:'Главная панель',transactions:'Финансовые операции',budgets:'Бюджетирование',analytics:'Аналитика',piggy:'Профиль прогресса',savings:'Цели и вклады',academy:'Академия финансов',profile:'Мой профиль',leaderboard:'Анонимный рейтинг',worldcase:'Экономический симулятор',worldgame:'Финансовый город'};function route(){let page=location.hash.slice(1).split('/')[0];if(page==='progress'||page==='piggy')page='profile';if(!ids.includes(page))page=document.body.dataset.page==='game'?'worldgame':'overview';ids.forEach(id=>document.getElementById(id).hidden=page==='overview'?['piggy','savings','academy','profile','leaderboard','worldcase','worldgame'].includes(id):id!==page);grid.hidden=!['overview','budgets','analytics'].includes(page);grid.classList.toggle('single-view',page!=='overview');document.querySelectorAll('.nav').forEach(a=>a.classList.toggle('active',(['worldcase','worldgame'].includes(page)?a.getAttribute('href')==='game.html':(a.getAttribute('href')==='#'+page || a.getAttribute('href')==='index.html#'+page))));document.querySelector('.topbar h1').textContent=titles[page];window.scrollTo(0,0);}window.addEventListener('hashchange',route);route();})();

let editing=null;function editTransaction(id){const t=state.transactions.find(t=>t.id===id);if(!t)return;editing=id;for(const k of ['title','amount','kind','category','date','note'])document.getElementById('tx-'+k).value=t[k];document.getElementById('tx-currency').value=t.currency||'RUB';document.getElementById('tx-rate').value=t.rate||1;document.getElementById('tx-amount').value=t.originalAmount??t.amount;currencyChanged(false);openModal('tx-modal')}
function exportCSV(){const quote=v=>'"'+String(v??'').replace(/"/g,'""').replace(/^[=+@-]/,"'$&")+'"';const rows=[['Название','Тип','Категория','Дата','Сумма','Комментарий'],...state.transactions.map(t=>[t.title,t.kind==='income'?'Доход':'Расход',t.category,t.date,t.amount,t.note])];const a=document.createElement('a');a.href=URL.createObjectURL(new Blob(['\ufeff'+rows.map(r=>r.map(quote).join(';')).join('\r\n')],{type:'text/csv;charset=utf-8'}));a.download='отчёт.csv';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)}
async function accountAction(e,action){e.preventDefault();const msg=document.getElementById('account-error');if(!online){msg.textContent='Для регистрации запустите server.py и откройте http://127.0.0.1:8000';return}try{const r=await fetch('/api/'+action,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:document.getElementById('account-name').value,password:document.getElementById('account-password').value})});const d=await r.json();if(!r.ok)throw Error(d.error);location.reload()}catch(e){msg.textContent=e.message}}
async function logout(){if(account){await saveChain;await fetch('/api/logout',{method:'POST',body:'{}'});location.reload()}}
document.getElementById('profile-name').textContent=account||'Мой профиль';document.getElementById('account-info').textContent=account?'Вы вошли как '+account:online?'Войдите или зарегистрируйтесь':'Автономный режим. Данные хранятся в браузере.';

state.goals=state.goals||[];state.deposits=state.deposits||[];
const sv=id=>document.getElementById(id);
sv('goal-date').value=localDate(today);sv('dep-date').value=localDate(today);
function depositValue(d){return d.amount*(d.mode==='compound'?Math.pow(1+d.rate/1200,d.months):1+d.rate/1200*d.months)}
function renderSavings(){
sv('goal-total').textContent=money(state.goals.reduce((a,g)=>a+g.saved,0));
sv('deposit-total').textContent=money(state.deposits.reduce((a,d)=>a+d.amount,0));
sv('interest-total').textContent=money(state.deposits.reduce((a,d)=>a+depositValue(d)-d.amount,0));
sv('goal-list').innerHTML=state.goals.map(g=>{const pct=Math.min(100,g.saved/g.target*100);const days=Math.ceil((Date.parse(g.date)-Date.parse(localDate(new Date())))/86400000);return `<article class="saving-card"><small>${pct>=100?'Цель достигнута':days<0?'Срок истёк':'Осталось дней: '+days}</small><h3>${esc(g.name)}</h3><strong>${money(g.saved)} / ${money(g.target)}</strong><div class="track"><div class="fill" style="width:${pct}%"></div></div><p>${Math.round(pct)}% · до цели ${money(Math.max(0,g.target-g.saved))}</p><p>Срок: ${esc(g.date)}${days>0&&pct<100?' · в месяц около '+money((g.target-g.saved)*30/days):''}</p><button class="primary" onclick="changeGoal(${g.id},1)">Пополнить</button> <button class="secondary" onclick="changeGoal(${g.id},-1)">Снять</button> <button class="text-btn" onclick="deleteSaving('goals',${g.id})">Удалить</button></article>`}).join('')||'<p class="empty">Создайте первую финансовую цель.</p>';
sv('deposit-list').innerHTML=state.deposits.map(d=>`<article class="saving-card"><small>${d.mode==='compound'?'С капитализацией':'Без капитализации'}</small><h3>${esc(d.name)}</h3><strong>${money(d.amount)}</strong><p>${d.rate}% годовых · ${d.months} мес. · с ${esc(d.date)}</p><p>Процентный доход: <b>${money(depositValue(d)-d.amount)}</b></p><p>К концу срока: <b>${money(depositValue(d))}</b></p><button class="text-btn" onclick="deleteSaving('deposits',${d.id})">Удалить</button></article>`).join('')||'<p class="empty">Добавьте вклад для расчёта доходности.</p>';
}
function addGoal(e){e.preventDefault();const name=sv('goal-name').value.trim(),target=Number(sv('goal-target').value);if(!name||!Number.isFinite(target)||target<=0)return;state.goals.push({id:Date.now(),name,target,saved:0,date:sv('goal-date').value});persist();renderSavings();closeModal('goal-modal');e.target.reset();sv('goal-date').value=localDate(today)}
function changeGoal(id,sign){const g=state.goals.find(x=>x.id===id);if(!g)return;const raw=prompt(sign>0?'Сумма пополнения, ₽':'Сумма снятия, ₽');if(raw===null)return;const n=Number(raw.replace(',','.'));if(!Number.isFinite(n)||n<=0||g.saved+sign*n<0){alert('Проверьте сумму');return}g.saved=Math.round((g.saved+sign*n)*100)/100;persist();renderSavings()}
function addDeposit(e){e.preventDefault();const name=sv('dep-name').value.trim(),amount=Number(sv('dep-amount').value),rate=Number(sv('dep-rate').value),months=Number(sv('dep-months').value);if(!name||!Number.isFinite(amount)||amount<=0||rate<0||rate>100||!Number.isInteger(months)||months<1||months>120)return;state.deposits.push({id:Date.now(),name,amount,rate,months,date:sv('dep-date').value,mode:sv('dep-mode').value});persist();renderSavings();closeModal('deposit-modal');e.target.reset();sv('dep-date').value=localDate(today)}
function deleteSaving(key,id){if(confirm('Удалить запись?')){state[key]=state[key].filter(x=>x.id!==id);persist();renderSavings()}}
renderSavings();

function currencyChanged(reset=true){const c=document.getElementById('tx-currency'),r=document.getElementById('tx-rate');r.readOnly=true;if(c.value==='RUB')r.value=1;else if(reset){const old=typeof editing!=='undefined'&&editing?state.transactions.find(t=>t.id===editing):null;r.value=(old?.currency===c.value&&old.rate>0?old.rate:fxData.rates[c.value])||''}previewCurrency()}
function previewCurrency(){const a=Number(document.getElementById('tx-amount').value),r=Number(document.getElementById('tx-rate').value),c=document.getElementById('tx-currency').value,old=typeof editing!=='undefined'&&editing?state.transactions.find(t=>t.id===editing):null;document.getElementById('currency-preview').textContent=r>0?'В учёте: '+money(a*r)+(c==='RUB'?'':old?.currency===c&&old.rate===r?' · сохранённый курс операции':' · ЦБ РФ от '+(fxData.date||'—')+(fxData.stale?' (сохранённый)':'')):'Курс пока недоступен. Повторите после загрузки.';}
document.getElementById('tx-rate').addEventListener('input',previewCurrency);document.getElementById('tx-amount').addEventListener('input',previewCurrency);currencyChanged();
const lessonGuides=[{"title": "Бюджет и личные цели", "summary": "Планируйте расходы, распределяйте доход и двигайтесь к финансовым целям.", "sections": [["Денежный поток", "Доходы минус расходы — результат за период, а не все деньги на счетах. Разделяйте обязательные и гибкие траты, чтобы понимать, чем можно управлять."], ["Планирование", "Правило 50/30/20 — лишь ориентир: 50% на необходимое, 30% на желания, 20% на резерв и цели. Подстройте пропорции под свои обстоятельства."], ["Цели", "Определите сумму и срок; из цели вычтите накопленное и разделите остаток на число месяцев. Не забывайте про инфляцию и изменение цен."]], "example": "Доход 60 000 ₽, обязательные расходы 35 000 ₽, накопления 10 000 ₽. На гибкие траты остаётся 15 000 ₽.", "tips": ["Записывайте операции и проверяйте выписки еженедельно.", "Планируйте ежегодные расходы небольшими ежемесячными суммами.", "Для крупных покупок сравнивайте цены и дайте себе время обдумать решение."]}, {"title": "Финансовая подушка", "summary": "Создайте резерв на непредвиденные расходы и потерю дохода.", "sections": [["Размер резерва", "Ориентир — 3–6 месяцев необходимых расходов, но при нестабильном доходе резерв может быть больше. Начните с суммы, которую реально откладывать."], ["Доступность", "Подушка нужна быстро, поэтому не смешивайте её с рискованными инвестициями. Проверяйте условия снятия средств."], ["Пополнение", "После вынужденного использования постепенно восстановите запас. Не считайте кредитный лимит накоплениями."]], "example": "Необходимые расходы 30 000 ₽ в месяц. Резерв на 3 месяца — 90 000 ₽. Уже есть 40 000 ₽: не хватает 50 000 ₽.", "tips": ["Отделяйте резерв от денег на отпуск и покупки.", "Пересматривайте размер подушки при изменении расходов.", "Храните резерв в доступном месте с понятными условиями."]}, {"title": "Вклады и сбережения", "summary": "Разберитесь в процентных ставках, капитализации и условиях банка.", "sections": [["Проценты", "Простой годовой доход: сумма × годовая ставка / 100. Для неполного года учитывается срок; точный расчёт зависит от договора."], ["Капитализация", "При капитализации начисленные проценты прибавляются к сумме вклада и тоже приносят доход. Сравнивайте итоговую сумму за одинаковый срок."], ["Риски и условия", "Проверьте досрочное снятие, пополнение, период выплаты процентов, возможные налоги и условия страхования вкладов. Реальный доход зависит также от инфляции."]], "example": "100 000 ₽ под 10% на год без капитализации — 10 000 ₽ процентов до налогов, итог 110 000 ₽.", "tips": ["Сравнивайте вклады на одинаковый срок.", "Не ориентируйтесь только на максимальную рекламную ставку.", "Сохраняйте доступную часть денег для экстренных расходов."]}, {"title": "Кредиты и рассрочка", "summary": "Научитесь оценивать переплату и долговую нагрузку.", "sections": [["Полная стоимость", "Смотрите на полную стоимость кредита и итог выплат: ставка, комиссии и обязательные услуги влияют на сумму."], ["Долговая нагрузка", "Сопоставляйте все ежемесячные платежи с устойчивым доходом и необходимыми расходами. Оставляйте запас на непредвиденные ситуации."], ["Рассрочка", "Сравните сумму всех платежей и дополнительных расходов с ценой при оплате сразу. Даже при нулевой заявленной ставке возможна потеря скидки."]], "example": "Ноутбук стоит 50 000 ₽. Шесть платежей по 9 000 ₽ дают 54 000 ₽ — переплата 4 000 ₽ без иных расходов.", "tips": ["Читайте договор до подписания.", "Проверяйте штрафы и условия досрочного погашения.", "Не берите новый кредит только ради оплаты старого без оценки всех условий."]}, {"title": "Финансовая безопасность", "summary": "Распознавайте мошенничество и защищайте свои данные.", "sections": [["Социальная инженерия", "Мошенники создают срочность, пугают потерей денег или обещают лёгкую прибыль. Прервите разговор и самостоятельно свяжитесь с организацией по официальному номеру."], ["Защита аккаунтов", "Используйте уникальные пароли, двухфакторную защиту и уведомления об операциях. Не передавайте коды подтверждения и данные для входа."], ["Если деньги под угрозой", "Свяжитесь с банком через официальный канал, заблокируйте скомпрометированные средства доступа, сохраните доказательства и обратитесь в полицию при мошенничестве."]], "example": "Звонящий просит перевести деньги на «безопасный счёт». Не выполняйте перевод; уточните информацию самостоятельно в своём банке.", "tips": ["Не открывайте подозрительные ссылки и вложения.", "Не устанавливайте удалённый доступ по просьбе незнакомца.", "Проверяйте реквизиты и получателя перед переводом."]}, {"title": "Валюты, инвестиции и бизнес", "summary": "Оцените стоимость обмена, инвестиционные риски и прибыль бизнеса.", "sections": [["Обмен валют", "Курс показывает стоимость единицы валюты. Официальный курс может отличаться от курса покупки или продажи банка; учитывайте комиссии и спред."], ["Инвестиции", "Доходность не гарантирована. Диверсификация распределяет риск, но не исключает убытки. Учитывайте срок, ликвидность и комиссии; не используйте для риска аварийный резерв."], ["Экономика бизнеса", "Выручка — деньги от продаж; прибыль — выручка минус расходы, налоги и другие обязательства. Разделяйте личные и деловые деньги, оценивайте постоянные и переменные расходы."]], "example": "Кофейня получила 80 000 ₽ выручки и потратила 55 000 ₽. Прибыль до налогов — 25 000 ₽; это не обязательно свободные деньги владельца.", "tips": ["Сравнивайте итог обмена с учётом комиссий.", "Не доверяйте гарантированной высокой доходности.", "Проверяйте расходы и спрос перед вложениями в бизнес."]}];
const lessons=[
['Бюджет','Сначала учитывайте обязательные расходы, затем планируйте накопления и необязательные покупки.','Что нужно учитывать в бюджете?',['Только покупки','Доходы и расходы','Только зарплату'],1],
['Резерв','Финансовая подушка помогает оплачивать необходимые расходы при потере дохода.','Для чего нужен резерв?',['Для неожиданных расходов','Для азартных игр','Для новых кредитов'],0],
['Вклады','Капитализация означает начисление процентов на сумму с ранее начисленными процентами.','Что такое капитализация?',['Комиссия','Снятие денег','Проценты на проценты'],2],
['Кредиты','Сравнивайте полную стоимость кредита и размер платежей, а не только рекламную ставку.','Что важно сравнить?',['Цвет карты','Полную стоимость кредита','Название банка'],1],
['Безопасность','Не сообщайте коды из SMS, пароли и данные для входа посторонним.','Кому можно сообщить код из SMS для входа?',['Никому','Звонящему сотруднику','Незнакомцу'],0],
['Валюты','При обмене учитывайте курс, комиссии и риск изменения стоимости валюты.','Что влияет на итог обмена?',['Только название валюты','Курс и комиссии','День недели сам по себе'],1]];
state.academy=state.academy||{read:[],correct:[],wins:0};
let qIndex=0,gameRound=0,gameCash=30000,gameReserve=0,gameDone=false;
function academySave(){persist();renderAcademy()}
function renderAcademy(){const a=state.academy;document.getElementById('academy-progress').innerHTML='<div class="saving-note">Пройдено тем: '+a.read.length+' / '+lessons.length+' · правильных ответов: '+a.correct.length+' / '+lessons.length+'</div>';document.getElementById('learning-map').innerHTML=lessons.map((l,i)=>`<article class="saving-card"><small>ЭТАП ${i+1} ${a.read.includes(i)?' · Пройден':''}</small><h3>${l[0]}</h3><p>${l[1]}</p><button class="secondary" onclick="readLesson(${i})">${a.read.includes(i)?'Повторить':'Изучено'}</button></article>`).join('');document.getElementById('academy-awards').innerHTML=[['Первый урок',a.read.length>0,'Отметь первый урок изученным.'],['Знаток финансов',a.correct.length===6,'Ответь верно на все 6 вопросов.'],['Вся карта',a.read.length===6,'Изучи все 6 тем академии.'],['Мастер бюджета',a.wins>0,'Успешно заверши игру «Проживи месяц».'],['Целеустремлённость',state.goals.some(g=>g.saved>=g.target),'Накопи полную сумму одной цели.']].map(([n,ok,desc])=>`<article class="saving-card achievement-card ${ok?'unlocked':'locked'}"><small>${ok?'Получено':'Не открыто'}</small><h3>${n}</h3><p>${desc}</p></article>`).join('')}
function readLesson(i){if(!state.academy.read.includes(i)){state.academy.read.push(i);earn(10);drawPet()}academySave()}
function showQuiz(){const l=lessons[qIndex];document.getElementById('quiz').innerHTML=`<small>Вопрос ${qIndex+1} из ${lessons.length}</small><h3>${l[2]}</h3><div class="quiz-options">${l[3].map((x,i)=>`<button class="secondary" onclick="answerQuiz(${i})">${x}</button>`).join('')}</div><p id="quiz-result" role="status"></p><button class="text-btn" onclick="qIndex=(qIndex+1)%lessons.length;showQuiz()">Следующий вопрос</button>`}
function answerQuiz(i){const l=lessons[qIndex],ok=i===l[4];document.getElementById('quiz-result').textContent=(ok?'Верно! ':'Попробуйте ещё раз. ')+l[1];if(ok&&!state.academy.correct.includes(qIndex)){state.academy.correct.push(qIndex);earn(15);drawPet();academySave()}}
const rounds=[['Оплата жилья',[['Оплатить жильё',12000,0],['Не платить',0,0]]],['Продукты',[['План покупок',6500,0],['Импульсивные покупки',11000,0]]],['Накопления',[['Отложить в резерв',5000,5000],['Потратить на развлечения',5000,0]]],['Неожиданный ремонт',[['Оплатить ремонт',4000,0],['Взять дорогой заём',6500,0]]]];
let gameValid=true;
function showGame(){const el=document.getElementById('game');if(gameDone){el.innerHTML='<h3>'+(gameValid&&gameCash>=0&&gameReserve>=5000?'Месяц пройден успешно!':'Попробуйте другой план')+'</h3><p>Свободные деньги: '+money(gameCash)+' · резерв: '+money(gameReserve)+'</p><button class="primary" onclick="restartGame()">Играть снова</button>';return}const r=rounds[gameRound];el.innerHTML='<small>Решение '+(gameRound+1)+' / 4</small><h3>'+r[0]+'</h3><p>Свободно: '+money(gameCash)+' · резерв: '+money(gameReserve)+'</p>'+r[1].map((x,i)=>'<button class="secondary" onclick="gameChoice('+i+')">'+x[0]+' · '+money(x[1])+'</button> ').join('')}
function gameChoice(i){if(gameDone)return;const x=rounds[gameRound][1][i];if(gameRound===0&&i===1)gameValid=false;gameCash-=x[1];gameReserve+=x[2];gameRound++;if(gameRound===rounds.length){gameDone=true;if(gameValid&&gameCash>=0&&gameReserve>=5000&&state.academy.wins===0){state.academy.wins++;earn(50);drawPet();academySave()}}showGame()}
function restartGame(){gameRound=0;gameCash=30000;gameReserve=0;gameDone=false;gameValid=true;showGame()}
renderAcademy();showQuiz();showGame();window.addEventListener('hashchange',()=>{if(location.hash==='#academy')renderAcademy()});

// Persistent RPG progress, shared with the existing account state.
// Arcade records belong to the same local/SQLite profile as the other game results.
const ladderRecord=state.ladder||(state.ladder={highest:0,rewarded:[],cleared:0});
const arcadeRecord = state.arcade || (state.arcade = {best:0, played:0, wins:0, rewarded:false});
const rpg=state.rpg||(state.rpg={dates:[],freeze:0,used:[],claims:[],skills:[],owned:[],badges:[],reports:[],name:'',theme:'classic',avatar:'₽',frame:'plain'});
const rday=localDate(new Date());
const dayBack=(s,n)=>{const d=new Date(s+'T12:00:00');d.setDate(d.getDate()-n);return localDate(d)};
function streak(){let d=rday,n=0;if(!rpg.dates.includes(d))d=dayBack(d,1);while(rpg.dates.includes(d)||rpg.used.includes(d)){n++;d=dayBack(d,1)}return n}
function rpgSave(){persist();drawPet();renderRpg()}
function recordDay(){if(rpg.dates.includes(rday))return;const prev=dayBack(rday,1);if(!rpg.dates.includes(prev)&&rpg.dates.includes(dayBack(rday,2))&&rpg.freeze>0){rpg.freeze--;rpg.used.push(prev)}rpg.dates.push(rday);earn(Math.min(30,5*streak()));}
const oldSaveTx=saveTransaction;saveTransaction=async function(e){const before=state.transactions.length;await oldSaveTx(e);if(state.transactions.length>before){recordDay();rpgSave()}};
const rpgItems=[]; // Previous purchased items are retained in rpg.owned.
const cosmetics=[
 ['avatar','alex','Алекс · аналитик',null],['avatar','maya','Майя · дизайнер',null],['avatar','leo','Лис-путешественник',null],['avatar','nina','Космонавт',null],
 ['avatar','detective','Сова-детектив',6],['avatar','founder','Предприниматель',4],['avatar','investor','Робот-инвестор',5],['avatar','architect','Дракон капитала',7],
 ['frame','plain','Без рамки',null],['frame','silver','Серебро',null],['frame','mint','Мята',null],['frame','copper','Медный акцент',1],['frame','sapphire','Сапфир',3],['frame','gold','Золото',4],['frame','aurora','Северное сияние',7],['frame','vault','Стальная защита',6],
 ['theme','classic','По умолчанию',null],['theme','slate','Графит',null],['theme','berry','Ягодный',null],['theme','ocean','Океан',null],['theme','violet','Лаванда',null],['theme','forest','Изумрудный город',0],['theme','sunset','Закат',2],['theme','royal','Королевский индиго',5],['theme','champion','Золотой горизонт',7]
];
const districtNames18=['Дом и бюджет','Магазин','Подушка','Банк','Бизнес','Инвестиции','Безопасность','Центр решений'];
const avatarData={alex:['#c9e6f4','#956143','#202b37','#285c78','short',true],maya:['#f5d6e5','#dca079','#382231','#9c4871','long',false],leo:['#f4dfbb','#b9764e','#36281f','#466451','curly',false],nina:['#dedcf9','#f1b58d','#9d4937','#5c5191','bob',true],detective:['#c8dce2','#d3a17e','#343238','#334b5b','hat',true],founder:['#f2dfb6','#865035','#23262d','#6d4631','short',false],investor:['#c4ecd9','#e9b18b','#382c31','#20594e','long',true],architect:['#f2dbab','#bd805b','#372839','#5c396c','curly',false]};
function avatarArt(id){
 const art={
 alex:['#b9d8ed',`<circle cx="79" cy="20" r="17" fill="#dff4ff"/><path d="M10 100V85Q20 65 50 65T90 100" fill="#244965"/><path d="M37 67l13 15 13-15-6 33H43Z" fill="#f4f4ed"/><path d="M46 81h8l4 19H42Z" fill="#db9950"/><path d="M24 37Q22 9 50 9T76 37L70 61Q50 81 30 61Z" fill="#b6754d"/><path d="M24 35Q13 10 39 7Q63-2 79 19L72 37 64 23 35 28Z" fill="#202937"/><path d="M34 50q16 12 32 0l-3 15q-13 11-26 0Z" fill="#51352b"/><path d="M42 54q8 6 16 0" stroke="#fff0de" stroke-width="2" fill="none"/><g fill="#d6ecf5" fill-opacity=".35" stroke="#1c3447" stroke-width="3"><rect x="28" y="34" width="19" height="13" rx="4"/><rect x="53" y="34" width="19" height="13" rx="4"/><path d="M47 40h6"/></g><g fill="#25303c"><circle cx="38" cy="41" r="2"/><circle cx="62" cy="41" r="2"/></g>`],
 maya:['#efd3f3',`<path d="M0 78Q27 64 54 88T100 72V100H0Z" fill="#c29ddf"/><path d="M15 100Q17 70 50 70T85 100" fill="#663b91"/><path d="M25 35Q14 5 50 6Q87 3 81 43L87 77Q72 86 60 68H39Q20 87 13 73Z" fill="#41293b"/><path d="M30 33Q50 30 67 19L73 46Q71 70 50 74Q28 68 27 46Z" fill="#e5ad8b"/><path d="M22 39V30a28 28 0 0 1 56 0v9" stroke="#ffcf80" stroke-width="6" fill="none"/><rect x="16" y="35" width="12" height="21" rx="5" fill="#ec9e58"/><rect x="72" y="35" width="12" height="21" rx="5" fill="#ec9e58"/><path d="M34 45q5-6 10 0m12 0q5-6 10 0M43 58q7 8 14 0" stroke="#663843" stroke-width="2.5" fill="none" stroke-linecap="round"/><circle cx="69" cy="63" r="4" fill="#ffda87"/><path d="M34 80q16 12 32 0" stroke="#e1c4fa" stroke-width="4" fill="none"/>`],
 leo:['#c7e4cb',`<path d="M0 76l22-29 19 24 24-36 35 41v24H0Z" fill="#91bba0"/><path d="M15 100Q22 69 50 70T85 100" fill="#386e67"/><path d="M20 24 24 61 46 42Z M80 24 76 61 54 42Z" fill="#c96d39" stroke="#934d31" stroke-width="2"/><path d="M26 32l3 22 13-14m32-8-3 22-13-14" fill="#f7c4ac"/><path d="M20 47Q50 24 80 47L76 65 50 85 24 65Z" fill="#e58b48"/><path d="M22 55Q36 55 50 75Q64 55 78 55L75 66 50 86 25 66Z" fill="#fff1dc"/><path d="M34 52l9 3m14 0 9-3" stroke="#363e3b" stroke-width="3" stroke-linecap="round"/><path d="M44 70q6-5 12 0l-6 5Z" fill="#343d3d"/><path d="M22 79q29 14 56 0l-7 12H29Z" fill="#e6b24e"/><path d="M59 85l7 15H54l-5-13" fill="#e6b24e"/>`],
 nina:['#bcd6ed',`<g fill="#fff5c3"><circle cx="15" cy="19" r="2"/><circle cx="82" cy="12" r="2"/><path d="M82 34v12m-6-6h12" stroke="#fff5c3" stroke-width="2"/></g><path d="M13 100Q18 69 50 69T87 100" fill="#f1e9e2"/><path d="M24 80l11 20m41-20-11 20" stroke="#6d83aa" stroke-width="8"/><rect x="39" y="84" width="22" height="12" rx="3" fill="#445d80"/><circle cx="50" cy="43" r="34" fill="#f7f4e9" stroke="#8ea6bf" stroke-width="4"/><rect x="21" y="24" width="58" height="42" rx="20" fill="#203c62"/><path d="M28 34q11-12 30-7" stroke="#88c9ec" stroke-width="5" fill="none" stroke-linecap="round"/><path d="M36 45q5-7 10 0m9 0q5-7 10 0m-22 8q7 5 14 0" stroke="#c2f0ed" fill="none" stroke-width="2.5" stroke-linecap="round"/><path d="M17 43h-5v12h5m66-12h5v12h-5" stroke="#8298b4" stroke-width="5"/>`],
 detective:['#c0d0d5',`<path d="M8 100Q12 73 50 68T92 100" fill="#374857"/><path d="M22 84l28 12 28-12-9 16H31Z" fill="#7c9da7"/><path d="M22 38 26 23 42 32 58 32 74 23 78 38 78 64Q50 88 22 64Z" fill="#89715d"/><circle cx="37" cy="48" r="16" fill="#f1e6d5"/><circle cx="63" cy="48" r="16" fill="#f1e6d5"/><circle cx="37" cy="48" r="6" fill="#463f37"/><circle cx="63" cy="48" r="6" fill="#463f37"/><path d="M45 58l5 8 5-8Z" fill="#e3ae53"/><path d="M19 30 31 11H69L81 30Z" fill="#3b4958"/><path d="M29 24h42v6H29Z" fill="#c6a37a"/><path d="M10 32q40-8 80 0l-3 6H13Z" fill="#33424d"/><circle cx="76" cy="76" r="12" fill="#c6e7ed" fill-opacity=".7" stroke="#d7b76c" stroke-width="4"/><path d="M84 85l10 12" stroke="#d7b76c" stroke-width="5" stroke-linecap="round"/>`],
 founder:['#f3d9ac',`<circle cx="79" cy="20" r="16" fill="#ffeabc"/><path d="M9 100Q15 70 50 67T91 100" fill="#784d37"/><path d="M37 70l13 13 13-13-6 30H43Z" fill="#ead9bb"/><path d="M26 28Q24 10 50 10T74 28L78 45 69 63Q50 79 31 63L22 45Z" fill="#b67a50"/><path d="M25 29Q15 9 42 7L52 3 72 10 78 28 63 18 42 22Z" fill="#2a2830"/><path d="M27 48l10 9 13-4 13 4 10-9-5 20Q50 85 32 68Z" fill="#3b2b26"/><path d="M42 60q8 6 16 0" stroke="#f3d4b8" stroke-width="2" fill="none"/><path d="M34 39h10m12 0h10" stroke="#49312b" stroke-width="3" stroke-linecap="round"/><circle cx="39" cy="44" r="2.5"/><circle cx="61" cy="44" r="2.5"/><path d="M31 83l-9 17m47-17 9 17" stroke="#e2ac75" stroke-width="3"/><rect x="70" y="77" width="18" height="13" rx="2" fill="#e0b56c"/><path d="M75 77v-4h8v4" fill="none" stroke="#e0b56c" stroke-width="2"/>`],
 investor:['#c2e9dc',`<path d="M4 23h21m-10-10v20M78 14h18m-9-9v18" stroke="#f2fdf6" stroke-width="2"/><path d="M14 100V85q0-12 15-12h42q15 0 15 12v15" fill="#2d776b"/><path d="M50 20V10" stroke="#317e79" stroke-width="4"/><circle cx="50" cy="9" r="5" fill="#f4ce79"/><rect x="19" y="24" width="62" height="48" rx="16" fill="#e3faf0" stroke="#66b2a1" stroke-width="3"/><rect x="26" y="32" width="48" height="30" rx="10" fill="#173c4a"/><path d="M33 51l9-10 8 7 11-12 6 5" fill="none" stroke="#a8f4b9" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/><rect x="8" y="39" width="10" height="18" rx="4" fill="#76bcb0"/><rect x="82" y="39" width="10" height="18" rx="4" fill="#76bcb0"/><circle cx="50" cy="86" r="8" fill="#f4ce79"/><path d="M47 86h6m-3-3v6" stroke="#72522b" stroke-width="2"/>`],
 architect:['#d8c6ef',`<path d="M4 87l20-13 14 9 20-16 38 21v12H4Z" fill="#ac92d5"/><path d="M17 100Q19 70 50 69T83 100" fill="#59448a"/><path d="M25 34 19 8 40 25 60 25 81 8 75 34 78 54 66 76 34 76 22 54Z" fill="#6b83c4"/><path d="M25 34 25 18 37 32m38 2 0-16-12 14" fill="#ecb88e"/><path d="M36 24 44 10 50 23 56 10 64 24" fill="#f5cb72"/><path d="M30 45l13 4m14 0 13-4" stroke="#242e54" stroke-width="4" stroke-linecap="round"/><path d="M33 56Q50 48 67 56L64 68 50 76 36 68Z" fill="#c4d2ec"/><circle cx="43" cy="59" r="2.5" fill="#526295"/><circle cx="57" cy="59" r="2.5" fill="#526295"/><path d="M44 68q6 4 12 0" fill="none" stroke="#526295" stroke-width="2"/><path d="M19 82l31 10 31-10-10 18H29Z" fill="#d5b66e"/><path d="M50 84l7 7-7 7-7-7Z" fill="#b7f4ef"/>`]
 };
 const [bg,body]=art[id]||art.alex;return `<svg viewBox="0 0 100 100" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="Аватар персонажа"><rect width="100" height="100" rx="15" fill="${bg}"/>${body}</svg>`;
}
function cosmeticOpen(item){const [type,id,,district]=item;return district===null||(state.worldAdult?.done||[]).includes(district)||rpg.owned.includes(id)}
function applyRpg(){
 if(!cosmetics.some(c=>c[0]==='avatar'&&c[1]===rpg.avatar&&cosmeticOpen(c)))rpg.avatar='alex';
 for(const type of ['theme','frame']){if(!cosmetics.some(c=>c[0]===type&&c[1]===rpg[type]&&cosmeticOpen(c)))rpg[type]=type==='theme'?'classic':'plain'}
 document.body.dataset.theme=rpg.theme;document.body.dataset.mode=rpg.dark?'dark':'light';updateThemeControls();updateSidebar();
 const a=document.querySelector('.profile-nav .avatar');a.classList.remove('gold-frame');a.dataset.frame=rpg.frame;a.innerHTML=avatarArt(rpg.avatar);document.getElementById('profile-name').textContent=rpg.name||account||'Мой профиль';
}
function selectCosmetic(type,id){const c=cosmetics.find(c=>c[0]===type&&c[1]===id);if(!c||!cosmeticOpen(c))return;rpg[type]=id;rpgSave()}
function renderCosmetics(){const el=document.getElementById('rpg-shop');if(!el)return;const labels={avatar:'Аватары',frame:'Рамки профиля',theme:'Темы оформления'};el.innerHTML=['avatar','frame','theme'].map(type=>`<section class="collection-group">${type==='theme'?`<div class="theme-collection-head"><h3>${labels[type]}</h3><button type="button" class="secondary" onclick="resetMenuTheme()" ${rpg.theme==='classic'?'disabled':''}>Вернуть тему по умолчанию</button></div><p class="theme-reset-note">Меняет цвет меню и всей страницы. Светлый или тёмный режим, аватар и рамка сохраняются.</p>`:`<h3>${labels[type]}</h3>`}<div class="collection-grid">${cosmetics.filter(c=>c[0]===type).map(c=>{const [,id,name,district]=c,open=cosmeticOpen(c),selected=rpg[type]===id;return `<button class="collection-card ${selected?'selected':''}" ${open?'':'disabled'} onclick="selectCosmetic('${type}','${id}')" aria-pressed="${selected}"><div class="cosmetic-preview ${type}">${type==='avatar'?avatarArt(id):type==='frame'?`<div class="frame-preview" data-frame="${id}">${avatarArt(rpg.avatar)}</div>`:`<div class="theme-preview" data-swatch="${id}"><i></i><i></i><i></i><i></i></div>`}</div><b>${name}</b><small>${district===null?'Свободный выбор':'Награда: '+districtNames18[district]}</small><span class="collection-status">${selected?'✓ Выбрано':open?'Применить':'Закрыто'}</span></button>`}).join('')}</div></section>`).join('');}
function buyFreeze(){if(petState.xp<40)return alert('Недостаточно XP');if(rpg.freeze)return alert('Заморозка уже есть');petState.xp-=40;rpg.freeze=1;rpgSave()}
function saveRpgProfile(e){if(e)e.preventDefault();const n=document.getElementById('rpg-name').value.trim().replace(/[\x00-\x1f\x7f]/g,'').slice(0,40);rpg.name=n;rpgSave();renderFinli();document.getElementById('name-save-status').textContent=n?'Имя сохранено: '+n:'Используется имя аккаунта или гостя.'}
function resetMenuTheme(){rpg.theme='classic';rpgSave()}
function resetRpgStyle(){rpg.theme='classic';rpg.avatar='alex';rpg.frame='plain';rpg.dark=false;rpgSave()}
function quests(){const tx=state.transactions.filter(t=>t.date===rday&&t.kind==='expense');const inc=state.transactions.filter(t=>sameMonth(t.date)&&t.kind==='income').reduce((s,t)=>s+t.amount,0);const saved=state.goals.reduce((s,g)=>s+g.saved,0);return [['daily-'+rday,'Запиши 5 трат за день',tx.length>=5,20,tx.length+'/5'],['profile','Заполни профиль',!!rpg.name,15,'Имя в профиле'],['goal','Создай первую цель',state.goals.length>0,20,'Раздел накоплений'],['budget','Настрой бюджет',state.budgets.length>0,20,'Месячный лимит'],['reports','Посмотри 3 отчёта в разные дни',rpg.reports.length>=3,25,rpg.reports.length+'/3'],['reserve','Накопи 10% дохода месяца',inc>0&&saved>=inc*.1,50,'По текущим остаткам целей'],['lesson','Изучи все уроки',state.academy.read.length===6,30,'Академия']]}
function claimRpg(i){const [id,,ok,xp]=quests()[i];if(ok&&!rpg.claims.includes(id)){rpg.claims.push(id);earn(xp);rpgSave()}}
const skillDefs=[['Накопления I',()=>state.goals.length>0,20],['Накопления II',()=>rpg.skills.includes(0)&&state.goals.some(g=>g.saved>=g.target),50],['Бюджет I',()=>state.budgets.length>0,20],['Бюджет II',()=>rpg.skills.includes(2)&&(state.academy.wins>0||state.worldAdult?.done?.includes(0)),50],['Аналитика I',()=>rpg.reports.length>0,20],['Аналитика II',()=>rpg.skills.includes(4)&&rpg.reports.length>=3,50]];
function unlockSkill(i){if(!rpg.skills.includes(i)&&skillDefs[i][1]()){rpg.skills.push(i);earn(skillDefs[i][2]);rpgSave()}}
function badgeDefs(){
 const goalDone=state.goals.filter(g=>g.saved>=g.target).length, currencies=state.transactions.filter(t=>t.currency&&t.currency!=='RUB').length;
 return [
 ['Первый шаг',true,'Открой приложение впервые.',1,1],
 ['Первая запись',rpg.dates.length>0,'Добавь первую новую финансовую операцию.',rpg.dates.length,1],
 ['Три дня подряд',streak()>=3,'Веди учёт 3 дня подряд (заморозка сохраняет серию).',streak(),3],
 ['Неделя',streak()>=7,'Веди учёт 7 дней подряд.',streak(),7],
 ['Марафон',streak()>=30,'Веди учёт 30 дней подряд.',streak(),30],
 ['Первый доход',petState.incomes>0,'Добавь одну новую запись о доходе.',petState.incomes,1],
 ['Исследователь города',(state.worldAdult?.done?.length||0)>=3,'Пройди три района города.',state.worldAdult?.done?.length||0,3],
 ['Планировщик',state.budgets.length>0,'Создай хотя бы один бюджет (учитываются существующие).',state.budgets.length,1],
 ['Аналитик',rpg.reports.length>=3,'Открой раздел аналитики в 3 разных дня.',rpg.reports.length,3],
 ['Мечтатель',state.goals.length>0,'Создай первую цель накопления.',state.goals.length,1],
 ['Цель достигнута',goalDone>0,'Накопи полную сумму одной цели.',goalDone,1],
 ['Вкладчик',state.deposits.length>0,'Добавь один вклад в калькуляторе.',state.deposits.length,1],
 ['Первый урок',state.academy.read.length>0,'Изучи первый урок академии.',state.academy.read.length,1],
 ['Знаток',state.academy.read.length===6,'Изучи все шесть тем академии.',state.academy.read.length,6],
 ['Мастер бюджета',state.academy.wins>0||state.worldAdult?.done?.includes(0),'Реши кейс по бюджету.',state.worldAdult?.done?.includes(0)||state.academy.wins?1:0,1],
 ['Коллекционер',cosmetics.filter(c=>c[3]!==null&&cosmeticOpen(c)).length>=3,'Открой 3 эксклюзивных предмета за прохождение города.',cosmetics.filter(c=>c[3]!==null&&cosmeticOpen(c)).length,3],
 ['Валютный учёт',currencies>0,'Добавь операцию в любой иностранной валюте.',currencies,1],
 ['Мастер навыков',rpg.skills.length===6,'Освой все 6 навыков дерева развития.',rpg.skills.length,6],
 ['Финансовый гуру',petState.total>=1000,'Заработай суммарно 1000 XP (траты не вычитаются).',petState.total,1000],
 ['Вся академия',state.academy.read.length===6,'Изучи все 6 уроков академии.',state.academy.read.length,6],
 ['Исследователь города',(state.worldAdult?.done?.length||0)>=3,'Пройди 3 локации.',state.worldAdult?.done?.length||0,3],
 ['Мастер города',(state.worldAdult?.done?.length||0)>=6,'Пройди 6 локаций.',state.worldAdult?.done?.length||0,6],
 ['Первая ступень',(state.worldAdult?.done?.length||0)>=1,'Пройди первую локацию финансового мира.',state.worldAdult?.done?.length||0,1],
 ['На высоте',(state.worldAdult?.done?.length||0)===8,'Пройди все 8 локаций финансового мира.',state.worldAdult?.done?.length||0,8]
 ];
}
function badgeCard(name,desc,done,value,target,rarity){
 const label={common:'Обычное',rare:'Редкое',epic:'Эпическое'}[rarity], current=done?target:Math.min(value,target);
 return `<article class="achievement-card badge-${rarity} ${done?'unlocked':'locked'}"><div class="badge-top"><span class="medal"><svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 3h12l-3 9h-6Z"/><circle cx="16" cy="20" r="9"/><path d="${done?'M12 20l3 3 6-7':'M13 21l3-6 3 6 M14 19h4'}"/></svg></span><small>${label}<br><b>${done?'Получено':'Не открыто'}</b></small></div><h3>${esc(name)}</h3><p>${esc(desc)}</p><div class="badge-progress"><div class="track"><div class="fill" style="width:${target?current/target*100:0}%"></div></div><small>${current} / ${target}</small></div></article>`;
}
function renderRpg(){applyRpg();const el=id=>document.getElementById(id);const level=1+Math.floor(petState.total/100),rank=level>=10?'Финансовый гуру':level>=5?'Хозяин денег':level>=3?'Ученик':'Новичок';el('rpg-summary').innerHTML=`<article><small>Серия записей</small><h2>${streak()} дн.</h2><p>Заморозок: ${rpg.freeze}</p><button class="secondary" onclick="buyFreeze()">Заморозка · 40 XP</button></article><article><small>${rank}</small><h2>Уровень ${level}</h2><div class="track"><div class="fill" style="width:${petState.total%100}%"></div></div></article><article><small>Доступно</small><h2>${petState.xp} XP</h2></article>`;el('rpg-profile').innerHTML=`<div class="profile-hero"><div class="profile-portrait" data-frame="${rpg.frame}">${avatarArt(rpg.avatar)}</div><div><small>ЛИЧНЫЙ КАБИНЕТ</small><h2>${esc(rpg.name||account||'Гость')}</h2><p>Кейсы города: ${state.worldAdult?.done?.length||0}/8 · Коллекция: ${cosmetics.filter(c=>cosmeticOpen(c)).length}/${cosmetics.length}</p><button class="secondary" onclick="openModal('account-modal')">Вход и регистрация</button></div></div><div class="appearance-row"><div><b>Цветовой режим</b><small>Выбранная цветовая тема применяется к меню и всем разделам в обоих режимах.</small></div><div class="appearance-actions"><button class="secondary mode-option" onclick="toggleDark()">${rpg.dark?'Светлая тема':'Тёмная тема'}</button><button class="secondary" onclick="resetMenuTheme()" ${rpg.theme==='classic'?'disabled':''}>Тема по умолчанию</button></div></div><form class="profile-name-form" onsubmit="saveRpgProfile(event)"><label for="rpg-name">Как к тебе обращаться?<input id="rpg-name" maxlength="40" autocomplete="nickname" placeholder="Введи своё имя или никнейм" value="${esc(rpg.name||'')}"></label><div class="name-actions"><button class="primary" type="submit">Сохранить имя</button><button class="secondary" type="button" onclick="resetRpgStyle()">Стандартное оформление</button></div><p id="name-save-status" role="status" class="name-save-status"></p><small>Это имя видно в твоём профиле и приветствии Финли. В рейтинге оно не показывается.</small></form>`;el('rpg-quests').innerHTML=quests().map(([id,n,ok,xp,desc],i)=>`<article class="saving-card"><h3>${n}</h3><p>${desc}</p><button class="secondary" ${!ok||rpg.claims.includes(id)?'disabled':''} onclick="claimRpg(${i})">${rpg.claims.includes(id)?'Получено':ok?'Забрать '+xp+' XP':'В процессе · '+xp+' XP'}</button></article>`).join('');el('rpg-skills').innerHTML=skillDefs.map(([n,ok,xp],i)=>`<article class="saving-card"><h3>${n}</h3><button class="secondary" ${!ok()||rpg.skills.includes(i)?'disabled':''} onclick="unlockSkill(${i})">${rpg.skills.includes(i)?'Освоено':ok()?'Открыть · '+xp+' XP':'Закрыто'}</button></article>`).join('');renderCosmetics();const defs=badgeDefs();let changed=false;defs.forEach(([n,ok],i)=>{if(ok&&!rpg.badges.includes(i)){rpg.badges.push(i);changed=true}});el('badge-count').textContent=rpg.badges.length+' / '+defs.length;
el('rpg-badges').innerHTML=defs.map(([n,ok,desc,value,target],i)=>badgeCard(n,desc,rpg.badges.includes(i),value,target,i>=15?'epic':i>=7?'rare':'common')).join('');if(changed)persist()}
function trackReport(){if(location.hash==='#analytics'&&!rpg.reports.includes(rday)){rpg.reports.push(rday);persist()}if(['#profile','#progress'].includes(location.hash))renderRpg()}
window.addEventListener('hashchange',trackReport);trackReport();renderRpg();

function updateThemeControls(){const button=document.getElementById('theme-toggle');if(!button)return;const dark=document.body.dataset.mode==='dark';button.innerHTML=dark?'<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" fill="none" stroke-linecap="round"><circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/></svg>':'<svg viewBox="0 0 24 24" stroke="currentColor" stroke-width="1.7" fill="none"><path d="M21 13A9 9 0 0 1 11 3a9 9 0 1 0 10 10Z"/></svg>';button.setAttribute('aria-label',dark?'Включить светлую тему':'Включить тёмную тему');button.title=button.getAttribute('aria-label');button.setAttribute('aria-pressed',String(dark));document.querySelector('meta[name=theme-color]').content=getComputedStyle(document.body).getPropertyValue('--bg').trim();}
function toggleDark(){rpg.dark=!rpg.dark;applyRpg();persist();renderRpg();}
function updateSidebar(){document.getElementById('side-level').textContent='Уровень '+(1+Math.floor(petState.total/100));document.getElementById('side-xp').textContent=petState.xp+' XP';document.getElementById('side-progress-fill').style.width=petState.total%100+'%';}
document.getElementById('storage-caption').textContent=account?'Данные сохраняются в SQLite':'Данные сохраняются в браузере';

// Finli is an offline, contextual helper. His advice uses only this profile's data.
let finliTipIndex=0;
function localOverspend(month=localDate(today).slice(0,7)){
 const limits=new Map();const spent=new Map();
 const norm=s=>typeof s==='string'?s.trim().toLowerCase():'';
 for(const b of state.budgets){const cat=norm(b.category),limit=Number(b.limit);if(cat&&Number.isFinite(limit)&&limit>0){limits.set(cat,limit);spent.set(cat,0)}}
 if(!limits.size)return null;
 for(const t of state.transactions){const cat=norm(t.category),amount=Number(t.amount);if(t.kind==='expense'&&typeof t.date==='string'&&t.date.startsWith(month+'-')&&limits.has(cat)&&Number.isFinite(amount)&&amount>0)spent.set(cat,spent.get(cat)+amount)}
 let excess=0,total=0;for(const [cat,limit] of limits){total+=limit;excess+=Math.max(0,spent.get(cat)-limit)}
 const pct=excess/total*100;return Number.isFinite(pct)&&Number.isFinite(pct*10)?Math.round(pct*10)/10:null;
}
function percentLabel(value){return value===null?'—':new Intl.NumberFormat('ru-RU',{maximumFractionDigits:1}).format(value)+'%'}
function finliTips(){
 const over=localOverspend(),tips=[];
 if(over===null)tips.push(['Создай месячный бюджет по важным категориям. Так будет проще сравнивать план и реальные расходы.','#budgets','Настроить бюджет →']);
 else if(over>0)tips.push(['В этом месяце перерасход по бюджетным категориям — '+percentLabel(over)+'. Проверь лимиты: возможно, планы изменились и их стоит обновить.','#budgets','Проверить бюджет →']);
 else tips.push(['По текущим бюджетным категориям превышений нет. Продолжай сверять записи с планом.','#analytics','Посмотреть аналитику →']);
 if(!state.goals.length)tips.push(['Поставь небольшую цель накопления с удобным сроком. Начать можно с любой посильной суммы.','#savings','Создать цель →']);
 else tips.push(['Загляни в свои цели накопления: здесь видно, какую часть пути ты уже прошёл.','#savings','Мои цели →']);
 tips.push(['Знания защищают деньги. Изучи академию, а затем примени знания в Финансовом городе.','#academy','Открыть академию →']);
 tips.push(['Практикуй финансовые решения в городе.','game.html','Карта города →']);
 tips.push(['Проверь регулярные списания: даже небольшие подписки складываются в заметную сумму за год.','#transactions','Посмотреть операции →']);
 tips.push(['Разделяй обязательные расходы и желания. Это помогает составить реалистичный план.','#budgets','Открыть бюджет →']);
 tips.push(['Сравнивай полную стоимость кредита и итоговую переплату, а не только размер платежа.','#academy','Читать памятки →']);
 tips.push(['Не сообщай одноразовые коды даже тому, кто представляется сотрудником банка.','#academy','Финансовая безопасность →']);
 tips.push(['При обмене валют учитывай комиссию, курс и сумму, которую получишь на руки.','#transactions','Валютные операции →']);
 tips.push(['Для нерегулярных расходов полезно заранее откладывать небольшую сумму ежемесячно.','#savings','План накоплений →']);
 return tips;
}
function renderFinli(){
 const name=rpg.name||account;
 document.getElementById('finli-greeting').textContent=name?'Привет, '+name+'! Я Финли.':'Привет! Я Финли.';
 const tips=finliTips(),tip=tips[finliTipIndex%tips.length],link=document.getElementById('finli-link');
 document.getElementById('finli-tip').textContent=tip[0];link.href=tip[1];link.textContent=tip[2];
}
function nextFinliTip(){finliTipIndex++;renderFinli()}
const leaderOpt=document.getElementById('leader-optin'),leaderStatus=document.getElementById('leader-status'),leaderList=document.getElementById('leader-list');
let leaderBusy=false,leaderEnabled=false,leaderRequest=0;
function renderOwnLeaderboard(value=localOverspend()){
 document.getElementById('leader-own').textContent=percentLabel(value);
 document.getElementById('leader-own-help').textContent=value===null?'Установи хотя бы один положительный месячный лимит.':value===0?'Нет превышения по категориям с лимитом.':'Превышение лимитов по бюджетным категориям.';
 document.getElementById('leader-month').textContent=today.toLocaleDateString('ru-RU',{month:'long',year:'numeric'});
}
async function refreshLeaderboard(){
 renderOwnLeaderboard();
 if(!account){leaderOpt.disabled=true;leaderList.innerHTML='<p class="empty">Свой процент доступен и без регистрации. Для сравнения войдите в аккаунт на общем сервере.</p>';leaderStatus.textContent='В локальном режиме нет других участников.';return}
 const request=++leaderRequest;
 leaderOpt.disabled=true;
 try{
  await saveChain;
  const response=await fetch('/api/leaderboard',{cache:'no-store'}),data=await response.json();
  if(!response.ok)throw Error(data.error||'Рейтинг недоступен');
  if(request!==leaderRequest)return;
  leaderEnabled=data.enabled===true;leaderOpt.checked=leaderEnabled;
  renderOwnLeaderboard(data.self_percent);
  if(data.month)document.getElementById('leader-month').textContent=new Date(data.month+'-01T12:00:00').toLocaleDateString('ru-RU',{month:'long',year:'numeric'});
  if(!leaderEnabled){leaderList.innerHTML='<p class="empty">Включи участие, чтобы сравнить свой результат с другими согласившимися пользователями.</p>';leaderStatus.textContent='Ты не участвуешь в рейтинге. Процент не показывается другим.'}
  else{
   const rows=Array.isArray(data.rows)?data.rows:[];
   leaderList.innerHTML=rows.length?rows.map(row=>`<div class="leader-row ${row.self?'leader-you':''}"><span class="leader-rank">${row.rank}</span><b>${esc(row.label)}</b><div class="leader-row-track"><i style="width:${Math.min(100,Math.max(0,row.percent))}%"></i></div><strong>${percentLabel(row.percent)}</strong></div>`).join(''):'<p class="empty">Пока нет участников с установленным бюджетом.</p>';
   const others=rows.filter(row=>!row.self).length;
   leaderStatus.textContent=(data.self_percent===null?'Твой результат появится после создания бюджета. ':'')+(others?'Других участников: '+others+'. Меньше перерасход — выше позиция.':'Других участников пока нет. Рейтинг заполнится реальными участниками этого сервера.');
  }
 }catch(e){if(request===leaderRequest){leaderList.innerHTML='<p class="empty">Не удалось загрузить рейтинг.</p>';leaderStatus.textContent='Проверь соединение с сервером и повтори попытку.';leaderOpt.checked=leaderEnabled}}
 finally{if(request===leaderRequest)leaderOpt.disabled=leaderBusy}
}
leaderOpt.addEventListener('change',async()=>{
 if(!account||leaderBusy)return;
 const desired=leaderOpt.checked;leaderBusy=true;leaderOpt.disabled=true;
 ++leaderRequest;
 try{
  const response=await fetch('/api/leaderboard/consent',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({enabled:desired})});
  const data=await response.json();if(!response.ok)throw Error(data.error||'Ошибка');
  leaderEnabled=data.enabled===true;
  await refreshLeaderboard();
 }catch(e){leaderOpt.checked=leaderEnabled;leaderStatus.textContent='Не удалось изменить участие. Обнови рейтинг и попробуй снова.'}
 finally{leaderBusy=false;leaderOpt.disabled=false}
});
document.getElementById('leader-refresh').addEventListener('click',()=>refreshLeaderboard());
const renderBeforeFinli=render;render=function(){renderBeforeFinli();renderFinli();renderOwnLeaderboard();if(location.hash==='#leaderboard')refreshLeaderboard()};
window.addEventListener('hashchange',()=>{renderFinli();if(location.hash==='#leaderboard')refreshLeaderboard()});
renderFinli();renderOwnLeaderboard();if(location.hash==='#leaderboard')refreshLeaderboard();



const worldLevels=[
  {
    "name": "Дом и бюджет",
    "tag": "01 / Личные финансы",
    "brief": "Вы получили зарплату и хотите распределить деньги до следующего месяца.",
    "data": [
      [
        "Зарплата",
        "60 000 ₽"
      ],
      [
        "Обязательные расходы",
        "40 000 ₽"
      ],
      [
        "План накоплений",
        "5 000 ₽"
      ]
    ],
    "tasks": [
      [
        "Сколько останется на остальные покупки после расходов и накоплений, ₽?",
        15000,
        "60 000 − 40 000 − 5 000 = 15 000 ₽."
      ]
    ],
    "hint": "Из зарплаты вычтите обязательные расходы и сумму накоплений.",
    "options": [
      "Потратить 18 000 ₽, а накопления уменьшить до 2 000 ₽",
      "Оставить 5 000 ₽ на накопления и тратить не больше 15 000 ₽",
      "Потратить 20 000 ₽ и перенести накопления на следующий месяц"
    ],
    "correct": 1,
    "effects": [
      2000,
      5000,
      0
    ],
    "why": "Второй вариант сохраняет запланированные накопления и не превышает доход."
  },
  {
    "name": "Магазин",
    "tag": "02 / Цена решения",
    "brief": "Вы выбираете способ оплаты ноутбука. Деньги на покупку есть отдельно от финансовой подушки.",
    "data": [
      [
        "Оплата сразу",
        "50 000 ₽"
      ],
      [
        "Рассрочка",
        "6 платежей по 9 000 ₽"
      ],
      [
        "Дополнительные комиссии",
        "0 ₽"
      ]
    ],
    "tasks": [
      [
        "На сколько рассрочка дороже оплаты сразу, ₽?",
        4000,
        "6 × 9 000 − 50 000 = 4 000 ₽."
      ]
    ],
    "hint": "Умножьте ежемесячный платёж на число месяцев, затем вычтите цену при оплате сразу.",
    "options": [
      "Взять рассрочку, потому что один платёж меньше полной цены",
      "Взять рассрочку, чтобы не считать полную стоимость",
      "Оплатить сразу: это дешевле, а резерв останется нетронутым"
    ],
    "correct": 2,
    "effects": [
      -4000,
      -4000,
      4000
    ],
    "why": "Полная цена рассрочки составляет 54 000 ₽. При оплате сразу экономия 4 000 ₽, а подушка не страдает."
  },
  {
    "name": "Подушка",
    "tag": "03 / Управление рисками",
    "brief": "Вы хотите создать запас денег на три месяца обязательных расходов.",
    "data": [
      [
        "Расходы за месяц",
        "30 000 ₽"
      ],
      [
        "Текущая подушка",
        "60 000 ₽"
      ],
      [
        "Цель",
        "3 месяца расходов"
      ]
    ],
    "tasks": [
      [
        "Сколько ещё нужно отложить, ₽?",
        30000,
        "30 000 × 3 − 60 000 = 30 000 ₽."
      ]
    ],
    "hint": "Посчитайте расходы за три месяца и вычтите уже накопленное.",
    "options": [
      "Хранить резерв отдельно, с возможностью быстро снять деньги",
      "Вложить весь резерв в активы, цена которых может резко измениться",
      "Открыть вклад, с которого нельзя снять деньги в течение года"
    ],
    "correct": 0,
    "effects": [
      30000,
      0,
      0
    ],
    "why": "Резерв должен быть доступным при непредвиденных обстоятельствах. Доходность здесь вторична."
  },
  {
    "name": "Банк",
    "tag": "04 / Доходность",
    "brief": "Вы выбираете годовой вклад. Проценты начисляются один раз в конце года; налоги и комиссии в учебном примере не учитываются.",
    "data": [
      [
        "Сумма вклада",
        "100 000 ₽"
      ],
      [
        "Вклад А",
        "10% годовых"
      ],
      [
        "Вклад Б",
        "8% годовых"
      ]
    ],
    "tasks": [
      [
        "Какой процентный доход принесёт вклад А за год, ₽?",
        10000,
        "100 000 × 10 / 100 = 10 000 ₽."
      ]
    ],
    "hint": "10% — одна десятая от суммы вклада.",
    "options": [
      "Вклад Б: меньшая ставка сама по себе гарантирует надёжность",
      "Вклад А: если прочие условия одинаковы, доход будет больше",
      "Оба вклада принесут одинаковый доход"
    ],
    "correct": 1,
    "effects": [
      8000,
      10000,
      0
    ],
    "why": "При одинаковых условиях вклад А принесёт 10 000 ₽, а вклад Б — 8 000 ₽. В жизни также проверяйте условия снятия и надёжность банка."
  },
  {
    "name": "Бизнес",
    "tag": "05 / Экономика предприятия",
    "brief": "Небольшая кофейня закончила рабочий месяц. Нужно оценить результат до налогов.",
    "data": [
      [
        "Выручка",
        "120 000 ₽"
      ],
      [
        "Аренда",
        "30 000 ₽"
      ],
      [
        "Продукты и другие расходы",
        "50 000 ₽"
      ]
    ],
    "tasks": [
      [
        "Какую прибыль получила кофейня до налогов, ₽?",
        40000,
        "120 000 − 30 000 − 50 000 = 40 000 ₽."
      ]
    ],
    "hint": "Прибыль — это выручка минус все указанные расходы.",
    "options": [
      "Потратить всю выручку на расширение",
      "Сразу взять кредит на вторую кофейню, не проверяя спрос",
      "Оставить часть прибыли в резерве и проверить устойчивость продаж"
    ],
    "correct": 2,
    "effects": [
      -80000,
      -20000,
      40000
    ],
    "why": "Выручка не равна прибыли. Из 120 000 ₽ после расходов остаётся 40 000 ₽; резерв поможет при снижении продаж."
  },
  {
    "name": "Инвестиции",
    "tag": "06 / Риск и доходность",
    "brief": "У вас условный портфель из двух частей. За месяц стоимость акций снизилась, а облигаций не изменилась. Это учебный пример, не прогноз.",
    "data": [
      [
        "Акции до изменения",
        "50 000 ₽"
      ],
      [
        "Облигации",
        "50 000 ₽"
      ],
      [
        "Снижение стоимости акций",
        "10%"
      ]
    ],
    "tasks": [
      [
        "Сколько теперь стоит весь портфель, ₽?",
        95000,
        "50 000 − 5 000 + 50 000 = 95 000 ₽."
      ]
    ],
    "hint": "Найдите 10% от стоимости акций, вычтите эту сумму и прибавьте стоимость облигаций.",
    "options": [
      "Оценить допустимый риск и срок инвестирования, прежде чем менять портфель",
      "Продать всё исключительно из-за одного месяца снижения",
      "Занять деньги, чтобы попытаться быстро вернуть потери"
    ],
    "correct": 0,
    "effects": [
      -5000,
      -5000,
      -10000
    ],
    "why": "Портфель потерял 5 000 ₽, а не 10 000 ₽: снижение затронуло только акции. Разные активы могут снижать риск, но не гарантируют прибыль."
  },
  {
    "name": "Безопасность",
    "tag": "07 / Проверка предложения",
    "brief": "Вам обещают быстрый доход и требуют заранее оплатить комиссию за вывод средств. Деньги ещё не переведены.",
    "data": [
      [
        "Предлагаемый взнос",
        "20 000 ₽"
      ],
      [
        "Комиссия заранее",
        "5 000 ₽"
      ]
    ],
    "tasks": [
      [
        "Сколько денег окажется под риском, если отправить обе суммы, ₽?",
        25000,
        "20 000 + 5 000 = 25 000 ₽."
      ]
    ],
    "hint": "Сложите взнос и требуемую предоплату.",
    "options": [
      "Перевести только комиссию, чтобы проверить сервис",
      "Не переводить деньги и самостоятельно проверить организацию",
      "Перевести взнос, если посредник показывает скриншоты прибыли"
    ],
    "correct": 1,
    "effects": [
      -5000,
      0,
      -20000
    ],
    "why": "Предоплата за вывод и обещания быстрого дохода — тревожные признаки. Скриншоты и отзывы не подтверждают надёжность."
  },
  {
    "name": "Центр решений",
    "tag": "08 / Финансовый план",
    "brief": "Вы планируете отпуск через шесть месяцев, не затрагивая существующий резерв.",
    "data": [
      [
        "Цель",
        "60 000 ₽"
      ],
      [
        "Срок",
        "6 месяцев"
      ],
      [
        "Доход после обязательных расходов",
        "15 000 ₽/мес."
      ]
    ],
    "tasks": [
      [
        "Сколько нужно откладывать каждый месяц, ₽?",
        10000,
        "60 000 / 6 = 10 000 ₽."
      ]
    ],
    "hint": "Разделите сумму цели на количество месяцев.",
    "options": [
      "Откладывать 15 000 ₽ и ничего не оставлять на гибкие траты",
      "Откладывать 5 000 ₽ и взять кредит на остаток",
      "Откладывать 10 000 ₽, оставляя 5 000 ₽ на гибкие расходы"
    ],
    "correct": 2,
    "effects": [
      0,
      -30000,
      60000
    ],
    "why": "10 000 ₽ в месяц позволяют накопить 60 000 ₽ за полгода и сохранить 5 000 ₽ для других расходов каждый месяц."
  }
];
const sim=state.worldAdult||(state.worldAdult={done:[],results:{},attempts:0,capital:100000});
// Older map achievements and paid XP are preserved; the new cases have their own progress.
const worldIcons=['01','02','03','04','05','06','07','08'];
// Coordinates match the actual illustration, in percent of its full size.
const citySpots=[
 [8.6,64.9,18.3,15.2], [35.8,64.0,15.0,15.6], [66.4,62.4,14.7,15.1], [76.9,39.6,13.4,16.9], [81.7,22.0,13.5,15.5], [50.9,19.5,16.0,15.1], [10.2,22.5,17.2,14.7], [38.8,35.1,17.0,17.5]
];
const cityNames=['Дом и бюджет','Магазин','Подушка','Банк','Бизнес','Инвестиции','Безопасность','Центр решений'];
const cityRequirements=[[],[0],[1],[2],[3],[4,6],[0],[0,1,2,3,4,5,6]];
function worldOpen(i){return sim.done.includes(i)|| (i===5?cityRequirements[i].some(x=>sim.done.includes(x)):cityRequirements[i].every(x=>sim.done.includes(x)))}
function worldReward(i){return cosmetics.filter(c=>c[3]===i).map(c=>c[2]).join(', ')}
function renderWorld(){
 const count=sim.done.length;
 document.getElementById('world-progress').textContent=`Решено кейсов: ${count}/8 · Учебный капитал: ${money(sim.capital)}`;
 const status=i=>sim.done.includes(i)?'Пройдено':worldOpen(i)?'Открыть кейс':'Закрыто';
 const cls=i=>sim.done.includes(i)?'done':status(i)==='Закрыто'?'locked':'available';
 const attrs=i=>` ${status(i)==='Закрыто'?'disabled':''} onclick="openWorld(${i})" aria-label="${cityNames[i]} — ${status(i)}" title="${cityNames[i]} — ${status(i)}"`;
 document.getElementById('world-nodes').innerHTML=citySpots.map(([x,y,w,h],i)=>`<button type="button" class="city-hotspot ${cls(i)}" style="left:${x}%;top:${y}%;width:${w}%;height:${h}%" ${attrs(i)}><span class="city-status">${sim.done.includes(i)?'✓':status(i)==='Закрыто'?'🔒':'▶'}</span></button>`).join('');
 document.getElementById('city-district-list').innerHTML=cityNames.map((name,i)=>`<button type="button" class="city-district ${cls(i)}" ${attrs(i)}><span class="district-number">${String(i+1).padStart(2,'0')}</span><div class="district-copy"><b>${name}</b><small>${status(i)}</small></div><small class="district-reward">${worldReward(i)}</small></button>`).join('');
 document.getElementById('city-live-progress').innerHTML=`<span>Прогресс по городу</span><div class="city-dots">${cityNames.map((_,i)=>`<i class="${sim.done.includes(i)?'done':''}"></i>`).join('')}</div><b>${count}/8</b>`;
}
function openWorld(i){if(worldOpen(i))location.hash='worldcase/'+i}
let activeCase=-1;
function worldRoute(){if(!location.hash.startsWith('#worldcase'))return;const i=Number(location.hash.split('/')[1]);if(!Number.isInteger(i)||i<0||i>=worldLevels.length||!worldOpen(i)){location.hash='worldgame';return}activeCase=i;const l=worldLevels[i];document.getElementById('case-screen').innerHTML=`<div class="case-top"><a class="secondary" href="#worldgame">← Карта города</a><span>${l.tag}</span></div><div class="case-hero"><small>ПРАКТИЧЕСКИЙ КЕЙС</small><h2>${l.name}</h2><p>${l.brief}</p></div><div class="case-metrics"><article><small>Учебный капитал</small><strong>${money(sim.capital)}</strong></article><article><small>Пройдено</small><strong>${sim.done.length}/8</strong></article><article><small>Попыток</small><strong>${sim.attempts}</strong></article></div><div class="case-columns"><section class="case-box"><h3>Исходные данные</h3>${l.data.map(([n,v])=>`<div class="case-data"><span>${n}</span><b>${v}</b></div>`).join('')}<p class="case-muted">Условные значения. Можно пользоваться калькулятором.</p></section><form class="case-box" id="case-form" onsubmit="submitCase(event)"><p class="case-reward"><b>Награда:</b> ${worldReward(i)}</p><h3>Один простой расчёт</h3>${l.tasks.map((t,k)=>`<label>${t[0]}<input id="case-answer-${k}" type="number" step="any" required placeholder="Введите число"></label>`).join('')}<details class="case-hint"><summary>Подсказка от Финли</summary><p>${esc(l.hint)}</p></details><h3>Как поступить?</h3>${l.options.map((o,k)=>`<label class="case-option"><input type="radio" name="case-choice" value="${k}" required><span>${o}</span></label>`).join('')}<button class="primary full">Проверить решение</button></form></div><div id="case-result" aria-live="polite"></div><p class="case-muted">Учебный капитал — условный показатель результатов сценариев, не реальный баланс. При ошибке учитывается штраф 300 ₽; повторное прохождение не даёт повторных наград или капитала.</p>`;window.scrollTo(0,0)}
function submitCase(e){e.preventDefault();const i=activeCase,l=worldLevels[i],choice=Number(new FormData(e.target).get('case-choice')),answers=l.tasks.map((t,k)=>Number(document.getElementById('case-answer-'+k).value)),checks=l.tasks.map((t,k)=>Math.abs(answers[k]-t[1])<=(Math.abs(t[1])<100?.11:1)),ok=checks.every(Boolean)&&choice===l.correct,already=sim.done.includes(i);sim.attempts++;let delta=0,reward='';if(!already){if(ok){delta=l.effects[choice];sim.done.push(i);sim.results[i]={delta,attempts:sim.attempts};ladderRecord.highest=Math.max(ladderRecord.highest,sim.done.length);if(!ladderRecord.rewarded.includes(i+1))ladderRecord.rewarded.push(i+1);reward=worldReward(i);if(sim.done.length===8&&ladderRecord.cleared===0)ladderRecord.cleared=1}else{delta=-300;sim.results[i]={delta,attempts:sim.attempts}}sim.capital+=delta}rpgSave();renderWorld();const result=document.getElementById('case-result');result.innerHTML=`<div class="case-box case-feedback ${ok?'pass':'fail'}"><h3>${ok?'Кейс решён':'Есть ошибка — попробуйте ещё раз'}</h3><p>${already?'Тренировочное повторение':`Изменение учебного капитала: ${delta>=0?'+':''}${money(delta)}`}${reward?' · Открыто: '+reward:''}</p>${l.tasks.map((t,k)=>`<p><b>${checks[k]?'Верно':'Ошибка'}:</b> ${t[0]} — ${t[1].toLocaleString('ru-RU')}. ${t[2]}</p>`).join('')}<p><b>${choice===l.correct?'Решение верное':'Решение стоит пересмотреть'}:</b> ${l.why}</p>${ok?`<div class="next-districts">${cityNames.map((name,j)=>!sim.done.includes(j)&&worldOpen(j)?`<a class="primary" href="#worldcase/${j}">${name} →</a>`:'').join('')||'<a class="primary" href="#profile">Посмотреть коллекцию</a>'}</div>`:'<button class="secondary" onclick="document.getElementById(\'case-form\').scrollIntoView({behavior:\'smooth\'})">Исправить ответы</button>'} <a class="secondary" href="#worldgame">Карта города</a></div>`;if(ok)e.target.querySelector('button').disabled=true;renderAcademy();showGame();result.scrollIntoView({behavior:'smooth',block:'nearest'});}
window.addEventListener('hashchange',()=>{renderWorld();worldRoute()});renderWorld();worldRoute();



/* ===== v15 academy refresh / remove quiz / no pig UI ===== */
function renderAcademy(){
 const a=state.academy, done=state.worldAdult?.done?.length||0;
 const awards=[['Первый шаг',a.read.length>0,'Изучи хотя бы одну тему.'],['База знаний',a.read.length>=3,'Изучи три темы.'],['Вся теория',a.read.length>=6,'Изучи все шесть тем.'],['Практик',done>=3,'Реши три кейса.'],['Финансовый маршрут',done===8,'Пройди весь город.'],['Целеустремлённость',state.goals.some(g=>g.saved>=g.target),'Достигни цели накопления.']];
 document.getElementById('academy-progress').innerHTML=`<div class="academy-progress-strip"><span>Тем изучено: <b>${a.read.length} / 6</b></span><span>Кейсов решено: <b>${done} / 8</b></span><span>Награды: <b>${awards.filter(x=>x[1]).length} / ${awards.length}</b></span></div>`;
 document.getElementById('learning-map').innerHTML=lessonGuides.map((l,i)=>`<button type="button" class="guide-card lesson-trigger topic-${i+1}" onclick="openLesson(${i})"><small>ТЕМА ${String(i+1).padStart(2,'0')} · ${a.read.includes(i)?'Изучено':'Читать'}</small><h3>${l.title}</h3><p>${l.summary}</p><span class="lesson-link">Открыть тему и памятку →</span></button>`).join('');
 document.getElementById('academy-awards').innerHTML=awards.map(([n,ok,desc])=>`<article class="saving-card achievement-card ${ok?'unlocked':'locked'}"><small>${ok?'Получено':'Не открыто'}</small><h3>${n}</h3><p>${desc}</p></article>`).join('');
}
function showQuiz(){} // replaced by the unified lesson cards
function openLesson(i){const l=lessonGuides[i];if(!l)return;document.getElementById('lesson-content').innerHTML=`<small class="eyebrow">ФИНАНСОВАЯ АКАДЕМИЯ · ${i+1}/6</small><h2 id="lesson-title">${l.title}</h2><p>${l.summary}</p>${l.sections.map(([t,p])=>`<h3>${t}</h3><p>${p}</p>`).join('')}<div class="lesson-example"><h3>Пример из жизни</h3><p>${l.example}</p></div><h3>Практическая памятка</h3><ul>${l.tips.map(t=>`<li>${t}</li>`).join('')}</ul><button class="primary full" onclick="readLesson(${i});closeModal('lesson-modal')">${state.academy.read.includes(i)?'Закрыть урок':'Отметить как изученное'}</button>`;openModal('lesson-modal')}
function showGame(){
  const el=document.getElementById('game');
  if(!el) return;
  const done=state.worldAdult?.done||[];
  const nextName=done.length>=8?'Все кейсы пройдены':['Дом и бюджет','Магазин','Подушка','Банк','Бизнес','Инвестиции','Безопасность','Центр решений'].filter((_,i)=>!done.includes(i)&&(i===0||(i===1||i===6?done.includes(0):i===5?done.includes(4)||done.includes(6):i===7?[0,1,2,3,4,5,6].every(j=>done.includes(j)):done.includes(i-1)))).join(' · ')||'Открой карту';
  el.innerHTML=`<div class="guide-intro"><div><small>ОСНОВНОЙ ИГРОВОЙ РЕЖИМ</small><h3>Практический симулятор по районам города</h3><p>Каждый район — короткий сценарий из взрослой жизни: как распределить бюджет, где переплата, как собрать резерв и как не попасться на сомнительное предложение.</p></div><div class="guide-intro-meta"><div><b>Следующий кейс</b><span>${nextName}</span></div><div><b>Формат</b><span>Короткие расчёты + решение</span></div></div><a class="primary" href="game.html">Открыть карту города →</a></div>`;
}
function readLesson(i){ if(!state.academy.read.includes(i)){ state.academy.read.push(i); if(typeof earn==='function') earn(10); } persist(); renderAcademy(); showQuiz(); }
function drawPet(){
  if(account){petReady=true;sync()}else localStorage.setItem(petKey,JSON.stringify(petState));
  const pet=document.getElementById('pet');
  if(pet) pet.innerHTML=`<div class="profile-core"><div class="profile-core-ring"></div><div class="profile-core-center">XP</div></div>`;
  const nm=document.getElementById('pet-name'); if(nm) nm.textContent=petState.name||'Финансовый профиль';
  const inp=document.getElementById('pet-name-input'); if(inp && document.activeElement!==inp) inp.value=petState.name||'Финансовый профиль';
  const mood=document.getElementById('mood'); if(mood) mood.textContent=sad?'Прогресс замедлился — вернись к обучению и операциям.':'Профиль активен. Продолжай улучшать финансовые привычки.';
  const xp=document.getElementById('xp'); if(xp) xp.textContent=petState.xp+' XP · Уровень '+(1+Math.floor(petState.total/100))+' · XP начисляется за активность и обучение';
  const fill=document.getElementById('pet-level-fill'); if(fill) fill.style.width=(petState.total%100)+'%';
  const ach=document.getElementById('ach'); if(ach) ach.innerHTML=petRules.map((r,i)=>badgeCard(r[0],r[1],r[2](),r[3](),r[4],'common')).join('');
  const skins=document.getElementById('skins'); if(skins) skins.innerHTML=skinNames.map((name,i)=>`<button class="skin-card ${petState.skin===i?'selected':''}" ${petRules[i]&&petRules[i][2]()?'':'disabled'} onclick="choosePet(${i})"><span class="theme-swatch theme-${i}"></span><b>${name}</b><small>${petState.skin===i?'Выбрано':(petRules[i]&&petRules[i][2]())?'Применить':'Открывается достижением'}</small></button>`).join('');
  updateSidebar();
}
function savePetName(e){e.preventDefault();const input=document.getElementById('pet-name-input'),name=input.value.trim().replace(/[\x00-\x1f\x7f]/g,'').slice(0,24);if(!name){document.getElementById('petmsg').textContent='Введи название профиля.';return}petState.name=name;drawPet();document.getElementById('petmsg').textContent='Название сохранено.';}
function feedPet(){if(petState.xp<10){document.getElementById('petmsg').textContent='Недостаточно XP для бонуса.';return}petState.xp-=10;petState.feeds++;sad=false;petState.sadDay=null;drawPet();document.getElementById('petmsg').textContent='Бонус активирован. Продолжай обучение!';}
setTimeout(()=>{renderAcademy();showQuiz();showGame();drawPet();},0);
window.addEventListener('hashchange',()=>{if(location.hash.startsWith('#academy')){renderAcademy();showQuiz();showGame();}});

// v18 — page-specific Finli coach and branching map.
const pageAdvice={
 overview:['Привет! Начни с проверки доходов и расходов за месяц.','Один раз в неделю сверяй записи с банковской выпиской.','Не обязательно менять всё сразу: выбери одну финансовую привычку на эту неделю.'],
 leaderboard:['Рейтинг сравнивает только перерасход запланированных категорий. Не жертвуй необходимыми покупками ради места.','Нулевой перерасход не означает, что все расходы учтены. Проверь категории без лимитов.','Сравнивай прежде всего свой результат с предыдущим месяцем.','Если обстоятельства изменились, обнови бюджет, а не скрывай расходы.','Участие добровольное: другие видят процент, но не имя или суммы.'],
 analytics:['Проверь самую крупную категорию расходов: там часто скрывается возможность пересмотреть план.','Сравнивай одинаковые периоды, например первые две недели двух месяцев.','Разовая крупная покупка может изменить диаграмму. Не путай её с постоянной привычкой.','Небольшие регулярные платежи оценивай также в пересчёте на год.','Учитывай, что месячная сводка не показывает весь накопленный капитал.'],
 savings:['Разделяй деньги на резерв и цели: у них разные задачи и сроки.','Для цели раздели недостающую сумму на число месяцев до покупки.','При сравнении вкладов учитывай капитализацию, досрочное снятие и комиссии.','Резерв обычно планируют на несколько месяцев необходимых расходов; точный размер зависит от ситуации.','Начать можно с небольшой посильной суммы, а затем увеличивать её.'],
 budgets:['Сначала выдели деньги на жильё, продукты, транспорт и обязательные платежи.','Не забудь про нерегулярные расходы: лечение, ремонт, сезонные покупки.','Если лимит превышен, проверь причину и скорректируй план на следующий месяц.','Оставь небольшую гибкую категорию на непредвиденные траты.','Для переменного дохода полезно планировать расходы по осторожной оценке поступлений.'],
 transactions:['Записывай операции регулярно, пока помнишь их назначение.','Для валютных операций курс подставляется автоматически. Проверь его дату: фактический курс банка может отличаться.','Проверь, не внесена ли одна и та же операция дважды.'],
 academy:['Прочитай тему перед прохождением соответствующего района города.','При сравнении вариантов обращай внимание на условия и риски, а не только на доходность.'],
 worldgame:['У города есть развилки: после бюджета можно пойти в магазин или в район безопасности.','Решённые кейсы открывают эксклюзивные предметы профиля.'],
 worldcase:['Сначала прочитай все исходные данные. Для расчёта можно пользоваться калькулятором.','Ошибки здесь учебные: прочитай объяснение и попробуй снова.'],
 profile:['Выбирай свободные аватары или открывай эксклюзивные в городе.','Темы меню и рамки можно менять независимо от светлого или тёмного режима.']
};
let coachPage='',coachCounter={},coachTimer=null;
function coachRoute(){let p=location.hash.slice(1).split('/')[0]||(document.body.dataset.page==='game'?'worldgame':'overview');return ['progress','piggy'].includes(p)?'profile':p;}
function showCoach(advance=false){const box=document.getElementById('finli-toast'),page=coachRoute(),tips=pageAdvice[page]||pageAdvice.overview;if(advance||page!==coachPage){coachCounter[page]=(coachCounter[page]??-1)+1;coachPage=page}let text=tips[coachCounter[page]%tips.length]||tips[0];if(page==='leaderboard'&&localOverspend()!==null&&coachCounter[page]%tips.length===0)text='Твой текущий перерасход — '+percentLabel(localOverspend())+'. '+text;document.getElementById('coach-text').textContent=text;box.hidden=false;clearTimeout(coachTimer);coachTimer=setTimeout(hideCoach,8000);}
function hideCoach(){clearTimeout(coachTimer);coachTimer=null;document.getElementById('finli-toast').hidden=true;}
window.addEventListener('hashchange',()=>showCoach());showCoach();
// Save pending account updates before following a link between HTML pages.
document.addEventListener('click',async e=>{const a=e.target.closest('a[href]');if(!a||e.defaultPrevented||e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||!account)return;const href=a.getAttribute('href');if(/^(?:index|game)\.html(?:#.*)?$/.test(href)){e.preventDefault();await saveChain;location.href=href}});

// Daily official rates; refreshing also when the page becomes active.
let fxBusy=false;
async function refreshRates(){if(!online||fxBusy)return;fxBusy=true;try{const response=await fetch('/api/rates',{cache:'no-store'});if(!response.ok)throw Error('rate request');const data=await response.json();if(data.rates?.USD>0&&data.rates?.CNY>0){fxData=data;try{localStorage.setItem('finance-fx-v22',JSON.stringify(data))}catch(e){}}else fxData.stale=true;}catch(e){fxData.stale=true}finally{fxBusy=false;updateFXControls();render();const c=document.getElementById('tx-currency');if(!editing&&c.value!=='RUB')currencyChanged();}}
updateFXControls();refreshRates();setInterval(refreshRates,60*60*1000);document.addEventListener('visibilitychange',()=>{if(!document.hidden)refreshRates()});document.addEventListener('keydown',e=>{if(e.key==='Escape'&&document.getElementById('lesson-modal')?.classList.contains('show'))closeModal('lesson-modal')});

// Mobile navigation: move the same profile link rather than duplicating IDs or avatar state.
(()=>{const profile=document.querySelector('.profile-nav'),sidebar=document.querySelector('.sidebar'),header=document.querySelector('.header-actions'),anchor=document.createComment('profile position'),mobile=matchMedia('(max-width: 600px)');sidebar.insertBefore(anchor,profile);function placeProfile(){if(mobile.matches)header.prepend(profile);else anchor.after(profile)}placeProfile();if(mobile.addEventListener)mobile.addEventListener('change',placeProfile);else mobile.addListener(placeProfile);})();
