const P=[
{id:'margherita',n:'Маргарита',c:'Класичні',d:'Томати San Marzano, моцарела, свіжий базилік, оливкова олія.',p:[189,259],t:['basil','mozz']},
{id:'pepperoni',n:'Пепперони',c:'М’ясні',d:'Томатний соус, моцарела, пікантна салямі пепероні.',p:[229,309],t:['pep']},
{id:'quattro',n:'Чотири сири',c:'Сирні',d:'Моцарела, горгонзола, пармезан, фонтіна — без томатів.',p:[249,329],t:['cheese']},
{id:'prosciutto',n:'Прошутто',c:'М’ясні',d:'Моцарела, прошутто крудо, рукола, пластівці пармезану.',p:[259,339],t:['ham','rucola']},
{id:'diavola',n:'Диявола',c:'М’ясні',d:'Гостра салямі, чилі, томатний соус, моцарела, оливки.',p:[239,319],t:['pep','chili']},
{id:'forno',n:'FORNO Signature',c:'Фірмові',d:'Бурата, томати чері, песто з фісташок, мед і чорний перець.',p:[289,379],t:['burr','basil']}];
const SZ=[30,40],$=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)];
function rnd(s){return()=>(s=(s*9301+49297)%233280)/233280}
function pizza(p){const r=rnd(p.id.length*37+p.n.charCodeAt(0)),L=[];const t=p.t;
const base=t.includes('cheese')?'#f2d27a':'#c2452b';
L.push(`<circle cx="100" cy="100" r="96" fill="#d9a05b"/><circle cx="100" cy="100" r="86" fill="#e9bd7c" opacity=".6"/><circle cx="100" cy="100" r="80" fill="${base}"/><circle cx="100" cy="100" r="76" fill="#f7e3a8" opacity="${t.includes('cheese')?.9:.78}"/>`);
const spot=(n,f)=>{for(let i=0;i<n;i++){const a=r()*6.28,d=Math.sqrt(r())*66;L.push(f(100+Math.cos(a)*d,100+Math.sin(a)*d,r()))}};
if(t.includes('mozz'))spot(9,(x,y)=>`<circle cx="${x}" cy="${y}" r="9" fill="#fffaf0" opacity=".9"/>`);
if(t.includes('cheese'))spot(10,(x,y,k)=>`<circle cx="${x}" cy="${y}" r="7" fill="${k>.5?'#fff3c9':'#9fb2c9'}" opacity=".85"/>`);
if(t.includes('pep'))spot(14,(x,y)=>`<circle cx="${x}" cy="${y}" r="8" fill="#a8261c"/><circle cx="${x-2}" cy="${y-2}" r="2" fill="#d4513d"/>`);
if(t.includes('ham'))spot(6,(x,y,k)=>`<path d="M${x-10} ${y}q10-12 20 0q-4 12-20 0z" fill="#e8a0a0" transform="rotate(${k*180} ${x} ${y})"/>`);
if(t.includes('chili'))spot(8,(x,y)=>`<ellipse cx="${x}" cy="${y}" rx="6" ry="2" fill="#e0301e" transform="rotate(${x*3} ${x} ${y})"/>`);
if(t.includes('burr'))L.push('<circle cx="100" cy="100" r="19" fill="#fffdf6"/><circle cx="96" cy="95" r="6" fill="#fff" opacity=".8"/>');
if(t.includes('basil')||t.includes('rucola'))spot(10,(x,y,k)=>`<path d="M${x} ${y}q10-14 18 0q-8 12-18 0z" fill="#3f7d37" transform="rotate(${k*360} ${x} ${y})"/>`);
return`<svg viewBox="0 0 200 200" aria-hidden="true">${L.join('')}</svg>`}
const fmt=n=>n.toLocaleString('uk-UA')+' ₴';
let cart=[];try{cart=JSON.parse(localStorage.getItem('forno-cart')||'[]')}catch(e){}
const save=()=>{try{localStorage.setItem('forno-cart',JSON.stringify(cart))}catch(e){}};
const sel={};
function card(p,big){const s=sel[p.id]??0;return`<article class="card${big?' big':''}" data-id="${p.id}">${pizza(p)}<span class="tag">${p.c}</span><h3>${p.n}</h3><p>${p.d}</p>
<div class="sz">${SZ.map((z,i)=>`<button data-sz="${i}" class="${i===s?'on':''}">${z} см</button>`).join('')}</div>
<div class="price"><b>${fmt(p.p[s])}</b><button class="add" data-add aria-label="Додати ${p.n} до кошика">+</button></div></article>`}
$('#heroPizza').innerHTML=pizza(P[0]);
$('#popular').innerHTML=P.map((p,i)=>card(p,i===5)).join('');
let cat='Усі';const cats=['Усі',...new Set(P.map(p=>p.c))];
function menu(){$('#tabs').innerHTML=cats.map(c=>`<button class="${c===cat?'on':''}" data-cat="${c}">${c}</button>`).join('');$('#mgrid').innerHTML=P.filter(p=>cat==='Усі'||p.c===cat).map(p=>card(p)).join('')}
menu();
document.addEventListener('click',e=>{const t=e.target,c=t.closest('.card');
if(t.dataset.cat){cat=t.dataset.cat;menu()}
if(c&&t.dataset.sz!==undefined){const id=c.dataset.id;sel[id]=+t.dataset.sz;const p=P.find(x=>x.id===id),big=c.classList.contains('big');c.outerHTML=card(p,big);$$(`[data-id="${id}"]`).forEach(el=>{if(el!==c){el.outerHTML=card(p,el.classList.contains('big'))}})}
if(c&&t.dataset.add!==undefined){add(c.dataset.id,sel[c.dataset.id]??0)}
if(t.closest('[data-open]')||t.closest('#openCart'))openCart();
if(t.id==='closeCart'||t.id==='shade')closeCart()});
function add(id,s){const k=cart.find(i=>i.id===id&&i.s===s);k?k.q++:cart.push({id,s,q:1});save();draw();openCart()}
const total=()=>cart.reduce((a,i)=>a+P.find(p=>p.id===i.id).p[i.s]*i.q,0);
let done=null;
function draw(){$('#cnt').textContent=cart.reduce((a,i)=>a+i.q,0);
const I=$('#items'),F=$('#foot');
if(done){I.innerHTML=`<div class="empty"><h3 style="margin-bottom:10px;color:var(--ink)">Дякуємо, ${done.name}!</h3>Демо-замовлення №${done.no} прийнято.<br>Реальні платежі та доставка не підключені.</div>`;F.innerHTML='<button class="btn" style="width:100%;justify-content:center" id="okBtn">Закрити</button>';$('#okBtn').onclick=()=>{done=null;closeCart();draw()};return}
if(!cart.length){I.innerHTML='<div class="empty">Кошик порожній.<br>Додайте піцу з меню.</div>';F.innerHTML='';return}
I.innerHTML=cart.map((i,n)=>{const p=P.find(x=>x.id===i.id);return`<div class="it">${pizza(p)}<div><b>${p.n}</b> <small>${SZ[i.s]} см</small><div class="q"><button data-q="${n}" data-d="-1" aria-label="Менше">−</button>${i.q}<button data-q="${n}" data-d="1" aria-label="Більше">+</button><button class="rm" data-rm="${n}">видалити</button></div></div><b>${fmt(p.p[i.s]*i.q)}</b></div>`}).join('');
F.innerHTML=`<div class="tot"><span>Разом</span><span>${fmt(total())}</span></div>
<form id="f" novalidate><input name="name" placeholder="Ім’я" autocomplete="name"><input name="phone" placeholder="Телефон, +380…" inputmode="tel" autocomplete="tel">
<div class="seg"><label><input type="radio" name="m" value="delivery" checked>Доставка</label><label><input type="radio" name="m" value="pickup">Самовивіз</label></div>
<input name="addr" placeholder="Адреса доставки" autocomplete="street-address"><textarea name="note" rows="2" placeholder="Коментар до замовлення"></textarea><div class="err" id="err"></div>
<button class="btn p" style="justify-content:center" type="submit">Оформити замовлення</button><button class="rm" type="button" id="clr">Очистити кошик</button></form>`;
const f=$('#f'),radios=f.m;const sync=()=>{f.addr.style.display=f.m.value==='delivery'?'':'none'};f.addEventListener('change',sync);sync();
$('#clr').onclick=()=>{cart=[];save();draw()};
f.onsubmit=async e=>{e.preventDefault();const v=Object.fromEntries(new FormData(f));
if(v.name.trim().length<2)return $('#err').textContent='Вкажіть ім’я.';
if(v.phone.replace(/\D/g,'').length<10)return $('#err').textContent='Вкажіть коректний телефон.';
if(v.m==='delivery'&&v.addr.trim().length<5)return $('#err').textContent='Вкажіть адресу доставки.';
const r=await api.submitOrder({customer:v,items:cart.map(i=>({id:i.id,size:SZ[i.s],qty:i.q})),total:total()});
done={name:v.name.trim(),no:r.id};cart=[];save();draw()}}
$('#items').addEventListener('click',e=>{const t=e.target;
if(t.dataset.q){const i=cart[+t.dataset.q];i.q+=+t.dataset.d;if(i.q<1)cart.splice(+t.dataset.q,1);save();draw()}
if(t.dataset.rm){cart.splice(+t.dataset.rm,1);save();draw()}});
/* Точка інтеграції: замініть на fetch до бекенду / платіжного провайдера */
const api={submitOrder:async o=>{console.info('Demo order',o);return{id:Math.floor(1000+Math.random()*9000)}}};
const dr=$('#drawer'),sh=$('#shade');
function openCart(){dr.classList.add('on');sh.classList.add('on');draw()}
function closeCart(){dr.classList.remove('on');sh.classList.remove('on');if(done){done=null;draw()}}
document.addEventListener('keydown',e=>{if(e.key==='Escape')closeCart()});
function route(){const h=location.hash.slice(1)||'home',m=h==='menu';
$('#menu-page').hidden=!m;$('#home-page').hidden=m;
$$('nav a[data-r]').forEach(a=>a.classList.toggle('on',a.dataset.r===(m?'menu':'home')));
if(m)scrollTo(0,0);else{const el=document.getElementById(h);el&&h!=='home'?el.scrollIntoView():scrollTo(0,0)}}
const nv=$('#nav'),bg=$('#burger');
function setNav(o){nv.classList.toggle('open',o);bg.setAttribute('aria-expanded',o)}
bg.onclick=()=>setNav(!nv.classList.contains('open'));
nv.addEventListener('click',e=>{if(e.target.closest('a'))setNav(false)});
document.addEventListener('keydown',e=>{if(e.key==='Escape')setNav(false)});
document.addEventListener('click',e=>{if(!e.target.closest('#burger,#nav'))setNav(false)});
matchMedia('(min-width:821px)').addEventListener('change',()=>setNav(false));
addEventListener('hashchange',route);route();draw();
