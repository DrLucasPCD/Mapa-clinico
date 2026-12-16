import type {Point} from './hand-motion';
import type {Observation, Side} from './hand-association';
import type {TouchSignal} from './hand-sensorimotor';

const tips=[4,8,12,16,20];
const facePoints=[10,152,234,454,107,336] as const;
type FacePoint=Pick<Point,'x'|'y'>;
type Zone='forehead'|'face';
type Sample={key:string;x:number;y:number;side:Side;digits:number[];palm:boolean;kind:Zone;faceSide:Side|0};
const relative=(p:FacePoint,q:FacePoint,aspect:number)=>({x:(p.x-q.x)*aspect,y:p.y-q.y});
const avg=(p:FacePoint,q:FacePoint):FacePoint=>({x:(p.x+q.x)/2,y:(p.y+q.y)/2});

function candidates(hands:readonly Observation[], landmarks:readonly Point[], aspect:number):Sample[]{
 if (!facePoints.every(i=>Number.isFinite(landmarks[i]?.x)&&Number.isFinite(landmarks[i]?.y))) return [];
 const [top,chin,l,r,b0,b1]=facePoints.map(i=>landmarks[i]);
 const a=relative(chin,top,aspect),height=Math.hypot(a.x,a.y),faceWidth=Math.hypot((r.x-l.x)*aspect,r.y-l.y);
 if(height<.09||faceWidth<.07||faceWidth/height<.42||faceWidth/height>1.65)return [];
 const down={x:a.x/height,y:a.y/height},horizontal={x:down.y,y:-down.x};
 function local(p:FacePoint){
   const v=relative(p,top,aspect);
   return {x:(v.x*horizontal.x+v.y*horizontal.y)/faceWidth,y:(v.x*down.x+v.y*down.y)/height};
 }
 const faceCenter=local(avg(l,r)).x;
 const eyebrow=local(avg(b0,b1)).y;
 if(eyebrow<.095||eyebrow>.52)return [];
 return hands.flatMap(({side,image:p})=>{
   const wrist=local(p[0]);
   const palm=avg(avg(p[0],p[9]),avg(p[5],p[17]));
   const inFrame=(q:FacePoint)=>q.x>=.01&&q.x<=.99&&q.y>=.01&&q.y<=.99;
   if(!inFrame(top)||chin.y<-.04||chin.y>1.06||chin.x<-.04||chin.x>1.04)return [];
   return [...tips.map((j,i)=>({point:p[j],digits:[i],palm:false})),{point:palm,digits:[],palm:true}].flatMap((s,i)=>{
    if(!inFrame(s.point))return [];
    const q=local(s.point),x=q.x-faceCenter,y=q.y;
    // Rounded mask in head coordinates rather than screen coordinates (works with head tilt).
    const kind:Zone=y<eyebrow+.055?'forehead':'face';
    const foreheadWidth=.24+.12*Math.max(0,Math.min(1,y/(eyebrow+.055)));
    const d=(x/.44)**2+((y-.50)/.51)**2;
    const valid=y>=.025&&y<=.95&&(kind==='forehead'?Math.abs(x)<=foreheadWidth:d<=1.12);
    if(!valid)return [];
    // Avoid a palm-only cue if the hand is projected directly over the face
    // while its fingers have not arrived at a visible face region.
    if(s.palm&&Math.abs(wrist.x-faceCenter)<.33&&wrist.y>.10&&wrist.y<.87)return [];
    const faceSide:Side|0=Math.abs(x)<.09?0:x<0?1:-1;
    return [{key:side+':'+i,x,y,side,digits:s.digits,palm:s.palm,kind,faceSide}];
   });
 });
}

/** A monocular video can suggest contact, not measure pressure or shared depth. */
export function facialContacts(){
 const seen=new Map<string,{at:number;entered:number;s:Sample;active:boolean}>();
 let lastTime=-Infinity;
 return (hands:readonly Observation[],face:readonly Point[]|undefined,t:number,aspect=1):TouchSignal[]=>{
   if(!face||t-lastTime>240)seen.clear();
   lastTime=t;
   const samples=face?candidates(hands,face,aspect):[];
   const live=new Set(samples.map(s=>s.key));
   for(const key of seen.keys())if(!live.has(key))seen.delete(key);
   for(const s of samples){
     const prior=seen.get(s.key);
     const entered=prior?.entered??t;
     // Suppress brief crossings and hand jumps caused by unstable landmarks.
     const continuous=prior&&t-prior.at<205&&Math.hypot(s.x-prior.s.x,s.y-prior.s.y)<.18;
     seen.set(s.key,{at:t,entered:continuous?entered:t,s,active:!!continuous&&(prior.active||t-entered>=145)});
   }
   const active=[...seen.values()].filter(s=>s.active).map(s=>s.s);
   return ([1,-1] as const).flatMap(side=>(['forehead','face'] as const).flatMap(kind=>{
     const same=active.filter(s=>s.side===side&&s.kind===kind);
     if(!same.length)return [];
     const faceSide=same.every(s=>s.faceSide===same[0].faceSide)?same[0].faceSide:0;
     return [{side,digits:[...new Set(same.flatMap(s=>s.digits))].sort(),palm:same.some(s=>s.palm),kind,faceSide}];
   }));
 };
}
