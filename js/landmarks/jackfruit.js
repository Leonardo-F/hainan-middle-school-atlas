// Original procedural fruit geometry. No meshes or textures from reference video.
import * as THREE from 'three';
import { createCanopyTree } from '../scene-kit.js';

export function createJackfruitFactory(materials) {
  const fruitGeo = new THREE.IcosahedronGeometry(1, 3);
  const pos = fruitGeo.attributes.position;
  // Small faceted bumps, deterministic for repeated builds and shared vertices.
  for (let i=0;i<pos.count;i++) {
    const x=pos.getX(i), y=pos.getY(i), z=pos.getZ(i);
    const bump=1+0.028*Math.sin(x*43+y*29+z*37)*Math.cos(y*41-z*27);
    pos.setXYZ(i,x*bump,y*bump,z*bump);
  }
  fruitGeo.computeVertexNormals();
  const fruitMat = new THREE.MeshStandardMaterial({ color: 0x98ac41, roughness: 0.93, flatShading: true });
  fruitMat.name = 'jackfruit-skin';
  const stemGeo = new THREE.CylinderGeometry(0.023,0.035,0.18,6);
  const bark=materials.trunk;
  return (phase,index) => {
    const root=createCanopyTree(materials,{height:5.9,spread:2.25,phase,palette:'deep'});
    root.name='菠萝蜜树';
    const fruitGroup=new THREE.Group();
    fruitGroup.name='jackfruit trunk fruit';
    const fruitCount=3+index%3;
    fruitGroup.userData.fruitCount=fruitCount;
    for(let i=0;i<fruitCount;i++){
      const a=(i*2.34+index*0.71);
      const y=0.95+i*0.49;
      const radius=0.27+0.04*Math.sin(i);
      const fruit=new THREE.Mesh(fruitGeo,fruitMat);
      fruit.name='jackfruit';
      fruit.position.set(Math.cos(a)*radius,y,Math.sin(a)*radius);
      fruit.scale.set(0.12+0.017*(i%2),0.22+0.035*(i%3),0.12+0.017*(i%2));
      fruit.rotation.z=Math.cos(a)*-0.12;
      fruit.rotation.x=Math.sin(a)*0.12;
      fruit.castShadow=true;
      fruit.receiveShadow=true;
      fruitGroup.add(fruit);
      const stem=new THREE.Mesh(stemGeo,bark);
      stem.position.set(fruit.position.x*0.82,y+fruit.scale.y+0.045,fruit.position.z*0.82);
      stem.rotation.z=Math.cos(a)*0.52;
      stem.rotation.x=-Math.sin(a)*0.52;
      fruitGroup.add(stem);
    }
    root.add(fruitGroup);
    return root;
  };
}
