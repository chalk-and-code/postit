/* 배경 꽃잎과 축하 효과. 느린 기기에서는 스스로 줄이고, 움직임 줄이기를 켠 기기에서는 모두 끔 */
const FX=(()=>{
  let power=1; /* 1: 전부, .5: 절반, 0: 배경 꽃잎 없음 */
  const rnd=(a,b)=>a+Math.random()*(b-a),any=a=>a[Math.floor(Math.random()*a.length)];

  /* 꽃잎: 그리기를 다시 하지 않는 transform 애니메이션만 써서 가벼움 */
  function petals(){
    if(calm)return;
    const N=MOBILE.matches?9:16;
    for(let i=0;i<N;i++){
      const p=document.createElement('i'),im=document.createElement('img'),t=rnd(13,22);
      p.className='petal';im.src=`img/petal${i%3+1}.webp`;im.alt='';
      p.style.cssText=`left:${(i+Math.random())/N*106-8}%;--w:${rnd(17,32)}px;--dx:${rnd(4,16)}vw;--t:${t}s;--d:${-Math.random()*t}s;--s:${rnd(3,5)}s`;
      p.append(im);$('sky').append(p);
    }
    setTimeout(watch,2500);
  }
  /* 2초쯤 화면 속도를 재서 느리면 꽃잎과 색종이를 줄임 */
  function watch(){
    if(document.hidden||$('sky').hidden)return setTimeout(watch,4000);
    let n=0,t0;
    const f=t=>{
      t0??=t;if(++n<60&&t-t0<2500)return requestAnimationFrame(f);
      if(document.hidden)return setTimeout(watch,4000);
      if((t-t0)/(n-1)<30)return;
      power=power==1?.5:0;[...document.querySelectorAll('.petal')].forEach((p,i)=>{if(!power||i%2)p.remove()});
      if(power)setTimeout(watch,1500);
    };
    requestAnimationFrame(f);
  }

  /* 한 번 터지고 사라지는 조각들. 끝나면 canvas를 지움 */
  const HEART=['#cf2f4f','#ff7f98','#ffb0bf','#fff'],PAPERS=['#ffd34d','#ff7f98','#6cc6e6','#a78bea','#ffa45c','#74cf9f'];
  const HP=new Path2D('M0 9C-8 3-11-1-11-5A6 6 0 0 1 0-8 6 6 0 0 1 11-5C11-1 8 3 0 9Z');
  function run(host,bits,back){
    if(calm)return;
    const c=document.createElement('canvas'),g=c.getContext('2d'),W=innerWidth,H=innerHeight,k=Math.min(devicePixelRatio||1,1.5);
    c.className='fx'+(back?' back':'');c.width=W*k;c.height=H*k;c.setAttribute('aria-hidden','true');host.prepend(c);
    let t0,prev;
    const f=t=>{
      t0??=t;const dt=Math.min(.05,(t-(prev??t))/1000),now=(t-t0)/1000;prev=t;
      g.setTransform(k,0,0,k,0,0);g.clearRect(0,0,W,H);let live=0;
      for(const b of bits){
        const a=now-b.wait;if(a<0){live++;continue}if(a>b.life||b.y>H+40)continue;live++;
        const drag=Math.exp(-b.drag*dt);b.vx*=drag;b.vy=b.vy*drag+b.fall*dt;b.x+=(b.vx+Math.sin(a*b.sway+b.spin)*b.swing)*dt;b.y+=b.vy*dt;
        const s=b.size*Math.min(1,a*7+.2),r=b.spin+a*b.turn;
        g.globalAlpha=Math.min(1,(b.life-a)/.5);g.fillStyle=b.color;
        if(b.heart){const z=k*s/11,q=Math.sin(r)*.5;g.setTransform(z*Math.cos(q),z*Math.sin(q),-z*Math.sin(q),z*Math.cos(q),b.x*k,b.y*k);g.fill(HP);if(b.color=='#fff'){g.strokeStyle='#ff7f98';g.lineWidth=1.5;g.stroke(HP)}}
        else{const q=Math.cos(r*1.7);g.setTransform(k*Math.cos(r),k*Math.sin(r),-k*Math.sin(r)*q,k*Math.cos(r)*q,b.x*k,b.y*k);g.fillRect(-s/2,-s*.32,s,s*.64)}
      }
      if(live&&c.isConnected&&host.open!==false)requestAnimationFrame(f);else c.remove();
    };
    requestAnimationFrame(f);
  }
  const amount=n=>Math.round(n*(power<1?.5:1)*(MOBILE.matches?.7:1));
  const bit=o=>({wait:0,vx:0,vy:0,fall:0,drag:1.6,sway:3,swing:0,spin:rnd(0,6.3),turn:rnd(-4,4),...o});

  /* 편지 가장자리에서 바깥으로 퍼지는 하트. 편지 뒤에 그려서 글을 가리지 않음 */
  function around(host,r){
    const cx=r.left+r.width/2,cy=r.top+r.height/2;
    run(host,Array.from({length:amount(34)},(_,i,n=amount(34))=>{const a=i/n*6.283+rnd(-.1,.1),v=rnd(330,760);
      return bit({heart:1,x:cx+Math.cos(a)*r.width*.42,y:cy+Math.sin(a)*r.height*.42,vx:Math.cos(a)*v,vy:Math.sin(a)*v-60,fall:90,drag:2.3,size:rnd(9,21),life:rnd(1.3,2.2),wait:rnd(0,.12),color:any(HEART)})}),true);
  }
  /* 칸 하나에서 톡 튀는 작은 하트 */
  function pop(r){
    run(document.body,Array.from({length:amount(16)},()=>{const a=rnd(0,6.283),v=rnd(90,260);
      return bit({heart:1,x:r.left+r.width/2,y:r.top+r.height/2,vx:Math.cos(a)*v,vy:Math.sin(a)*v-90,fall:220,size:rnd(6,13),life:rnd(.9,1.5),color:any(HEART)})}));
  }
  /* 양쪽 아래에서 쏘아 올린 뒤 위에서 이어 내리는 색종이 */
  function confetti(host){
    const W=innerWidth,H=innerHeight,up=amount(120),down=amount(90),one=()=>Math.random()<.22?{heart:1,color:any(HEART),size:rnd(8,15)}:{color:any(PAPERS),size:rnd(9,17)};
    run(host,[
      ...Array.from({length:up},(_,i)=>{const L=i%2,a=rnd(.95,1.45),v=rnd(.9,1.9)*H*1.15;return bit({...one(),x:L?-10:W+10,y:H*.92,vx:(L?1:-1)*Math.cos(a)*v*1.1,vy:-Math.sin(a)*v,fall:H*.62,drag:1.35,swing:36,turn:rnd(-7,7),life:rnd(3.2,5.2),wait:i%4<2?rnd(0,.15):rnd(.7,.9)})}),
      ...Array.from({length:down},()=>bit({...one(),x:rnd(0,W),y:-20,vy:rnd(60,150),fall:rnd(110,190),drag:1,swing:46,turn:rnd(-5,5),life:9,wait:rnd(1,3.6)}))
    ]);
  }
  petals();
  return{around,pop,confetti};
})();
