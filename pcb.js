// PCB appearance is separate from the mechanical model and its exports.
const pcbLayers=new Set(['Copper','Solder mask','Pads','Silkscreen','Vias','Components']);
const pcbOptions=[...pcbLayers];
function artwork(s){
  const standard=['bw','bd','pitch','offset','rows','hole','span','port'].every(k=>s[k]===defaults[k]);
  return standard&&typeof boardData!=='undefined'?boardData:null;
}

// Gerber coordinates use the lower left of the board and positive Y up.
function plot(ctx,{tools,commands}){
  let x=0,y=0,tool,region=false,arc=false;
  ctx.lineJoin=ctx.lineCap='round';
  for(const cmd of commands){
    if(cmd==='%LPC*%'||cmd==='%LPD*%'){
      ctx.globalCompositeOperation=cmd==='%LPC*%'?'destination-out':'source-over';
      continue;
    }
    if(cmd==='G36*'){region=true;ctx.beginPath();continue}
    if(cmd==='G37*'){region=false;ctx.fill('evenodd');continue}
    if(cmd==='G03*'||cmd==='G01*'){arc=cmd==='G03*';continue}
    if(cmd==='M02*')break;
    const d=+cmd.slice(cmd.indexOf('D')+1,-1);
    if(d>=10){tool=tools[d];ctx.lineWidth=tool[0];continue}
    const px=x,py=y;
    let i=0,j=0;
    for(const [,key,value] of cmd.matchAll(/([XYIJ])(-?\d+)/g)){
      const n=value/10000;
      if(key==='X')x=n;
      if(key==='Y')y=n;
      if(key==='I')i=n;
      if(key==='J')j=n;
    }
    if(d===3){
      const [w,h,r]=tool;
      ctx.beginPath();
      if(h)ctx.roundRect(x-w/2,y-h/2,w,h,r);
      else ctx.arc(x,y,w/2,0,Math.PI*2);
      ctx.fill();
    }else if(d===2){
      if(region)ctx.moveTo(x,y);
    }else{
      if(!region){ctx.beginPath();ctx.moveTo(px,py)}
      if(arc){
        const cx=px+i,cy=py+j,start=Math.atan2(-j,-i);
        const end=x===px&&y===py?start+2*Math.PI:Math.atan2(y-cy,x-cx);
        ctx.arc(cx,cy,Math.hypot(i,j),start,end);
      }else ctx.lineTo(x,y);
      if(!region)ctx.stroke();
    }
  }
}

function disk(c,x,y,r){
  c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fill();
}

// A dimension-driven preview remains available without the private archive
// or when a board edit moves the holes away from the original artwork.
function schematic(c,s,top,layer){
  const mid=s.bw/2,y=s.offset;
  for(const i of ids){
    const x=mid+(i-1.5)*s.pitch;
    if(layer==='silk'){
      c.lineWidth=.21;c.strokeRect(x-s.pitch/2,y-s.rows/2,s.pitch,s.rows);
      c.strokeRect(x-2,y+45.5,4,4);
    }else if(layer==='copper'){
      c.fillRect(x-s.pitch*.42,y-18,s.pitch*.84,36);
      for(const sign of [-1,1]){
        c.lineWidth=.3;c.beginPath();c.moveTo(x+sign*s.span/2,y);
        c.lineTo(x+sign*s.span/2,y+28);c.lineTo(x,y+47);c.stroke();
      }
    }else if(layer==='pads'){
      for(const sign of [-1,1]){
        const a=x+sign*s.span/2;
        if(top)disk(c,a,y,Math.max(7.5,s.port/2+1));
        else for(const [u,v] of [[3,0],[-3,0],[0,3],[0,-3]])c.fillRect(a+u-.35,y+v-.35,.7,.7);
      }
    }else if(layer==='vias'){
      for(let u=-35;u<=35;u+=5)for(const v of [-26,26])disk(c,x+u,y+v,.17);
    }
  }
  if(layer==='pads')for(const x of [5,s.bw-5])c.fillRect(x-3.25,s.bd-13.25,6.5,6.5);
  if(layer==='silk')c.strokeRect(0,y+s.rows/2,s.bw,3);
}

const textures=new Map();
function boardTexture(s,top){
  const art=artwork(s);
  const key=[top,s.bw,s.bd,s.pitch,s.offset,s.rows,s.span,s.port,!!art,...pcbLayers].join();
  if(textures.get(top)?.key===key)return textures.get(top).canvas;
  const scale=Math.min(14,5200/s.bw,1600/s.bd);
  const canvas=document.createElement('canvas'),layer=document.createElement('canvas');
  canvas.width=layer.width=Math.ceil(scale*s.bw);
  canvas.height=layer.height=Math.ceil(scale*s.bd);
  const c=canvas.getContext('2d'),g=layer.getContext('2d');
  const mask=pcbLayers.has('Solder mask');
  c.fillStyle=mask?'#198976':'#c6af79';
  c.fillRect(0,0,canvas.width,canvas.height);
  function paint(name,ink,data){
    g.reset();
    g.setTransform(canvas.width/s.bw,0,0,-canvas.height/s.bd,0,canvas.height);
    g.strokeStyle=g.fillStyle=ink;
    if(data)plot(g,data);
    else if(art&&name==='vias'){
      for(const [x,y] of art.vias)disk(g,x,y,.16);
      for(const [x,y] of art.pins)disk(g,x,y,.55);
    }else schematic(g,s,top,name);
    c.drawImage(layer,0,0);
  }
  if(pcbLayers.has('Copper'))paint('copper',mask?'#107364':'#b96b3e',top?art?.GTL:art?.GBL);
  if(pcbLayers.has('Pads'))paint('pads','#f6cd69',top?art?.GTS:art?.GBS);
  if(top&&pcbLayers.has('Silkscreen'))paint('silk','#f1f6e8',art?.GTO);
  if(pcbLayers.has('Vias'))paint('vias','#17473d');
  const light=c.createLinearGradient(0,0,canvas.width,canvas.height);
  light.addColorStop(0,'#003b3c18');light.addColorStop(.55,'#fffbd411');light.addColorStop(1,'#0e33320d');
  c.fillStyle=light;c.fillRect(0,0,canvas.width,canvas.height);
  textures.set(top,{key,canvas});
  return canvas;
}

function populateBoard(s,stations,block){
  if(!pcbLayers.has('Components'))return;
  const art=artwork(s),metal='#c9d4ce',body='#222c30';
  function component(type,x,y,angle){
    if(type==='DA'){
      block(x,y,0,3.1,3.1,s.chipH,body);
      block(x-1,y-1,s.chipH,.34,.34,.015,'#afb7ab');
      for(const dir of [-1,1])for(let n=-2;n<=2;n++)
        block(x+dir*2.08,y+n*.5,0,1.3,.28,.34,metal);
    }else if(type==='C'||type==='R'){
      const vertical=angle%180!==0;
      block(x,y,0,vertical?.5:1,vertical?1:.5,.48,type==='R'?'#373332':'#ba946b');
      for(const d of [-.42,.42])
        block(x+(vertical?0:d),y+(vertical?d:0),0,vertical?.54:.23,vertical?.23:.54,.5,metal);
    }
  }
  if(art){
    for(const part of art.parts)if(stations.includes(Math.floor(part[1]/s.pitch+2)))component(...part);
  }else for(const i of stations){
    const x=(i-1.5)*s.pitch;
    component('DA',x,-47.6,0);
    for(const v of [39.85,41.65,43.4,45.2,48.95])
      for(const u of [-6.6,-4.75])component(v<45?'C':'R',x+u,-v,0);
    for(const u of [-2.2,2.2])component('R',x+u,-43.4,90);
  }
  if(stations.length!==4)return;
  // Shrouded right-angle header, two rows of contacts and solder tails.
  const [,x,y]=art?.parts.find(a=>a[0]==='X')||['X',.04,-52.23];
  const h=s.plugH,w=Math.max(15.7,s.plugW);
  block(x,y-2,0,w,3.1,h,body);
  for(const side of [-1,1]){
    block(x+side*(w-1.3)/2,y-7.75,0,1.3,8.5,h,body);
    block(x+side*(w+3)/4,y-7.75,h*.87,(w-3)/2,8.5,h*.13,'#303a3e');
  }
  block(x,y-7.75,0,w-2.6,8.5,h*.13,body);
  for(let n=-2;n<=2;n++)for(const dir of [-1,1]){
    const px=x+n*2.54,py=y+dir*1.27,z=h*(dir>0?.36:.64);
    block(px,py,-s.bt-1.6,.64,.64,z+s.bt+1.6,metal);
    block(px,py,-s.bt-.5,1.22,1.22,.5,metal);
    block(px,y+(dir*1.27-11)/2,z-.32,.64,11+dir*1.27,.64,'#dfba65');
  }
}
