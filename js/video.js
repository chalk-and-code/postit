/* 영상 줄이기: 앞 30초를 720p H.264 MP4로 바꿈. 촬영 장소 같은 부가 정보는 넣지 않음.
   변환은 이 기기 안에서 하고, 변환 도구(vendor/mediabunny)는 영상을 고를 때만 불러옴 */
const VIDEO={SEC:30,LONG:1280,RATE:2e6,MAX:15*1024*1024};
let videoJob=null;
const stopVideo=()=>{const j=videoJob;videoJob=null;j?.conv?.cancel().catch(()=>{})};
async function shrinkVideo(file,onProgress){
  stopVideo();const job=videoJob={};
  try{return await runShrink(job,file,onProgress)}
  catch(e){throw videoJob==job?e:Error('canceled')}
  finally{if(videoJob==job)videoJob=null}
}
async function runShrink(job,file,onProgress){
  const alive=()=>{if(videoJob!=job)throw Error('canceled')};
  if(!('VideoEncoder' in window))throw Error('unsupported');
  const M=await import('../vendor/mediabunny.min.mjs');alive();
  const input=new M.Input({source:new M.BlobSource(file),formats:M.ALL_FORMATS});
  const v=await input.getPrimaryVideoTrack();if(!v)throw Error('no_video');
  const sec=await input.computeDuration();alive();
  const w=await v.getDisplayWidth(),h=await v.getDisplayHeight(),k=Math.min(1,VIDEO.LONG/Math.max(w,h)),even=n=>Math.max(2,Math.round(n*k/2)*2);
  const target=new M.BufferTarget(),output=new M.Output({format:new M.Mp4OutputFormat({fastStart:'in-memory'}),target});
  const conv=job.conv=await M.Conversion.init({input,output,tracks:'primary',trim:{end:Math.min(sec,VIDEO.SEC)},tags:()=>({}),showWarnings:false,
    video:{codec:'avc',width:even(w),height:even(h),fit:'fill',bitrate:VIDEO.RATE,allowRotationMetadata:false,...(((await v.computePacketStats(60)).averagePacketRate>31)&&{frameRate:30})},
    audio:{}});
  alive();if(!conv.isValid||!conv.utilizedTracks.includes(v))throw Error('unsupported');
  conv.onProgress=p=>videoJob==job&&onProgress(p);
  await conv.execute();alive();
  const blob=new Blob([target.buffer],{type:'video/mp4'});if(blob.size>VIDEO.MAX)throw Error('too_big');
  return{blob,cut:sec>VIDEO.SEC+.5,mute:conv.discardedTracks.some(t=>t.track.type=='audio')};
}
