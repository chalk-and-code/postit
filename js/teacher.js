/* 선생님 화면: 주소 끝에 #teacher */
let tBoard=null, tList=[], tHid=false;
const h=(tag,props={},...kids)=>{const e=Object.assign(document.createElement(tag),props);e.append(...kids);return e};
const btn=(text,fn,cls='')=>h('button',{textContent:text,className:cls,onclick:fn});
const tSay=t=>{const e=$('tMsg');if(e)e.textContent=t};
const doing=fn=>async()=>{tSay('');try{await fn()}catch(e){console.warn(e);tSay('저장하지 못했어요. 인터넷 연결을 확인하고 다시 해 주세요.')}};

function loginView(){
  const mail=h('input',{id:'tMail',type:'email',autocomplete:'username',required:true}),pw=h('input',{id:'tPw',type:'password',autocomplete:'current-password',required:true}),err=h('p',{className:'err',id:'tMsg'});
  const f=h('form',{id:'login'},h('h1',{textContent:'선생님 로그인'}));
  if(S.demo)f.append(h('p',{textContent:'예시 화면이라 로그인 없이 들어갈 수 있어요.'}));
  else f.append(h('label',{htmlFor:'tMail'},'이메일',mail),h('label',{htmlFor:'tPw'},'비밀번호',pw));
  f.append(err,h('button',{className:'main',textContent:S.demo?'예시로 들어가기':'로그인'}),h('a',{href:'#board',id:'toT',textContent:'하트로 돌아가기'}));
  f.onsubmit=async e=>{e.preventDefault();err.textContent='';try{await S.login(mail.value,pw.value);teacher()}catch(x){err.textContent=x.message=='not_teacher'?'선생님으로 등록되지 않은 계정이에요.':/fetch/i.test(x.message)?'인터넷 연결을 확인해 주세요.':'이메일이나 비밀번호가 맞지 않아요.'}};
  $('admin').replaceChildren(f);
}
async function teacher(){
  if(!await S.me())return loginView();
  const boards=await S.boards();if(!boards.some(b=>b.id==tBoard))tBoard=(boards.find(b=>b.id==board?.id)||boards[0])?.id;
  const b=boards.find(x=>x.id==tBoard);
  const head=h('div',{className:'head'},h('h1',{textContent:'선생님 화면'}),h('div',{className:'row'},btn('하트 보기',()=>{S.use(tBoard);location.hash='board'}),btn('나가기',async()=>{await S.logout();location.hash='board'})));
  const name=h('input',{id:'tNew',maxLength:40,placeholder:'예: 선생님, 감사합니다'});
  const shape=h('select',{id:'tShape'},...Object.entries(SHAPES).map(([k,s])=>h('option',{value:k,textContent:`${s.name} (${s.n}칸)`})));
  const make=h('div',{className:'line'},h('label',{htmlFor:'tNew'},'새 게시판 제목',name),h('label',{htmlFor:'tShape'},'모양',shape),btn('게시판 만들기',doing(async()=>{const t=name.value.trim();if(!t){tSay('제목을 먼저 적어 주세요.');return}tBoard=await S.makeBoard(t,shape.value);await teacher()})));
  const msg=h('p',{id:'tMsg',className:'err'});msg.setAttribute('role','status');
  if(!b){$('admin').replaceChildren(head,msg,make);return}
  const count=await S.counts().catch(()=>null);
  const list=h('div',{id:'tList'},...boards.map(x=>{
    const on=x.id==tBoard,made=x.created_at?new Date(x.created_at).toLocaleString('ko-KR',{month:'long',day:'numeric',hour:'numeric',minute:'2-digit'})+'에 만듦':'';
    const e=h('button',{onclick:()=>{tBoard=x.id;teacher()}},h('b',{textContent:x.title}),h('span',{textContent:[(SHAPES[x.shape]||SHAPES.heart).n+'칸',count&&`편지 ${count[x.id]||0}장`,x.is_published?'공개 중':'공개 전'].filter(Boolean).join(', ')}),h('small',{textContent:made}));
    e.setAttribute('aria-pressed',on);return e}));
  const title=h('input',{id:'tTitle',maxLength:40,value:b.title});
  const pub=btn(b.is_published?'공개 멈추기':'공개하기',doing(async()=>{
    if(!b.is_published&&!await ask('공개하면 링크를 아는 사람은 누구나 편지를 읽을 수 있어요. 공개할까요?','공개하기'))return;
    await S.setBoard(b.id,{is_published:!b.is_published});await teacher()}),b.is_published?'':'main');pub.id='tPub';
  const link=S.link(b.id),qr=h('img',{id:'qr',alt:'게시판으로 들어가는 QR 코드'});
  const copy=btn('링크 복사',async()=>{try{await navigator.clipboard.writeText(link);copy.textContent='복사했어요'}catch{tSay('아래 링크를 길게 눌러 복사해 주세요.')}});
  const wipe=btn('읽은 표시 지우기',doing(async()=>{if(await ask('이 기기의 읽은 표시를 모두 지울까요? 편지는 지워지지 않아요.','지우기')){clearRead(b.id);tSay('읽은 표시를 지웠어요. 처음부터 다시 열 수 있어요.')}}));wipe.id='tWipe';
  const kill=btn('게시판 지우기',doing(async()=>{await killBoard(b)}));kill.id='tDel';
  const state=h('p',{className:'state',id:'tState'});
  const panel=h('section',{className:'panel'},
    h('div',{},h('div',{className:'line'},h('label',{htmlFor:'tTitle'},'제목',title),btn('제목 저장',doing(async()=>{const t=title.value.trim();if(t){await S.setBoard(b.id,{title:t});await teacher()}}))),state,h('div',{className:'line'},pub,copy,wipe),msg,kill),
    h('div',{},qr,h('p',{className:'link',textContent:S.demo?'예시 QR 코드예요. 배포하면 실제 주소로 바뀌어요.':link})));
  const cards=h('section',{id:'cards'}),flt=btn('',()=>{tHid=!tHid;cardsView(b)});flt.id='tFlt';
  $('admin').replaceChildren(head,h('h2',{textContent:`내 게시판 ${boards.length}개`}),list,make,h('h2',{textContent:`고른 게시판: ${b.title}`}),panel,h('div',{className:'head'},h('h2',{textContent:'모인 편지'}),flt),cards);
  loadScript.qr??=loadScript('vendor/qrcode.js');loadScript.qr.then(()=>{const q=qrcode(0,'M');q.addData(link);q.make();qr.src=q.createDataURL(8,16)}).catch(()=>{});
  tList=await S.all(b.id);await cardsView(b);
}
/* 게시판 지우기: 편지가 있으면 편지 수를 직접 적어야 지워짐 */
async function killBoard(b){
  let n=await S.countOf(b.id),going=false;
  const fill=()=>{$('dText').textContent=`"${b.title}" 게시판을 지울까요?`;$('dInfo').textContent=`${(SHAPES[b.shape]||SHAPES.heart).n}칸, ${b.is_published?'공개 중':'공개 전'}. `+(n?`편지 ${n}장과 사진, 영상이 모두 지워지고 되돌릴 수 없어요.`:'모인 편지가 없는 게시판이에요. 지우면 되돌릴 수 없어요.');
    $('dAsk').hidden=!n;$('dHow').textContent=`지우려면 편지 수 ${n}을(를) 적어 주세요.`;$('dNum').value='';$('dYes').disabled=!!n};
  fill();$('dMsg').textContent='';$('dNum').oninput=()=>{$('dYes').disabled=$('dNum').value.trim()!=String(n)};
  $('dNo').onclick=()=>{if(!going)$('del').close()};$('del').oncancel=e=>{if(going)e.preventDefault()};
  $('dYes').onclick=async()=>{
    if(going)return;going=true;$('dYes').disabled=true;$('dMsg').textContent='';
    try{
      const now=await S.countOf(b.id);
      if(now!=n){n=now;fill();$('dMsg').textContent='그 사이에 편지 수가 바뀌었어요. 다시 확인해 주세요.';going=false;return}
      const clean=await S.delBoard(b.id);clearRead(b.id);$('del').close();tBoard=null;await teacher();
      tSay(clean?`"${b.title}" 게시판을 지웠어요.`:`"${b.title}" 게시판은 지웠지만 사진이나 영상 파일 일부가 저장소에 남았어요.`);
    }catch(e){console.warn(e);$('dMsg').textContent='지우지 못했어요. 인터넷 연결을 확인하고 다시 해 주세요.';$('dYes').disabled=false}
    going=false};
  $('del').showModal();
}
async function cardsView(b){
  const hid=tList.filter(p=>p.is_hidden).length;
  $('tState').textContent=`${b.is_published?'지금 공개 중이에요.':'아직 공개 전이에요.'} 편지 ${tList.length}/${(SHAPES[b.shape]||SHAPES.heart).n}장${hid?`, 숨긴 편지 ${hid}장`:''}`;
  if(!hid)tHid=false;$('tFlt').hidden=!hid;$('tFlt').textContent=tHid?'모두 보기':`숨긴 편지만 보기 (${hid})`;
  const show=tList.filter(p=>!tHid||p.is_hidden);
  if(!show.length){$('cards').replaceChildren(h('p',{textContent:'아직 모인 편지가 없어요.'}));return}
  const again=async()=>{tList=await S.all(b.id);await cardsView(b)};
  $('cards').replaceChildren(...show.map(p=>{
    const pad=h('div'),a=h('article',{className:p.is_hidden?'hid':''},pad,h('p',{textContent:`${p.slot}번 칸${p.is_hidden?', 숨김':''}`}),h('div',{className:'tools'},
      btn(p.is_hidden?'보이기':'숨기기',doing(async()=>{await S.setPost(p.id,{is_hidden:!p.is_hidden});await again()})),
      btn('고치기',()=>{$('fMsg').value=p.message;$('fMsg').parentNode.hidden=p.type!='text';$('fWho').value=p.sender;$('fix').showModal();
        $('fYes').onclick=doing(async()=>{const m=$('fMsg').value.trim();if(p.type=='text'&&!m)return;$('fix').close();await S.setPost(p.id,{message:p.type=='text'?m:'',sender:$('fWho').value.trim()});await again()})}),
      btn('지우기',doing(async()=>{if(await ask('이 편지를 지우면 되돌릴 수 없어요. 지울까요?','지우기')){await S.del(p);await again()}}))));
    a.pad=pad;a.post=p;return a}));
  for(const a of $('cards').children){const p=a.post;sheet(a.pad,{...p,image:''});if(p.type!='text')S.photo(p).then(u=>a.querySelector('img,video').src=u+(p.type=='video'?'#t=0.1':'')).catch(()=>{})}
}
$('fNo').onclick=()=>$('fix').close();

async function route(){
  const t=location.hash=='#teacher';$('home').hidden=$('sky').hidden=t;$('admin').hidden=!t;
  document.querySelectorAll('dialog[open]').forEach(x=>x.close());
  if(t)try{await teacher()}catch(e){console.warn(e);$('admin').textContent='불러오지 못했어요. 인터넷 연결을 확인하고 새로고침해 주세요.'}
  else await refresh();
}
addEventListener('hashchange',route);
S.ready().then(route,()=>say('인터넷 연결을 확인하고 새로고침해 주세요.'));
