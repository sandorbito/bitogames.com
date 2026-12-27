import * as THREE from 'three';
import {mergeGeometries} from './vendor/examples/jsm/utils/BufferGeometryUtils.js';
// All extensions are original low-poly mesh geometry, not a 2D background.
const R=54, EDGE=6.2, BANK=7.5;
const clamp=THREE.MathUtils.clamp;
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t)};
const center=z=>-.65+.66*Math.sin(-z*.55)+.23*Math.sin(-z*1.1)+(Math.abs(z)>EDGE ? Math.sin((Math.abs(z)-EDGE)*.12)*Math.sign(z)*1.8:0);
const width=z=>1.10+.17*Math.cos(z*.58)+.11;
function terrainHeight(x,z){
 const beyond=Math.max(Math.abs(x)-BANK,0), remote=smooth(0,12,beyond);
 const a=.8+.8*Math.sin(x*.27+z*.10)+.7*Math.cos(x*.17-z*.19);
 const b=.55+.55*Math.sin(x*.11-z*.14+1.4);
 return .16+remote*(Math.max(0,a)*1.35+Math.max(0,b)*1.75);
}
function geo(positions,indices,colors){
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
 if(colors)g.setAttribute('color',new THREE.Float32BufferAttribute(colors,3));g.setIndex(indices);g.computeVertexNormals();return g;
}
function patch(rows,columns,point,mat){
 const p=[],i=[],c=[];for(let r=0;r<rows.length;r++)for(let k=0;k<columns.length;k++){
  const [x,y,z]=point(rows[r],columns[k]);p.push(x,y,z);
  const border=smooth(0,4,Math.max(0,Math.abs(x)-BANK,Math.abs(z)-EDGE));const n=.5+.5*Math.sin(x*.52+z*.46+Math.sin(z*.7));const soft=.5+.5*Math.cos(x*.21-z*.34);const t=1-border*(.03+.13*n+.065*soft);c.push(t,t*(1-.025*border),t*(1-.075*border));
 }
 const n=columns.length;for(let r=0;r<rows.length-1;r++)for(let k=0;k<n-1;k++){const a=r*n+k,b=a+1,d=a+n,e=d+1;i.push(a,d,b,b,d,e)}
 const g=geo(p,i,c);const m=new THREE.Mesh(g,mat);m.receiveShadow=true;return m;
}
function sequence(a,b,n){return Array.from({length:n+1},(_,i)=>a+(b-a)*i/n)}
export function addLandscape(scene,model,registerWater){
 const land=model.getObjectByName('WORLD_Sunlit_sandstone'), river=model.getObjectByName('WATER_Nile_turquoise');
 if(!land||!river)return;
 const mat=land.material.clone();mat.side=THREE.DoubleSide;mat.vertexColors=true;
 const waterMat=river.material.clone();waterMat.side=THREE.DoubleSide;
 const sandGroup=new THREE.Group();sandGroup.name='Landscape surround';scene.add(sandGroup);
 // The original cut-earth layer is completely buried by the surrounding landscape.
 const strata=model.getObjectByName('WORLD_Dark_cut_earth');if(strata)strata.visible=false;
 const outer=[7.5,8,8.5,9,10,11,12,13,14,16,18,20,23,26,30,34,39,44,49,54];
 const core=sequence(-EDGE,EDGE,32);
 for(const side of [-1,1]){
  sandGroup.add(patch(core,outer,(z,x)=>[side*x,terrainHeight(side*x,z),z],mat));
  for(const rows of [sequence(-R,-EDGE,55),sequence(EDGE,R,55)]){
   // Inner river banks connect exactly to the original tile, outer banks become rolling dunes.
   const cols=[0,1,...outer];
   sandGroup.add(patch(rows,cols,(z,u)=>{
    if(u===0)return [center(z)+side*(width(z)-.11),-.13,z];
    if(u===1)return [center(z)+side*(width(z)+.19),.16,z];
    return [side*u,terrainHeight(side*u,z),z];
   },mat));
  }
 }
 // Continue the water at both ends using identical cross sections.
 for(const rows of [sequence(-R,-EDGE,80),sequence(EDGE,R,80)]){
  const pos=[],ind=[];for(let k=0;k<rows.length;k++){const z=rows[k],x=center(z),w=width(z);pos.push(x-w,.012,z,x+w,.012,z);if(k){const a=2*k-2;ind.push(a,a+2,a+1,a+1,a+2,a+3)}}
  const o=new THREE.Mesh(geo(pos,ind),waterMat.clone());o.name='WATER_extension';o.receiveShadow=true;sandGroup.add(o);registerWater(o);
 }
 // The low riverbed is visible only when water is reduced.
 for(const rows of [sequence(-R,-EDGE,50),sequence(EDGE,R,50)]){
  const p=[],i=[];for(let k=0;k<rows.length;k++){const z=rows[k],x=center(z),w=width(z)+.3;p.push(x-w,-.14,z,x+w,-.14,z);if(k){const a=2*k-2;i.push(a,a+2,a+1,a+1,a+2,a+3)}}
  const bed=new THREE.Mesh(geo(p,i),new THREE.MeshStandardMaterial({color:0x9c6e43,roughness:.95,side:THREE.DoubleSide}));bed.receiveShadow=true;sandGroup.add(bed);
 }
 // Sparse small water glints in the distance; the original inner reflections remain.
 const rp=[],ri=[];
 for(let z=-49;z<51;z+=.82){if(Math.abs(z)<6.65)continue;const x=center(z)+.55*Math.sin(z*2.7),w=.10+.11*(.5+.5*Math.cos(z*4.1)),a=rp.length/3;rp.push(x-w,.027,z,x+w,.027,z+.013,x+w*.7,.027,z+.043,x-w*.6,.027,z+.030);ri.push(a,a+2,a+1,a,a+3,a+2)}
 const glare=new THREE.Mesh(geo(rp,ri),new THREE.MeshStandardMaterial({color:0x70b7bb,side:THREE.DoubleSide,roughness:.56}));sandGroup.add(glare);registerWater(glare);
 // A single geometry per vegetation material keeps the scene lightweight on tablets.
 const trunk=[],leaves=[[],[],[]],reed=[],rocks=[[],[]];
 const makeBranch=(a,b,r1,r2,arr)=>{
  const d=new THREE.Vector3().subVectors(b,a),g=new THREE.CylinderGeometry(r2,r1,d.length(),6,1);
  const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,1,0),d.normalize());g.applyQuaternion(q);g.translate((a.x+b.x)*.5,(a.y+b.y)*.5,(a.z+b.z)*.5);arr.push(g);
 };
 function palm(x,z,h,seed){
  const y=terrainHeight(x,z);const le=.12*Math.sin(seed);
  const a=new THREE.Vector3(x,y-.025,z),b=new THREE.Vector3(x+le,y+h*.54,z+.04),c=new THREE.Vector3(x+le*1.8,y+h,z+.10);
  makeBranch(a,b,.095*h/2,.055*h/2,trunk);makeBranch(b,c,.055*h/2,.037*h/2,trunk);
  for(let f=0;f<7;f++){
   const angle=f*Math.PI*2/7+seed*.8,dx=Math.cos(angle),dz=Math.sin(angle),length=h*(.43+.06*Math.sin(seed+f)),p=[],ind=[];
   const points=7;
   for(let j=0;j<=points;j++){
    const t=j/points,w=Math.sin(Math.PI*t)*length*.16,cy=c.y+Math.sin(Math.PI*t)*length*.25-t*t*length*.25,xx=c.x+dx*t*length,zz=c.z+dz*t*length;
    p.push(xx-dz*w,cy-.025,zz+dx*w,xx,cy+.025,zz,xx+dz*w,cy-.025,zz-dx*w);
    if(j){let a=(j-1)*3;ind.push(a,a+3,a+1,a+1,a+3,a+4,a+1,a+4,a+2,a+2,a+4,a+5)}
   }leaves[(f+Math.floor(seed))%3].push(geo(p,ind));
  }
 }
 for(let k=0;k<26;k++){
  const sign=k%2===0?1:-1,z=sign*(8.1+Math.floor(k/2)*2.7+.5*Math.sin(k*3)),side=k%3===0?1:-1;
  const x=center(z)+side*(width(z)+.95+(.45+.45*Math.sin(k*1.7)));
  palm(x,z,1.35+.75*(.5+.5*Math.sin(k*7.7)),k+.4);
 }
 for(let j=0;j<12;j++){const z=(j%2?1:-1)*(8.3+Math.floor(j/2)*1.35),side=j%3?1:-1;const x=center(z)+side*(width(z)+1.4+.3*Math.sin(j*3.1));palm(x,z,1.3+.6*(.5+.5*Math.cos(j*2.7)),30+j)}
 // Sun-worn stone scatter and low scrub, beyond the playable area only.
 for(let k=0;k<110;k++){
  const side=k%2?1:-1,z=16*Math.sin(k*2.21)+14*Math.cos(k*.53),x=side*(8.1+10*(.5+.5*Math.sin(k*3.43)));
  const y=terrainHeight(x,z),g=new THREE.IcosahedronGeometry(1,0),r=.085+.14*(.5+.5*Math.sin(k*5.2));
  g.scale(r*1.35,r*.55,r*.78);g.rotateY(k*1.3);g.translate(x,y+r*.25,z);rocks[k%2].push(g);
 }
 function addMerged(parts,color){
  if(!parts.length)return;const m=new THREE.Mesh(mergeGeometries(parts,false),new THREE.MeshStandardMaterial({color,roughness:.89,side:THREE.DoubleSide}));m.castShadow=true;m.receiveShadow=true;sandGroup.add(m);parts.forEach(p=>p.dispose());
 }
 rocks.forEach((g,i)=>addMerged(g,i?0xc2a677:0xd9bf89));addMerged(trunk,0x806248);[0x4c8551,0x629f5d,0x8db66b].forEach((c,i)=>addMerged(leaves[i],c));
 for(let k=0;k<90;k++){
  let z=(k%2?1:-1)*(7.2+(k/2)*.59),s=k%3?1:-1,x=center(z)+s*(width(z)+.23),h=.14+.25*(.5+.5*Math.sin(k*9.1));
  for(let j=0;j<3;j++){const a=new THREE.Vector3(x+.035*j,.16,z+.035*j),b=new THREE.Vector3(a.x+s*.14*Math.sin(k+j),.16+h*(.6+.2*j),a.z+.07);makeBranch(a,b,.014,.003,reed)}
 }
 addMerged(reed,0x7d9852);
 scene.background=new THREE.Color(0xe4cfa7);scene.fog=new THREE.Fog(0xe4cfa7,31,76);
}
