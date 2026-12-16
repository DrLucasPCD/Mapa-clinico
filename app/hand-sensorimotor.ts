import type {Point, Pose} from './hand-motion';
import type {Observation, Side} from './hand-association';

export type MotorSignal={side:Side;level:number;digits:number[]};
export type TouchSignal={side:Side;digits:number[];palm:boolean;kind:'finger'|'palm'|'object'|'face'|'forehead';faceSide?:Side|0};
const clamp=(x:number)=>Math.max(0,Math.min(1,x));
const dist=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z);
const xy=(a:Point,b:Point,aspect:number)=>Math.hypot((a.x-b.x)*aspect,a.y-b.y);
const tips=[4,8,12,16,20];
const mean=(points:Point[]):Point=>({
 x:points.reduce((s,p)=>s+p.x,0)/points.length,
 y:points.reduce((s,p)=>s+p.y,0)/points.length,
 z:points.reduce((s,p)=>s+p.z,0)/points.length,
});
const palm=(p:Point[])=>mean([p[0],p[5],p[9],p[13],p[17]]);
type Frame={data:Pose; image?:Point[]};

/** Visual motion, not force, EMG, or neural activity. */
export function motorSignal(side:Side, frame:Frame, before:Frame|undefined, ms:number, previous?:MotorSignal, aspect=1):MotorSignal {
 const comparable=before&&ms>0&&ms<=200;
 const timing=55/Math.max(25,ms);
 const digits=frame.data.map((d,i)=>{
  const old=before?.data[i];
  const delta=comparable&&old?Math.max(...d.angles.map((a,j)=>Math.abs(a-old.angles[j])),Math.abs(d.spread-old.spread)*.8):0;
  const next=clamp((delta*timing-1.1)/15);
  return Math.max(next,(previous?.digits[i]??0)*Math.exp(-ms/170));
 });
 const rescale=frame.image?xy(frame.image[0],frame.image[9],aspect):0;
 const wrist=comparable&&rescale>.025&&frame.image&&before?.image?
  clamp((xy(frame.image[0],before.image[0],aspect)*timing/rescale-.038)/.43):0;
 const level=Math.max(wrist,...digits,(previous?.level??0)*Math.exp(-ms/170));
 return {side,level:level>.045?level:0,digits};
}

type Contact={key:string;distance:number;limit:number;release:number;signals:TouchSignal[]};
const cue=(side:Side,digits:number[],palm:boolean,kind:TouchSignal['kind']):TouchSignal=>({side,digits,palm,kind});
export function visualContacts(){
 const states=new Map<string,{since:number;on:boolean}>();
 const last=new Map<string,number>();
 let at=-Infinity;
 return (hands:Observation[],ms:number,aspect=1):TouchSignal[]=>{
  if(ms-at>210){states.clear();last.clear();}
  at=ms;
  const candidates:Contact[]=[];
  for(const {side,world:w} of hands){
   const size=dist(w[0],w[9]);
   if(size<.024)continue;
   const center=palm(w);
   for(let i=0;i<5;i++){
    for(let j=i+1;j<5;j++)candidates.push({
     key:side+':'+i+':'+j,distance:dist(w[tips[i]],w[tips[j]])/size,limit:.15,release:.21,
     signals:[cue(side,[i,j],false,'finger')],
    });
    candidates.push({key:side+':p:'+i,distance:dist(w[tips[i]],center)/size,limit:.195,release:.25,
     signals:[cue(side,[i],true,'palm')]});
   }
  }
  if(hands.length===2){
   const [a,b]=[...hands].sort((a,b)=>b.side-a.side);
   const sa=xy(a.image[0],a.image[9],aspect),sb=xy(b.image[0],b.image[9],aspect);
   // Different roots: camera image depths are not comparable between hands.
   // Use only similar apparent scales and an observed approach, not a static overlap.
   if(Math.min(sa,sb)>.035&&Math.max(sa,sb)/Math.min(sa,sb)<1.42){
    const size=(sa+sb)/2;
    const add=(key:string,p:Point,q:Point,signals:TouchSignal[])=>candidates.push({key,distance:xy(p,q,aspect)/size,limit:.13,release:.20,signals});
    for(let i=0;i<5;i++){
     add('abp'+i,a.image[tips[i]],palm(b.image),[cue(a.side,[i],false,'palm'),cue(b.side,[],true,'palm')]);
     add('bap'+i,b.image[tips[i]],palm(a.image),[cue(b.side,[i],false,'palm'),cue(a.side,[],true,'palm')]);
     for(let j=0;j<5;j++)add('ab'+i+':'+j,a.image[tips[i]],b.image[tips[j]],[cue(a.side,[i],false,'finger'),cue(b.side,[j],false,'finger')]);
    }
   }
  }
  const nextKeys=new Set(candidates.map(c=>c.key));
  for(const key of states.keys())if(!nextKeys.has(key))states.delete(key);
  for(const key of last.keys())if(!nextKeys.has(key))last.delete(key);
  const active:TouchSignal[]=[];
  for(const c of candidates){
   let state=states.get(c.key);
   const across=c.key.startsWith('ab')||c.key.startsWith('ba');
   const prior=last.get(c.key);
   last.set(c.key,c.distance);
   if(c.distance>(state?.on?c.release:c.limit)){states.delete(c.key);continue;}
   if(!state&&(!across||(prior!==undefined&&prior>=c.limit&&c.distance<prior))){
    state={since:ms,on:false};
    states.set(c.key,state);
   }
   if(!state)continue;
   if(ms-state.since>=(across?165:110))state.on=true;
   if(state.on)active.push(...c.signals);
  }
  return [1,-1].flatMap(side=>['finger','palm'].flatMap(kind=>{
   const same=active.filter(s=>s.side===side&&s.kind===kind);
   return same.length?[cue(side as Side,[...new Set(same.flatMap(s=>s.digits))].sort(),same.some(s=>s.palm),kind as TouchSignal['kind'])]:[];
  }));
 };
}
