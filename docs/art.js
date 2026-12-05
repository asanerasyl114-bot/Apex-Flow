const imagePath=k=>'assets/'+k+'.webp';
const sceneImage=i=>'url("'+imagePath(i)+'")';
function icon(k){
 const idx=goods.findIndex(g=>g[0]===k);
 return '<span class="thumbnail" style="background-image:'+sceneImage('product'+idx).replaceAll('"',"'")+'"></span>' 
}
