let row=0,look=0,lastPicked=null;
const turnName=()=>look===0?'Главный проход':departments[row*2+(look>0?1:0)];
const photoKey=()=>look===0?'gym':row*2+(look>0?1:0);
const paintPhoto=k=>'background-image:'+sceneImage(k).replaceAll('"',"'");
const photoNode=(k,cls)=>'<span class="'+cls+'" style="'+paintPhoto(k)+'"></span>';
function handItems(){
 const keys=Object.keys(cart);
 if(lastPicked&&keys.includes(lastPicked)){keys.splice(keys.indexOf(lastPicked),1);keys.push(lastPicked)}
 return keys.map(k=>'<span class="helditem" data-sku="'+k+'" title="'+products[k][1]+' ×'+cart[k]+'">'+icon(k)+'<b>×'+cart[k]+'</b></span>').join('')
}
function grip(){return '<button data-do="cart">Моя корзина <b>'+cnt()+'</b></button><button data-do="till" '+(!cnt()?'disabled':'')+'>К кассе · '+fmt(sum())+' →</button>'}
function carrier(){
 return '<div class="carrier"><div class="loop"></div><div class="basketback"></div><div class="cargo">'+handItems()+'</div><div class="mesh"></div><div class="rim"></div><div class="grip">'+grip()+'</div></div>'
}
function direction(a,txt,arrow){return '<button class="direction" data-do="'+a+'" '+((a==='left'&&look===-1)||(a==='right'&&look===1)?'aria-pressed="true"':'')+'><b>'+arrow+'</b><span>'+txt+'</span></button>'}
function viewpoint(){
 const i=row*2+(look>0?1:0);
 return '<div class="lens" style="'+paintPhoto(photoKey())+(look?'':';scale:'+(1+row*.12))+'"></div><div class="stationtitle"><small>Спортзал &nbsp; / &nbsp; Ряд '+(row+1)+' из 4'+(look?' &nbsp; / &nbsp; '+grades[i]:'')+'</small><h1>'+turnName()+'</h1></div><div class="choice">'+(look?goods.slice(i*3,i*3+3).map(g=>'<button data-do="add" data-id="'+g[0]+'" '+((cart[g[0]]||0)>=stock[g[0]]?'disabled':'')+'>'+icon(g[0])+'<strong>'+g[1]+'</strong><span>'+fmt(g[2])+' <b>+</b></span></button>').join(''):'<div class="guide">Повернитесь к одному из прилавков</div>')+'</div>'
}
function controls(){
 return '<div class="turns">'+direction('left',departments[row*2],'←')+direction('right',departments[row*2+1],'→')+'</div><div class="aislebar"><button data-do="previous" '+(!row?'disabled':'')+' aria-label="Предыдущий ряд">‹</button><button data-do="center">Ряд '+(row+1)+' / 4</button><button data-do="next" '+(row===3?'disabled':'')+' aria-label="Следующий ряд">›</button></div>'
}
function walk(){return '<section class="pov"><div id="scene">'+viewpoint()+'</div><div id="controls">'+controls()+'</div>'+carrier()+'</section>'}
function move(a){
 const prevLook=look,prevRow=row;
 if(a==='left')look=-1;
 if(a==='right')look=1;
 if(a==='center')look=0;
 if(a==='next')row=Math.min(3,row+1);
 if(a==='previous')row=Math.max(0,row-1);
 if(prevLook===look&&prevRow===row)return;
 const scene=$('#scene'),old=scene.querySelector('.lens').cloneNode(false);
 scene.innerHTML=viewpoint();$('#controls').innerHTML=controls();
 if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;
 scene.prepend(old);
 const lateral=Math.sign(look-prevLook),step=Math.sign(row-prevRow);
 old.animate([{opacity:1,transform:'none'},{opacity:0,transform:'translateX('+(-15*lateral)+'%) scale('+(1+step*.07)+')'}],{duration:330,fill:'forwards'}).finished.then(()=>old.remove()).catch(()=>old.remove());
 scene.querySelectorAll('.lens')[1].animate([{opacity:.05,transform:'translateX('+(14*lateral)+'%) scale('+(1-step*.07)+')'},{opacity:1,transform:'none'}],{duration:330,easing:'ease-out'});
 $('.carrier').animate([{transform:'translateX(-50%) rotate(0)'},{transform:'translateX(calc(-50% + '+(lateral*13)+'px)) translateY(5px) rotate('+(lateral*2)+'deg)'},{transform:'translateX(-50%) rotate(0)'}],{duration:390})
}
function showAdded(k,origin){
 const item=document.querySelector('.helditem[data-sku="'+k+'"]'),cargo=$('.cargo');
 if(!item||!cargo)return;
 cargo.scrollLeft=cargo.scrollWidth;
 if(matchMedia('(prefers-reduced-motion:reduce)').matches)return;
 const dest=item.getBoundingClientRect(),sprite=document.createElement('div');
 sprite.className='flying';sprite.innerHTML=icon(k);document.body.append(sprite);
 const x=origin.left+origin.width/2-35,y=origin.top+origin.height/2-35;
 const dx=dest.left+dest.width/2-35,dy=dest.top+dest.height/2-35;
 const anim=sprite.animate([{transform:'translate('+x+'px,'+y+'px) scale(1)'},{transform:'translate('+((x+dx)/2)+'px,'+(Math.min(y,dy)-52)+'px) rotate(-10deg) scale(1.15)',offset:.4},{transform:'translate('+dx+'px,'+dy+'px) scale(.75)'}],{duration:510,easing:'ease-in-out'});
 anim.finished.then(()=>sprite.remove()).catch(()=>sprite.remove());
 item.animate([{opacity:.12},{opacity:.12,offset:.8},{opacity:1}],{duration:530})
}
const navKeys={ArrowLeft:'left',ArrowRight:'right',ArrowUp:'next',ArrowDown:'previous',KeyA:'left',KeyD:'right',KeyW:'next',KeyS:'previous'};
document.addEventListener('keydown',e=>{if(page==='shop'&&navKeys[e.code]&&!busy){e.preventDefault();move(navKeys[e.code])}});
let touchStart=null;
document.addEventListener('touchstart',e=>{if(page==='shop'&&e.target.closest('#scene')&&!e.target.closest('button'))touchStart=[e.touches[0].clientX,e.touches[0].clientY]},{passive:true});
document.addEventListener('touchend',e=>{if(!touchStart)return;const t=e.changedTouches[0],x=t.clientX-touchStart[0],y=t.clientY-touchStart[1];touchStart=null;if(page!=='shop'||busy||Math.max(Math.abs(x),Math.abs(y))<40)return;move(Math.abs(x)>Math.abs(y)?(x<0?'right':'left'):(y<0?'next':'previous'))},{passive:true});
document.addEventListener('touchcancel',()=>touchStart=null);
