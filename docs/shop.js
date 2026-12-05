'use strict';
const live=document.documentElement.hasAttribute('data-live'),$=s=>document.querySelector(s),fmt=n=>n.toLocaleString('ru-RU')+' ₸',products=Object.fromEntries(goods.map(g=>[g[0],g])),ns='bazar.fairbasket.'+(live?'shared':'demo')+location.pathname+'.';
const read=(k,base)=>{try{return JSON.parse(localStorage.getItem(ns+k))??base}catch{return base}}, save=(k,v)=>localStorage.setItem(ns+k,JSON.stringify(v));
let cart=read('cart',{}),order=read('order',null),stock=Object.fromEntries(goods.map(g=>[g[0],g[4]])),page=location.hash==='#cashier'?'cashier':order?'checkout':'home',busy=false,justPrinted=false;
const cnt=()=>Object.values(cart).reduce((a,b)=>a+b,0),sum=()=>Object.entries(cart).reduce((a,[k,q])=>a+products[k][2]*q,0);
const btn=(act,label,cls='')=>'<button class="'+cls+'" data-do="'+act+'">'+label+'</button>';
function tell(m){$('#note').textContent=m;clearTimeout(tell.timer);tell.timer=setTimeout(()=>$('#note').textContent='',3000)}
async function api(url,body){const r=await fetch('api/'+url,{method:body?'POST':'GET',headers:{'Content-Type':'application/json','X-Cashier':sessionStorage.getItem(ns+'key')||''},body:body?JSON.stringify(body):undefined,cache:'no-store'});let data=await r.json();if(!r.ok)throw Error(data.error||'Ошибка связи');return data}
function freshCart(){cart={};save('cart',cart);order=null;save('order',null);save('attempt',null)}
function navigate(p){page=p;render();window.scrollTo(0,0)}
function entrance(){return '<section class="entrance"><div><small>Астана · Школьная ярмарка</small><h1>Большая<br>перемена</h1><p>В спортзале восемь классов открыли свои прилавки.</p>'+btn('enter','Взять корзину и войти →','primary')+'</div></section>'}
const grades=['7 «А»','8 «Б»','9 «А»','7 «Б»','8 «А»','9 «Б»','10 «А»','11 «А»'];
function basket(){return '<aside class="basket"><div class="handle"></div><div class="over">ВАША КОРЗИНА</div><div class="basketart">'+(Object.keys(cart).length?Object.entries(cart).map(([k,q])=>'<span>'+icon(k)+'<i>×'+q+'</i></span>').join(''):'<p>Пока пусто</p>')+'</div>'+lines(cart,true)+'<div class="total">Итого <b>'+fmt(sum())+'</b></div><button class="primary" data-do="checkout" '+(!cnt()?'disabled':'')+'>К кассиру →</button></aside>'}
function lines(items,edit){return Object.entries(items).map(([k,q])=>'<div class="line"><span>'+products[k][1]+' <small>×'+q+'</small><small class="vendor">Прилавок '+grades[departments.indexOf(products[k][3])]+'</small></span><b>'+fmt(products[k][2]*q)+'</b>'+(edit?'<button aria-label="Убрать одну штуку" data-do="minus" data-id="'+k+'">−</button>':'')+'</div>').join('')}
function printed(r){return '<div class="paperwrap"><article class="ticket '+(justPrinted?'feed':'')+'"><b>BAZAR</b><p>Школьная ярмарка</p><hr><strong>Чек № '+r.id+'</strong><p>'+new Date(r.paid).toLocaleString('ru-RU')+'</p>'+lines(r.items,false)+'<hr><div class="total">ИТОГО <b>'+fmt(r.total)+'</b></div><p>'+ (live?'Оплата подтверждена кассиром':'Демонстрационная покупка')+'</p><div class="barcode"></div></article></div>'}
function checkout(){
 if(order?.status==='expired')return '<h1>Бронь истекла</h1><p>Товары вернулись на полки. Соберите новую корзину.</p>'+btn('again','К полкам','primary');
 const paid=order?.status==='paid', value=fmt(order?order.total:sum());
 const key=paid?btn('again','На ярмарку →','registerkey'):order?btn('refresh','Проверить оплату','registerkey'):btn('order',live?'Передать заказ кассиру':'Оплатить в демо','registerkey');
 const bill=lines(order?order.items:cart,false)+'<div class="total">Итого <b>'+value+'</b></div>';
 return '<div class="over">Большая перемена / Спортзал</div><h1>Касса ярмарки</h1><div class="counter"><section class="checkoutstage"><div class="counterphoto" role="img" aria-label="Кассир школьной ярмарки"></div><section class="apparatus" aria-label="Кассовый аппарат"><div class="modelmark"><b>BAZAR</b><i></i><small>POS · 01</small></div><div class="console"><div class="keyboard"><div class="display"><small>'+ (paid?'ОПЛАЧЕНО':order?'ЗАКАЗ № '+order.id:'К ОПЛАТЕ')+'</small><output class="amount">'+value+'</output></div><div class="keysdecor" aria-hidden="true"><i></i><i></i><i></i><i></i><i></i><i></i></div>'+key+'</div><div class="printerbox"><small>ЧЕК</small><div class="mouth"></div><div class="paperfeed">'+(paid?printed(order):'<div class="leadpaper"></div>')+'</div></div></div></section><div class="drawer" aria-hidden="true"><i></i></div></section><section class="bill"><h2>'+(paid?'Покупка оплачена':order?'Заказ № '+order.id:'Ваша покупка')+'</h2>'+bill+(paid?'':order?'<p>Назовите кассиру номер заказа. После подтверждения оплаты здесь появится чек. Бронь действует 15 минут.</p>':btn('back','← Вернуться к лавке'))+'</section></div>'
}
let waiting=[];
function cashier(){return '<div class="over">РАБОЧЕЕ МЕСТО</div><h1>Касса ярмарки</h1>'+(!live?'<p>Рабочее место доступно при запуске сервера.</p>':!sessionStorage.getItem(ns+'key')?'<form id="signin"><label>Код кассира <input required name="key" type="password"></label><button>Войти</button></form>':'<p>Подтвердите оплату после получения денег.</p>'+btn('queue','Обновить очередь')+btn('exit','Выйти')+waiting.map(r=>'<section class="bill"><h2>Заказ № '+r.id+'</h2>'+lines(r.items,false)+'<div class="total">Итого <b>'+fmt(r.total)+'</b></div><button data-do="confirm" data-id="'+r.id+'" class="primary">Оплата получена</button></section>').join('')+(!waiting.length?'<p>Очередь пуста.</p>':''))}
function render(){ $('#count').textContent=cnt();$('.cartbtn').hidden=page==='cashier';$('#app').innerHTML=page==='home'?entrance():page==='shop'?walk():page==='cart'?'<div class="over">ЯРМАРКА КЛАССОВ</div><h1>Корзина</h1>'+btn('back','← К полкам')+basket():page==='cashier'?cashier():checkout();justPrinted=false;}
async function sync(){if(!live)return;if(page==='cashier'&&sessionStorage.getItem(ns+'key')){waiting=await api('queue');render()}else if(order&&order.status==='waiting'){const r=await api('order/'+order.token);if(r.status!==order.status){order=r;save('order',r);justPrinted=true;navigate('checkout')}}else if(page==='shop'){const next=await api('stock');if(JSON.stringify(next)!==JSON.stringify(stock)){stock=next;document.querySelectorAll('#scene [data-do=add]').forEach(b=>{b.disabled=(cart[b.dataset.id]||0)>=stock[b.dataset.id]})}}}
document.addEventListener('click',async e=>{let b=e.target.closest('[data-do]');if(!b||busy)return;let a=b.dataset.do,k=b.dataset.id;busy=true;
try{if(a==='again'){freshCart();lastPicked=null;row=0;look=0;navigate('shop');await sync();return}if(order&&page!=='cashier'&&!['refresh','home'].includes(a)){navigate('checkout');return}
if(a==='home'){navigate(order?'checkout':'home');return}
if(a==='enter'||a==='back'){navigate('shop');await sync();return}
if(['left','right','next','previous','center'].includes(a)){move(a);return}
if(a==='till'){navigate(cnt()?'checkout':'cart');return}
if(a==='add'||a==='minus'){
 const q=(cart[k]||0)+(a==='add'?1:-1);
 if(a==='add'&&q>stock[k])return tell('На полке больше нет');
 const origin=b.getBoundingClientRect();
 if(q>0)cart[k]=q;else delete cart[k];
 save('cart',cart);save('attempt',null);
 if(a==='add'&&page==='shop'){
  lastPicked=k;$('.cargo').innerHTML=handItems();$('.grip').innerHTML=grip();$('#count').textContent=cnt();b.disabled=q>=stock[k];
  showAdded(k,origin);tell(products[k][1]+' · в корзине '+q)
 }else render();
 return
}
if(a==='cart'||a==='checkout')navigate(a);
if(a==='order'&&cnt()){let token=read('attempt',null)||Array.from(crypto.getRandomValues(new Uint8Array(24)),n=>n.toString(16).padStart(2,'0')).join('');save('attempt',token);order=live?await api('order',{token,items:cart}):{id:read('seq',0)+1,status:'paid',items:{...cart},total:sum(),paid:new Date().toISOString()};if(!live){save('seq',order.id);justPrinted=true}save('order',order);navigate('checkout')}
if(a==='refresh'||a==='queue')await sync();
if(a==='confirm'){await api('confirm',{id:Number(k)});await sync()}
if(a==='exit'){sessionStorage.removeItem(ns+'key');waiting=[];render()}
}catch(err){tell(err.message)}finally{busy=false}});
document.addEventListener('submit',async e=>{if(e.target.id!=='signin')return;e.preventDefault();sessionStorage.setItem(ns+'key',e.target.key.value);try{await sync()}catch(err){sessionStorage.removeItem(ns+'key');tell(err.message);render()}});
render();sync().catch(e=>tell(e.message));setInterval(()=>{if(!busy&&!document.hidden)sync().catch(()=>{})},2200);
