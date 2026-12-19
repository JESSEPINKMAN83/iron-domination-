import { Color, EquirectangularReflectionMapping, Fog, PMREMGenerator } from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RenderContext, type VisualQualityTier } from '../render/renderer';
import { UnitView } from '../render/unitView';
import { BuildingView } from '../render/buildingView';
import { CombatView } from '../render/combatView';
import { prewarmMissileExplosion } from '../render/missileExplosion';
import { createBattlefieldVillage, loadVillagePhotography, VILLAGE_PLOTS } from '../render/battlefieldVillage';
import { VillageTargetView } from '../render/villageTarget';
import { litSmokeTexture } from '../render/litSmoke';
import { battlefieldPolishPreview } from '../render/codeRedPreview';
import { createGameSim, issueMoveOrder, spawnTankAt, spawnWaspAt, stepSim, stopEntities } from '../sim/world';
import { createEconomy, createInitialBase, placeStructure, spawnInfantryAt } from '../sim/economy';
import { generateHeightfield } from '../sim/heightfield';
import { manualFireAt, stepCombat } from '../sim/combat';
import { applyStructureDamage } from '../sim/structureDamage';
import { spawnStressBase } from '../match/stressScenario';
import type { Entity } from '../sim/components';

/** Local vertical slice, using the game's actual simulation, models and impact renderers. */
export async function showBattlefieldDemo():Promise<void> {
  const params=new URLSearchParams(location.search),stress=params.get('stress')==='1';
  const guided=!stress && params.get('watch')==='1' && params.get('measure')!=='1';
  const quality=Math.max(0,Math.min(2,Number(params.get('quality')??'1'))) as VisualQualityTier;
  document.body.style.cssText='margin:0;overflow:hidden;background:#182329;color:#f2f0e4;font:13px system-ui';
  const host=document.getElementById('app')!;host.replaceChildren();host.style.cssText='position:fixed;inset:0';
  const ctx=new RenderContext(host,{initialQualityTier:quality,lockQualityTier:true});
  ctx.scene.background=new Color('#bfc6bb');ctx.scene.fog=new Fog('#bfc6bb',360,1000);
  ctx.hemisphere.intensity=.9;
  ctx.setEnvironmentLight([-.55,-.75,-.35],'#ffeccb',.96,1.02);
  const hf=generateHeightfield({seed:78011,cells:128,cellSize:4,waterLevel:-10,oreFieldCount:0});
  hf.heights.fill(0);hf.walkable.fill(1);hf.oreFields=[];hf.terrainAdvantages=undefined;
  // Scenery occupies real nav cells; it cannot become a route through a house.
  for(let z=0;z<hf.cells;z++)for(let x=0;x<hf.cells;x++) {
    const wx=(x+.5)*hf.cellSize-hf.size/2,wz=(z+.5)*hf.cellSize-hf.size/2;
    if(VILLAGE_PLOTS.some(p=>Math.abs(wx-p.x)<p.width/2+2&&Math.abs(wz-p.z)<p.depth/2+2))hf.walkable[z*hf.cells+x]=0;
  }
  const sim=createGameSim(hf),economy=createEconomy(2,1e7,'missile-command');
  const village=createBattlefieldVillage(ctx,battlefieldPolishPreview);ctx.scene.add(village);
  if(battlefieldPolishPreview){
    await loadVillagePhotography(village,ctx,quality!==0);
    const sky=await new RGBELoader().loadAsync(new URL('./assets/battlefield/sky.hdr',import.meta.url).href);sky.mapping=EquirectangularReflectionMapping;
    // Image-based reflections are a close-up/full-quality option. Balanced
    // battles use the existing sun + hemisphere rig, avoiding an environment
    // lookup on every soldier, vehicle and building fragment at army scale.
    if(quality===0){
      const pmrem=new PMREMGenerator(ctx.renderer);ctx.scene.environment=pmrem.fromEquirectangular(sky).texture;
      ctx.scene.environmentIntensity=.35;pmrem.dispose();
    }
    ctx.scene.background=sky;ctx.scene.backgroundIntensity=.7;
  }
  const tank=spawnTankAt(sim,0,38,'Demonstration tank',1);
  tank.transform.rot=tank.previousTransform.rot=Math.PI;
  if(tank.turret)tank.turret.yaw=Math.PI;
  const squad=Array.from({length:6},(_,i)=>spawnInfantryAt(sim,(i%2?1:-1)*(3+i*.4),25+Math.floor(i/2)*3,1,i===5?'rocket-infantry':'infantry'));
  squad.forEach(e=>{e.mover!.speed=3.6;e.infantryStance={height:0,velocity:0,jumpHeld:false,crouch:0};});
  economy.readyStructure='barracks';
  const factory=placeStructure(sim,hf,economy,{kind:'barracks',x:0,z:-48,valid:true,reason:''})!;
  factory.building!.buildProgress=1;
  factory.name='Civilian house · damage sample';factory.building!.footprint={w:3,h:3};factory.collider!.radius=8;
  sim.nav.setBuildingBlocker(factory.id,0,-48,12,12);
  const targetView=new VillageTargetView(ctx,factory,battlefieldPolishPreview);ctx.scene.add(targetView.root);
  const units:Entity[]=[tank,...squad],shooters:Entity[]=[],targets:Entity[]=[];
  if(stress) {
    for(let team=1;team<=4;team++) {
      const side=team%2?1:-1,baseX=side*142,baseZ=team<=2?-115:110;
      const armyEconomy=createEconomy(team,1e7);
      const base=createInitialBase(sim,hf,armyEconomy,baseX,baseZ);base.building!.buildProgress=1;
      spawnStressBase(sim,hf,armyEconomy,base,26).forEach(e=>{e.building!.buildProgress=1;});
      for(let i=0;i<60;i++) {
        const e=spawnTankAt(sim,baseX+(i%10-4.5)*8,baseZ+Math.floor(i/10)*9,`Stress armor ${team}-${i}`,team);
        e.health!.current=e.health!.max=1e6;units.push(e);
        if(i<8){
          e.transform.x=e.previousTransform.x=team%2?75:115;
          e.transform.z=e.previousTransform.z=(team<=2?-92:70)+(i%4)*9;
        }
        if(i<4)shooters.push(e);else if(i<8)targets.push(e);
        const soldier=spawnInfantryAt(sim,baseX+(i%10-4.5)*6,baseZ-20-Math.floor(i/10)*5,team,i%4===0?'rocket-infantry':'infantry');
        units.push(soldier);
      }
      for(let i=0;i<9;i++)units.push(spawnWaspAt(sim,hf,baseX+(i%3-1)*20,baseZ-40-Math.floor(i/3)*15,`Stress aircraft ${team}-${i}`,team));
    }
  }
  const unitView=new UnitView(units,hf,ctx);unitView.setCombatChromeVisible(false);unitView.setSelectionOverlayVisible(false);unitView.attach(ctx.scene);
  const buildings=new BuildingView(sim,hf,ctx,(x,z)=>x!==factory.transform.x||z!==factory.transform.z);buildings.setCombatChromeVisible(false);ctx.scene.add(buildings.group);
  const combat=new CombatView(hf,()=>true,id=>sim.byId.get(id));combat.setCinematicMode(true);ctx.scene.add(combat.group);
  unitView.setVisualQuality(quality);combat.setVisualQuality(quality);
  const controls=new OrbitControls(ctx.camera,ctx.renderer.domElement);controls.maxPolarAngle=Math.PI*.47;
  controls.minDistance=10;controls.maxDistance=750;controls.enableDamping=true;
  const frameCamera=(x:number,y:number,z:number,tx=0,ty=1,tz=0)=>{ctx.camera.position.set(x,y,z);controls.target.set(tx,ty,tz);controls.update();};
  const overview=()=>stress?frameCamera(320,310,360):frameCamera(68,48,84,0,1,-8);
  overview();
  await prewarmMissileExplosion(ctx.renderer,ctx.camera,ctx.scene);
  if(battlefieldPolishPreview)ctx.renderer.initTexture(litSmokeTexture());
  const panel=document.createElement('section');panel.className='battlefield-demo-panel';
  const style=document.createElement('style');style.textContent=`
    .battlefield-demo-panel{position:fixed;left:16px;top:16px;z-index:100;max-width:340px;padding:16px;background:#10232bea;backdrop-filter:blur(12px);border:1px solid #677d74;border-radius:14px;box-shadow:0 8px 36px #0005}
    .battlefield-demo-panel h1{font-size:20px;letter-spacing:.04em;margin:4px 0 8px}.battlefield-demo-panel p{color:#b9c8be;line-height:1.45;margin:8px 0}
    .battlefield-demo-panel nav{display:flex;gap:6px;flex-wrap:wrap}.battlefield-demo-panel button,.battlefield-demo-panel a{font:inherit;color:#eee9d8;background:#2a4147;border:1px solid #6e8177;border-radius:7px;padding:8px 10px;cursor:pointer;text-decoration:none;transition:background .15s,transform .15s}
    .battlefield-demo-panel button:hover,.battlefield-demo-panel a:hover{background:#456052;transform:translateY(-1px)}.battlefield-demo-panel output{display:block;font:11px/1.6 ui-monospace,monospace;white-space:pre-wrap;margin-top:10px;color:#ceecd8}
    .battlefield-demo-panel details{margin-top:10px}.battlefield-demo-panel small{font-size:10px;letter-spacing:.12em;color:#c6b68e}
    .battlefield-demo-panel .watch{display:inline-block;background:#b9edcf;color:#10232b;font-weight:700;margin-right:6px}
    .battlefield-demo-panel.guided{max-width:min(440px,90vw);padding:12px}
    .guided #demo-status{font:14px/1.45 system-ui;margin:4px 0 10px;color:white}
    .guided a{display:inline-block}
    @media(max-width:600px){.battlefield-demo-panel{left:8px;right:8px;top:8px;max-width:none;padding:10px}.battlefield-demo-panel h1{font-size:16px}.battlefield-demo-panel p{font-size:11px}.battlefield-demo-panel button,.battlefield-demo-panel a{font-size:11px;padding:7px}.battlefield-demo-panel output{font-size:10px}}
  `;document.head.append(style);
  panel.innerHTML=`<small>LOCAL ART TRIAL · ${battlefieldPolishPreview?'POLISHED':'BASELINE'}</small><h1>Village under fire</h1><p>Drag to orbit · scroll or pinch to zoom. Real game units, projectiles and building damage. Village houses are static scenery.</p><nav id="demo-controls"></nav><details><summary>Performance & comparison</summary><p>Same seed, camera, unit count and locked rendering quality. Stress mode includes 500+ units, four bases and sustained fire.</p><nav id="demo-tools"></nav></details><output id="demo-status" role="status"></output><output id="demo-metrics"></output><output id="demo-report"></output>`;
  document.body.append(panel);
  const status=panel.querySelector<HTMLOutputElement>('#demo-status')!,metrics=panel.querySelector<HTMLOutputElement>('#demo-metrics')!,report=panel.querySelector<HTMLOutputElement>('#demo-report')!;
  const watchLink=(polish:boolean,watch=true)=>{
    const url=new URL(location.href);
    url.searchParams.set('watch',watch?'1':'0');
    url.searchParams.set('battlefield-polish','1');
    url.searchParams.set('battlefield-baseline',polish?'0':'1');
    url.searchParams.delete('measure');
    return url.href;
  };
  if(!stress){
    const watch=document.createElement('a');
    watch.href=watchLink(battlefieldPolishPreview);
    watch.className='watch';
    watch.textContent=guided?'Replay':'▶ Watch 20s demo';
    if(guided){
      panel.classList.add('guided');
      panel.querySelector('small')!.textContent=(battlefieldPolishPreview?'UPDATED':'ORIGINAL')+' · SCRIPTED DEMO';
      panel.querySelectorAll('h1,p,nav,details,output:not(#demo-status)').forEach(el=>el.setAttribute('hidden',''));
      panel.querySelector<HTMLElement>('#demo-controls')!.style.display='none';
      panel.append(watch);
      const compare=document.createElement('a'),manual=document.createElement('a');
      compare.href=watchLink(!battlefieldPolishPreview);
      compare.textContent=battlefieldPolishPreview?'Watch original':'Watch updated';
      manual.href=watchLink(battlefieldPolishPreview,false);manual.textContent='Manual controls';
      panel.append(compare,' ',manual);
      controls.enabled=false;
    }else{
      panel.querySelector('p')!.before(watch);
      panel.querySelector('p')!.textContent='Compare animation and effects. Orders are scripted. No enemy AI. Only the target house takes damage.';
    }
  }
  function button(label:string,action:()=>void,tools=false):void {const b=document.createElement('button');b.textContent=label;b.onclick=action;panel.querySelector(tools?'#demo-tools':'#demo-controls')!.append(b);}
  function link(label:string,updates:Record<string,string>):void {const a=document.createElement('a'),url=new URL(location.href);for(const [key,value] of Object.entries(updates))url.searchParams.set(key,value);a.href=url.href;a.textContent=label;panel.querySelector('#demo-tools')!.append(a);}
  const fire=(slot:'primary'|'secondary')=>{
    if(factory.destroyed){status.textContent='Target destroyed. Reset to try again.';return;}
    const ok=manualFireAt(sim,tank,factory.transform.x,factory.transform.z,slot,4,factory.id);
    status.textContent=ok?'Shot fired. Watch the impact and aftermath.':'Weapon reloading.';
  };
  button('Overview',overview);button('Tank & squad',()=>frameCamera(16,9,56,0,1.2,34));
  const targetCamera=()=>frameCamera(20,10,-29,0,3,-48);
  button('Target building',targetCamera);
  button('Fire shell',()=>fire('primary'));button('Fire missile',()=>fire('secondary'));
  let advancing=false,holding=false;
  const moveTank=()=>{advancing=!advancing;issueMoveOrder(sim,[tank],0,advancing?-8:38);};
  button('Move tank',moveTank);
  const aimSquad=()=>{
    if(factory.destroyed)return;
    for(const e of squad){
      if(e.weapon)e.weapon.targetId=factory.id;
      if(e.turret)e.turret.yaw=Math.atan2(factory.transform.x-e.transform.x,factory.transform.z-e.transform.z);
    }
  };
  const squadOrder=(retreat:boolean)=>{
    holding=false;
    issueMoveOrder(sim,squad,0,retreat?40:-16);
    aimSquad();
  };
  const hold=()=>{holding=true;stopEntities(squad);aimSquad();};
  const volley=()=>{
    if(factory.destroyed)return 0;
    aimSquad();
    return squad.filter(e=>manualFireAt(sim,e,0,-48,'primary',3,factory.id)).length;
  };
  button('Squad advance',()=>squadOrder(false));button('Fall back',()=>squadOrder(true));
  button('Hold & aim',hold);
  button('Squad volley',()=>{status.textContent=factory.destroyed?'Reset to restore the target.':volley()+' of 6 fired.';});
  button('Damage building',()=>{
    if(factory.destroyed)return;
    const damage=factory.health!.max*.35;factory.health!.current=Math.max(1,factory.health!.current-damage);
    applyStructureDamage(factory,{hitX:4,hitZ:-40,hitY:4,fromX:0,fromZ:38,amount:damage,splashRadius:6});
    combat.push([{kind:'tankMissile-impact',weaponKind:'tankMissile',targetId:factory.id,targetType:'building',fromX:0,fromZ:38,toX:4,toZ:-40,toY:3,damage,killed:false,sourceTeamId:1}]);
    status.textContent='Controlled damage sample applied. Fire weapons for normal gameplay damage.';
  });
  const destroySample=()=>{
    if(factory.destroyed)return;
    factory.health!.current=1;
    if(tank.weapons?.secondary)tank.weapons.secondary.cooldown=0;
    fire('secondary');
  };
  button('Destruction sample',destroySample);
  button('Reset',()=>location.reload());
  link(stress?'Small scene':'Stress scene',{stress:stress?'0':'1'});
  link(battlefieldPolishPreview?'Load baseline':'Load polish',{'battlefield-baseline':battlefieldPolishPreview?'1':'0'});
  link('Full visuals',{quality:'0'});link('Balanced',{quality:'1'});link('Performance',{quality:'2'});
  // The walkthrough issues the same orders as the manual controls. Run on
  // simulation time so a hidden tab cannot skip a shot or a camera cut.
  let follow:Entity|undefined, cue=0;
  const cues:[number,()=>void][]=[
    [0,()=>{follow=squad[1];squadOrder(false);status.textContent='1 / 5   Advance · Watch the stride and forward lean.';}],
    [4,()=>{hold();status.textContent='2 / 5   Hold · Watch the squad crouch and brace.';}],
    [5,()=>{status.textContent='2 / 5   Volley · '+volley()+' of 6 fired. Watch the shoulders.';}],
    [6,()=>{volley();}],
    [7,()=>{squadOrder(true);status.textContent='3 / 5   Fall back · Watch which way the rifles face.';}],
    [10,()=>{hold();follow=tank;moveTank();status.textContent='4 / 5   Tank · New model details, same driving physics.';}],
    [13,()=>{follow=undefined;targetCamera();status.textContent='5 / 5   Target house · Watch the impact and smoke.';}],
    [14,()=>{destroySample();status.textContent='5 / 5   Staged destruction · Target set to 1 HP before the shot.';}],
    [20,()=>{controls.enabled=true;status.textContent='Finished · Compare the same orders with the other visuals.';}],
  ];
  function followModel(entity:Entity,alpha:number){
    const from=entity.previousTransform,to=entity.transform;
    const x=from.x+(to.x-from.x)*alpha,z=from.z+(to.z-from.z)*alpha;
    const distance=entity===tank?13:7;
    const cameraZ=z+(entity===tank?5:-3);
    controls.minDistance=4;
    frameCamera(x+distance,entity===tank?4:2.1,cameraZ,x,1.1,z);
  }
  let measuring=false,measurementTime=0;const samples:number[]=[],calls:number[]=[],triangles:number[]=[];
  function measure():void {
    overview();measuring=true;measurementTime=0;samples.length=calls.length=triangles.length=0;
    report.dataset.phase='warming';report.textContent='Warming 5 s, then measuring 15 s. Keep this tab visible.';
  }
  button('Measure 20 s',measure,true);
  if(params.get('measure')==='1')measure();
  let previous=performance.now(),accumulator=0,uiAt=0,nextSalvo=1,successfulShots=0,peakEffects=0;const recent:number[]=[];
  function frame(now:number):void {
    const raw=(now-previous)/1000;previous=now;
    if(document.visibilityState!=='visible'||raw>1){requestAnimationFrame(frame);return;}
    const dt=Math.min(.1,raw);accumulator+=dt;let steps=0;
    while(accumulator>=1/30&&steps++<3){
      if(guided)while(cue<cues.length && sim.tick>=cues[cue][0]*30)cues[cue++][1]();
      accumulator-=1/30;stepSim(sim,hf,1/30);stepCombat(sim,1/30,{autoFire:false});
      // Normal simulation relaxes a player crouch on every tick. Maintain the
      // demonstration's held pose until another movement order is issued.
      if(holding)for(const e of squad)e.infantryStance!.crouch=.45;
      const seconds=sim.tick/30;
      if(stress&&seconds>=nextSalvo){nextSalvo=seconds+1;
        shooters.forEach((shooter,i)=>{
          const target=targets[i^4];if(!target||target.destroyed)return;
          if(shooter.turret)shooter.turret.yaw=Math.atan2(target.transform.x-shooter.transform.x,target.transform.z-shooter.transform.z);
          if(manualFireAt(sim,shooter,target.transform.x,target.transform.z,'secondary',1,target.id))successfulShots++;
        });
      }
      if(!factory.destroyed)for(const soldier of squad)if(soldier.turret&&soldier.weapon?.targetId===factory.id)soldier.turret.yaw=Math.atan2(factory.transform.x-soldier.transform.x,factory.transform.z-soldier.transform.z);
      unitView.pushCombatEvents(sim.events);combat.push(sim.events);sim.events.length=0;combat.update(1/30);
    }
    targetView.update();unitView.syncEntities(sim.world.entities);unitView.update(Math.min(1,accumulator*30),dt,ctx.camera);buildings.update(economy,ctx.camera);
    if(follow)followModel(follow,Math.min(1,accumulator*30));else controls.update();
    combat.completeFrame();ctx.render(dt);
    peakEffects=Math.max(peakEffects,combat.effectStats().drawables);
    if(raw<1){recent.push(raw*1000);if(recent.length>120)recent.shift();}
    if(measuring){
      const elapsed=measurementTime+=raw;
      if(elapsed>=5&&elapsed<20){samples.push(raw*1000);calls.push(ctx.renderer.info.render.calls);triangles.push(ctx.renderer.info.render.triangles);report.dataset.phase='sampling';}
      if(elapsed>=20){
        measuring=false;samples.sort((a,b)=>a-b);
        const avg=(v:number[])=>v.reduce((a,b)=>a+b,0)/Math.max(1,v.length);
        const entities=[...sim.world.entities];
        report.dataset.phase='complete';report.textContent=JSON.stringify({variant:battlefieldPolishPreview?'polished':'baseline',stress,quality:ctx.visualQualityLabel,renderScale:ctx.renderScale,frames:samples.length,averageMs:+avg(samples).toFixed(2),p95Ms:+(samples[Math.floor(samples.length*.95)]??0).toFixed(2),calls:Math.round(avg(calls)),triangles:Math.round(avg(triangles)),geometries:ctx.renderer.info.memory.geometries,textures:ctx.renderer.info.memory.textures,units:entities.filter(e=>e.mover&&!e.destroyed).length,buildings:entities.filter(e=>e.building&&!e.destroyed).length,successfulShots,peakEffects,viewport:`${ctx.renderer.domElement.width}×${ctx.renderer.domElement.height}`},null,2);
      }
    }
    if(!guided && now-uiAt>500){uiAt=now;
      const mean=recent.reduce((a,b)=>a+b,0)/Math.max(1,recent.length);
      metrics.textContent=`${Math.round(1000/mean)} FPS · ${mean.toFixed(1)} ms · ${ctx.visualQualityLabel}\n${ctx.renderer.info.render.calls} calls · ${(ctx.renderer.info.render.triangles/1000).toFixed(0)}k triangles · FX ${combat.effectStats().drawables}/${combat.effectStats().budget}\nTarget ${factory.destroyed?'destroyed':Math.round(factory.health!.current/factory.health!.max*100)+'% HP'} · ${stress?'four armies':'small art sample'}`;
    }
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
