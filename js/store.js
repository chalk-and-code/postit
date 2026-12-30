/* 데이터 저장. 화면 코드는 S의 함수만 부르고, 실제 저장소인지 예시인지는 여기서 정함 */
const uuid=()=>crypto.randomUUID?crypto.randomUUID():'10000000-1000-4000-8000-100000000000'.replace(/[018]/g,c=>(+c^crypto.getRandomValues(new Uint8Array(1))[0]&15>>+c/4).toString(16));
const param=new URLSearchParams(location.search).get('b');

function realStore(){
  let db,board=param;const COLS='id,board_id,slot,type,message,sender,background,image_path,is_hidden,created_at';
  const ok=({data,error})=>{if(error)throw error;return data};
  return{
    demo:false,
    ready:async()=>{await loadScript('vendor/supabase.js');db=supabase.createClient(CONFIG.SUPABASE_URL,CONFIG.SUPABASE_KEY)},
    board:async()=>{const b=ok(await db.rpc('get_board',{p_board:board||null}))[0];if(b)board=b.id;return b},
    slots:async()=>ok(await db.rpc('get_slots',{p_board:board})),
    posts:async()=>ok(await db.from('posts').select(COLS).eq('board_id',board).eq('is_hidden',false).order('slot')),
    photo:async p=>ok(await db.storage.from(p.type=='video'?'videos':'photos').createSignedUrl(p.image_path,3600)).signedUrl,
    create:async p=>{
      let path=null;
      if(p.type!='text'){
        const vid=p.type=='video';path=`${board}/${p.rid}.${vid?'mp4':'jpg'}`;const blob=vid?p.blob:await(await fetch(p.image)).blob();
        const {error}=await db.storage.from(vid?'videos':'photos').upload(path,blob,{contentType:vid?'video/mp4':'image/jpeg'});
        if(error&&!/exist|duplicate/i.test(error.message))throw error;
      }
      return ok(await db.rpc('create_post',{p_board:board,p_type:p.type,p_message:p.message,p_sender:p.sender,p_background:p.background,p_image_path:path,p_request:p.rid}));
    },
    me:async()=>{const {data}=await db.auth.getSession();return data.session?ok(await db.rpc('is_teacher')):false},
    login:async(email,password)=>{ok(await db.auth.signInWithPassword({email,password}));if(!ok(await db.rpc('is_teacher'))){await db.auth.signOut();throw Error('not_teacher')}},
    logout:()=>db.auth.signOut(),
    boards:async()=>ok(await db.from('boards').select('id,title,is_published,shape,created_at').order('created_at',{ascending:false})),
    makeBoard:async(title,shape)=>ok(await db.from('boards').insert({title,shape}).select('id').single()).id,
    /* 게시판과 편지를 먼저 지우고 파일을 지움. 파일을 못 지우면 false */
    delBoard:async id=>{
      const files={};for(const k of ['photos','videos'])files[k]=ok(await db.storage.from(k).list(id,{limit:1000})).map(f=>id+'/'+f.name);
      if(!ok(await db.from('boards').delete().eq('id',id).select('id')).length)throw Error('denied');
      if(board==id){board=null;history.replaceState(null,'',location.pathname+location.hash)}
      let clean=true;for(const k in files)if(files[k].length){const {data,error}=await db.storage.from(k).remove(files[k]);if(error||data.length<files[k].length)clean=false}
      return clean},
    countOf:async id=>{const {count,error}=await db.from('posts').select('id',{count:'exact',head:true}).eq('board_id',id);if(error)throw error;return count},
    counts:async()=>ok(await db.from('posts').select('board_id')).reduce((n,p)=>(n[p.board_id]=(n[p.board_id]||0)+1,n),{}),
    use:id=>{if(!id)return;board=id;history.replaceState(null,'',location.pathname+'?b='+id+location.hash)},
    setBoard:async(id,v)=>{if(!ok(await db.from('boards').update(v).eq('id',id).select('id')).length)throw Error('denied')},
    all:async id=>ok(await db.from('posts').select(COLS).eq('board_id',id).order('created_at',{ascending:false})),
    setPost:async(id,v)=>{if(!ok(await db.from('posts').update(v).eq('id',id).select('id')).length)throw Error('denied')},
    del:async p=>{if(!ok(await db.from('posts').delete().eq('id',p.id).select('id')).length)throw Error('denied');if(p.image_path)await db.storage.from(p.type=='video'?'videos':'photos').remove([p.image_path])},
    link:id=>location.origin+location.pathname+'?b='+id
  };
}

function demoStore(){
  const K='heart-board-demo-v2',cellsOf=()=>(SHAPES[cur().shape]||SHAPES.heart).n;let m;
  const rng=(s=>()=>(s=(s*16807)%2147483647)/2147483647)(77),first=Array.from({length:114},(_,i)=>i+1);
  for(let i=113;i>0;i--){const j=Math.floor(rng()*(i+1));[first[i],first[j]]=[first[j],first[i]]}
  const sample=i=>({id:'demo-'+i,board_id:'demo',slot:first[i],is_hidden:false,sender:WHO[i%10],message:'',...(i==5||i==31?{type:'image',image:'pic-'+i,sender:'5학년 1반'}:{type:'text',message:SAMPLE[(i-(i>5)-(i>31))%SAMPLE.length],background:KEYS[i*5%6]})});
  const fresh=()=>({cur:'demo',boards:[{id:'demo',title:'졸업을 축하해요',is_published:true}],posts:Array.from({length:48},(_,i)=>sample(i))});
  const load=()=>{try{m=JSON.parse(localStorage.getItem(K))||m||fresh()}catch{m=m||fresh()}return m};
  const save=()=>{try{localStorage.setItem(K,JSON.stringify(m))}catch{}};
  const cur=()=>{load();return m.boards.find(b=>b.id==m.cur)||m.boards[0]};
  const mine=()=>{const b=cur();return m.posts.filter(p=>p.board_id==b?.id)};
  let inn=false;
  return{
    demo:true,KEY:K,ready:async()=>{},
    board:async()=>cur()&&{...cur()},
    slots:async()=>mine().filter(p=>!p.is_hidden).map(p=>p.slot),
    posts:async()=>mine().filter(p=>!p.is_hidden).map(p=>({...p})),
    photo:async p=>p.image?.startsWith('pic-')?PIC(p.image=='pic-5'?'#bfe6f7':'#ffd9c7'):p.image,
    create:async p=>{
      const old=mine().find(x=>x.id==p.rid);if(old)return old.slot;
      const used=new Set(mine().map(x=>x.slot)),free=first.filter(s=>s<=cellsOf()&&!used.has(s));if(!free.length)throw Error('board_full');
      const slot=free[Math.floor(Math.random()*free.length)],b=cur().id;
      m.posts.push({id:p.rid,board_id:b,slot,type:p.type,message:p.message,sender:p.sender,background:p.background,image:p.image,is_hidden:false});save();return slot;
    },
    me:async()=>inn,login:async()=>{inn=true},logout:async()=>{inn=false},
    boards:async()=>load().boards.map(b=>({...b})).reverse(),
    makeBoard:async(title,shape)=>{load();const id=uuid();m.boards.push({id,title,shape,is_published:false});m.cur=id;save();return id},
    setBoard:async(id,v)=>{load();Object.assign(m.boards.find(b=>b.id==id),v);save()},
    all:async id=>load().posts.filter(p=>p.board_id==id).map(p=>({...p})).reverse(),
    setPost:async(id,v)=>{load();Object.assign(m.posts.find(p=>p.id==id),v);save()},
    del:async p=>{load();m.posts=m.posts.filter(x=>x.id!=p.id);save()},
    link:()=>'https://example.com/?b=demo',
    delBoard:async id=>{load();m.boards=m.boards.filter(b=>b.id!=id);m.posts=m.posts.filter(p=>p.board_id!=id);m.cur=m.boards.at(-1)?.id;save();return true},
    countOf:async id=>load().posts.filter(p=>p.board_id==id).length,
    counts:async()=>load().posts.reduce((n,p)=>(n[p.board_id]=(n[p.board_id]||0)+1,n),{}),
    use:id=>{load();m.cur=id;save()},
    fill:()=>{const used=new Set(mine().map(p=>p.slot)),b=cur().id,n=cellsOf();for(let i=0;i<114;i++){const p=sample(i);if(p.slot<=n&&!used.has(p.slot))m.posts.push({...p,id:uuid(),board_id:b})}save()},
    reset:()=>{m=fresh();save()}
  };
}
const S=CONFIG.SUPABASE_URL&&CONFIG.SUPABASE_KEY?realStore():demoStore();
