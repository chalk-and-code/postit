/* 태블릿과 휴대폰 화면이 함께 쓰는 기준 데이터와 편지지 그리기 */
const $=id=>document.getElementById(id), calm=matchMedia('(prefers-reduced-motion:reduce)').matches;
const wait=ms=>new Promise(r=>setTimeout(r,calm?0:ms));
const MOBILE=matchMedia('(max-width:699px),(max-height:499px)');
const loadScript=src=>new Promise((ok,no)=>{const e=document.createElement('script');e.src=src;e.onload=ok;e.onerror=no;document.head.append(e)});

/* 게시판 모양: '#'이 포스트잇 자리. 칸 수는 supabase/003_shape.sql의 create_post와 같아야 함 */
const grid=(name,map)=>{const at=[];map.forEach((row,y)=>[...row].forEach((c,x)=>c=='#'&&at.push({x,y})));return{name,at,n:at.length,w:map[0].length,ar:map[0].length/map.length}};
const SHAPES={
  heart:grid('큰 하트',['..###....###..','.#####..#####.','##############','##############','##############','##############','.############.','..##########..','...########...','....######....','.....####.....','......##......']),
  small:grid('작은 하트',['.###..###.','##########','##########','##########','.########.','..######..','...####...','....##....'])
};
let SH=SHAPES.heart;
const PAPER=['#ffe27a','#ff9fb0','#9fdcf0','#c5b3f2','#ffc08a','#a9e3c4'];

/* 편지지. 그림은 힉스필드로 미리 만들어 img 폴더에 둠. 단색은 CSS */
const BG=Object.fromEntries([['grad','졸업'],['flower','꽃'],['sky','하늘'],['note','노트'],['star','별밤'],['plain','단색']].map(([k,n])=>[k,[n,k=='plain'?'none':`url("img/${k}.webp")`]]));
const KEYS=Object.keys(BG);
const paperOf=slot=>{const {x,y}=SH.at[slot-1];return PAPER[(x*2+y*3+(x*y)%5)%6]};

function dress(el,bg){el.className='sheet b-'+bg;el.style.backgroundImage=BG[bg][1]}
function fit(box,t){let s=box.clientWidth*.115;const min=14;t.style.fontSize=s+'px';while(s>min&&(t.scrollHeight>box.clientHeight+1||t.scrollWidth>box.clientWidth+1)){s-=1;t.style.fontSize=s+'px'}}
/* p: {type,message,sender,background,image}. image는 사진이나 영상의 주소 */
function sheet(host,p){
  const el=document.createElement('div');
  if(p.type=='image'){el.className='sheet pic';const i=new Image;if(p.image)i.src=p.image;i.alt='편지와 함께 보낸 사진';el.append(i)}
  else if(p.type=='video'){el.className='sheet pic';const v=document.createElement('video');v.controls=v.playsInline=true;v.preload='metadata';v.setAttribute('aria-label','편지와 함께 보낸 영상');if(p.image)v.src=p.image+'#t=0.1';el.append(v)}
  else{dress(el,BG[p.background]?p.background:'plain');const b=document.createElement('div'),m=document.createElement('div');b.className='in';m.className='msg';m.textContent=p.message;b.append(m);el.append(b)}
  const f=document.createElement('div');f.className='from';f.textContent=p.sender||'';el.append(f);
  host.replaceChildren(el);refit(host);return el;
}
const refit=host=>host.querySelectorAll('.msg').forEach(m=>fit(m.parentNode,m));

/* 확인 창: 예를 누르면 true */
function ask(text,yes,no='아니요'){
  $('askText').textContent=text;$('aYes').textContent=yes;$('aNo').textContent=no;const d=$('ask');d.returnValue='';d.showModal();
  return new Promise(r=>{$('aYes').onclick=()=>d.close('yes');$('aNo').onclick=()=>d.close('');d.oncancel=()=>{d.returnValue=''};d.onclose=()=>r(d.returnValue=='yes')});
}
