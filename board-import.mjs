import {unzipSync,strFromU8} from 'fflate';

// Specific to the metric 4:4 LongTermBoard2 outputs. Retain drawing data
// only. Do not copy project sources, comments or manufacturing metadata.
function layer(data){
  if(!data.includes('%FSLAX44Y44*%')||!data.includes('%MOMM*%'))throw Error('Expected metric 4:4 Gerber');
  const tools={};
  for(const [,id,w,h] of data.matchAll(/%ADD(\d+)[CR],([\d.]+)(?:X([\d.]+))?\*%/g))
    tools[id]=h?[+w,+h,0]:[+w];
  for(const [,id,w,h,r,rot] of data.matchAll(/DCode=(\d+)\|XSize=([\d.]+)mm\|YSize=([\d.]+)mm\|CornerRadius=([\d.]+)mm.*?Rotation=([\d.]+)/g))
    tools[id]=rot%180?[+h,+w,+r]:[+w,+h,+r];
  const commands=data.slice(data.lastIndexOf('%ADD')).trim().split(/\r?\n/).slice(1);
  if(commands.some(line=>!/^((?:[XYIJ]-?\d+)*D\d+\*|G(?:36|37|01|03)\*|%LP[DC]\*%|M02\*)$/.test(line)))
    throw Error('Unexpected LongTermBoard2 drawing command');
  return {tools,commands};
}

export function boardArtwork(zip){
  const files=unzipSync(zip,{filter:f=>/\/(LongTermBoard2\.(GTL|GBL|GTS|GBS|GTO|TXT)|Centroids\.txt)$/.test(f.name)});
  function read(name){
    const path=Object.keys(files).find(key=>key.endsWith('/'+name));
    if(!path)throw Error('Board archive missing '+name);
    return strFromU8(files[path]);
  }
  const art={vias:[],pins:[],parts:[]};
  for(const ext of ['GTL','GBL','GTS','GBS','GTO'])art[ext]=layer(read('LongTermBoard2.'+ext));
  let tool,x,y;
  for(const line of read('LongTermBoard2.TXT').split(/\r?\n/)){
    if(/^T\d+$/.test(line))tool=+line.slice(1);
    if(!/^[XY]/.test(line)||![1,2].includes(tool))continue;
    for(const [,axis,n] of line.matchAll(/([XY])(\d+)/g)){
      const mm=Number(n.padEnd(8,'0'))/10000;
      if(axis==='X')x=mm;else y=mm;
    }
    (tool===1?art.vias:art.pins).push([x,y]);
  }
  for(const [,type,x,y,angle] of read('Centroids.txt').matchAll(/^(DA|C|R|X)\d+\s+([\d.]+)mm\s+([\d.]+)mm\s+(\d+)/gm))
    art.parts.push([type,+x-182,37-y,+angle]);
  if(art.pins.length!==10||art.parts.filter(p=>p[0]==='DA').length!==4)throw Error('Unexpected board layout');
  return art;
}
