/* 학생과 손님 화면: 하트판, 쓰기, 읽기 */
let board=null, posts=[], published=false, busy=false, read=new Set(), bag=[], last=false;
const readKey=(id=board.id)=>'heart-board-read-'+id+(S.demo&&window.name?'-'+window.name:'');
const saveRead=()=>{try{localStorage.setItem(readKey(),JSON.stringify([...read]))}catch{}};
/* 이 기기에 남은 읽은 표시만 지움. 편지는 그대로 */
const clearRead=id=>{localStorage.removeItem(readKey(id));if(board?.id==id){read=new Set;bag=[];last=false}};
const unread=()=>posts.filter(p=>!read.has(p.id));
const pickOne=a=>a[Math.floor(Math.random()*a.length)];

/* 하트판: 게시판 모양대로 칸을 놓음 */
let cells={};
function layout(){
  SH=SHAPES[board.shape]||SHAPES.heart;const H=$('heart');cells={};
  H.style.setProperty('--w',SH.w);H.style.setProperty('--ar',SH.ar);H.setAttribute('aria-label',`하트 게시판 ${SH.n}칸`);
  H.replaceChildren(...SH.at.map(({x,y},i)=>{
    const slot=i+1,b=document.createElement('button');b.className='cell';b.style.gridArea=`${y+1}/${x+1}`;
    b.style.setProperty('--c',paperOf(slot));b.style.setProperty('--r',((slot*37%7)-3)+'deg');
    b.onclick=()=>tapCell(slot);return cells[slot]=b;
  }));
}
function draw(){
  if(!board)return;
  const by=Object.fromEntries(posts.map(p=>[p.slot,p])),left=unread().length;
  for(const s in cells){const p=by[s],c=cells[s],r=p&&published&&read.has(p.id);
    c.classList.toggle('full',!!p);c.classList.toggle('open',!!p&&published);c.classList.toggle('read',!!r);
    c.tabIndex=p&&published?0:-1;
    c.setAttribute('aria-label',`${s}번 칸, `+(!p?'비어 있음':!published?'편지 있음':r?'읽은 편지':'안 읽은 편지'))}
  $('heart').classList.toggle('whole',posts.length>=SH.n);
  $('title').textContent=board.title;document.title=board.title;
  $('count').innerHTML=published?`읽은 편지 <b>${posts.length-left}</b> / ${posts.length}`:`모인 편지 <b>${posts.length}</b> / ${SH.n}`;
  $('bOpen').textContent=published&&posts.length&&!left?'다시 읽기':'새 편지 열기';
  $('bOpen').disabled=!published||!posts.length;$('bWrite').disabled=posts.length>=SH.n;
}
const say=t=>$('note').textContent=t;
const usual=()=>say(posts.length>=SH.n?'하트가 가득 찼어요. 편지를 더 붙일 수 없어요.':!published?'선생님이 공개하면 편지를 열 수 있어요.':'');
async function refresh(quiet){
  try{
    const b=await S.board();if(!b){$('count').textContent='';say('게시판을 찾을 수 없어요. 링크를 다시 확인해 주세요.');return}
    const list=b.is_published?await S.posts():(await S.slots()).map(slot=>({slot}));
    if(quiet&&(busy||$('read').open))return;
    const fresh=!board||board.id!=b.id,was=published,before=posts.length;board=b;published=b.is_published;posts=list;
    if(fresh){layout();read=new Set;try{read=new Set(JSON.parse(localStorage.getItem(readKey()))||[])}catch{}}
    draw();if(fresh||!quiet||was!=published)usual();
    /* 마지막 칸이 채워지는 순간. 이 기기에서 붙였든 다른 기기에서 붙였든 한 번만 */
    if(!fresh&&before<SH.n&&posts.length>=SH.n&&!$('home').hidden){usual();FX.confetti(document.body)}
  }catch(e){console.warn(e);if(!quiet||!board)say('인터넷 연결을 확인해 주세요. 잠시 뒤 다시 불러올게요.')}
}
MOBILE.addEventListener('change',draw);

/* 쓰기 */
const DK='heart-board-draft',blank=()=>({type:'text',message:'',sender:'',background:'grad',image:'',rid:uuid()});
let d=blank();
const keep=()=>{try{sessionStorage.setItem(DK,JSON.stringify({...d,image:'',blob:null}))}catch{}};
const grow=()=>{const t=$('msg');if(!t.offsetParent)return;t.style.height='auto';fit($('padText'),t);t.style.height=t.scrollHeight+'px'};
$('bgs').innerHTML=KEYS.map(k=>`<button id="bg-${k}" data-k="${k}" style='background-image:${BG[k][1]}'><span>${BG[k][0]}</span></button>`).join('');
function paint(){
  const img=d.type!='text',vid=d.type=='video',pad=$('pad');
  if(img){pad.className='sheet pic'+(d.image?' has':'');pad.style.backgroundImage='none'}else dress(pad,d.background);
  $('padText').hidden=$('left').hidden=img;$('bgs').hidden=img&&!MOBILE.matches;$('pick').hidden=!img;$('padImg').hidden=!img||vid||!d.image;$('padVid').hidden=!vid;
  if(vid){if($('padVid').src!=d.image)$('padVid').src=d.image}else{$('padVid').removeAttribute('src');if(d.image)$('padImg').src=d.image}
  $('pick').textContent=d.image?'다른 파일':'사진이나 영상 고르기';
  $('tText').setAttribute('aria-pressed',!img);$('tImg').setAttribute('aria-pressed',img);
  KEYS.forEach(k=>$('bg-'+k).setAttribute('aria-pressed',k==d.background&&!img));
  $('padFrom').textContent=img&&d.image?'':d.sender;$('left').textContent=`${d.message.length} / 200자`;
  if(!img)grow();keep();
}
/* 휴대폰은 s1(편지지 고르기) 다음에 s2(쓰기). 태블릿은 두 단계를 한 화면에 함께 보여 줌 */
const stage=n=>{$('edit').className='s'+n;$('wClose').textContent=n==2&&MOBILE.matches?'뒤로':'닫기';$('write').scrollTop=0;paint()};
const step=s=>{$('edit').hidden=s!='edit';$('look').hidden=s!='look';$('write').scrollTop=0;$('lookHint').textContent=''};
$('bWrite').onclick=()=>{
  try{const o=JSON.parse(sessionStorage.getItem(DK));if(o?.message&&!d.message)d={...blank(),...o,type:'text'}}catch{}
  $('msg').value=d.message;$('sender').value=d.sender;$('hint').textContent='';step('edit');$('write').showModal();stage(d.message?2:1);
};
$('bgs').onclick=e=>{const k=e.target.closest('button')?.dataset.k;if(!k)return;d.background=k;d.type='text';if(MOBILE.matches){stage(2);$('msg').focus()}else paint()};
/* media: 사진이나 영상. 이미 고른 파일이 있으면 그 종류로 돌아감 */
const kind=t=>{d.type=t=='text'?t:d.blob?'video':'image';if(!videoJob)$('hint').textContent='';paint()};
$('tText').onclick=()=>kind('text');$('tImg').onclick=()=>kind('media');
$('mImg').onclick=()=>{kind('media');stage(2);if(!d.image)$('file').click()};
$('msg').oninput=e=>{d.message=e.target.value;$('hint').textContent='';paint()};
$('sender').oninput=e=>{d.sender=e.target.value;paint()};
$('padText').onclick=()=>$('msg').focus();
$('pick').onclick=()=>$('file').click();
$('file').onchange=async e=>{
  const f=e.target.files[0];e.target.value='';if(!f)return;stopVideo();
  if(/^video\//.test(f.type)||/\.(mp4|mov|m4v|webm|mkv)$/i.test(f.name))return takeVideo(f);
  $('hint').textContent='사진을 준비하고 있어요.';
  try{
    if(f.size>20e6)throw 0;
    const url=URL.createObjectURL(f),i=new Image;i.src=url;await i.decode();
    const k=Math.min(1,1280/Math.max(i.naturalWidth,i.naturalHeight)),c=document.createElement('canvas');
    c.width=Math.round(i.naturalWidth*k);c.height=Math.round(i.naturalHeight*k);
    const g=c.getContext('2d');g.fillStyle='#fff';g.fillRect(0,0,c.width,c.height);g.drawImage(i,0,0,c.width,c.height);URL.revokeObjectURL(url);
    dropBlob();d.type='image';d.image=c.toDataURL('image/jpeg',.82);d.rid=uuid();$('hint').textContent='';paint();
  }catch{$('hint').textContent='이 사진은 열 수 없어요. 20MB보다 작은 JPG나 PNG 사진을 골라 주세요.'}
};
const dropBlob=()=>{if(d.blob&&!S.demo)URL.revokeObjectURL(d.image);d.blob=null};
async function takeVideo(f){
  const mine=d;$('hint').textContent='영상을 준비하고 있어요. 0%';$('wDone').disabled=true;
  try{
    const r=await shrinkVideo(f,p=>$('hint').textContent=`영상을 준비하고 있어요. ${Math.round(p*100)}%`);
    if(d!=mine)return;
    dropBlob();d.type='video';d.blob=r.blob;d.image=URL.createObjectURL(r.blob);d.rid=uuid();paint();
    $('hint').textContent=[r.cut&&'영상은 30초까지 올릴 수 있어서 앞부분 30초만 담았어요.',r.mute&&'이 영상은 소리 없이 올라가요.'].filter(Boolean).join(' ');
  }catch(e){
    if(d!=mine||videoJob||e.message=='canceled')return;console.warn(e);
    $('hint').textContent=e.message=='too_big'?'영상 용량이 너무 커요. 더 짧은 영상을 골라 주세요.':e.message=='unsupported'?'이 기기에서는 영상을 줄일 수 없어요. 다른 휴대폰이나 태블릿에서 올려 주세요.':'이 영상은 열 수 없어요. 다른 영상을 골라 주세요.';
  }finally{if(!videoJob)$('wDone').disabled=false}
}
const ready=()=>({...d,message:d.type=='text'?d.message.trim():'',sender:d.sender.trim()});
$('wDone').onclick=()=>{
  if(d.type=='text'&&!d.message.trim()){$('hint').textContent='편지를 먼저 써 주세요.';$('msg').focus();return}
  if(d.type!='text'&&!d.image){$('hint').textContent='사진이나 영상을 먼저 골라 주세요.';return}
  $('padVid').pause();
  document.activeElement?.blur();step('look');sheet($('lookPad'),ready());
};
$('lBack').onclick=()=>{step('edit');stage(2)};
const shut=()=>{stopVideo();$('wDone').disabled=false;$('padVid').pause();$('lookPad').querySelector('video')?.pause();dropBlob();d=blank();try{sessionStorage.removeItem(DK)}catch{}$('write').close()};
const tryShut=async()=>{if(busy)return;if(!(d.message.trim()||d.image||videoJob)||await ask('지금 나가면 쓰던 편지가 사라져요.','나가기','계속 쓰기'))shut()};
$('wClose').onclick=()=>MOBILE.matches&&$('edit').className=='s2'?stage(1):tryShut();
$('write').oncancel=e=>{if(e.target==$('write')){e.preventDefault();tryShut()}};
$('lPost').onclick=async()=>{
  if(busy||!await ask('게시하면 직접 고칠 수 없어요. 게시할까요?','게시할게요')||busy)return;
  busy=true;const b=$('lPost'),p=ready();b.disabled=$('lBack').disabled=true;b.textContent='게시하는 중';$('lookHint').textContent='';
  let slot;
  try{slot=await S.create(p)}
  catch(e){console.warn(e);$('lookHint').textContent=/board_full/.test(e.message)?'그 사이에 하트가 가득 찼어요. 선생님께 알려 주세요.':'게시하지 못했어요. 인터넷 연결을 확인하고 다시 눌러 주세요. 쓴 편지는 그대로 있어요.'}
  b.disabled=$('lBack').disabled=false;b.textContent='게시하기';
  if(!slot){busy=false;return}
  const from=$('lookPad').firstChild.getBoundingClientRect();shut();
  const c=cells[slot];c.scrollIntoView({block:'nearest'});const to=c.getBoundingClientRect();
  if(!calm){const f=document.createElement('div');f.className='fly';f.style.cssText=`left:${to.left}px;top:${to.top}px;width:${to.width}px;height:${to.height}px;background:${paperOf(slot)}`;document.body.append(f);
    await f.animate([{transform:`translate(${from.left+from.width/2-to.left-to.width/2}px,${from.top+from.height/2-to.top-to.height/2}px) scale(${from.width/to.width}) rotate(-8deg)`},{transform:'rotate(4deg)'}],{duration:900,easing:'cubic-bezier(.5,0,.2,1)'}).finished;f.remove()}
  busy=false;await refresh();c.classList.add('land');setTimeout(()=>c.classList.remove('land'),400);if(posts.length<SH.n)FX.pop(c.getBoundingClientRect());
  if(posts.length<SH.n)say(`${slot}번 칸에 편지를 붙였어요.`);
};

/* 읽기 */
async function show(p){
  busy=true;const c=cells[p.slot];c.scrollIntoView({block:'nearest'});c.classList.add('blink');
  const pic=p.type!='text'?S.photo(p).catch(()=>''):null;
  await wait(850);const image=pic&&await pic;c.classList.remove('blink');
  if(pic&&!image){busy=false;say('사진이나 영상을 불러오지 못했어요. 잠시 뒤 다시 열어 주세요.');return}
  const a=c.getBoundingClientRect();$('back').style.background=paperOf(p.slot);
  $('read').showModal();sheet($('front'),{...p,image});
  const wasNew=!read.has(p.id);read.add(p.id);saveRead();draw();say('');
  last=wasNew&&!unread().length;$('rNext').textContent=last?'다 읽었어요!':'다음 편지';
  const b=$('flip').getBoundingClientRect();
  if(wasNew)setTimeout(()=>FX.around($('read'),b),calm?0:620);
  if(!calm)await $('flip').animate([{transform:`translate(${a.left+a.width/2-b.left-b.width/2}px,${a.top+a.height/2-b.top-b.height/2}px) scale(${a.width/b.width}) rotateY(-180deg)`},{transform:'none'}],{duration:850,easing:'cubic-bezier(.3,.1,.2,1)'}).finished;
  $('front').querySelector('video')?.play().catch(()=>{});
  $('rNext').focus({preventScroll:true});busy=false;
}
function openRandom(){
  if(busy||!published)return;
  let p=pickOne(unread());
  if(!p){bag=bag.filter(id=>posts.some(x=>x.id==id));if(!bag.length)bag=posts.map(x=>x.id);const id=pickOne(bag);bag=bag.filter(x=>x!=id);p=posts.find(x=>x.id==id)}
  if(p)show(p);
}
function tapCell(slot){
  const p=posts.find(x=>x.slot==slot);if(busy||!p||!published)return;
  show(p);
}
function closeRead(next){if(busy)return;const v=$('front').querySelector('video');if(v){v.pause();v.removeAttribute('src');v.load()}$('read').close();if(last){last=false;party()}else if(next)openRandom()}
$('bOpen').onclick=openRandom;$('rNext').onclick=()=>closeRead(true);$('rBack').onclick=()=>closeRead(false);
$('read').oncancel=e=>{e.preventDefault();closeRead(false)};
function party(){
  $('pText').textContent=`편지 ${posts.length}장을 모두 읽었어요!`;$('party').showModal();FX.confetti($('party'));
  if(!calm)$('pArt').animate([{transform:'scale(.3) rotate(-12deg)',opacity:0},{transform:'scale(1.08) rotate(3deg)',opacity:1,offset:.7},{transform:'none'}],{duration:900,easing:'ease-out'});
}
$('pBack').onclick=()=>$('party').close();

/* 키보드가 올라오면 보이는 영역에 창을 맞춤 */
{const vv=window.visualViewport;if(vv){const f=()=>{const r=document.documentElement.style;r.setProperty('--vh',vv.height+'px');r.setProperty('--vt',vv.offsetTop+'px')};vv.addEventListener('resize',f);vv.addEventListener('scroll',f);f()}}
addEventListener('resize',()=>{if($('write').open){if($('edit').hidden)refit($('lookPad'));else paint()}if($('read').open)refit($('front'))});

/* 새 편지와 공개 여부를 20초마다 확인 */
setInterval(()=>{if(!document.hidden&&!$('home').hidden&&!busy&&!document.querySelector('dialog[open]'))refresh(true)},20000);
addEventListener('storage',e=>{if(S.demo&&e.key==S.KEY&&!busy)refresh(true)});
