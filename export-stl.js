import init from 'manifold-3d';
import wasmBinary from 'manifold-3d/manifold.wasm';

let Manifold,Mesh64,CrossSection;

// Close the U-sections into the same ball-ended cutter as export_stl.py.
function gripTool(rows){
  const vertices=[],ids=new Map(),faces=[];
  const point=xyz=>{
    const key=xyz.join(',');
    if(!ids.has(key)){ids.set(key,vertices.length/3);vertices.push(...xyz)}
    return ids.get(key);
  };
  const tri=(a,b,c)=>{if(a!==b&&b!==c&&c!==a)faces.push(a,b,c)};
  const rings=[...rows,rows.at(-1)].map((row,j)=>row.map(([x,y,z],i)=>
    point([x,y+(j===rows.length?1:0),z+(i===0||i===row.length-1?1:0)])));
  const n=rings[0].length;
  for(let j=1;j<rings.length;j++){
    const a=rings[j-1],b=rings[j];
    for(let i=0;i<n;i++){
      const k=(i+1)%n;
      tri(a[i],a[k],b[k]);tri(a[i],b[k],b[i]);
    }
  }
  for(const cap of [rings[0].reverse(),rings.at(-1)])
    for(let i=1;i<n-1;i++)tri(cap[0],cap[i],cap[i+1]);
  return new Manifold(new Mesh64({numProp:3,vertProperties:new Float64Array(vertices),triVerts:new Uint32Array(faces)}));
}

function contour(points){
  const area=points.reduce((sum,[x,y],i)=>{
    const [u,v]=points[(i+1)%points.length];
    return sum+x*v-y*u;
  },0);
  return new CrossSection([area<0?[...points].reverse():points]);
}
function extrude({outer,holes,length,start,grip,crossY}){
  let section=contour(outer);
  for(const hole of holes)section=section.subtract(contour(hole));
  const body=section.extrude(length).translate([0,0,start]);
  if(crossY!=null)return body.rotate([90,0,0]).translate([0,crossY,0]);
  return grip?body.subtract(gripTool(grip)):body;
}
function orient(body,inverted=false,engraving,hooks=[]){
  let shape=body.mirror([0,1,0]);
  if(inverted)shape=shape.rotate([180,0,0]);
  if(shape.status()!=='NoError'||shape.volume()<=0||shape.decompose().length!==1)
    throw Error('A part is disconnected. Check the dimensions and wall thickness.');
  const {min,max}=shape.boundingBox();
  const pockets=engraving?.pockets.map(path=>path.map(([x,y])=>[x-min[0],y-min[1]]));
  const shoulders=hooks.map(({outer,crossY,length})=>{
    const lip=outer.slice(3,5);
    return {z:-lip[0][1]-min[2],x0:Math.min(...lip.map(p=>p[0]))-min[0],
      x1:Math.max(...lip.map(p=>p[0]))-min[0],y:crossY-min[1],half:length/2};
  });
  return {shoulders,pockets,depth:engraving?.length,shape:shape.translate(min.map(v=>-v)),size:max.map((v,i)=>v-min[i])};
}

// Only the horizontal floors inside engraved strokes may bridge above the bed.
function inPocket({pockets,depth,shift=[0,0,0]},a,b,c){
  if(!pockets||[a,b,c].some(v=>Math.abs(v[2]-depth)>1e-5))return false;
  const x=(a[0]+b[0]+c[0])/3-shift[0],y=(a[1]+b[1]+c[1])/3-shift[1];
  return pockets.some(path=>{
    let inside=false;
    for(let i=0,j=path.length-1;i<path.length;j=i++){
      const [u,v]=path[i],[r,s]=path[j];
      if((v>y)!==(s>y)&&x<u+(y-v)*(r-u)/(s-v))inside=!inside;
    }
    return inside;
  });
}

// The flat, 1 mm ledge under each clip is deliberately printable with support.
function atShoulder({shoulders,shift=[0,0,0]},a,b,c){
  return shoulders.some(p=>[a,b,c].every(([x,y,z])=>
    Math.abs(z-p.z)<1e-5&&x-shift[0]>=p.x0-.00003&&x-shift[0]<=p.x1+.00003&&
    Math.abs(y-shift[1]-p.y)<=p.half+.00003));
}

// Write the final float32 coordinates, checking normals after rounding.
function binary(parts,plateSize){
  const meshes=parts.map(({shape,size,shift=[0,0,0]})=>{
    if(size.some((v,i)=>v+shift[i]>plateSize+.0001))throw Error('Reduce the dimensions to fit this layout on the X1 Carbon bed.');
    return shape.translate(shift).getMesh();
  });
  const count=meshes.reduce((n,m)=>n+m.triVerts.length/3,0);
  const bytes=new ArrayBuffer(84+count*50),data=new DataView(bytes);
  data.setUint32(80,count,true);
  let pos=84;
  for(const [part,{triVerts,vertProperties}] of meshes.entries()){
    const vertex=i=>vertProperties.subarray(3*i,3*i+3);
    for(let i=0;i<triVerts.length;i+=3){
      const a=vertex(triVerts[i]),b=vertex(triVerts[i+1]),c=vertex(triVerts[i+2]);
      const u=b[0]-a[0],v=b[1]-a[1],w=b[2]-a[2],p=c[0]-a[0],q=c[1]-a[1],r=c[2]-a[2];
      const x=v*r-w*q,y=w*p-u*r,z=u*q-v*p,len=Math.hypot(x,y,z);
      if(!(len>2e-9))throw Error('Degenerate STL triangle. Adjust dimensions and retry.');
      if(z/len < -1e-5 && Math.max(a[2],b[2],c[2])>1e-5 && !inPocket(parts[part],a,b,c)&&!atShoulder(parts[part],a,b,c))
        throw Error('A surface needs support. Check the rail and grip dimensions.');
      for(const value of [x/len,y/len,z/len,...a,...b,...c]){
        data.setFloat32(pos,value,true);pos+=4;
      }
      pos+=2;
    }
  }
  return new Blob([bytes],{type:'model/stl'});
}

export async function makeSTLs(job,add,progress){
  const module=await init({wasmBinary});
  module.setup();
  ({Manifold,Mesh64,CrossSection}=module);
  const {pick,solids,plateSize,spacing,design}=job;
  const bodies=new Map();
  function body(kind,side){
    const key=kind+side;
    if(!bodies.has(key)){
      const pieces=solids.filter(i=>i.part===kind&&i.side===side);
      bodies.set(key,Manifold.union(pieces.map(extrude)).simplify(1e-5));
    }
    return bodies.get(key);
  }
  function pair(name,a,b,axis=1){
    const delta=[0,0,0];delta[axis]=b.size[axis]+spacing;
    const centered=axis===1?[(a.size[0]-b.size[0])/2,0,0]:[0,0,0];
    add(name+'.stl',binary([{...a,shift:delta},{...b,shift:centered}],plateSize));
  }
  for(const kind of ['base','top']){
    const plate=(job.both&&['kit','plates'].includes(pick))||pick===kind+'-plate';
    const prints=[];
    for(const side of [-1,1]){
      const id=kind+(side<0?'-left':'-right');
      const individual=['kit','parts',id].includes(pick);
      if(!individual&&!plate)continue;
      progress('Preparing STL · '+id.replace('-',' '));
      const engraving=solids.find(i=>i.part===kind&&i.side===side&&i.pockets);
      const hooks=solids.filter(i=>i.part===kind&&i.side===side&&i.crossY!=null);
      const part=orient(body(kind,side),kind==='top',engraving,hooks);
      if(individual)add(id+'.stl',binary([part],plateSize));
      prints.push(part);
    }
    if(plate)pair(kind+'-plate',...prints);
  }
  if(job.sample){
    const sample=job.sample,top=sample.filter(i=>i.part==='top');
    const clip=orient(Manifold.union(top.map(extrude)).simplify(1e-5),true,null,top.filter(i=>i.crossY!=null));
    const bases=sample.filter(i=>i.part==='base').map((item,i)=>({
      ...orient(extrude(item)),shift:[18*(i+1),0,0]
    }));
    add('clip-test.stl',binary([clip,...bases],plateSize));
  }
  if(job.mounts&&['kit','fastener-test','fasteners'].includes(pick)){
    progress('Laying out PETG fasteners');
    const column=[];
    let y=0;
    for(const key of ['pin','fork','washer']){
      const part=orient(extrude(job.mounts.profiles[key]));
      column.push({...part,shift:[(7-part.size[0])/2,y,0]});
      y+=part.size[1]+4;
    }
    if(pick!=='fasteners')add('fastener-test.stl',binary(column,plateSize));
    if(pick!=='fastener-test'){
      const all=job.mounts.positions.flatMap((_,i)=>column.map(part=>({
        ...part,shift:[part.shift[0]+i*12,part.shift[1],0]
      })));
      add('fasteners.stl',binary(all,plateSize));
    }
  }
  const s={...design.shared,...design.overrides[0]};
  if(pick==='joint-test'||(pick==='kit'&&job.both)){
    const strip=Manifold.cube([18,s.back+s.front,4]).translate([-9,-s.back,0]);
    pair('joint-test',...[-1,1].map(side=>orient(body('base',side).intersect(strip))),0);
  }
  if(!job.integrated&&(pick==='latch-test'||(pick==='kit'&&job.both))){
    const edge=2*s.pitch+s.end,trial=s.h/2+2;
    const crop=(z,h)=>Manifold.cube([edge-s.pitch+4,s.front+s.pull+s.back,h]).translate([-edge,-s.back,z]);
    pair('latch-test',orient(body('base',-1).intersect(crop(s.h-trial,trial))),
      orient(body('top',-1).intersect(crop(0,200)),true));
  }
}
