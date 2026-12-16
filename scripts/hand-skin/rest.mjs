import {createHand} from '../../app/hand-model.ts';
import {preset} from '../../app/hand-motion.ts';
import {Vector3} from 'three';
const {pose,jointGroups}=createHand(); pose(preset(0));
const lengths=[[40,31,23],[60,42,24,19],[64,46,29,20],[59,43,27,19],[50,34,20,16]];
console.log(JSON.stringify(jointGroups.map((groups,i)=>groups.map((g,s)=>({
  start:new Vector3().setFromMatrixPosition(g.matrixWorld).toArray(),
  end:new Vector3(0,lengths[i][s],0).applyMatrix4(g.matrixWorld).toArray(),
  radial:new Vector3(1,0,0).transformDirection(g.matrixWorld).toArray(),
  normal:new Vector3(0,0,1).transformDirection(g.matrixWorld).toArray()
})))));
