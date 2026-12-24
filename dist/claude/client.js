(function(){
var C=window.CFG,$=function(i){return document.getElementById(i)},grid=$('grid');
function el(t,c,x){var e=document.createElement(t);if(c)e.className=c;if(x)e.textContent=x;return e}
if(grid){
 var all=C.seed.slice(),q=$('q'),st=$('store');
 var draw=function(){
  var s=q.value.toLowerCase(),store=st.value;grid.textContent='';
  var list=all.filter(function(g){return(!store||g.store===store)&&(g.title+' '+g.maker+' '+g.description).toLowerCase().indexOf(s)>-1});
  list.forEach(function(g){
   if(!/^https:\/\//.test(g.url))return;
   var c=el('article','card');c.appendChild(el('div','badge',(g.title||'?').charAt(0).toUpperCase()));
   c.appendChild(el('h3','',g.title));c.appendChild(el('p','','by '+g.maker));c.appendChild(el('p','',g.description));
   var t=el('div');t.appendChild(el('span','tag',g.store));(g.tools||[]).forEach(function(n){t.appendChild(el('span','tag',n==='Other'?'Other AI':n))});c.appendChild(t);
   var a=el('a','btn','Play or get it');a.href=g.url;a.target='_blank';a.rel='noopener nofollow ugc';c.appendChild(a);grid.appendChild(c);
  });
  $('empty').hidden=list.length>0;
 };
 q.oninput=st.onchange=draw;draw();
 fetch(C.api+'/api/games'+(C.tool?'?tool='+C.tool:'')).then(function(r){return r.ok?r.json():{games:[]}}).then(function(d){
  var seen={};all.forEach(function(g){seen[g.url]=1});(d.games||[]).forEach(function(g){if(!seen[g.url])all.push(g)});draw();
 }).catch(function(){});
}
['submit','report'].forEach(function(id){
 var f=$(id);if(!f)return;
 f.onsubmit=function(e){
  e.preventDefault();var d=new FormData(f),body={};d.forEach(function(v,k){if(k!=='tools')body[k]=v});body.tools=d.getAll('tools');
  var m=$('msg'),b=f.querySelector('button');
  if(id==='submit'&&!body.tools.length){m.textContent='Pick at least one AI tool.';return}
  b.disabled=true;m.textContent='Sending...';
  fetch(C.api+'/api/'+id,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(body)})
  .then(function(r){return r.json().then(function(j){if(!r.ok)throw new Error(j.error||'Something went wrong.');return j})})
  .then(function(){f.reset();m.textContent=id==='submit'?'Thank you. Your game is waiting for review and will appear once approved.':'Thank you. We will check it.'})
  .catch(function(x){m.textContent=x.message==='Failed to fetch'?'Could not reach the server. Try again later.':x.message})
  .then(function(){b.disabled=false});
 };
});
})();
