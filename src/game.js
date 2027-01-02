
import * as THREE from 'three';
import { advanceShotCharge, canCarryBall, joystickMovementInput, playerFacingDirection, playerFacingRotation, selectedPlayerLabel } from './systems/player-controls.js';
import { createCrowd, animateCrowd, createCrowdAudio } from './systems/crowd.js';
import { dampVelocity, applyGravity, predictBallAtX, restartKickVelocity, sweepBallAtX } from './systems/ball-physics.js';
import { formationTarget, nearestPlayer, playerSeparationOffset, supportRunTarget, tactics } from './systems/ai.js';
import { followMatchCamera } from './systems/camera.js';
import { advanceRestartIdle, formatMatchClock, getHalfLabel, createMatchStats, classifyBallExit, isOffsideExemptRestart, isOffsidePosition, judgeFoul, nextShootoutSide, shootoutWinner } from './systems/match-management.js';
import { animateGoalCelebration } from './systems/celebrations.js';
import { addStadiumDetails } from './systems/stadium.js';
import { graphicsPixelRatio, normalizeGameSettings } from './systems/settings.js';
import { loadFootballer, attachFootballer, updatePlayerAnimation, playPlayerAction, releaseFootballer, setPlayerDetail } from './systems/player-animation.js';
const $=id=>document.getElementById(id), root=$('game');
const teams=[
{name:'NOVA FC',short:'NOVA',colour:0x18bde8,trim:0xf4f7fb,star:'KAI STORM',ability:'THUNDER STRIKE',desc:'A charged shot with a temporary power boost.',style:'Fast counter-attacks',ratings:[89,82,80,79,84,81,77]},
{name:'VORTEX SC',short:'VORTEX',colour:0xe94e5a,trim:0x202735,star:'MILO RUSH',ability:'LIGHTNING SPRINT',desc:'A burst of speed to escape pressure.',style:'High pressing',ratings:[88,85,82,81,83,79,80]},
{name:'EMBER ATHLETIC',short:'EMBER',colour:0xff8b32,trim:0x251b18,star:'SOL ACE',ability:'PRECISION PASS',desc:'A sharper, faster pass into space.',style:'Possession football',ratings:[87,83,81,80,85,82,78]},
{name:'FROST UNITED',short:'FROST',colour:0x9cafff,trim:0x17223d,star:'LEO GHOST',ability:'PHANTOM DRIBBLE',desc:'A quick feint that helps evade nearby defenders.',style:'Compact and clinical',ratings:[86,81,84,82,80,83,85]}];
const playerRoles=['CB','LB','CB','RB','CM','ST','GK'];
function playerRating(player){return player.team.ratings?.[player.keeper?6:player.index]??75}
function rosterRows(team){
 const labels=[team.star,`${team.short} 10`,`${team.short} 11`,`${team.short} 12`,`${team.short} 8`,`${team.short} 9`,`${team.short} GK`];
 return labels.map((name,index)=>({name,role:playerRoles[index],rating:team.ratings[index]}));
}
function teamAverage(team){return Math.round(team.ratings.reduce((sum,rating)=>sum+rating,0)/team.ratings.length)}
let chosen=0,opponent=1,activeMode='kickoff';
const gameSettings=normalizeGameSettings({});
const M=(c,r=.82)=>new THREE.MeshStandardMaterial({color:c,roughness:r});
const scene=new THREE.Scene();scene.background=new THREE.Color(0x91c7d7);scene.fog=new THREE.Fog(0x91c7d7,60,130);
const camera=new THREE.PerspectiveCamera(48,innerWidth/innerHeight,.1,220);
const renderer=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});renderer.setPixelRatio(graphicsPixelRatio(gameSettings.quality,devicePixelRatio,matchMedia('(pointer:coarse)').matches));renderer.setSize(innerWidth,innerHeight);renderer.shadowMap.enabled=gameSettings.quality!=='low';renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.06;root.appendChild(renderer.domElement);
scene.add(new THREE.HemisphereLight(0xe8faff,0x334b34,2.1));for(let sx of [-1,1])for(let sz of [-1,1]){let pole=new THREE.Mesh(new THREE.CylinderGeometry(.18,.28,13,8),M(0x263640));pole.position.set(sx*31,6.5,sz*22);scene.add(pole);let lamp=new THREE.Mesh(new THREE.BoxGeometry(2.8,.35,.8),M(0xeaf7ff));lamp.position.set(sx*31,13.1,sz*22);scene.add(lamp);let glow=new THREE.PointLight(0xd7efff,1.15,38);glow.position.set(sx*29,12.5,sz*20);scene.add(glow)}const sun=new THREE.DirectionalLight(0xfff3d8,2.0);sun.position.set(-24,35,18);sun.castShadow=gameSettings.quality!=='low';sun.shadow.mapSize.set(gameSettings.quality==='high'?1536:gameSettings.quality==='low'?512:1024,gameSettings.quality==='high'?1536:gameSettings.quality==='low'?512:1024);sun.shadow.camera.left=-42;sun.shadow.camera.right=42;sun.shadow.camera.top=35;sun.shadow.camera.bottom=-35;scene.add(sun);
const turf=M(0x237b43),turf2=M(0x1d703b),chalk=M(0xf3f5e9),dark=M(0x17212a),skin=M(0xc98c68),ballMat=M(0xf7f7f2,.45);
const pitch=new THREE.Mesh(new THREE.PlaneGeometry(68,46),turf);pitch.rotation.x=-Math.PI/2;pitch.receiveShadow=true;scene.add(pitch);
for(let i=0;i<10;i++){let s=new THREE.Mesh(new THREE.PlaneGeometry(6.8,46),i%2?turf:turf2);s.rotation.x=-Math.PI/2;s.position.set(-30.6+i*6.8,.008,0);scene.add(s)}
function fieldLine(x1,z1,x2,z2){let dx=x2-x1,dz=z2-z1,l=Math.hypot(dx,dz),o=new THREE.Mesh(new THREE.BoxGeometry(l,.035,.075),chalk);o.position.set((x1+x2)/2,.035,(z1+z2)/2);o.rotation.y=-Math.atan2(dz,dx);scene.add(o)}
function ring(x,z,r){let pts=[];for(let i=0;i<=72;i++){let a=i/72*Math.PI*2;pts.push(new THREE.Vector3(x+Math.cos(a)*r,.055,z+Math.sin(a)*r))}scene.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts),new THREE.LineBasicMaterial({color:0xf3f5e9})))}
fieldLine(-34,-23,34,-23);fieldLine(34,-23,34,23);fieldLine(34,23,-34,23);fieldLine(-34,23,-34,-23);fieldLine(0,-23,0,23);ring(0,0,7);
for(let s of [-1,1]){fieldLine(s*34,-9,s*24,-9);fieldLine(s*24,-9,s*24,9);fieldLine(s*24,9,s*34,9);fieldLine(s*24,-4,s*28,-4);fieldLine(s*28,-4,s*28,4);fieldLine(s*28,4,s*24,4);ring(s*28,0,.18)}
// Stadium bowl, stands, roof ribs, floodlights and fictional advertising.
const standMat=M(0x263b47),seatMat=M(0x526775),boardMat=M(0x0a1820);
for(let side of [-1,1]){for(let row=0;row<5;row++){let z=side*(25+row*1.55);let box=new THREE.Mesh(new THREE.BoxGeometry(73,1.2,1.5),row%2?seatMat:standMat);box.position.set(0,1.1+row*.85,z);box.castShadow=true;scene.add(box)}}
for(let side of [-1,1]){for(let x of [-18,0,18]){let pole=new THREE.Mesh(new THREE.CylinderGeometry(.18,.28,18,8),dark);pole.position.set(x,9,side*31);scene.add(pole);let lamp=new THREE.Mesh(new THREE.BoxGeometry(3,.45,.7),M(0xeefaff));lamp.position.set(x,18,side*31);scene.add(lamp)}}
addStadiumDetails(THREE,scene,M);
const ads=['PIXEL SPORT','NEXUS ENERGY','STRIKE LAB','ORBIT MOBILE','NOVA TECH','TURBO FUEL'];for(let side of [-1,1])for(let i=0;i<6;i++){let b=new THREE.Mesh(new THREE.BoxGeometry(10,.8,.25),[M(0x123f58),M(0x75402a),M(0x294b39)][i%3]);b.position.set(-25+i*10,.48,side*24);scene.add(b)}
// Goals with posts and net grid.
function goal(x){let group=new THREE.Group(),post=M(0xffffff);for(let z of [-4.2,4.2]){let p=new THREE.Mesh(new THREE.CylinderGeometry(.13,.13,2.8,10),post);p.position.set(x,1.4,z);group.add(p)}let bar=new THREE.Mesh(new THREE.CylinderGeometry(.13,.13,8.4,10),post);bar.rotation.x=Math.PI/2;bar.position.set(x,2.8,0);group.add(bar);let net=new THREE.Mesh(new THREE.BoxGeometry(1.2,2.7,8.4),new THREE.MeshBasicMaterial({color:0xffffff,wireframe:true,transparent:true,opacity:.2}));net.position.set(x+(x>0?.55:-.55),1.35,0);group.add(net);scene.add(group)}goal(-34);goal(34);
// Animated supporters: articulated bodies and waving arms across both stadium stands.
const crowd=createCrowd(THREE,scene,M);
const crowdAudio=createCrowdAudio();
const ball=new THREE.Group();let sph=new THREE.Mesh(new THREE.SphereGeometry(.43,24,20),ballMat);sph.castShadow=true;ball.add(sph);let seam=new THREE.Mesh(new THREE.IcosahedronGeometry(.435,1),new THREE.MeshBasicMaterial({color:0x18222a,wireframe:true,transparent:true,opacity:.25}));ball.add(seam);scene.add(ball);
const ballShadowMaterial=new THREE.MeshBasicMaterial({color:0x061108,transparent:true,opacity:.28,depthWrite:false});
const ballShadow=new THREE.Mesh(new THREE.CircleGeometry(.58,24),ballShadowMaterial);ballShadow.rotation.x=-Math.PI/2;ballShadow.position.y=.018;ballShadow.renderOrder=1;scene.add(ballShadow);
const players=[],teamA=[],teamB=[],keepers=[];
const selectionMarker=new THREE.Group();
const markerArrow=new THREE.Mesh(new THREE.ConeGeometry(.16,.24,3),new THREE.MeshBasicMaterial({color:0xb7f36b,depthTest:false}));
markerArrow.rotation.z=Math.PI;markerArrow.position.y=3.02;markerArrow.renderOrder=1000;selectionMarker.add(markerArrow);
const playerTagCanvas=document.createElement('canvas');playerTagCanvas.width=512;playerTagCanvas.height=96;
const playerTagContext=playerTagCanvas.getContext('2d');
const playerTagTexture=new THREE.CanvasTexture(playerTagCanvas);playerTagTexture.colorSpace=THREE.SRGBColorSpace;
const playerTag=new THREE.Sprite(new THREE.SpriteMaterial({map:playerTagTexture,transparent:true,depthTest:false}));
playerTag.scale.set(3.5,.65,1);playerTag.position.y=3.65;playerTag.renderOrder=1000;selectionMarker.add(playerTag);scene.add(selectionMarker);
function makePlayer(team,index,x,z,keeper=false,side=0){
 let group=new THREE.Group();
 const shirt=M(team.colour,.58),trim=M(team.trim,.62),shorts=M(keeper?team.colour:team.trim,.78);
 const skinTone=[0x9b654b,0xb97c5b,0xd49a78,0x80513d,0xc88d69][index%5];
 const skinMat=M(skinTone,.72),hairMat=M([0x171312,0x30221b,0x493126,0x171b20][index%4],.9);
 const bootMat=M(0x10151b,.42),sockMat=M(team.trim,.82);
 const add=(geo,mat,pos,parent=group)=>{const m=new THREE.Mesh(geo,mat);m.position.set(...pos);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m};
 // Pelvis and tapered torso: broader shoulders, narrower waist.
 add(new THREE.SphereGeometry(.27,14,12),shorts,[0,.91,0]).scale.set(1,.72,.82);
 const torso=add(new THREE.CapsuleGeometry(.34,.55,6,12),shirt,[0,1.39,0]);torso.scale.set(1.16,1,.78);
 add(new THREE.CylinderGeometry(.105,.12,.16,12),skinMat,[0,1.83,0]);
 // Shirt collar and subtle chest/side trim.
 add(new THREE.TorusGeometry(.145,.025,6,16),trim,[0,1.77,0]).rotation.x=Math.PI/2;
 const chest=add(new THREE.BoxGeometry(.035,.52,.018),trim,[.245,1.42,-.02]);chest.rotation.z=-.08;
 // Head, ears, nose, eyes and hair cap.
 const head=add(new THREE.SphereGeometry(.195,18,16),skinMat,[0,2.08,0]);head.scale.set(.9,1.08,.88);
 for(const side of [-1,1]){
   add(new THREE.SphereGeometry(.042,10,8),skinMat,[side*.18,2.08,0]);
   add(new THREE.SphereGeometry(.028,10,8),M(0xf0e7d9),[side*.071,2.11,-.166]);
   add(new THREE.SphereGeometry(.014,8,8),M(0x211a17),[side*.071,2.11,-.19]);
   const brow=add(new THREE.BoxGeometry(.065,.016,.025),hairMat,[side*.072,2.155,-.174]);brow.rotation.z=side*-.08;
 }
 add(new THREE.ConeGeometry(.035,.085,8),skinMat,[0,2.04,-.19]).rotation.x=-Math.PI/2;
 add(new THREE.BoxGeometry(.075,.014,.012),M(0x7d3e39),[0,1.99,-.185]);
 const cap=add(new THREE.SphereGeometry(.202,16,10,0,Math.PI*2,0,Math.PI*.55),hairMat,[0,2.18,.005]);cap.scale.set(.94,.72,.94);
 // Rear hair mass and a short fringe.
 add(new THREE.SphereGeometry(.17,12,10),hairMat,[0,2.08,.13]).scale.set(1,.75,.72);
 add(new THREE.BoxGeometry(.18,.045,.045),hairMat,[0,2.17,-.176]);
 // Shirt number on the back and front.
 const number=add(new THREE.BoxGeometry(.22,.22,.018),trim,[0,1.43,.266]);
 const frontMark=add(new THREE.BoxGeometry(.12,.12,.018),trim,[0,1.49,-.273]);
 // Articulated arms with shoulder, upper arm, elbow, forearm and hand groups.
 const arms=[],legs=[];
 for(const side of [-1,1]){
   const arm=new THREE.Group();arm.position.set(side*.37,1.62,0);group.add(arm);
   add(new THREE.SphereGeometry(.115,12,10),shirt,[0,0,0],arm);
   const upper=add(new THREE.CapsuleGeometry(.085,.28,4,8),shirt,[side*.035,-.22,0],arm);upper.rotation.z=side*-.12;
   add(new THREE.SphereGeometry(.075,10,8),skinMat,[side*.055,-.43,0],arm);
   const fore=add(new THREE.CapsuleGeometry(.067,.25,4,8),skinMat,[side*.07,-.59,-.005],arm);fore.rotation.z=side*.08;
   add(new THREE.SphereGeometry(.075,10,8),skinMat,[side*.075,-.77,-.015],arm);
   arms.push(arm);
   const leg=new THREE.Group();leg.position.set(side*.145,.88,0);group.add(leg);
   add(new THREE.CapsuleGeometry(.105,.34,5,9),shorts,[0,-.19,0],leg);
   const knee=new THREE.Group();knee.position.y=-.42;leg.add(knee);
   add(new THREE.SphereGeometry(.075,10,8),skinMat,[0,0,-.005],knee);
   add(new THREE.CapsuleGeometry(.073,.34,5,9),sockMat,[0,-.25,0],knee);
   const boot=add(new THREE.BoxGeometry(.16,.095,.29),bootMat,[0,-.49,-.075],knee);boot.rotation.x=-.08;
   add(new THREE.BoxGeometry(.165,.024,.16),trim,[0,-.535,-.09],knee);
   legs.push({hip:leg,knee});
 }
 const selectionRing=new THREE.Mesh(new THREE.TorusGeometry(.58,.045,6,28),new THREE.MeshBasicMaterial({color:0xb7f36b,transparent:true,opacity:.95}));selectionRing.rotation.x=Math.PI/2;selectionRing.position.y=.08;selectionRing.visible=false;group.add(selectionRing);
 group.scale.setScalar(keeper?1.02:.95+(index%4)*.025);group.position.set(x,0,z);scene.add(group);
 const p={g:group,team,side,index,keeper,selectionRing,stamina:100,slide:0,skill:0,home:new THREE.Vector3(x,0,z),cool:0,fouls:0,yellowCards:0,sentOff:false,aiActionCooldown:0,aiFoulCooldown:0,headerCooldown:0,jumpTime:0,throwTime:0,diveTime:0,diveCooldown:0,diveDirection:0,arms,legs,animPhase:Math.random()*6};
 players.push(p);return p
}
function createReferee(){
 const group=new THREE.Group(),black=M(0x18212a,.62),yellow=M(0xf0c83e,.58),skinTone=M(0xb77d5b,.78);
 const add=(geometry,material,position,parent=group)=>{const mesh=new THREE.Mesh(geometry,material);mesh.position.set(...position);mesh.castShadow=true;mesh.receiveShadow=true;parent.add(mesh);return mesh};
 add(new THREE.CapsuleGeometry(.27,.48,5,10),black,[0,1.3,0]);
 add(new THREE.BoxGeometry(.08,.5,.025),yellow,[.2,1.32,-.02]);
 add(new THREE.SphereGeometry(.18,14,12),skinTone,[0,1.88,0]);
 add(new THREE.SphereGeometry(.19,12,8,0,Math.PI*2,0,Math.PI*.5),black,[0,1.98,.01]);
 const arms=[];
 for(const side of [-1,1]){
  const arm=new THREE.Group();arm.position.set(side*.31,1.56,0);group.add(arm);
  add(new THREE.CapsuleGeometry(.065,.36,4,8),black,[side*.035,-.25,0],arm);
  add(new THREE.SphereGeometry(.065,8,8),skinTone,[side*.04,-.48,0],arm);
  arms.push(arm);
 }
 for(const side of [-1,1]){
  const leg=new THREE.Group();leg.position.set(side*.12,.91,0);group.add(leg);
  add(new THREE.CapsuleGeometry(.085,.42,4,8),black,[0,-.28,0],leg);
  add(new THREE.BoxGeometry(.13,.08,.25),black,[0,-.55,-.05],leg);
 }
 const card=add(new THREE.BoxGeometry(.2,.3,.025),yellow,[0,-.47,-.08],arms[1]);
 card.visible=false;group.position.set(0,0,5);scene.add(group);
 return {g:group,arms,card,target:new THREE.Vector3(0,0,5),cardTime:0,cardColour:0xf0c83e};
}
const referee=createReferee();
const aimReticle=new THREE.Group();
const reticleRing=new THREE.Mesh(new THREE.TorusGeometry(.34,.045,6,24),new THREE.MeshBasicMaterial({color:0xb7f36b,depthTest:false}));
reticleRing.rotation.y=Math.PI/2;aimReticle.add(reticleRing);aimReticle.visible=false;scene.add(aimReticle);
const formation=[[-26,0],[-20,-13],[-20,0],[-20,13],[-8,-9],[-8,9]];
function setupTeams(){for(const oldPlayer of players){releaseFootballer(oldPlayer);scene.remove(oldPlayer.g);oldPlayer.g.traverse(node=>{if(node.geometry)node.geometry.dispose();if(node.material){if(Array.isArray(node.material))node.material.forEach(m=>m.dispose());else node.material.dispose()}})}players.length=0;teamA.length=0;teamB.length=0;keepers.length=0;let A=teams[chosen],B=teams[opponent];for(let i=0;i<6;i++){let [x,z]=formation[i];teamA.push(makePlayer(A,i,x,z,false,0));teamB.push(makePlayer(B,i,-x,-z,false,1))}keepers.push(makePlayer({...A,colour:0xf2c84b,trim:0x20252c},7,-31,0,true,0),makePlayer({...B,colour:0x36c984,trim:0x102c25},7,31,0,true,1));loadFootballer().then(asset=>{for(const player of players)attachFootballer(player,asset)}).catch(error=>console.warn('Footballer asset unavailable; using procedural players',error))}
let user=null,controlled=0,score=[0,0],clock=120,half=1,phase='menu',shotCharge=0,spaceHeld=false,ballVel=new THREE.Vector3(),ballReleaseTime=0,lastTouch=0,lastTouchPlayer=null,offsideCandidates=new Set(),offsideSide=null,stamina=100,abilityCool=0,abilityTime=0,toastTime=0,celebrateTime=0,celebrationTime=0,celebrationElapsed=0,celebrationScorer=null,celebrationOrigin=null,replayTime=0,stats=createMatchStats(),eventText='',replayBuffer=[],replayFrames=[],replayAccumulator=0,replayIndex=0;
let pauseMode=false,pausedPhase='play';
let kickoffSide=0,kickoffIdle=0,restartKind='',restartSide=0,restartIdle=0,replayKickoffSide=1,setPieceHold=0;
const cameraModes=[{id:'broadcast',label:'Broadcast'},{id:'action',label:'Action'},{id:'tactical',label:'Tactical'}];
let cameraModeIndex=0,manualControlUntil=0,autoSwitchCooldown=0,autoSwitchAccumulator=0;
let tacticIndex=0,supportRunner=null,supportTime=0,supportCooldown=0,shootout=null;
function syncSelectedPlayerHUD(){
 if(!user)return;
 const label=selectedPlayerLabel(user,user.team);
 $('playerName').textContent=label;
 $('playerRating').textContent=playerRating(user);
 $('playerRole').textContent=playerRoles[user.keeper?6:user.index]||'GK';
 $('playerCards').textContent=`${user.yellowCards||0}Y · ${user.sentOff?'RED':'0R'}`;
 playerTagContext.clearRect(0,0,playerTagCanvas.width,playerTagCanvas.height);
 playerTagContext.fillStyle='rgba(5,17,23,.88)';
 playerTagContext.fillRect(0,8,playerTagCanvas.width,80);
 playerTagContext.strokeStyle='#b7f36b';playerTagContext.lineWidth=5;
 playerTagContext.strokeRect(3,10,playerTagCanvas.width-6,76);
 playerTagContext.fillStyle='#ffffff';playerTagContext.font='900 40px Arial';
 playerTagContext.textAlign='center';playerTagContext.textBaseline='middle';
 playerTagContext.fillText(label,playerTagCanvas.width/2,49,playerTagCanvas.width-28);
 playerTagTexture.needsUpdate=true;
 selectionMarker.visible=true;
}
function announce(s,d=2){$('event').textContent=s;$('event').style.opacity=1;toastTime=d}
function updateCardUI(){
 for(const [side,id] of [[0,'homeCards'],[1,'awayCards']]){
  const text=`${stats.yellowCards[side]?`Y ${stats.yellowCards[side]}`:''}${stats.yellowCards[side]&&stats.redCards[side]?' · ':''}${stats.redCards[side]?`R ${stats.redCards[side]}`:''}`;
  $(id).textContent=text;
  $(id).setAttribute('aria-label',`${stats.yellowCards[side]} yellow cards, ${stats.redCards[side]} red cards`);
 }
}
function scoreUI(){$('score').textContent=score[0]+' — '+score[1];$('homeName').textContent=teams[chosen].short;$('awayName').textContent=teams[opponent].short;$('homeBadge').textContent=teams[chosen].short.slice(0,1);$('awayBadge').textContent=teams[opponent].short.slice(0,1);$('homeBadge').style.backgroundColor='#'+teams[chosen].colour.toString(16).padStart(6,'0');$('awayBadge').style.backgroundColor='#'+teams[opponent].colour.toString(16).padStart(6,'0');$('homeName').style.color='#'+teams[chosen].colour.toString(16).padStart(6,'0');$('awayName').style.color='#'+teams[opponent].colour.toString(16).padStart(6,'0');updateCardUI()}
function hideOverlay(){ $('overlay').style.display='none'}
function resetPanelStyle(){
 document.body.classList.remove('home-screen','settings-open');
 $('panel').classList.remove('home-panel','settings-panel');
 $('panel').removeAttribute('aria-labelledby');
}
function applyGraphicsQuality(quality){
 const settings=normalizeGameSettings({quality,crowdAudio:gameSettings.crowdAudio});
 gameSettings.quality=settings.quality;
 renderer.setPixelRatio(graphicsPixelRatio(gameSettings.quality,devicePixelRatio,matchMedia('(pointer:coarse)').matches));
 renderer.shadowMap.enabled=gameSettings.quality!=='low';
 const shadowSize=gameSettings.quality==='high'?1536:gameSettings.quality==='low'?512:1024;
 sun.castShadow=renderer.shadowMap.enabled;
 sun.shadow.mapSize.set(shadowSize,shadowSize);
 renderer.shadowMap.needsUpdate=true;
 renderer.setSize(innerWidth,innerHeight);
}
function panelMenu(){
 phase='menu';pauseMode=false;resetPanelStyle();document.body.classList.remove('match-active','shootout-active');document.body.classList.add('home-screen');$('overlay').style.display='grid';
 const panel=$('panel');
 panel.classList.add('home-panel');
 panel.innerHTML=`<img class="home-art" src="/assets/ngwu-fc-home.jpg" alt="" aria-hidden="true"><nav class="home-nav" aria-label="Main menu"><button class="home-hotspot" data-home-action="start" type="button" aria-label="Start game"><span class="home-hotspot__copy"><b>START GAME</b><small>Jump into the action</small></span></button><button class="home-hotspot" data-home-action="tournaments" type="button" aria-label="Tournaments"><span class="home-hotspot__copy"><b>TOURNAMENTS</b><small>Compete for glory</small></span></button><button class="home-hotspot" data-home-action="team" type="button" aria-label="My team"><span class="home-hotspot__copy"><b>MY TEAM</b><small>Manage your squad</small></span></button><button class="home-hotspot" data-home-action="leaderboards" type="button" aria-label="Leaderboards"><span class="home-hotspot__copy"><b>LEADERBOARDS</b><small>See who's the best</small></span></button><button class="home-hotspot" data-home-action="rewards" type="button" aria-label="Rewards"><span class="home-hotspot__copy"><b>REWARDS</b><small>Claim your rewards</small></span></button><button class="home-hotspot" data-home-action="quit" type="button" aria-label="Quit game"><span class="home-hotspot__copy"><b>QUIT</b><small>Exit the game</small></span></button></nav><nav class="home-utility" aria-label="Player and game options"><button data-home-action="team" type="button" aria-label="Player profile and team"><span class="home-utility__icon" aria-hidden="true">♙</span><span class="home-utility__copy">PLAYER · LV. 1</span></button><button data-home-action="notifications" type="button" aria-label="Notifications"><span class="home-utility__icon" aria-hidden="true">♧</span><span class="home-utility__copy">NOTIFICATIONS</span></button><button data-home-action="settings" type="button" aria-label="Settings"><span class="home-utility__icon" aria-hidden="true">⚙</span><span class="home-utility__copy">SETTINGS</span></button><button class="home-footer-link" data-home-action="controls" type="button" aria-label="View keyboard controls"><span class="home-utility__copy">CONTROLS</span></button></nav>`;
 const homeActions={
  start:()=>{activeMode='kickoff';teamScreen()},
  tournaments:()=>homeNotice('TOURNAMENTS','Tournament mode is not available in this build yet.'),
  team:teamScreen,
  leaderboards:()=>homeNotice('LEADERBOARDS','Leaderboards are not available in this build yet.'),
  rewards:()=>homeNotice('REWARDS','Rewards are not available in this build yet.'),
  quit:()=>homeNotice('EXIT GAME','To leave the game, close this browser tab.'),
  notifications:()=>homeNotice('NOTIFICATIONS','There are no notifications in this game build.'),
  settings:settingsScreen,
  controls:controlsScreen,
 };
 panel.querySelectorAll('[data-home-action]').forEach(button=>{
  button.addEventListener('click',()=>homeActions[button.dataset.homeAction]());
 });
}
function homeNotice(title,message){
 phase='menu';resetPanelStyle();
 $('overlay').style.display='grid';
 $('panel').innerHTML=`<div class="brand">NGWU FC · MATCH DAY</div><h1>${title}</h1><p class="muted">${message}</p><div class="actions"><button id="backMenu">BACK TO HOME</button></div>`;
 $('backMenu').onclick=panelMenu;
}
function controlsScreen(){
 phase='controls';resetPanelStyle();$('overlay').style.display='grid';
 $('panel').innerHTML=`<div class="brand">NGWU FC · MATCH MANUAL</div><h1>CONTROLS</h1><p class="muted"><b>WASD</b> movement · <b>SHIFT</b> sprint · <b>E</b> pass · <b>Q</b> through ball · <b>Hold SPACE</b> charge / release shoot · <b>H</b> header · <b>F</b> skill · <b>C</b> slide tackle · <b>X</b> call support · <b>T</b> change tactic · <b>TAB</b> switch to the nearest teammate · tap a player or minimap dot to select · <b>ESC</b> pause · <b>R</b> restart. In a shootout, use <b>A/D</b> to aim left/right, <b>W/S</b> to aim high/low, then hold/release <b>SPACE</b>. Star ability: <b>G</b>.</p><div class="actions"><button id="back">BACK TO HOME</button></div>`;
 $('back').onclick=panelMenu;
}
function settingsScreen(){
 phase='settings';resetPanelStyle();document.body.classList.add('settings-open');$('overlay').style.display='grid';
 const panel=$('panel');panel.classList.add('settings-panel');panel.setAttribute('aria-labelledby','settingsHeading');
 panel.innerHTML=`<div class="settings-kicker"><span aria-hidden="true"></span> GAME PREFERENCES</div><header class="settings-heading"><div><h1 id="settingsHeading">SETTINGS</h1><p>Make the match feel right for your setup.</p></div><span class="settings-applied"><i aria-hidden="true"></i> CHANGES APPLY INSTANTLY</span></header><div class="settings-grid"><section class="settings-card"><div class="settings-card-head"><span class="settings-icon" aria-hidden="true">◈</span><div><h2>VISUALS &amp; PERFORMANCE</h2><p>Choose the right balance for your device.</p></div></div><label class="quality-field" for="qualitySelect"><span>GRAPHICS QUALITY</span><select id="qualitySelect"><option value="low">LOW · PERFORMANCE</option><option value="balanced">BALANCED · RECOMMENDED</option><option value="high">HIGH · DETAIL</option></select></label></section><section class="settings-card"><div class="settings-card-head"><span class="settings-icon audio" aria-hidden="true">♫</span><div><h2>STADIUM AUDIO</h2><p>Set the crowd atmosphere for your match.</p></div></div><div class="settings-toggle"><div><b>CROWD SOUND</b><small>Procedural stadium ambience</small></div><button id="crowdAudioToggle" class="settings-switch" type="button" aria-pressed="${gameSettings.crowdAudio}">${gameSettings.crowdAudio?'ON':'OFF'}</button></div></section></div><section class="settings-controls" aria-labelledby="matchControlsHeading"><div class="settings-controls-head"><div><h2 id="matchControlsHeading">MATCH CONTROLS</h2><p>Quick reference while you play</p></div><span>KEYBOARD + TOUCH</span></div><div class="settings-keys"><div class="settings-key"><kbd>WASD</kbd><span>MOVE</span></div><div class="settings-key"><kbd>E</kbd><span>PASS</span></div><div class="settings-key"><kbd>SPACE</kbd><span>SHOOT</span></div><div class="settings-key"><kbd>C</kbd><span>TACKLE</span></div></div></section><footer class="settings-footer"><span>Settings take effect immediately.</span><button id="settingsBack" type="button">DONE <span aria-hidden="true">→</span></button></footer>`;
 $('qualitySelect').add(new Option('ULTRA · MAXIMUM','ultra'));
 $('qualitySelect').value=gameSettings.quality;
 $('qualitySelect').addEventListener('change',event=>applyGraphicsQuality(event.currentTarget.value));
 $('crowdAudioToggle').addEventListener('click',()=>{
  gameSettings.crowdAudio=!gameSettings.crowdAudio;
  crowdAudio.setEnabled(gameSettings.crowdAudio);
  $('crowdAudioToggle').textContent=gameSettings.crowdAudio?'ON':'OFF';
  $('crowdAudioToggle').setAttribute('aria-pressed',String(gameSettings.crowdAudio));
 });
 $('settingsBack').onclick=panelMenu;
}
function teamScreen(){
 phase='select';resetPanelStyle();$('overlay').style.display='grid';
 const rows=rosterRows(teams[chosen]);
 $('panel').innerHTML=`<div class="brand">CHOOSE YOUR SIDE</div><h1>CLUB SELECT</h1><p class="muted">Choose a club and match format. Player roles and overall ratings are shown for your starting seven.</p><div class="teams">${teams.map((t,i)=>`<div class="teamcard ${i===chosen?'selected':''}" data-team="${i}"><div class="badge" style="background:#${t.colour.toString(16).padStart(6,'0')}">${t.short.slice(0,1)}</div><strong>${t.name} · ${teamAverage(t)} OVR</strong><small>STAR: ${t.star}<br>${t.ability}<br>${t.desc}<br>Identity: ${t.style}</small></div>`).join('')}</div><div class="mode-picker"><button data-mode="kickoff" class="${activeMode==='kickoff'?'selected':''}">KICK OFF MATCH</button><button class="secondary ${activeMode==='shootout'?'selected':''}" data-mode="shootout">PENALTY SHOOTOUT</button></div><div class="lineup-card"><div class="lineup-head"><span>${teams[chosen].short} · STARTING 7</span><span>AVG ${teamAverage(teams[chosen])} OVR</span></div><div class="lineup-grid">${rows.map(row=>`<div class="lineup-row"><span><small>${row.role}</small> ${row.name}</span><b>${row.rating}</b></div>`).join('')}</div></div><div class="actions"><button id="selectStart">CONFIRM & PLAY</button><button class="secondary" id="backMenu">BACK</button></div>`;
 document.querySelectorAll('[data-team]').forEach(el=>el.onclick=()=>{chosen=+el.dataset.team;opponent=(chosen+1)%4;teamScreen()});
 document.querySelectorAll('[data-mode]').forEach(el=>el.onclick=()=>{activeMode=el.dataset.mode;teamScreen()});
 $('selectStart').onclick=startMatch;$('backMenu').onclick=panelMenu;
}
function transition(title,body,button,callback){phase='pause';pauseMode=false;$('overlay').style.display='grid';$('panel').innerHTML=`<div class="brand">STRIKE 27 · MATCH DAY</div><h1>${title}</h1><p class="muted">${body}</p><div class="actions"><button id="continue">${button}</button></div>`;$('continue').onclick=callback}
function togglePause(){
 if(phase==='play'||phase==='shootout'){
  pausedPhase=phase;phase='pause';pauseMode=true;clearPressedControls();$('overlay').style.display='grid';
  $('panel').innerHTML='<div class="brand">STRIKE 27 · MATCH DAY</div><h1>PAUSED</h1><p class="muted">The match clock and players are paused.</p><div class="actions"><button id="resumeMatch">RESUME MATCH</button><button class="secondary" id="quitMatch">QUIT TO MENU</button></div>';
  $('resumeMatch').onclick=togglePause;$('quitMatch').onclick=panelMenu;
 }else if(phase==='pause'&&pauseMode){phase=pausedPhase;pauseMode=false;hideOverlay()}
}
function resetPositions(){
 for(const p of [...teamA,...teamB]){
  const [x,z]=formation[p.index];
  p.g.position.set(p.side===0?x:-x,0,p.side===0?z:-z);
  p.g.rotation.y=p.side===0?-Math.PI/2:Math.PI/2;
  p.g.rotation.z=0;p.slide=0;p.jumpTime=0;p.throwTime=0;p.diveTime=0;p.diveCooldown=0;p.headerCooldown=0;
  p.velocity=new THREE.Vector3();
 }
 keepers[0].g.position.set(-31,0,0);keepers[0].g.rotation.set(0,-Math.PI/2,0);
 keepers[1].g.position.set(31,0,0);keepers[1].g.rotation.set(0,Math.PI/2,0);
 for(const keeper of keepers){keeper.diveTime=0;keeper.diveCooldown=0;keeper.diveDirection=0;keeper.velocity=new THREE.Vector3()}
 ball.position.set(0,.43,0);ballVel.set(0,0,0);ballReleaseTime=0;lastTouch=0;lastTouchPlayer=null;offsideCandidates.clear();offsideSide=null;setPieceHold=0;
 controlled=0;user=teamA[0];syncSelectedPlayerHUD();
}
function beginKickoff(side){
 resetPositions();kickoffSide=side;kickoffIdle=0;restartKind='';manualControlUntil=0;autoSwitchCooldown=0;autoSwitchAccumulator=0;
 ball.position.set(0,.43,0);ballVel.set(0,0,0);
 const kickingTeam=side===0?teamA:teamB;
 const kicker=nearest(kickingTeam,ball.position,p=>!p.sentOff);
 const selected=side===0?kicker:nearest(teamA,ball.position,p=>!p.sentOff);
 if(kicker){kicker.g.position.set(side===0?-1.05:1.05,0,0);kicker.g.rotation.y=side===0?-Math.PI/2:Math.PI/2}
 if(selected){user=selected;controlled=teamA.indexOf(selected);user.velocity=new THREE.Vector3();syncSelectedPlayerHUD()}
 phase='kickoff';
 $('event').textContent=side===0?'PRESS PASS TO KICK OFF · AUTO IN 5':'OPPONENT KICK-OFF';$('event').style.opacity=1;toastTime=0;
}
function beginShootoutAttempt(side){
 const attackSign=side===0?1:-1,shooter=side===0?teamA[5]:teamB[5],keeper=side===0?keepers[1]:keepers[0];
 shootout.currentSide=side;shootout.state='ready';shootout.timer=0;shootout.aimZ=0;shootout.aimY=0;shootout.scored=null;
 ball.position.set(attackSign*25.5,.43,0);ballVel.set(0,0,0);
 shooter.g.position.set(attackSign*24.2,0,0);shooter.g.rotation.y=attackSign>0?-Math.PI/2:Math.PI/2;
 keeper.g.position.set(attackSign*31,0,0);keeper.g.rotation.y=attackSign>0?Math.PI/2:-Math.PI/2;
 user=side===0?shooter:keepers[0];controlled=teamA.indexOf(user);user.velocity=new THREE.Vector3();syncSelectedPlayerHUD();
 referee.target.set(attackSign*19,0,5);aimReticle.visible=side===0;
 phase='shootout';
 updateShootoutFireButton();
 $('time').textContent=`${shootout.attempts[0]+shootout.attempts[1]+1}/10`;
 $('half').textContent='PENS';$('shootoutAim').textContent=side===0?'AIM A/D · HEIGHT W/S · HOLD SPACE TO SHOOT':'MOVE GOALKEEPER WITH A/D · AI SHOOTING';
 announce(side===0?'YOUR PENALTY · SET YOUR AIM':'OPPONENT PENALTY · MOVE YOUR GOALKEEPER',1.5);
}
function startPenaltyShootout(){
 crowdAudio.start();clearPressedControls();score=[0,0];clock=0;half=1;pauseMode=false;stats=createMatchStats();setupTeams();resetPositions();scoreUI();
 shootout={attempts:[0,0],goals:[0,0],lastSide:1,currentSide:0,state:'ready',timer:0,aimZ:0,aimY:0,scored:null};
 supportRunner=null;supportTime=0;supportCooldown=0;manualControlUntil=0;autoSwitchCooldown=0;autoSwitchAccumulator=0;
 document.body.classList.add('match-active','shootout-active');hideOverlay();beginShootoutAttempt(0);
}
function startMatch(){
 if(activeMode==='shootout'){startPenaltyShootout();return}
 crowdAudio.start();clearPressedControls();document.body.classList.remove('shootout-active');aimReticle.visible=false;
 score=[0,0];clock=120;half=1;stamina=100;abilityCool=0;abilityTime=0;pauseMode=false;celebrationScorer=null;celebrationTime=0;manualControlUntil=0;autoSwitchCooldown=0;autoSwitchAccumulator=0;stats=createMatchStats();tacticIndex=0;supportRunner=null;supportTime=0;supportCooldown=0;shootout=null;
 setupTeams();scoreUI();beginKickoff(0);document.body.classList.add('match-active');hideOverlay();updateTacticButton();
}
function restart(){if(phase==='shootout'||phase==='play'||phase==='pause'){startMatch()}}
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
function clampPlayerToPitch(player){
 player.g.position.x=clamp(player.g.position.x,-35.1,35.1);
 player.g.position.z=clamp(player.g.position.z,-21.5,21.5);
 if(Math.abs(player.g.position.x)>32.5)player.g.position.z=clamp(player.g.position.z,-3.55,3.55);
 else player.g.position.x=clamp(player.g.position.x,-32.5,32.5);
}
function move(p,dir,speed,dt){
 if(p.slide>0){p.slide-=dt;speed*=1.45}
 const v=dir.clone();v.y=0;if(v.length()>1)v.normalize();
 p.g.position.addScaledVector(v,speed*dt);clampPlayerToPitch(p);
 if(v.lengthSq()>.003)p.g.rotation.y=playerFacingRotation(v);
 animatePlayer(p,dt,speed);
}
function animatePlayer(p,dt,speed){
 if(updatePlayerAnimation(p,dt,speed)){p.g.position.y=0;return}
 if(!p.legs||!p.arms)return;
 p.animPhase+=dt*(speed>.2?Math.min(15,5+speed*1.15):2);
 const moving=Math.min(1,speed/5),swing=Math.sin(p.animPhase)*.65*moving;
 p.g.position.y=moving>.04?Math.abs(Math.sin(p.animPhase*2))*.055*moving:0;
 p.legs[0].hip.rotation.x=swing;p.legs[1].hip.rotation.x=-swing;
 p.legs[0].knee.rotation.x=Math.max(0,swing)*.8;p.legs[1].knee.rotation.x=Math.max(0,-swing)*.8;
 p.arms[0].rotation.x=-swing*.9;p.arms[1].rotation.x=swing*.9;
 p.arms[0].rotation.z=-.08;p.arms[1].rotation.z=.08;
}

function cameraRelativeDirection(x,z){
 const forward=new THREE.Vector3(0,0,-1).applyQuaternion(camera.quaternion);forward.y=0;forward.normalize();
 const right=new THREE.Vector3().crossVectors(forward,new THREE.Vector3(0,1,0)).normalize();
 const out=right.multiplyScalar(x).addScaledVector(forward,-z);if(out.lengthSq()>1)out.normalize();return out;
}
function moveControlledPlayer(x,z,sprinting,dt){
 const input=cameraRelativeDirection(x,z),moving=input.lengthSq()>.001;
 const maxSpeed=sprinting&&stamina>0?9.8:6.2;
 const target=input.multiplyScalar(moving?maxSpeed:0);
 user.velocity ||= new THREE.Vector3();
 const accel=moving?25:30;
 user.velocity.x+=(target.x-user.velocity.x)*Math.min(1,accel*dt);
 user.velocity.z+=(target.z-user.velocity.z)*Math.min(1,accel*dt);
 user.g.position.x+=user.velocity.x*dt;
 user.g.position.z+=user.velocity.z*dt;
 clampPlayerToPitch(user);
 if(moving){const desired=playerFacingRotation(input);let delta=((desired-user.g.rotation.y+Math.PI*3)%(Math.PI*2))-Math.PI;user.g.rotation.y+=delta*Math.min(1,14*dt);}animatePlayer(user,dt,Math.hypot(user.velocity.x,user.velocity.z));
}
function nearest(list,pos,filter=()=>true){return nearestPlayer(list,pos,filter)}
function ownTeam(){return user.side===0?[...teamA,keepers[0]]:[...teamB,keepers[1]]}
function ballOwner(){
 if(ballReleaseTime>0)return null;
 return nearest([...teamA,...teamB,...keepers],ball.position,p=>p.g.position.distanceTo(ball.position)<1.25);
}
function clearOffsideCandidates(){offsideCandidates.clear();offsideSide=null}
function markOffsideCandidates(side,kicker,exempt=false){
 clearOffsideCandidates();
 if(exempt)return;
 const attackers=side===0?teamA:teamB;
 const defenders=side===0?[...teamB,keepers[1]]:[...teamA,keepers[0]];
 const opponentPositions=defenders.filter(player=>!player.sentOff).map(player=>player.g.position);
 const attackSign=side===0?1:-1;
 for(const player of attackers){
  if(player!==kicker&&!player.sentOff&&isOffsidePosition(player.g.position,ball.position,opponentPositions,attackSign)){
   offsideCandidates.add(player);
  }
 }
 if(offsideCandidates.size)offsideSide=side;
}
function checkOffsideInvolvement(){
 for(const player of offsideCandidates){
  const horizontalDistance=Math.hypot(player.g.position.x-ball.position.x,player.g.position.z-ball.position.z);
  if(horizontalDistance>=1.15||ball.position.y>player.g.position.y+3.25)continue;
  const side=player.side,location={x:player.g.position.x,z:player.g.position.z};
  restartPlay('OFFSIDE',1-side,location);
  announce('OFFSIDE · INDIRECT FREE KICK',2);
  return true;
 }
 return false;
}
function positionRestartKicker(player,kind,side){
 const attackSign=side===0?1:-1,zSide=Math.sign(ball.position.z||1);
 if(player.keeper&&kind==='GOAL KICK'){
  player.g.rotation.y=side===0?-Math.PI/2:Math.PI/2;
 }else if(kind==='CORNER'){
  player.g.position.set(ball.position.x-attackSign*1.2,0,ball.position.z-zSide*1.2);
  player.g.rotation.y=playerFacingRotation({x:attackSign,z:-zSide});
 }else if(kind==='GOAL KICK'){
  const endSign=side===0?-1:1;
  player.g.position.set(ball.position.x-endSign*1.2,0,ball.position.z);
  player.g.rotation.y=side===0?-Math.PI/2:Math.PI/2;
 }else if(kind==='THROW-IN'){
  player.g.position.set(ball.position.x-attackSign*1.2,0,ball.position.z-zSide*1.1);
  player.g.rotation.y=side===0?-Math.PI/2:Math.PI/2;
 }else{
  player.g.position.set(ball.position.x-attackSign*1.2,0,ball.position.z);
  player.g.rotation.y=side===0?-Math.PI/2:Math.PI/2;
 }
 player.velocity ||= new THREE.Vector3();
 player.velocity.set(0,0,0);
}
function arrangeCornerPlayers(attackSide,kicker){
 const attackSign=attackSide===0?1:-1;
 const attackers=attackSide===0?teamA:teamB,defenders=attackSide===0?teamB:teamA;
 let receiverIndex=0;
 for(const player of attackers){
  if(player===kicker||player.sentOff)continue;
  const lane=receiverIndex%3-1,row=Math.floor(receiverIndex/3);
  player.g.position.set(attackSign*(24+row*2),0,lane*3.1);
  player.g.rotation.y=attackSign>0?-Math.PI/2:Math.PI/2;
  receiverIndex++;
 }
 defenders.filter(player=>!player.sentOff).forEach((player,index)=>{
  player.g.position.set(attackSign*(28-(index%2)*1.7),0,(index-2.5)*2.15);
  player.g.rotation.y=attackSign>0?Math.PI/2:-Math.PI/2;
 });
 setPieceHold=1.1;
}
function pass(through=false){
 const takingSetPiece=phase==='kickoff'?kickoffSide===0:phase==='restart'&&restartSide===0;
 if(phase!=='play'&&!takingSetPiece){if(user)announce('WAIT FOR PLAY TO START',.8);return}
 const setPieceKind=takingSetPiece?(phase==='kickoff'?'KICK-OFF':restartKind):null;
 const restartDistance=user.keeper&&setPieceKind==='GOAL KICK'?5:2.15;
 if(user.g.position.distanceTo(ball.position)>restartDistance){
  if(!takingSetPiece)return;
  positionRestartKicker(user,setPieceKind,phase==='kickoff'?kickoffSide:restartSide);
 }
 const mates=ownTeam().filter(player=>player!==user&&!player.sentOff);
 const attackSign=user.side===0?1:-1;
 let target=setPieceKind==='CORNER'
  ?nearest(mates,new THREE.Vector3(attackSign*25.5,0,0))
  :mates.map(player=>({
   player,
   score:player.g.position.distanceTo(user.g.position)
    +Math.max(0,(player.g.position.x-user.g.position.x)*attackSign)*(through?-.35:0)
    +Math.max(0,(user.g.position.x-player.g.position.x)*attackSign)*(through?0:1.1),
  })).sort((a,b)=>a.score-b.score)[0]?.player;
 let aim=target?.g.position.clone()||new THREE.Vector3(ball.position.x+attackSign*7,0,ball.position.z);
 if(through&&target){aim.x+=attackSign*7;aim.z+=Math.sign(target.g.position.z-user.g.position.z)*2}
 const direction=aim.sub(ball.position);direction.y=0;
 if(direction.lengthSq()<.01)direction.set(attackSign,0,0);
 if(takingSetPiece&&['CORNER','THROW-IN','GOAL KICK'].includes(setPieceKind)){
  const velocity=restartKickVelocity(setPieceKind,direction);
  ballVel.set(velocity.x,velocity.y,velocity.z);
  if(setPieceKind==='THROW-IN'){
   const throwDirection=direction.clone().normalize();
   user.g.rotation.y=playerFacingRotation(throwDirection);
   ball.position.set(user.g.position.x+throwDirection.x*.2,2.08,user.g.position.z+throwDirection.z*.2);
   user.throwTime=.5;
  }
 }else{
  direction.normalize();ballVel.copy(direction.multiplyScalar(through?17:13));ballVel.y=.8;
 }
 markOffsideCandidates(user.side,user,takingSetPiece&&isOffsideExemptRestart(setPieceKind));
 ballReleaseTime=.38;
 lastTouch=user.side;lastTouchPlayer=user;stats.passes[user.side]++;
  playPlayerAction(user,'pass');
 if(takingSetPiece)phase='play';
 announce(setPieceKind==='CORNER'&&takingSetPiece?'CORNER CROSS · ATTACK THE BALL'
  :setPieceKind==='THROW-IN'&&takingSetPiece?'THROW-IN · ATTACK THE BALL'
   :setPieceKind==='GOAL KICK'&&takingSetPiece?'GOAL KICK':'PASS',1.1);
}
function shoot(){
 if(phase==='shootout'){if(shootout?.state==='ready'&&shootout.currentSide===0)launchShootoutShot(true);return}
 const takingRestart=phase==='restart'&&restartSide===0;
 if(!user)return;
 if(phase!=='play'&&!takingRestart){announce('WAIT FOR PLAY TO START',.8);return}
 if(user.g.position.distanceTo(ball.position)>2.2){
  if(!takingRestart){announce('GET CLOSER TO THE BALL',.8);return}
  positionRestartKicker(user,restartKind,restartSide);
 }
 if(takingRestart&&restartKind==='OFFSIDE'){
  shotCharge=0;$('fill').style.width='0%';
  announce('INDIRECT FREE KICK · PASS FIRST',1.2);
  return;
 }
 const charge=clamp(shotCharge,0,1),power=15+charge*16+(abilityTime>0?7:0);
 const facing=playerFacingDirection(user.g.rotation.y),dir=new THREE.Vector3(facing.x,0,facing.z);
 const aimX=(keys.d?1:0)-(keys.a?1:0),aimZ=(keys.s?1:0)-(keys.w?1:0);
 if(Math.abs(aimX)+Math.abs(aimZ)>.1){const aim=cameraRelativeDirection(aimX,aimZ);dir.lerp(aim,.38).normalize()}
 ball.position.x=user.g.position.x+dir.x*.9;ball.position.z=user.g.position.z+dir.z*.9;
 markOffsideCandidates(user.side,user,takingRestart&&isOffsideExemptRestart(restartKind));
 ballVel.copy(dir.multiplyScalar(power));ballVel.y=2+charge*3;
 ballReleaseTime=.38;
 lastTouch=user.side;lastTouchPlayer=user;stats.shots[user.side]++;shotCharge=0;
  playPlayerAction(user,'shoot');
 if(takingRestart)phase='play';
 $('fill').style.width='0%';announce('SHOT!',.8)
}
function launchShootoutShot(userShot){
 if(!shootout||shootout.state!=='ready')return;
 const side=shootout.currentSide,attackSign=side===0?1:-1;
 const shooter=side===0?teamA[5]:teamB[5],keeper=side===0?keepers[1]:keepers[0];
 let aimZ,aimY,power;
 if(userShot){
  aimZ=shootout.aimZ;aimY=shootout.aimY;power=21+clamp(shotCharge,0,1)*10+playerRating(shooter)*.025;
 }else{
  aimZ=Math.abs(keeper.g.position.z)<.7?(shootout.attempts[side]%2===0?.68:-.68):-Math.sign(keeper.g.position.z)*.7;
  aimY=.05;power=21+playerRating(shooter)*.07;
 }
 ball.position.set(shooter.g.position.x+attackSign*.8,.45,shooter.g.position.z);
 ballVel.set(attackSign*power,1.45+aimY*2.2,aimZ*power*.31);
 lastTouch=side;lastTouchPlayer=shooter;stats.shots[side]++;shotCharge=0;$('fill').style.width='0%';
 shootout.state='flight';shootout.timer=0;shootout.aimZ=aimZ;shootout.aimY=aimY;
 aimReticle.visible=false;announce(userShot?'PENALTY SHOT!':'OPPONENT SHOOTS!',.9);
}
function resolveShootoutAttempt(scored,reason){
 if(!shootout||shootout.state!=='flight')return;
 const side=shootout.currentSide;shootout.attempts[side]++;shootout.lastSide=side;shootout.scored=scored;shootout.state='result';shootout.timer=1.35;
 if(scored){shootout.goals[side]++;announce(`GOAL · ${teams[side===0?chosen:opponent].short}`,1.35)}
 else announce(reason==='saved'?'SAVED BY THE GOALKEEPER':'PENALTY MISSED',1.35);
 score=[...shootout.goals];scoreUI();
 $('time').textContent=`${shootout.attempts[0]+shootout.attempts[1]}/10`;$('half').textContent='PENS';
}
function finishShootout(winner){
 phase='full';aimReticle.visible=false;document.body.classList.remove('shootout-active');
 $('shootoutFire').style.display='none';
 const winnerName=teams[winner===0?chosen:opponent].name,scoreline=`${teams[chosen].short} ${shootout.goals[0]} — ${shootout.goals[1]} ${teams[opponent].short}`;
 $('overlay').style.display='grid';$('panel').innerHTML=`<div class="brand">STRIKE 27 · PENALTY SHOOTOUT</div><h1>${winnerName} WIN</h1><p class="muted">${scoreline}<br>Attempts: ${shootout.attempts[0]} — ${shootout.attempts[1]} · Saves: ${stats.saves[0]} — ${stats.saves[1]}</p><div class="actions"><button id="shootoutAgain">PLAY AGAIN</button><button id="shootoutMenu" class="secondary">MAIN MENU</button></div>`;
 $('shootoutAgain').onclick=startMatch;$('shootoutMenu').onclick=panelMenu;
}
function tickShootout(dt){
 if(!shootout)return;
 if(shootout.state==='ready'){
  shootout.timer+=dt;
  if(shootout.currentSide===0){
   shootout.aimZ=clamp(shootout.aimZ+((keys.d?1:0)-(keys.a?1:0)+joyX)*dt*.72,-1,1);
   shootout.aimY=clamp(shootout.aimY+((keys.w?1:0)-(keys.s?1:0)-joyY)*dt*.58,-.55,.55);
   if(spaceHeld){shotCharge=clamp(shotCharge+dt*.7,0,1);$('fill').style.width=`${shotCharge*100}%`}
   aimReticle.position.set(33.2,1.05+shootout.aimY,shootout.aimZ*3.2);
   $('shootoutAim').textContent=`AIM ${shootout.aimZ<-.25?'LEFT':shootout.aimZ>.25?'RIGHT':'CENTER'} · ${shootout.aimY>.22?'HIGH':shootout.aimY<-.22?'LOW':'MID'} · HOLD SPACE`;
   if(shootout.timer>=8&&!spaceHeld){shotCharge=.35;launchShootoutShot(true)}
  }else{
   const keeper=keepers[0],lateral=(keys.d?1:0)-(keys.a?1:0)+joyX;
   keeper.g.position.z=clamp(keeper.g.position.z+lateral*5*dt,-3.3,3.3);
   if(shootout.timer>=1.8)launchShootoutShot(false);
  }
 }else if(shootout.state==='flight'){
  shootout.timer+=dt;
  const side=shootout.currentSide,attackSign=side===0?1:-1,keeper=side===0?keepers[1]:keepers[0],previousX=ball.position.x;
  if(side===1){const lateral=(keys.d?1:0)-(keys.a?1:0)+joyX;keeper.g.position.z=clamp(keeper.g.position.z+lateral*5*dt,-3.3,3.3)}
  else{
   const timeToLine=Math.max(0,(keeper.g.position.x-ball.position.x)/(ballVel.x||attackSign));
   const targetZ=clamp(ball.position.z+ballVel.z*timeToLine,-3.5,3.5),step=(3.4+playerRating(keeper)*.035)*dt;
   keeper.g.position.z+=clamp(targetZ-keeper.g.position.z,-step,step);
  }
  physics(dt);
  if(phase==='shootout'&&shootout.state==='flight'){
   const crossedKeeper=(previousX-keeper.g.position.x)*attackSign<0&&(ball.position.x-keeper.g.position.x)*attackSign>=0;
   if(crossedKeeper&&ball.position.y<2.2&&Math.abs(ball.position.z-keeper.g.position.z)<.9+playerRating(keeper)*.008){
    ballVel.set(-attackSign*5,1,(ball.position.z-keeper.g.position.z)*2);stats.saves[keeper.side]++;keeper.g.rotation.z=attackSign*.65;announce('DIVING SAVE!',.8);resolveShootoutAttempt(false,'saved');
   }else if(shootout.timer>=3.2)resolveShootoutAttempt(false,'missed');
  }
 }else if(shootout.state==='result'){
  shootout.timer-=dt;
  if(shootout.timer<=0){
   const winner=shootoutWinner(shootout.attempts,shootout.goals);
   if(winner!==null)finishShootout(winner);
   else beginShootoutAttempt(nextShootoutSide(shootout.attempts,shootout.lastSide));
  }
 }
 const crowdHeat=shootout.state==='result'&&shootout.scored?1:clamp((Math.abs(ball.position.x)-12)/22,0,1)*.45;
 animateCrowd(crowd,performance.now()/1000,crowdHeat);crowdAudio.update(crowdHeat);
 $('time').textContent=`${shootout.attempts[0]+shootout.attempts[1]+1}/10`;$('half').textContent='PENS';
 updateReferee(dt);updateSupportButton();updateShootoutFireButton();
}
function skill(){if(phase!=='play'||abilityCool>0)return;let d=new THREE.Vector3((keys.d?1:0)-(keys.a?1:0),0,(keys.s?1:0)-(keys.w?1:0));if(d.lengthSq()<.1){const facing=playerFacingDirection(user.g.rotation.y);d.set(facing.x,0,facing.z)}d.normalize();user.g.position.addScaledVector(d,3.2);abilityCool=4;abilityTime=teams[chosen].ability==='PHANTOM DRIBBLE'?1.4:.7;announce('SKILL MOVE',.8)}
function activateStar(){if(phase!=='play'||abilityCool>0)return;abilityCool=12;abilityTime=4;announce(teams[chosen].ability+'!',1.5)}
function canHeader(player){
 const horizontalDistance=Math.hypot(player.g.position.x-ball.position.x,player.g.position.z-ball.position.z);
 return !player.keeper&&!player.sentOff&&ball.position.y>player.g.position.y+1.3
  &&ball.position.y<player.g.position.y+3.25&&horizontalDistance<1.65;
}
function performHeader(player,manual=true){
 if(phase!=='play'||!player||player.headerCooldown>0||!canHeader(player))return false;
 const attackSign=player.side===0?1:-1;
 let direction;
 if(manual){
  const facing=playerFacingDirection(player.g.rotation.y);
  direction=new THREE.Vector3(facing.x,0,facing.z);
 }else direction=new THREE.Vector3(attackSign,0,clamp((ball.position.z-player.g.position.z)*.12,-.35,.35));
 const aimX=(keys.d?1:0)-(keys.a?1:0),aimZ=(keys.s?1:0)-(keys.w?1:0);
 if(manual&&Math.abs(aimX)+Math.abs(aimZ)>.1)direction.lerp(cameraRelativeDirection(aimX,aimZ),.42);
 direction.y=0;direction.normalize();
 const velocity=restartKickVelocity('HEADER',direction);
 ball.position.set(player.g.position.x+direction.x*.5,Math.max(ball.position.y,player.g.position.y+1.8),player.g.position.z+direction.z*.5);
 markOffsideCandidates(player.side,player);
 ballVel.set(velocity.x,velocity.y,velocity.z);
 ballReleaseTime=.38;
 player.jumpTime=.5;player.headerCooldown=.9;if(!manual)player.aiActionCooldown=1;
  playPlayerAction(player,'header',.5);
 lastTouch=player.side;lastTouchPlayer=player;
 if(direction.x*attackSign>.55&&player.g.position.x*attackSign>8)stats.shots[player.side]++;
 announce(manual?'HEADER!':'AI HEADER',.9);
 return true;
}
function selectPlayer(player,manual=true){
 if(phase!=='play'||!player||player.side!==0||player.sentOff)return;
 user=player;controlled=teamA.indexOf(player);
 user.velocity ||= new THREE.Vector3();
 syncSelectedPlayerHUD();
 if(manual)manualControlUntil=performance.now()+1600;
 if(manual||toastTime<=0)announce((manual?'CONTROL: ':'AUTO CONTROL: ')+$('playerName').textContent,.65);
}
function updateTacticButton(){
 const tactic=tactics[tacticIndex];
 $('tacticButton').textContent=`TACTIC · ${tactic.label}`;
 $('tacticButton').title=`Change team tactic (T). Current: ${tactic.label}`;
}
function cycleTactic(){
 if(phase!=='play')return;
 tacticIndex=(tacticIndex+1)%tactics.length;
 updateTacticButton();announce(`TEAM TACTIC · ${tactics[tacticIndex].label}`,1.1);
}
function updateSupportButton(){
 $('supportButton').textContent=supportCooldown>0?`SUPPORT · ${Math.ceil(supportCooldown)}s`:'SUPPORT · X';
 $('supportButton').disabled=supportCooldown>0||phase!=='play';
}
function updateShootoutFireButton(){
 const button=$('shootoutFire'),available=phase==='shootout'&&shootout?.currentSide===0&&shootout.state==='ready';
 button.style.display=available?'block':'none';button.disabled=!available;
 button.textContent=spaceHeld?`SHOOT · ${Math.round(shotCharge*100)}%`:'HOLD TO SHOOT';
}
function callSupport(){
 if(phase!=='play'||supportCooldown>0)return;
 const owner=ballOwner();
 const runner=nearest(teamA.filter(player=>player!==user&&player!==owner&&!player.sentOff),user.g.position);
 if(!runner){announce('NO TEAMMATE AVAILABLE',.9);return}
 supportRunner=runner;supportTime=4.5;supportCooldown=7;
 announce(`${selectedPlayerLabel(runner,runner.team)} · SUPPORT RUN`,1.2);
 updateSupportButton();
}
function switchPlayer(){
 if(phase==='shootout')return;
 const candidates=ownTeam().filter(p=>p!==user&&!p.sentOff);
 const target=nearest(candidates,ball.position);
 if(target)selectPlayer(target);
}
function maybeAutoSwitch(dt){
 if(phase!=='play')return;
 autoSwitchCooldown=Math.max(0,autoSwitchCooldown-dt);
 if(autoSwitchCooldown>0||performance.now()<manualControlUntil)return;
 autoSwitchAccumulator+=dt;
 if(autoSwitchAccumulator<.12)return;
 autoSwitchAccumulator=0;
 const target=nearest([...teamA,keepers[0]],ball.position,p=>!p.sentOff);
 if(!target||target===user)return;
 const userDistance=user.g.position.distanceTo(ball.position);
 const targetDistance=target.g.position.distanceTo(ball.position);
 if(targetDistance+.65>=userDistance)return;
 autoSwitchCooldown=.45;
 selectPlayer(target,false);
}
const playerRaycaster=new THREE.Raycaster(),playerPointer=new THREE.Vector2();
function selectPlayerFromField(e){
 if(phase!=='play'||!renderer.domElement)return;
 const rect=renderer.domElement.getBoundingClientRect();
 playerPointer.set((e.clientX-rect.left)/rect.width*2-1,-(e.clientY-rect.top)/rect.height*2+1);
 playerRaycaster.setFromCamera(playerPointer,camera);
 const candidates=[...teamA,keepers[0]].filter(p=>!p.sentOff);
 const hit=playerRaycaster.intersectObjects(candidates.flatMap(p=>p.g.children),true)[0];
 if(!hit)return;
 let group=hit.object;while(group&&group.parent!==scene)group=group.parent;
 const player=candidates.find(p=>p.g===group);
 if(player)selectPlayer(player);
}
renderer.domElement.addEventListener('pointerdown',selectPlayerFromField);
function selectPlayerFromMinimap(e){
 if(phase!=='play')return;
 const rect=$('minimap').getBoundingClientRect(),x=(e.clientX-rect.left)/rect.width*352,y=(e.clientY-rect.top)/rect.height*210;
 const left=20,top=17,width=312,height=176;
 if(x<left||x>left+width||y<top||y>top+height)return;
 const fieldX=(x-left)/width*68-34,fieldZ=(y-top)/height*46-23;
 const player=nearest([...teamA,keepers[0]].filter(p=>!p.sentOff),new THREE.Vector3(fieldX,0,fieldZ));
 if(player)selectPlayer(player);
}
$('minimap').addEventListener('pointerdown',e=>{e.preventDefault();selectPlayerFromMinimap(e)});
function performTackle(){
 if(!user)return;
 if(phase!=='play'){announce('WAIT FOR PLAY TO START',.8);return}
 user.slide=.65;
  playPlayerAction(user,'tackle',.65);
 announce('SLIDING TACKLE',.65);
 const userFacing=playerFacingDirection(user.g.rotation.y),facing=new THREE.Vector3(userFacing.x,0,userFacing.z);
 move(user,facing,4.6,.14);
 const opponents=(user.side===0?teamB:teamA).filter(player=>!player.sentOff);
 const opponent=nearest(opponents,user.g.position);
 if(!opponent||opponent.g.position.distanceTo(user.g.position)>2.8)return;
 const distance=opponent.g.position.distanceTo(user.g.position),speed=user.velocity?.length()||0;
 const foulChance=clamp(.12+(2.8-distance)*.18+speed*.012,0,.55);
 if(distance<2.2&&Math.random()<foulChance){
  callFoul(user,opponent,{reckless:distance<1.3||speed>7.5,serious:distance<.9&&speed>8.5});
  return;
 }
 const direction=new THREE.Vector3(opponent.g.position.x-user.g.position.x,0,opponent.g.position.z-user.g.position.z);
 if(direction.lengthSq()>.01){direction.normalize();ballVel.copy(direction.multiplyScalar(10));lastTouch=user.side;lastTouchPlayer=user}
 clearOffsideCandidates();
 announce('TACKLE',.8);stats.tackles[user.side]++;
}
const keys={};addEventListener('keydown',e=>{
 const k=e.code==='Space'?' ':e.key.toLowerCase();if([' ','tab'].includes(k))e.preventDefault();
 if(k==='escape'){if(!e.repeat)togglePause();return}
 keys[k]=true;
 if(k==='tab'&&!e.repeat)switchPlayer();
 if(k==='e')pass(false);if(k==='q')pass(true);if(k==='f'&&!e.repeat)skill();
 if(k==='c'&&!e.repeat)performTackle();if(k==='h'&&!e.repeat)performHeader(user,true);
 if(k==='x'&&!e.repeat)callSupport();if(k==='t'&&!e.repeat)cycleTactic();
 if(k==='g'&&!e.repeat)activateStar();if(k==='r'&&!e.repeat)restart();
 if(k===' '&&!spaceHeld){spaceHeld=true;shotCharge=0}
});
addEventListener('keyup',e=>{const k=e.code==='Space'?' ':e.key.toLowerCase();keys[k]=false;if(k===' '&&spaceHeld){spaceHeld=false;shoot()}});
$('shootoutFire').addEventListener('pointerdown',e=>{if(phase!=='shootout'||shootout?.currentSide!==0||shootout.state!=='ready')return;e.preventDefault();$('shootoutFire').setPointerCapture(e.pointerId);spaceHeld=true;shotCharge=0});
const releaseShootoutFire=()=>{if(!spaceHeld)return;spaceHeld=false;shoot()};
$('shootoutFire').addEventListener('pointerup',releaseShootoutFire);
$('shootoutFire').addEventListener('pointercancel',releaseShootoutFire);
$('shootoutFire').addEventListener('lostpointercapture',releaseShootoutFire);
$('pauseButton').addEventListener('click',togglePause);
$('switchPlayerButton').addEventListener('click',switchPlayer);
$('supportButton').addEventListener('click',callSupport);
$('tacticButton').addEventListener('click',cycleTactic);
function updateCameraButton(){
 const mode=cameraModes[cameraModeIndex];
 $('cameraButton').textContent=`CAM ${cameraModeIndex+1}`;
 $('cameraButton').title=`Camera ${cameraModeIndex+1}: ${mode.label}`;
 $('cameraButton').setAttribute('aria-label',`Change camera view. Current: ${mode.label}`);
}
$('cameraButton').addEventListener('click',()=>{
 cameraModeIndex=(cameraModeIndex+1)%cameraModes.length;
 updateCameraButton();
 if(phase==='play')announce(`${cameraModes[cameraModeIndex].label.toUpperCase()} CAMERA`,.8);
});
updateCameraButton();
let touchVisible=innerWidth<=700 || matchMedia('(pointer:coarse)').matches
 || matchMedia('(orientation:landscape) and (max-height:520px) and (max-width:1100px)').matches;
document.body.classList.toggle('touch-hidden',!touchVisible);
$('touchToggle').textContent='TOUCH CONTROLS: '+(touchVisible?'ON':'OFF');
$('touchToggle').setAttribute('aria-pressed',String(touchVisible));
$('touchToggle').addEventListener('click',()=>{touchVisible=!touchVisible;document.body.classList.toggle('touch-hidden',!touchVisible);$('mobile').style.display=touchVisible?'block':'none';$('mobileActions').style.display=touchVisible?'block':'none';$('touchToggle').textContent='TOUCH CONTROLS: '+(touchVisible?'ON':'OFF');$('touchToggle').setAttribute('aria-pressed',String(touchVisible));});
let joyX=0,joyY=0,joyPointer=null;
const stickBase=$('stickBase'),stickKnob=$('stickKnob');if(innerWidth<=700 || matchMedia('(pointer:coarse)').matches){$('mobile').style.display='block';$('mobileActions').style.display='block';}
function updateStick(e){const r=stickBase.getBoundingClientRect(),cx=r.left+r.width/2,cy=r.top+r.height/2,limit=r.width*.34;let x=e.clientX-cx,y=e.clientY-cy,len=Math.hypot(x,y);if(len>limit){x=x/len*limit;y=y/len*limit}joyX=x/limit;joyY=y/limit;stickKnob.style.left=`${50+joyX*34}%`;stickKnob.style.top=`${50+joyY*34}%`;}
function clearStick(){joyX=0;joyY=0;joyPointer=null;stickKnob.style.left='50%';stickKnob.style.top='50%';}
stickBase.addEventListener('pointerdown',e=>{e.preventDefault();joyPointer=e.pointerId;if(e.isTrusted)stickBase.setPointerCapture(e.pointerId);updateStick(e)});
stickBase.addEventListener('pointermove',e=>{if(e.pointerId===joyPointer)updateStick(e)});
stickBase.addEventListener('pointerup',e=>{if(e.pointerId===joyPointer)clearStick()});
stickBase.addEventListener('pointercancel',clearStick);stickBase.addEventListener('lostpointercapture',clearStick);
document.querySelectorAll('#mobileActions [data-key]').forEach(b=>{const k=b.dataset.key;
 b.addEventListener('pointerdown',e=>{e.preventDefault();if(k===' '||k==='shift')b.setPointerCapture(e.pointerId);b.classList.add('active');keys[k]=true;if(k==='e')pass(false);if(k==='q')pass(true);if(k==='f')skill();if(k==='c')performTackle();if(k==='h')performHeader(user,true);if(k==='tab')switchPlayer();if(k===' '){spaceHeld=true;shotCharge=0}});
 const release=()=>{keys[k]=false;b.classList.remove('active');if(k===' '&&spaceHeld){spaceHeld=false;shoot()}};
 b.addEventListener('pointerup',release);b.addEventListener('pointercancel',release);b.addEventListener('lostpointercapture',release);
});
function clearPressedControls(){for(const key of Object.keys(keys))keys[key]=false;spaceHeld=false;shotCharge=0;$('fill').style.width='0%';clearStick();document.querySelectorAll('#mobileActions .active').forEach(button=>button.classList.remove('active'))}
window.addEventListener('blur',clearPressedControls);
document.addEventListener('visibilitychange',()=>{if(document.hidden)clearPressedControls()});
function updateReferee(dt){
 const showingCard=referee.cardTime>0;
 if(showingCard){
  referee.cardTime=Math.max(0,referee.cardTime-dt);
  referee.card.visible=referee.cardTime>0&&referee.cardColour!==0;
 }else referee.card.visible=false;
 const target=showingCard?referee.target:ball.position;
 const destination=new THREE.Vector3(clamp(target.x+2.2,-29,29),0,clamp(target.z+5,-18,18));
 referee.g.position.lerp(destination,Math.min(1,dt*(showingCard?3.2:1.4)));
 const facing=new THREE.Vector3(ball.position.x-referee.g.position.x,0,ball.position.z-referee.g.position.z);
 if(facing.lengthSq()>.05)referee.g.rotation.y=playerFacingRotation(facing);
 referee.arms[0].rotation.z=Math.sin(performance.now()/550)*.05;
 referee.arms[1].rotation.z=showingCard&&referee.card.visible?-2.25:Math.sin(performance.now()/620+1)*.05;
 if(referee.cardTime===0)referee.cardColour=0;
}
function callFoul(offender,victim,severity={}){
 if(!offender||!victim||phase!=='play')return;
 stats.fouls[offender.side]++;
 const attackSign=victim.side===0?1:-1;
 const inPenaltyArea=Math.sign(victim.g.position.x)===attackSign&&Math.abs(victim.g.position.x)>23&&Math.abs(victim.g.position.z)<9;
 const discipline=judgeFoul({fouls:offender.fouls||0,yellowCards:offender.yellowCards||0,...severity});
 offender.fouls=discipline.fouls;offender.yellowCards=discipline.yellowCards;
 if(discipline.card==='yellow'||discipline.card==='second-yellow')stats.yellowCards[offender.side]++;
 if(discipline.card==='red'||discipline.card==='second-yellow')stats.redCards[offender.side]++;
 const cardText=discipline.card==='second-yellow'?' · SECOND YELLOW · RED CARD':discipline.card==='yellow'?' · YELLOW CARD':discipline.card==='red'?' · STRAIGHT RED':'';
 referee.target.copy(offender.g.position).add(victim.g.position).multiplyScalar(.5);
 referee.cardColour=discipline.card==='red'||discipline.card==='second-yellow'?0xd8323e:discipline.card==='yellow'?0xf0c83e:0;
 referee.card.material.color.setHex(referee.cardColour||0xf0c83e);referee.cardTime=discipline.card?2.4:.65;referee.card.visible=!!discipline.card;
 if(discipline.sentOff){
  offender.sentOff=true;offender.g.visible=false;offender.velocity?.set(0,0,0);
  if(offender===user)switchPlayer();
 }
 updateCardUI();
 restartPlay(inPenaltyArea?'PENALTY':'FREE KICK',victim.side,{x:victim.g.position.x,z:victim.g.position.z});
 announce((inPenaltyArea?'PENALTY · REFEREE WHISTLE':'FOUL · REFEREE WHISTLE')+cardText,2);
}
function restartPlay(kind,side,location={}){
 phase='restart';restartKind=kind;restartSide=side;restartIdle=0;ballVel.set(0,0,0);ballReleaseTime=0;clearOffsideCandidates();
 const zSide=Math.sign(location.zSide||ball.position.z||1);
 let x=clamp(location.x??ball.position.x,-22,22),z=clamp(location.z??ball.position.z,-15,15);
 if(kind==='GOAL KICK'){x=side===0?-27:27;z=0}
 else if(kind==='CORNER'){x=location.endX??(side===0?33:-33);z=zSide*22.05}
 else if(kind==='THROW-IN'){x=clamp(location.x??ball.position.x,-32,32);z=zSide*22.1}
 else if(kind==='PENALTY'){x=side===0?27:-27;z=0}
 else if(kind==='OFFSIDE'){x=clamp(location.x??ball.position.x,-32,32);z=clamp(location.z??ball.position.z,-21,21)}
 ball.position.set(x,.43,z);
 const squad=side===0?teamA:teamB,kicker=nearest(squad,ball.position,p=>!p.sentOff);
 if(kicker)positionRestartKicker(kicker,kind,side);
 if(kind==='CORNER'&&kicker)arrangeCornerPlayers(side,kicker);
 const selected=side===0?kicker:nearest(teamA,ball.position,p=>!p.sentOff);
 if(selected){user=selected;controlled=teamA.indexOf(selected);user.velocity ||= new THREE.Vector3();syncSelectedPlayerHUD()}
 const hint=kind==='CORNER'?'PRESS PASS TO CROSS':kind==='THROW-IN'?'PRESS PASS TO THROW'
  :kind==='OFFSIDE'?'PRESS PASS · INDIRECT FREE KICK'
  :kind==='PENALTY'?'PRESS SHOOT':kind==='GOAL KICK'?'PRESS PASS TO KICK':'PRESS PASS TO TAKE';
 announce(side===0?`${kind} · ${hint}`:`${kind} · OPPONENT RESTART`,5);
}
function autoOpponentKick(side,kind){
 const squad=side===0?teamA:teamB,kicker=nearest(squad,ball.position,p=>!p.sentOff);
 if(!kicker){phase='play';return}
 if(kind!=='PENALTY')positionRestartKicker(kicker,kind,side);
 const attackSign=side===0?1:-1;
 let direction;
 if(kind==='PENALTY')direction=new THREE.Vector3(attackSign,0,0);
 else{
  const targetPosition=kind==='CORNER'?new THREE.Vector3(attackSign*25.5,0,0):kicker.g.position;
  const target=nearest(squad.filter(p=>p!==kicker&&!p.sentOff),targetPosition);
  direction=target?target.g.position.clone().sub(ball.position):new THREE.Vector3(attackSign,0,0);
  if(kind==='CORNER'&&!target)direction=new THREE.Vector3(attackSign,0,-Math.sign(ball.position.z||1));
  direction.y=0;if(direction.lengthSq()<.01)direction.set(attackSign,0,0);
 }
 if(kind!=='PENALTY'){
  const velocity=restartKickVelocity(kind,direction);
  ballVel.set(velocity.x,velocity.y,velocity.z);
 }else{
  direction.normalize();ballVel.copy(direction.multiplyScalar(24));ballVel.y=2.2;
 }
 if(kind==='CORNER'){
  const crossDirection=new THREE.Vector3(attackSign*25.5-ball.position.x,0,-ball.position.z);
  const velocity=restartKickVelocity('CORNER',crossDirection);
  ballVel.set(velocity.x,velocity.y,velocity.z);
 }
 if(kind==='THROW-IN'){
  const throwDirection=direction.clone().normalize();
  kicker.g.rotation.y=playerFacingRotation(throwDirection);
  ball.position.set(kicker.g.position.x+throwDirection.x*.2,2.08,kicker.g.position.z+throwDirection.z*.2);
  kicker.throwTime=.5;
 }
 lastTouch=side;lastTouchPlayer=kicker;
 clearOffsideCandidates();
 ballReleaseTime=.38;
 if(kind==='PENALTY')stats.shots[side]++;else stats.passes[side]++;
 phase='play';
 announce(kind==='CORNER'?'CORNER CROSS':kind==='THROW-IN'?'THROW-IN':kind==='GOAL KICK'?'GOAL KICK':kind==='KICK-OFF'?'KICK-OFF':'RESTART',1.1);
}
function goalScored(side){
 if(phase==='celebration'||phase==='replay')return;
 clearOffsideCandidates();
 score[side]++;scoreUI();
 replayKickoffSide=1-side;
 const scoringTeam=side===0?teamA:teamB;
 const attributedScorer=lastTouchPlayer?.side===side&&!lastTouchPlayer.sentOff?lastTouchPlayer:null;
 celebrationScorer=attributedScorer||nearest(scoringTeam,ball.position);
 celebrationOrigin=celebrationScorer?.g.position.clone()||ball.position.clone();
 const scorerName=celebrationScorer?(celebrationScorer.index===0?(side===0?teams[chosen].star:teams[opponent].star):`${side===0?teams[chosen].short:teams[opponent].short} ${celebrationScorer.index+10}`):(side===0?teams[chosen].star:teams[opponent].star);
 stats.goals[side].push(scorerName);phase='celebration';celebrationTime=2.8;celebrationElapsed=0;
  playPlayerAction(celebrationScorer,'celebrate',2.7);
 replayFrames=replayBuffer.slice(-24);replayIndex=0;replayTime=2.4;ballVel.set(0,0,0);
 announce(`GOAL! ${scorerName} · CELEBRATION`,2.8);
 scoringTeam.forEach(player=>player.velocity?.set(0,0,0));
}
function aiTeam(list,attackSign,dt,tactic){
 const side=list[0].side,owner=ballOwner(),hasPossession=owner?.side===side,defending=!!owner&&owner.side!==side;
 const firstDefender=defending?nearest(list,ball.position,p=>p!==user&&p!==owner&&!p.sentOff):null;
 for(const player of list){
  if(player===user||player===owner||player.sentOff)continue;
  let target;
  if(player===supportRunner&&supportTime>0)target=supportRunTarget(player,user,attackSign);
  else{
   target=formationTarget(player,attackSign,ball.position,hasPossession,defending,tactic);
   if(defending&&player===firstDefender)target.lerp(ball.position,tactic==='dropback'?.22:tactic==='attack'?.82:.52);
   else if(!owner&&player===nearest(list,ball.position,p=>p!==user&&!p.sentOff))target.lerp(ball.position,.72);
  }
  const direction=target.sub(player.g.position);
  if(direction.length()>1.05)move(player,direction,player===supportRunner?4.6:3.25,dt);
 }
}
function takeAIShot(shooter,attackSign){
 const keeper=attackSign>0?keepers[1]:keepers[0];
 const keeperSide=keeper.g.position.z;
 const lane=Math.abs(keeperSide)<.75?(shooter.index%2===0?-.7:.7):-Math.sign(keeperSide)*.72;
 const direction=new THREE.Vector3(attackSign,0,lane*.24).normalize();
 ball.position.set(shooter.g.position.x+attackSign*.8,.45,shooter.g.position.z);
 markOffsideCandidates(shooter.side,shooter);
 ballVel.copy(direction.multiplyScalar(20+playerRating(shooter)*.075));ballVel.y=2.1;
 ballReleaseTime=.38;
 lastTouch=shooter.side;lastTouchPlayer=shooter;stats.shots[shooter.side]++;
 shooter.aiActionCooldown=1.8;
}
function passAI(shooter,attackSign,squad){
 const candidates=squad.filter(player=>player!==shooter&&!player.sentOff);
 const target=candidates.sort((a,b)=>{
  const score=player=>player.g.position.distanceTo(shooter.g.position)+Math.max(0,-(player.g.position.x-shooter.g.position.x)*attackSign)*1.6;
  return score(a)-score(b);
 })[0];
 if(!target)return false;
 const direction=target.g.position.clone().sub(shooter.g.position).add(new THREE.Vector3(attackSign*2,0,0));
 direction.y=0;direction.normalize();
 ball.position.set(shooter.g.position.x+direction.x*.75,.45,shooter.g.position.z+direction.z*.75);
 markOffsideCandidates(shooter.side,shooter);
 ballVel.copy(direction.multiplyScalar(13+playerRating(shooter)*.035));ballVel.y=.7;
 ballReleaseTime=.38;
 lastTouch=shooter.side;lastTouchPlayer=shooter;stats.passes[shooter.side]++;shooter.aiActionCooldown=1.15;
 return true;
}
function updateAI(dt){
 const homeTactic=tactics[tacticIndex].id;
 const awayTactic=teams[opponent].style==='High pressing'?'attack':'balanced';
 if(setPieceHold>0)setPieceHold=Math.max(0,setPieceHold-dt);
 else{aiTeam(teamA,1,dt,homeTactic);aiTeam(teamB,-1,dt,awayTactic)}
 for(const player of [...teamA,...teamB]){
  if(player!==user&&player.headerCooldown<=0&&canHeader(player)){performHeader(player,false);break}
 }
 for(const player of [...teamA,...teamB])player.aiFoulCooldown=Math.max(0,player.aiFoulCooldown-dt);
 const currentOwner=ballOwner();
 if(currentOwner&&currentOwner!==user&&!currentOwner.sentOff&&phase==='play'){
  const attackSign=currentOwner.side===0?1:-1;
  currentOwner.aiActionCooldown=Math.max(0,currentOwner.aiActionCooldown-dt);
  const goalDistance=Math.abs(34*attackSign-currentOwner.g.position.x);
  const tactic=currentOwner.side===0?homeTactic:awayTactic;
  if(currentOwner.aiActionCooldown<=0){
   if(goalDistance<16)takeAIShot(currentOwner,attackSign);
   else if(goalDistance<23&&Math.random()<.12)takeAIShot(currentOwner,attackSign);
   else if(goalDistance>18&&Math.random()<(tactic==='attack'?.68:tactic==='dropback'?.22:.42))currentOwner.aiActionCooldown=.45;
   else if(!passAI(currentOwner,attackSign,currentOwner.side===0?teamA:teamB))currentOwner.aiActionCooldown=.45;
  }
  if(currentOwner.aiActionCooldown>0&&ballVel.length()<1){
   const laneTarget=new THREE.Vector3(attackSign,0,clamp(-currentOwner.g.position.z*.08,-.5,.5));
   move(currentOwner,laneTarget,3.5,dt);
   const facing=playerFacingDirection(currentOwner.g.rotation.y),forward=new THREE.Vector3(facing.x,0,facing.z);
   ball.position.set(currentOwner.g.position.x+forward.x*.78,.43,currentOwner.g.position.z+forward.z*.78);
   lastTouch=currentOwner.side;lastTouchPlayer=currentOwner;
  }
  const nearestDefender=nearest(currentOwner.side===0?teamB:teamA,ball.position,p=>p!==user&&!p.sentOff);
  if(nearestDefender&&nearestDefender.g.position.distanceTo(ball.position)<1.1&&nearestDefender.aiFoulCooldown<=0){
   nearestDefender.aiFoulCooldown=3.5;
   if(Math.random()<.16)callFoul(nearestDefender,currentOwner,{reckless:true});
  }
 }
 for(const keeper of keepers){
  if(keeper===user||keeper.sentOff)continue;
  keeper.diveCooldown=Math.max(0,keeper.diveCooldown-dt);
  const trajectory=predictBallAtX(ball.position,ballVel,keeper.g.position.x);
  const threat=trajectory&&trajectory.time<1.5&&Math.abs(trajectory.z)<4.8&&trajectory.y<3.4&&trajectory.y>-.8;
  const targetZ=clamp(threat?trajectory.z:ball.position.z*.32,-3.35,3.35);
  move(keeper,new THREE.Vector3(0,0,targetZ-keeper.g.position.z),threat?9.2:3.7,dt);
  keeper.g.rotation.y=keeper.side===0?-Math.PI/2:Math.PI/2;
  if(threat&&trajectory.time<.48&&Math.abs(targetZ-keeper.g.position.z)>.38&&keeper.diveCooldown<=0){
   keeper.diveTime=.44;keeper.diveDirection=Math.sign(targetZ-keeper.g.position.z)||1;keeper.diveCooldown=.9;
  }
 }
 if(!currentOwner&&ballVel.length()<1){
  for(const squad of [teamA,teamB]){
   const chaser=nearest(squad,ball.position,p=>p!==user&&!p.sentOff);
   if(chaser){const direction=ball.position.clone().sub(chaser.g.position);if(direction.length()>1.1)move(chaser,direction,3.1,dt)}
  }
 }
}
function separatePlayers(dt){
 const active=[...teamA,...teamB].filter(player=>!player.sentOff);
 for(let first=0;first<active.length;first++)for(let second=first+1;second<active.length;second++){
  const a=active[first],b=active[second];
  const offset=playerSeparationOffset(a.g.position,b.g.position,.92,dt*4,first*active.length+second);
  if(!offset)continue;
  a.g.position.x+=offset.x;a.g.position.z+=offset.z;
  b.g.position.x-=offset.x;b.g.position.z-=offset.z;
 }
 for(const player of active)clampPlayerToPitch(player);
}
function updatePlayerActionAnimations(dt){
 for(const player of players){
  player.headerCooldown=Math.max(0,player.headerCooldown-dt);
  if(player.throwTime>0){
   player.throwTime=Math.max(0,player.throwTime-dt);
   const lift=Math.sin((1-player.throwTime/.5)*Math.PI);
   player.arms[0].rotation.x=.85;player.arms[1].rotation.x=.85;
   player.arms[0].rotation.z=-.35-lift*.18;player.arms[1].rotation.z=.35+lift*.18;
  }
  if(player.jumpTime>0){
   player.jumpTime=Math.max(0,player.jumpTime-dt);
   const progress=1-player.jumpTime/.5;
   player.g.position.y=Math.max(player.g.position.y,Math.sin(progress*Math.PI)*.72);
  }
  if(player.diveTime>0){
   player.diveTime=Math.max(0,player.diveTime-dt);
   const progress=1-player.diveTime/.44;
   const intensity=Math.sin(progress*Math.PI);
   player.g.rotation.z=player.diveDirection*intensity*.62;
   player.g.position.y=Math.max(player.g.position.y,intensity*.38);
  }else if(player.keeper)player.g.rotation.z=0;
 }
}
function handleGoalkeeperSave(previousPosition){
 const current=ball.position;
 for(const keeper of keepers){
  const goalDirection=keeper.side===0?-1:1;
  if(ballVel.x*goalDirection<=0)continue;
  const contact=sweepBallAtX(previousPosition,current,keeper.g.position.x);
  if(!contact)continue;
  const {y,z}=contact;
  const diving=keeper.diveTime>0;
  if(y<.2||y>(diving?3.25:2.65)||Math.abs(z)>4.8)continue;
  if(Math.abs(z-keeper.g.position.z)>(diving?1.55:1.05))continue;
  current.x=keeper.g.position.x-goalDirection*.32;
  ballVel.x=-goalDirection*Math.max(6,Math.abs(ballVel.x)*.35);
  ballVel.z=clamp((z-keeper.g.position.z)*4+keeper.diveDirection*1.2,-10,10);
  ballVel.y=Math.max(.8,Math.abs(ballVel.y)*.32);
  stats.saves[keeper.side]++;lastTouch=keeper.side;lastTouchPlayer=keeper;
  playPlayerAction(keeper,diving?'dive':'catch',.5);
  keeper.diveTime=Math.max(keeper.diveTime,.38);
  keeper.diveDirection=Math.sign(z-keeper.g.position.z)||goalDirection;
  announce('DIVING SAVE!',.9);
  return true;
 }
 return false;
}
function physics(dt){
 const bp=ball.position;
 const previousPosition=bp.clone();
 ball.position.addScaledVector(ballVel,dt);dampVelocity(ballVel,dt);applyGravity(bp,ballVel,dt,.43);
 ball.rotation.x+=ballVel.z*dt*1.8;ball.rotation.z-=ballVel.x*dt*1.8;
 if(phase==='shootout'&&shootout?.state==='flight'){
  const attackSign=shootout.currentSide===0?1:-1;
  if(bp.x*attackSign>34.5){
   resolveShootoutAttempt(Math.abs(bp.z)<4.2&&bp.y<=2.35,'missed');
  }else if(Math.abs(bp.z)>22.8||Math.abs(bp.x)>34.5){
   resolveShootoutAttempt(false,'missed');
  }
  return;
 }
 handleGoalkeeperSave(previousPosition);
 const exit=classifyBallExit({x:bp.x,y:bp.y,z:bp.z,lastTouch});
 if(exit?.kind==='GOAL'){goalScored(exit.side);return}
 if(exit){restartPlay(exit.kind,exit.side,exit.location);return}
 if(Math.abs(bp.x)>33.8&&Math.abs(bp.z)>4.2){bp.x=Math.sign(bp.x)*33.8;ballVel.x*=-.4}
 const carrier=ballReleaseTime>0?lastTouchPlayer:ballOwner();
 for(const p of [...teamA,...teamB]){
  if(p.sentOff||p===carrier)continue;
  const d=p.g.position.distanceTo(bp);
  if(d<.85&&bp.y<1.3){
   const v=new THREE.Vector3(bp.x-p.g.position.x,0,bp.z-p.g.position.z);
   if(v.lengthSq()<.01)v.set(p.side===0?1:-1,0,0);
   v.normalize();ballVel.x+=v.x*2.5;ballVel.z+=v.z*2.5;lastTouch=p.side;lastTouchPlayer=p;
   if(offsideSide!==null&&p.side!==offsideSide)clearOffsideCandidates();
  }
 }
}
function tick(dt,elapsed=dt){if(phase==='shootout'){tickShootout(dt);return}else if(phase==='kickoff'||phase==='restart'){
 const isKickoff=phase==='kickoff',side=isKickoff?kickoffSide:restartSide,kind=isKickoff?'KICK-OFF':restartKind;
 if(side===0){
  const activeInput=Object.values(keys).some(Boolean)||Math.abs(joyX)+Math.abs(joyY)>.08;
  if(isKickoff){if(activeInput)kickoffIdle=0;else kickoffIdle=advanceRestartIdle(kickoffIdle,elapsed)}
  else{if(activeInput)restartIdle=0;else restartIdle=advanceRestartIdle(restartIdle,elapsed)}
  const idle=isKickoff?kickoffIdle:restartIdle;
  if(idle>=5){if(kind==='PENALTY')shoot();else pass(false)}
  if(phase==='kickoff'||phase==='restart'){
   $('event').textContent=`${isKickoff?'KICK-OFF':kind} · PRESS PASS · AUTO IN ${Math.ceil(Math.max(0,5-idle))}`;
   $('event').style.opacity=1;toastTime=0
  }
 }else{
  if(isKickoff){kickoffIdle=advanceRestartIdle(kickoffIdle,elapsed);if(kickoffIdle>=1.2)autoOpponentKick(side,'KICK-OFF')}
  else{restartIdle=advanceRestartIdle(restartIdle,elapsed);if(restartIdle>=1.2)autoOpponentKick(side,kind)}
 }
 }else if(phase==='play'){ballReleaseTime=Math.max(0,ballReleaseTime-dt);replayAccumulator+=dt;if(replayAccumulator>=.1){replayAccumulator=0;replayBuffer.push({ball:[ball.position.x,ball.position.y,ball.position.z],players:[...teamA,...teamB,...keepers].map(p=>[p.g.position.x,p.g.position.y,p.g.position.z,p.g.rotation.y])});if(replayBuffer.length>32)replayBuffer.shift()}clock-=dt;if(clock<=0){clock=0;if(half===1){transition('HALF TIME',`${teams[chosen].short} ${score[0]} — ${score[1]} ${teams[opponent].short}. Take a breather, then play the second half.`, 'START SECOND HALF',()=>{half=2;clock=120;stamina=100;abilityCool=0;abilityTime=0;clearPressedControls();beginKickoff(1);hideOverlay()})}else{phase='full';transition('FULL TIME',`FINAL SCORE: ${teams[chosen].name} ${score[0]} — ${score[1]} ${teams[opponent].name}<br>Shots: ${stats.shots[0]} — ${stats.shots[1]}<br>Fouls: ${stats.fouls[0]} — ${stats.fouls[1]}<br>Tackles: ${stats.tackles[0]} — ${stats.tackles[1]}<br>Saves: ${stats.saves[0]} — ${stats.saves[1]}<br>Goalscorers: ${stats.goals[0].join(', ')||'—'} · ${stats.goals[1].join(', ')||'—'}`,'REMATCH',()=>{startMatch()});return}}
if(keys[' ']&&spaceHeld){shotCharge=advanceShotCharge(shotCharge,dt);$('fill').style.width=(shotCharge*100)+'%'}
let dx=(keys.d?1:0)-(keys.a?1:0),dz=(keys.s?1:0)-(keys.w?1:0);if(Math.abs(joyX)+Math.abs(joyY)>.08){const joystickInput=joystickMovementInput(joyX,joyY);dx=joystickInput.x;dz=joystickInput.z}let sprint=!!keys.shift&&stamina>0&&(Math.abs(dx)+Math.abs(dz)>.08);if(sprint)stamina=Math.max(0,stamina-dt*19);else stamina=Math.min(100,stamina+dt*10);user.stamina=stamina;moveControlledPlayer(dx,dz,sprint,dt);if(abilityCool>0)abilityCool-=dt;if(abilityTime>0)abilityTime-=dt;$('stamina').textContent=Math.round(stamina)+'%';$('staminaFill').style.width=stamina+'%';$('cooldown').textContent=abilityCool<=0?'READY':Math.ceil(abilityCool)+'s';$('abilityName').textContent=teams[chosen].ability;
separatePlayers(dt);
if(!checkOffsideInvolvement()){
let userHasBall=canCarryBall(user.g.position.distanceTo(ball.position),ball.position.y,ballReleaseTime);user.dribbling=userHasBall;
if(userHasBall){const f=playerFacingDirection(user.g.rotation.y);ball.position.x=user.g.position.x+f.x*.78;ball.position.z=user.g.position.z+f.z*.78;ballVel.x=user.velocity.x*.22;ballVel.z=user.velocity.z*.22;lastTouch=user.side;lastTouchPlayer=user}
updateAI(dt);separatePlayers(dt);updatePlayerActionAnimations(dt);
if(userHasBall&&phase==='play'){const f=playerFacingDirection(user.g.rotation.y);ball.position.x=user.g.position.x+f.x*.78;ball.position.z=user.g.position.z+f.z*.78;ballVel.x=user.velocity.x*.22;ballVel.z=user.velocity.z*.22;lastTouch=user.side;lastTouchPlayer=user}
physics(dt);
}
}else if(phase==='celebration'){celebrationTime-=dt;celebrationElapsed+=dt;const scoringTeam=score[0]+score[1]>0&&celebrationScorer?(celebrationScorer.side===0?teamA:teamB):teamA;animateGoalCelebration(scoringTeam,celebrationScorer,dt,celebrationElapsed,celebrationOrigin);if(celebrationTime<=0){phase='replay';announce('GOAL REPLAY',1.8)}}else if(phase==='replay'){replayTime-=dt;if(replayFrames.length){replayIndex=Math.min(replayFrames.length-1,Math.floor((Math.max(0,2.4-replayTime)/2.4)*replayFrames.length));let snap=replayFrames[replayIndex];ball.position.set(...snap.ball);[...teamA,...teamB,...keepers].forEach((p,i)=>{let v=snap.players[i];if(v){p.g.position.set(v[0],v[1],v[2]);p.g.rotation.y=v[3]}})}if(replayTime<=0){beginKickoff(replayKickoffSide);replayBuffer=[]}}
supportCooldown=Math.max(0,supportCooldown-dt);
supportTime=Math.max(0,supportTime-dt);if(supportTime===0)supportRunner=null;
if(toastTime>0){toastTime-=dt;if(toastTime<=0)$('event').style.opacity=0}
let crowdHeat=phase==='celebration'?1:clamp((Math.abs(ball.position.x)-12)/22,0,1)*clamp(1-Math.abs(ball.position.z)/27,.15,1);animateCrowd(crowd,performance.now()/1000,crowdHeat);crowdAudio.update(crowdHeat);
$('time').textContent=formatMatchClock(clock);$('half').textContent=getHalfLabel(half);updateReferee(dt);updateSupportButton()}
function drawMinimap(){
 const canvas=$('minimap'),ctx=canvas.getContext('2d'),left=20,top=17,width=312,height=176;
 ctx.clearRect(0,0,canvas.width,canvas.height);
 if(!document.body.classList.contains('match-active'))return;
 ctx.fillStyle='#286d3c';ctx.fillRect(left,top,width,height);
 for(let i=0;i<6;i++){ctx.fillStyle=i%2?'#2a7541':'#2d7b45';ctx.fillRect(left+i*width/6,top,width/6,height)}
 ctx.strokeStyle='rgba(255,255,255,.78)';ctx.lineWidth=2;
 ctx.strokeRect(left,top,width,height);ctx.beginPath();ctx.moveTo(left+width/2,top);ctx.lineTo(left+width/2,top+height);ctx.stroke();
 ctx.beginPath();ctx.ellipse(left+width/2,top+height/2,18,18,0,0,Math.PI*2);ctx.stroke();
 const point=(x,z)=>[left+(x+34)/68*width,top+(z+23)/46*height];
 const drawPlayer=(p,color,radius=4)=>{const [x,y]=point(p.g.position.x,p.g.position.z);ctx.beginPath();ctx.fillStyle=color;ctx.arc(x,y,radius,0,Math.PI*2);ctx.fill();if(p===user){ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.stroke()}};
 for(const p of teamA)drawPlayer(p,'#'+teams[chosen].colour.toString(16).padStart(6,'0'));
 for(const p of teamB)drawPlayer(p,'#'+teams[opponent].colour.toString(16).padStart(6,'0'));
 drawPlayer(keepers[0],'#'+keepers[0].team.colour.toString(16).padStart(6,'0'),4.5);drawPlayer(keepers[1],'#'+keepers[1].team.colour.toString(16).padStart(6,'0'),4.5);
 const [ballX,ballY]=point(ball.position.x,ball.position.z);
 ctx.beginPath();ctx.fillStyle='#fff';ctx.arc(ballX,ballY,3.2,0,Math.PI*2);ctx.fill();
}
function cameraUpdate(dt){followMatchCamera(camera,THREE,ball,user,dt,phase==='celebration'?celebrationScorer:null,cameraModes[cameraModeIndex].id)}
let last=performance.now();
function frame(now){
 requestAnimationFrame(frame);let elapsed=Math.max(0,(now-last)/1000),dt=Math.min(elapsed,.04);last=now;
  const detailLimit={low:0,balanced:4,high:9,ultra:14}[gameSettings.quality]??4;
  const detailed=new Set([...players].sort((a,b)=>a.g.position.distanceToSquared(ball.position)-b.g.position.distanceToSquared(ball.position)).slice(0,detailLimit));
  for(const player of players)setPlayerDetail(player,detailed.has(player),gameSettings.quality==='high'||gameSettings.quality==='ultra');
 if(phase==='play'||phase==='kickoff'||phase==='celebration'||phase==='replay'||phase==='restart'||phase==='shootout')tick(dt,elapsed);
  if(phase==='celebration'&&celebrationScorer)updatePlayerAnimation(celebrationScorer,dt,0);
 if(phase==='play')maybeAutoSwitch(dt);
 if(user){cameraUpdate(dt);selectionMarker.position.copy(user.g.position);selectionMarker.visible=true;for(const p of players)if(p.selectionRing)p.selectionRing.visible=(p===user)}
 const bounceHeight=Math.max(0,ball.position.y-.43);
 ballShadow.position.set(ball.position.x,.018,ball.position.z);
 ballShadow.scale.setScalar(1+Math.min(3,bounceHeight)*.18);
 ballShadowMaterial.opacity=.28/(1+bounceHeight*.8);
 drawMinimap();renderer.render(scene,camera)
}
window.__strikeProfile=()=>{const materials=new Set(),textures=new Set(),geometries=new Set();for(const p of players)p.g.traverse(n=>{if(!n.isMesh)return;geometries.add(n.geometry);for(const m of (Array.isArray(n.material)?n.material:[n.material])){materials.add(m);for(const v of Object.values(m))if(v?.isTexture)textures.add(v)}});return {render:{...renderer.info.render},memory:{...renderer.info.memory},sceneResources:{materials:materials.size,textures:textures.size,geometries:geometries.size},quality:gameSettings.quality,rigged:players.filter(p=>p.rig?.model.visible).length,players:players.length,selectedAction:user?.rig?.current?.getClip().name,availableActions:user?.rig?Object.keys(user.rig.actions):[]}};
function init(){chosen=0;opponent=1;setupTeams();resetPositions();scoreUI();panelMenu();updateTacticButton();updateSupportButton();updateShootoutFireButton();camera.position.set(-20,24,32);camera.lookAt(0,0,0);requestAnimationFrame(frame)}
init();addEventListener('resize',()=>{camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();renderer.setSize(innerWidth,innerHeight)});
