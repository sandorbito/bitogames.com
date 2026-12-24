// Három festés EGY modellből: csak anyagszínek és a rajtszám képe változik.
export const FESTES={
 jegkek:{nev:'Jégkék',szam:'26',karbon:0xffffff,'szalcsiszolt-fem':0xa89a86,jegkek:0x38b6ee,rez:0xc8703a},
 borostyan:{nev:'Borostyán-vörös',szam:'07',karbon:0xffffff,'karbon-festett':0xff5a1c,'szalcsiszolt-fem':0xc2280f,jegkek:0xffa51e,rez:0xffb347},
 ezust:{nev:'Ezüst-zöld',szam:'21','rajtszam-szarny':0x0d2b20,karbon:0xffffff,'karbon-festett':0xf4fbff,'szalcsiszolt-fem':0xdfe5e8,jegkek:0x1fd17c,rez:0x2fae74}};
export function fest(auto,k,kepek){const f=FESTES[k],m={};auto.traverse(o=>{if(!o.isMesh)return;const n=o.material.name;
 if(!m[n]){const a=m[n]=o.material.clone();if(n==='karbon-festett'&&f[n]!==undefined){a.map=null;a.metalnessMap=a.roughnessMap=null;a.metalness=.35;a.roughness=.3}if(f[n]!==undefined)a.color.setHex(f[n]);if(n.startsWith('rajtszam')){a.map=kepek[f.szam];a.polygonOffset=true;a.polygonOffsetFactor=-4;a.polygonOffsetUnits=-4;a.depthWrite=false;a.transparent=true}}
 o.material=m[n]});return auto}
