import { Euler } from 'three';
import { FUCHENG } from '../campus-data.js';
import { mapTransform } from './campus-map.js';
import { EYE_HEIGHT, PLAYER_RADIUS, playerNavigation, gateSpawn, walkPlayer } from './player-navigation.js';

const KEYS = new Set(['w','a','s','d','q','e','arrowup','arrowdown','arrowleft','arrowright','shift']);
const clamp = (n,min,max) => Math.max(min,Math.min(max,n));
export function createPlayer({ canvas, app, camera, controls, getCampus, getDivision, beforeStart, afterExit, onDialog }) {
  const $ = id => document.getElementById(id);
  const dialog = $('playerDialog'), picker = $('playerMap'), hud = $('playerHud'), partSelect = $('playerPart');
  const status = $('playerSpawnStatus'), spawn = $('playerSpawn'), gate = $('playerGate');
  const mode = $('playerPerspective'), heading = $('playerHeading'), keys = new Set(), pointers = new Map();
  let player = null, choice = null, nav = null, transform = null, drag = null, saved = null;
  const district = () => FUCHENG.districts[partSelect.value];
  const clear = () => { keys.clear(); pointers.clear(); drag = null; hud.querySelectorAll('[data-player-key]').forEach(b=>b.classList.remove('held')); };
  const held = (...names) => names.some(n=>keys.has(n)||[...pointers.values()].includes(n));
  const route = (ctx,t,pts,close=false) => {ctx.beginPath(); pts.forEach((p,i)=>ctx[i?'lineTo':'moveTo'](t.px(p[0]),t.py(p[1]))); if(close)ctx.closePath();};
  function draw() {
    const d = district(), ctx=picker.getContext('2d'), w=picker.width,h=picker.height;
    transform=mapTransform(w,h,d.bounds);
    const t=transform;
    ctx.fillStyle='#deddd0';ctx.fillRect(0,0,w,h);
    route(ctx,t,d.outline,true);ctx.fillStyle='#b5c7a5';ctx.fill();ctx.strokeStyle='#63785e';ctx.lineWidth=2;ctx.stroke();
    for(const r of d.roads){route(ctx,t,r.pts);ctx.strokeStyle='#f4ede0';ctx.lineWidth=Math.max(3,r.width*t.s);ctx.stroke();}
    for(const b of d.buildings)for(const poly of b.footprints){route(ctx,t,poly,true);ctx.fillStyle=b.openPassage?'#b7a58a':'#897d6b';ctx.fill();}
    for(const tree of getCampus().vegetation()[partSelect.value]){ctx.beginPath();ctx.arc(t.px(tree.point[0]),t.py(tree.point[1]),Math.max(1.5,t.s*tree.trunk),0,Math.PI*2);ctx.fillStyle='#4e7650';ctx.fill();}
    // Key landmarks orient the map without turning an outdoor spawn into a building selection.
    const named = new Set(['gate','fengqi','yanlin','hall1','science','gym','field','jackfruit','southgate','junior-gate','junior-teaching','junior-field']);
    ctx.font='12px sans-serif';ctx.textAlign='center';ctx.lineJoin='round';
    for(const spot of FUCHENG.landmarks){
      if(spot.district!==partSelect.value||!named.has(spot.id))continue;
      const [x,,z]=spot.anchor, px=t.px(x),py=t.py(z)-8;
      ctx.strokeStyle='#f5efe4';ctx.lineWidth=3;ctx.strokeText(spot.name,px,py);
      ctx.fillStyle='#253c30';ctx.fillText(spot.name,px,py);
    }
    ctx.textAlign='left';
    const g=gateSpawn(d,nav,partSelect.value);
    if(g){ctx.beginPath();ctx.arc(t.px(g.point[0]),t.py(g.point[1]),5,0,Math.PI*2);ctx.fillStyle='#fff';ctx.fill();ctx.strokeStyle='#345944';ctx.lineWidth=2;ctx.stroke();}
    if(choice){ctx.beginPath();ctx.arc(t.px(choice.point[0]),t.py(choice.point[1]),7,0,Math.PI*2);ctx.fillStyle='#b34c31';ctx.fill();ctx.strokeStyle='white';ctx.lineWidth=2;ctx.stroke();}
    ctx.fillStyle='#304638';ctx.font='bold 14px sans-serif';ctx.fillText('↑ 北',10,20);
  }
  function resetChoice(){
    choice=null; nav=playerNavigation(district(),getCampus().vegetation()[partSelect.value]);
    gate.disabled=!gateSpawn(district(),nav,partSelect.value);spawn.disabled=true;
    status.textContent='可以从校门出发，也可以点选地图上的空地。';draw();
  }
  function open(){
    if(player||dialog.open)return;
    partSelect.value=getDivision()==='junior'?'junior':'senior';
    resetChoice();onDialog(true);dialog.showModal();
  }
  function enter(selected) {
    if(!selected||!nav.clearPoint(selected.point,PLAYER_RADIUS))return;
    const part=partSelect.value,navigation=nav;
    dialog.close();onDialog(false);
    beforeStart(part);
    saved={position:camera.position.clone(),target:controls.target.clone(),quaternion:camera.quaternion.clone(),fov:camera.fov,enabled:controls.enabled,damping:controls.enableDamping};
    // Drain residual orbit damping before restoring the saved pose on exit.
    controls.enableDamping=false;controls.update();controls.enabled=false;
    player={part, navigation,point:[...selected.point],yaw:selected.yaw,pitch:0,third:false,phase:0,moving:false};
    clear();app.classList.add('is-student-view','is-player-view');document.body.classList.add('is-student-view');
    // Keep the stage clear of the sticky mobile header: center scrolling can
    // push the top HUD controls underneath it on short viewports.
    hud.hidden=false;canvas.scrollIntoView({block:'nearest',behavior:'instant'});mode.textContent='第三人称';mode.setAttribute('aria-pressed','false');camera.fov=66;camera.updateProjectionMatrix();
    update(0);$('playerExit').focus({preventScroll:true});
  }
  function exit() {
    if(dialog.open){dialog.close();onDialog(false);}
    if(!player)return;
    player=null;clear();getCampus().setPlayerAvatar(null);
    hud.hidden=true;app.classList.remove('is-student-view','is-player-view');document.body.classList.remove('is-student-view');
    camera.position.copy(saved.position);camera.quaternion.copy(saved.quaternion);controls.target.copy(saved.target);camera.fov=saved.fov;
    camera.updateProjectionMatrix();controls.update();controls.enableDamping=saved.damping;controls.enabled=saved.enabled;
    saved=null;afterExit();$('playerButton').focus({preventScroll:true});
  }
  function update(dt) {
    if(!player)return;
    const p=player;
    p.yaw+=(Number(held('q','arrowleft'))-Number(held('e','arrowright')))*1.9*dt;
    p.yaw=Math.atan2(Math.sin(p.yaw),Math.cos(p.yaw));
    const forward=Number(held('w','arrowup'))-Number(held('s','arrowdown'));
    const strafe=Number(held('d'))-Number(held('a'));
    const previous=p.point;p.point=walkPlayer(p.point,p.yaw,forward,strafe,held('shift'),dt,p.navigation);
    const moved=Math.hypot(p.point[0]-previous[0],p.point[1]-previous[1]);
    p.moving=moved>1e-6;p.phase+=moved*18;
    const [x,z]=p.point, fx=-Math.sin(p.yaw),fz=-Math.cos(p.yaw);
    camera.position.set(x,EYE_HEIGHT,z);
    if(p.third){
      // Retreat only along a clear segment; don't place the camera behind a wall.
      for(let d=2.6;d>=0.5;d-=0.2){
        const back=[x-fx*d,z-fz*d];
        if(p.navigation.clearSegment(p.point,back,PLAYER_RADIUS)){camera.position.set(back[0],2.0,back[1]);break;}
      }
    }
    const thirdVisible=p.third&&camera.position.y>1;
    if(thirdVisible)camera.lookAt(x+fx*2,0.9+Math.tan(p.pitch)*2,z+fz*2);
    else camera.quaternion.setFromEuler(new Euler(p.pitch,p.yaw,0,'YXZ'));
    getCampus().setPlayerAvatar({point:p.point,yaw:p.yaw,visible:thirdVisible,phase:p.phase,moving:p.moving});
    const compass=['北','东北','东','东南','南','西南','西','西北'];
    heading.textContent=(p.part==='junior'?'初中部':'高中部')+' · '+compass[Math.round(((360-p.yaw*180/Math.PI)%360)/45)%8];
  }
  function keyDown(event){
    if(!player)return false;
    if(event.key==='Escape'){event.preventDefault();exit();return true;}
    const key=event.key.toLowerCase();
    if(KEYS.has(key)&&!event.ctrlKey&&!event.metaKey&&!event.altKey){keys.add(key);event.preventDefault();}
    return true;
  }
  window.addEventListener('keyup',e=>keys.delete(e.key.toLowerCase()));
  window.addEventListener('blur',clear);document.addEventListener('visibilitychange',()=>{if(document.hidden)clear();});
  $('playerButton').addEventListener('click',open);
  $('playerCancel').addEventListener('click',()=>dialog.close());
  dialog.addEventListener('close',()=>{if(!dialog.open)onDialog(false);});
  partSelect.addEventListener('change',resetChoice);
  picker.addEventListener('click',event=>{
    const rect=picker.getBoundingClientRect(),point=transform.xz((event.clientX-rect.left)/rect.width*picker.width,(event.clientY-rect.top)/rect.height*picker.height);
    if(!nav.clearPoint(point,PLAYER_RADIUS)){choice=null;spawn.disabled=true;status.textContent='这里是建筑、障碍或校园边界，请重新选择空地。';}
    else{choice={point,yaw:0};spawn.disabled=false;status.textContent='落点有效。点击「从此处出发」进入。';}
    draw();
  });
  gate.addEventListener('click',()=>enter(gateSpawn(district(),nav,partSelect.value)));
  spawn.addEventListener('click',()=>enter(choice));
  $('playerExit').addEventListener('click',exit);
  mode.addEventListener('click',()=>{if(!player)return;player.third=!player.third;mode.textContent=player.third?'第一人称':'第三人称';mode.setAttribute('aria-pressed',String(player.third));update(0);});
  canvas.addEventListener('pointerdown',e=>{if(!player||drag||e.button!==0)return;e.preventDefault();e.stopImmediatePropagation();drag={id:e.pointerId,x:e.clientX,y:e.clientY};canvas.setPointerCapture(e.pointerId);},true);
  canvas.addEventListener('pointermove',e=>{if(!player||drag?.id!==e.pointerId)return;e.preventDefault();e.stopImmediatePropagation();player.yaw-=(e.clientX-drag.x)*0.006;player.pitch=clamp(player.pitch-(e.clientY-drag.y)*0.005,-1.1,1.1);drag={id:e.pointerId,x:e.clientX,y:e.clientY};update(0);},true);
  for(const type of ['pointerup','pointercancel','lostpointercapture'])canvas.addEventListener(type,e=>{if(drag?.id===e.pointerId)drag=null;});
  for(const button of hud.querySelectorAll('[data-player-key]')){
    button.addEventListener('pointerdown',e=>{if(!player)return;e.preventDefault();button.setPointerCapture(e.pointerId);pointers.set(e.pointerId,button.dataset.playerKey);button.classList.add('held');});
    for(const type of ['pointerup','pointercancel','lostpointercapture'])button.addEventListener(type,e=>{pointers.delete(e.pointerId);button.classList.remove('held');});
  }
  return {open,exit,update,keyDown,get active(){return !!player;},get snapshot(){return player?{part:player.part,point:[...player.point],yaw:player.yaw,pitch:player.pitch,third:player.third,moving:player.moving}:null;}};
}
