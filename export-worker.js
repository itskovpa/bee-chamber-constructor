import {makeSTLs} from './export-stl.js';
import init from 'replicad-opencascadejs';
import wasmBinary from 'replicad-opencascadejs/wasm';
import {assembleWire,basicFaceExtrusion,exportSTEP,loft,makeBox,
  makeCylinder,makeFace,makeLine,makeThreePointArc,measureVolume,setOC,Vector} from 'replicad';
import {zipSync,strToU8} from 'fflate';

const names={base:'Base',top:'Rail top'};
const colors={base:'#d3c4a4',top:'#526b81'};
const close=(a,b)=>Math.abs(a-b)<1e-7;
let oc;
let stage='Loading CAD engine';
function progress(message){
  stage=message;
  self.postMessage({progress:message+'…'});
}

// Editor +Y points towards the operator. Make right-handed CAD coordinates
// before constructing edges. Preserve circles and arcs in the STEP model.
function prism(path,curves,z,h){
  if(curves.circle){
    const [x,y,r]=curves.circle;
    return makeCylinder(r,h,[x,-y,z]);
  }
  const spans=new Map(curves.arcs);
  const pts=path.map(([x,y])=>[x,-y,z]);
  const edges=[];
  for(let i=0;i<pts.length;){
    const span=spans.get(i);
    if(span){
      edges.push(makeThreePointArc(pts[i],pts[i+Math.floor(span/2)],pts[i+span]));
      i+=span;
    }else{
      const a=pts[i],b=pts[(i+1)%pts.length];
      if(!close(a[0],b[0])||!close(a[1],b[1]))edges.push(makeLine(a,b));
      i++;
    }
  }
  return basicFaceExtrusion(makeFace(assembleWire(edges)),new Vector([0,0,h]));
}

// The rear of the grip is a ball-ended pocket. Through its flared mouth
// the two U-profile corners follow the same circular path as the preview.
function gripTool(rows,floor){
  const first=rows[0],last=rows.at(-1),back=-first[0][1],front=-last[0][1];
  const high=first[0][2]+1,rad=first[1][2]-floor;
  if(!rad)return makeBox([first.at(-1)[0],front-1,floor],[first[0][0],back,high]);
  const mouth=rows.slice(rows.length/2);
  const entry=-mouth[0][0][1],right=mouth[0][0][0],left=mouth[0].at(-1)[0];
  const pocket=makeBox([left,entry,floor],[right,back,high]).fillet(rad,f=>f.when(({element})=>{
    const [,y,z]=element.pointAt(.5).toTuple();
    return (close(z,floor)&&!close(y,entry))||(close(y,back)&&!close(z,high));
  }));
  function section(row){
    const pts=row.map(([x,y,z])=>[x,-y,z]);
    const n=pts.length,m=n/2;
    pts[0][2]=pts[n-1][2]=high;
    return assembleWire([
      makeLine(pts[0],pts[1]),makeThreePointArc(pts[1],pts[m/2],pts[m-1]),
      makeLine(pts[m-1],pts[m]),makeThreePointArc(pts[m],pts[m+m/2-1],pts[n-2]),
      makeLine(pts[n-2],pts[n-1]),makeLine(pts[n-1],pts[0])
    ]);
  }
  return pocket.fuse(loft(mouth.filter((_,i)=>i%2===0).map(section),{ruled:false}));
}

function solid(item){
  const {outer,curves,start,length,holes,grip}=item;
  let shape=prism(outer,curves[0],start,length);
  holes.forEach((hole,i)=>{shape=shape.cut(prism(hole,curves[i+1],start-1,length+2))});
  if(grip)shape=shape.cut(gripTool(grip,start));
  if(item.crossY!=null)shape=shape.rotate(-90,[0,0,0],[1,0,0]).translate([0,-item.crossY,0]);
  return shape;
}

function makePart(items){
  const shape=items.map(solid).reduce((a,b)=>a.fuse(b)).simplify();
  const check=new oc.BRepCheck_Analyzer(shape.wrapped,true);
  if(!check.IsValid()||shape.solids.length!==1||!(measureVolume(shape)>0))
    throw Error('Expected one valid solid. Check wall thicknesses and overlapping features.');
  return shape.solids[0];
}

async function generate(job){
  const {format,pick,solids,design}=job;
  const files={},components=[];
  const add=(name,blob)=>{files['bee-'+name]=blob};
  if(format!=='stp')await makeSTLs(job,add,progress);
  if(format!=='stl'){
    progress('Loading STEP engine');
    const module=await WebAssembly.compile(wasmBinary);
    oc=await init({instantiateWasm(imports,ready){ready(new WebAssembly.Instance(module,imports))}});
    setOC(oc);
    for(const side of [-1,1]){
      const suffix=side<0?'left':'right';
      for(const group of ['base','top']){
        const id=group+'-'+suffix;
        if(!['parts','kit','assembly',id].includes(pick))continue;
        const name=names[group]+' '+suffix;
        progress('Building STEP · '+name.toLowerCase());
        const shape=makePart(solids.filter(i=>i.side===side&&i.part===group));
        const component={name,color:colors[group],shape};
        components.push(component);
        if(pick!=='assembly')add(id+'.stp',exportSTEP([component],{unit:'MM'}));
      }
    }
    if(job.mounts&&['kit','assembly','fasteners','fastener-test'].includes(pick)){
      progress('Building fasteners');
      const {profiles,positions,colors}=job.mounts;
      const sample=Object.entries(profiles).map(([name,item])=>{
        const curves=[item.outer,...item.holes].map(()=>({arcs:[]}));
        const body=makePart([{...item,curves}]);
        const shape=name==='pin'?body.rotate(-90,[0,0,0],[1,0,0]):body;
        return {name,color:colors[name],shape};
      });
      if(pick==='fastener-test'||pick==='kit')add('fastener-test.stp',exportSTEP(sample,{unit:'MM'}));
      if(pick!=='fastener-test'){
        const all=positions.flatMap(([x,y,a],i)=>sample.map(({name,color,shape})=>({
          name:name+' '+(i+1),color,shape:shape.clone().rotate(-a,[0,0,0],[0,0,1]).translate([x,-y,0])
        })));
        components.push(...all);
        if(pick!=='assembly')add('fasteners.stp',exportSTEP(all,{unit:'MM'}));
      }
    }
  }
  if(pick==='assembly'||pick==='kit'){
    progress('Writing STEP assembly');
    add('assembly.stp',exportSTEP(components,{unit:'MM'}));
  }
  if(pick==='kit')add('chambers.json',new Blob([strToU8(JSON.stringify(design,null,2))]));
  const entries=Object.entries(files);
  if(!entries.length)throw Error('Choose a part to download.');
  if(entries.length===1)return {name:entries[0][0],blob:entries[0][1]};
  progress('Packing files');
  const bytes={};
  for(const [name,blob] of entries)bytes[name]=new Uint8Array(await blob.arrayBuffer());
  return {name:'bee-'+pick+'-'+format+'.zip',blob:new Blob([zipSync(bytes,{level:5})],{type:'application/zip'})};
}

// One worker per export. Terminating it frees the entire CAD heap on
// completion, cancellation or error, including temporary kernel objects.
self.onmessage=async({data})=>{
  try{
    self.postMessage(await generate(data));
  }catch(e){
    console.error(stage,e);
    self.postMessage({error:stage+' failed. '+(e.message||'Check the dimensions and try one part.')});
  }
};
