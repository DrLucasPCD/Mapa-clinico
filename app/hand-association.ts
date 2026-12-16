import type {Point,Pose} from './hand-motion';
export type Side=1|-1;
type Category={categoryName:string;score:number};
export type Observation={side:Side;world:Point[];image:Point[]};
type Candidate=Observation&{valid:boolean};
type Track={wrist:Point; at:number; streak:number; confirmed:boolean};
const sides=[1,-1] as const;
const gap=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);
const maxJump=0.27;
const resetAfter=480;
/** Raw detector coordinates only. Presentation mirroring never reaches association. */
export function handAssociation(validPose:(p:Point[])=>boolean){
 const tracks=new Map<Side,Track>();
 return (result:{worldLandmarks:Point[][];landmarks:Point[][];handedness:Category[][]},t:number):Observation[]=>{
  for(const [side,track] of tracks)if(t-track.at>resetAfter)tracks.delete(side);
  const candidates=result.landmarks.flatMap((image,i)=>{
   const world=result.worldLandmarks[i], prediction=result.handedness[i]?.[0];
   const side=prediction?.categoryName==='Right'?1:prediction?.categoryName==='Left'?-1:0;
   if(!world||image.length!==21||image.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y))||!validPose(world))return [];
   return [{image,world,side,valid:!!side&&(prediction?.score??0)>=.68} as Candidate];
  });
  const confirmed=(side:Side)=>tracks.get(side)?.confirmed;
  const previous=sides.map(s=>tracks.get(s));
  const areClose=candidates.length===2&&gap(candidates[0].image[0],candidates[1].image[0])<.075;
  const reversed=candidates.length===2&&previous.every(x=>x?.confirmed)&&candidates.every(c=>{
    const same=c.valid&&tracks.get(c.side),other=c.valid&&tracks.get(c.side===1?-1:1);
    return same&&other&&gap(c.image[0],other.wrist)+.10<gap(c.image[0],same.wrist);
  });
  // An ambiguous observation is not reused for animation or relabelled from screen position.
  if(areClose||reversed)return [];
  const output:Observation[]=[];
  for(const side of sides){
   const matches=candidates.filter(c=>c.valid&&c.side===side);
   if(matches.length!==1)continue;
   const observation=matches[0],prior=tracks.get(side);
   const other=tracks.get(side===1?-1:1);
   if (candidates.length===1&&prior?.confirmed&&other?.confirmed&&
       gap(observation.image[0],other.wrist)+.09<gap(observation.image[0],prior.wrist)) continue;
   if(prior&&gap(observation.image[0],prior.wrist)>maxJump)continue;
   const streak=(prior&&t-prior.at<190?prior.streak:0)+1;
   const track={wrist:observation.image[0],at:t,streak,confirmed:!!confirmed(side)||streak>=3};
   tracks.set(side,track);
   if(track.confirmed)output.push(observation);
  }
  return output;
 };
}

export type MotionFrame={data:Pose|null; image?:Point[];world?:Point[]};
export function handMotionObserved(current:MotionFrame, prior?:MotionFrame){
 if(!current.data||!prior?.data)return false;
 if(current.data.some((d,i)=>d.angles.some((a,j)=>Math.abs(a-prior.data![i].angles[j])>4.5)||Math.abs(d.spread-prior.data![i].spread)>6))return true;
 const a=current.image?.[0],b=prior.image?.[0];
 if(a&&b&&gap(a,b)>.016)return true;
 const c=current.world?.[9],d=prior.world?.[9];
 return !!(c&&d&&Math.hypot(c.x-d.x,c.y-d.y,c.z-d.z)>.011);
}
export function activeHemisphereIds(sides:readonly number[]):('left'|'right')[]{
 return [...new Set(sides.flatMap(side=>side===1?['left' as const]:side===-1?['right' as const]:[]))];
}
