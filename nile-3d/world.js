import * as THREE from 'three';
import {OrbitControls} from './vendor/examples/jsm/controls/OrbitControls.js';
import {addLandscape} from './landscape.js';
import {GLTFLoader} from './vendor/examples/jsm/loaders/GLTFLoader.js';
const stage=document.getElementById('stage'),status=document.getElementById('status');
let renderer;try{renderer=new THREE.WebGLRenderer({antialias:true,alpha:false})}catch(e){status.textContent=window.nileUI.fallback;throw e}
renderer.setPixelRatio(Math.min(window.devicePixelRatio,1.65));renderer.outputColorSpace=THREE.SRGBColorSpace;renderer.toneMapping=THREE.ACESFilmicToneMapping;renderer.toneMappingExposure=1.12;renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;stage.append(renderer.domElement);
const scene=new THREE.Scene();scene.background=new THREE.Color(0x1c342b);const camera=new THREE.PerspectiveCamera(42,1,.1,180);
const controls=new OrbitControls(camera,renderer.domElement);controls.enableDamping=true;controls.dampingFactor=.085;controls.enablePan=false;controls.minDistance=9;controls.maxDistance=31;controls.minPolarAngle=.003;controls.maxPolarAngle=Math.PI*70/180;controls.target.set(0,.35,0);let dirty=true;controls.addEventListener("change",()=>{dirty=true});
scene.add(new THREE.HemisphereLight(0xffe6bc,0x354e43,2.4));
const key=new THREE.DirectionalLight(0xffe1ae,3.3);key.position.set(-11,20,13);key.castShadow=true;key.shadow.mapSize.set(1024,1024);key.shadow.camera.left=-16;key.shadow.camera.right=16;key.shadow.camera.top=16;key.shadow.camera.bottom=-16;key.shadow.bias=-.00015;scene.add(key);
const fill=new THREE.DirectionalLight(0xb7e6ff,1.2);fill.position.set(13,10,-10);scene.add(fill);
const ground=new THREE.Mesh(new THREE.PlaneGeometry(200,200),new THREE.MeshStandardMaterial({color:0x101f1b,roughness:.92}));ground.rotation.x=-Math.PI/2;ground.position.y=-1.12;ground.receiveShadow=true;// The procedural terrain replaces the studio floor.
// ground stays out of the scene.
let model=null,crop=[],field=[],water=[],irrigation=[];
function fit(which='default'){let factor=Math.max(1,1.28/camera.aspect);let r=21*factor;controls.target.set(0,.45,0);if(which==='top'){camera.position.set(0,r*1.30,.1)}else if(which==='fields'){controls.target.set(3.4,.4,0);camera.position.set(r*.33,r*.75,r*.46)}else if(which==='village'){controls.target.set(-3.2,.65,-1.0);camera.position.set(-r*.45,r*.54,r*.52)}else{camera.position.set(r*.65,r*.67,r*.78)}controls.minDistance=Math.max(9,r*.40);controls.maxDistance=r*1.45;controls.update();}
function memorize(o,arr){let ms=Array.isArray(o.material)?o.material:[o.material];o.material=Array.isArray(o.material)?ms.map(m=>m.clone()):o.material.clone();ms=Array.isArray(o.material)?o.material:[o.material];arr.push({obj:o,y:o.position.y,sy:o.scale.y,sx:o.scale.x,materials:ms.map(m=>({item:m,color:m.color.clone()}))});}
function paint(arr,color){arr.forEach(p=>p.materials.forEach(m=>{m.item.color.copy(color===null?m.color:new THREE.Color(color))}))}
function applyWorld(s=window.nileWorldState){
 if(!s)return; dirty=true;const supply=THREE.MathUtils.clamp(s.water/6,0,1), amount=s.irrigation===null?1.5:s.irrigation, vitality=THREE.MathUtils.clamp(amount/3,0,1);
 for(const p of water){p.obj.position.y=p.y-.12+.24*supply;p.obj.scale.x=p.sx*(.66+.43*supply)}
 for(const p of crop){p.obj.scale.y=p.sy*(.48+.77*vitality);for(const m of p.materials){m.item.color.copy(new THREE.Color(0xbda361).lerp(m.color,vitality));}}
 const soil=new THREE.Color(0x9c6e3a), canal=new THREE.Color(0x8c7043);
 for(const p of field)for(const m of p.materials)m.item.color.copy(soil.clone().lerp(m.color,vitality));
 for(const p of irrigation)for(const m of p.materials)m.item.color.copy(canal.clone().lerp(m.color,Math.min(1,.25*supply+.75*vitality)));
 status.dataset.water=String(s.water);status.dataset.food=String(s.food);status.dataset.irrigation=String(s.irrigation);status.dataset.turn=String(s.turn);
}
new GLTFLoader().load('./NILUS-diorama-v2.glb',g=>{model=g.scene;scene.add(model);model.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true;const n=o.name;if(n.startsWith('CROP_'))memorize(o,crop);if(n.startsWith('FIELD_'))memorize(o,field);if(n.startsWith('WATER_'))memorize(o,water);if(n.startsWith('IRRIGATION_'))memorize(o,irrigation)}});addLandscape(scene,model,o=>memorize(o,water));fit();applyWorld();status.textContent=window.nileUI.ready;status.dataset.loaded='true';status.dataset.crops=String(crop.length);status.dataset.waterMeshes=String(water.length)},undefined,e=>{status.textContent=window.nileUI.fallback;renderer.domElement.hidden=true;console.error(e)});
window.addEventListener('nileworld',e=>applyWorld(e.detail));
window.addEventListener('nileclue',e=>{if(model)fit(e.detail.turn===1?'fields':'top')});
function size(){let w=stage.clientWidth,h=stage.clientHeight;if(!w||!h)return;renderer.setSize(w,h,false);camera.aspect=w/h;camera.updateProjectionMatrix();fit();dirty=true}new ResizeObserver(size).observe(stage);size();
document.querySelectorAll('[data-view]').forEach(b=>b.onclick=()=>fit(b.dataset.view));
function zoom(f){let delta=camera.position.clone().sub(controls.target);let d=THREE.MathUtils.clamp(delta.length()*f,controls.minDistance,controls.maxDistance);camera.position.copy(controls.target).add(delta.setLength(d));controls.update()}document.getElementById('zin').onclick=()=>zoom(.82);document.getElementById('zout').onclick=()=>zoom(1.23);
renderer.setAnimationLoop(()=>{controls.update();if(dirty){renderer.render(scene,camera);dirty=false}});
