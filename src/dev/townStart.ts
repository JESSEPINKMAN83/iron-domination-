import { spawnInfantryAt } from '../sim/economy';
import { spawnTankAt, type GameSim } from '../sim/world';

/** Extra, controllable forces for the two-player preview only. */
export function spawnTownSquad(sim:GameSim,team:number,south:boolean) {
  const sign=south?1:-1;
  const force=[
    spawnTankAt(sim,-4,sign*78,'Vanguard 1',team),
    spawnTankAt(sim,4,sign*78,'Vanguard 2',team),
  ];
  for(let i=0;i<6;i++){
    const z=sign*(66+Math.floor(i/3)*5);
    force.push(spawnInfantryAt(sim,(i%3-1)*4,z,team,i===5?'rocket-infantry':'infantry'));
  }
  for(const unit of force){
    unit.transform.rot=unit.previousTransform.rot=south?Math.PI:0;
    if(unit.turret)unit.turret.yaw=unit.transform.rot;
  }
  return force;
}
