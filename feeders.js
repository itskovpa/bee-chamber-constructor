// Assembly geometry shared by the offline viewer and the STL profile collector.
globalThis.beeFeeders=(()=>{
 const tau=2*Math.PI;
 // Saved feeder revision. Keep the older screw and hook editions independent.
 const revision={seam:.2,gap:.15,lift:.15,lip:6,arm:4.3,flex:2.4,beam:55,split:1.7,bite:1.7,play:.4};
 function init(){
  for(const field of fields)if(Object.hasOwn(revision,field[0]))
   field[2]=defaults[field[0]]=design.shared[field[0]]=revision[field[0]];
  for(const [name,items] of shared){
   groups.push([name,items]);fields.push(...items);
   for(const [k,,v] of items)defaults[k]=design.shared[k]=v;
  }
  Object.assign(materials,colors);
  for(const k of Object.keys(colors))visible.add(k);
 }
 // One round socket establishes position, the second is relieved along X
 // to allow for differential shrinkage across a long pair of parts.
 function alignment(s,side){
  const [x,y,d]=rearMounts(s,side)[0];
  const seat=(x,y,d,z,relief=0)=>({x,y,d,z,depth:z+.4,
   path:rounded(x,y,d+.45+relief,d+.45,(d+.45)/2)});
  return {
   centre:seat(0,side*s.rows/2,s.hole-.5,1.6),
   rear:seat(x,y,d-.5,1.6,.7),
   inner:seat(side*(s.pitch-3.65),-24,4,2),
   outer:seat(side*(2*s.pitch-1.1),21,4,2,.7)
  };
 }
 function seated(prism,path,start,height,col,holes,seat){
  const depth=Math.min(height,seat.depth);
  prism(path,start,depth,col,[...holes,seat.path]);
  if(height>depth)prism(path,start+depth,height-depth,col,holes);
 }
 const shared=[
  ['Tube & cap',[
   ['tubeDia','Body Ø',10.8,8,14,.1],['tubeH','Overall length',39,30,55,.5],
   ['rim','Rim Ø',12.6,10,17,.1],['rimH','Rim thickness',1.2,.6,2.4,.1],
   ['capDia','Folded cap Ø',12.6,9,16,.1],['capT','Cap thickness',2.4,1.5,4,.1],
   ['mouth','Gap to PCB',.5,0,2,.1]]],
  ['Removable insert',[
   ['disc','Insert Ø',34,30,39,.5],['socket','Tube bore Ø',11.4,9,15,.1],
   ['capSlot','Hinge slot',14,10,18,.1],['flange','Flange depth',2.4,1.6,4,.2],
   ['twistGap','Turn clearance',.3,.15,.65,.05],['lugW','Lug width',5,3,7,.2]]],
  ['Bottom cover',[
   ['stand','Stand height',48,38,95,1],['tray','Panel thickness',3.2,2,6,.2],
   ['cavity','PCB clearance',4,2,8,.2],['runner','Leg thickness',5,3,8,.5],
   ['jaw','Clamp width',9,6,14,.5],['wallT','Clamp thickness',3,2,5,.2]]]
 ];
 const keys=new Set(shared.flatMap(g=>g[1].map(f=>f[0])));
 const xs=[27.0069,67.0069,116.9655,156.9655,207.0069,247.0069,297.0207,337.0207];
 function port(s,i,sign){
  return s.pitch===90&&s.span===40&&s.bw===364?xs[2*i+(sign>0?1:0)]-182:(i-1.5)*s.pitch+sign*s.span/2;
 }
 const colors={Tray:'#526d87',Clamps:'#273f53',Inserts:'#f4b446',Tubes:'#81c1d5'};
 const stage=Array(8).fill(0);
 let selected=4,cover='both',anim=0,sectioned=true;
 function sizes(s){
  const upper=-s.bt-s.cavity,lower=upper-s.tray,lip=-s.bt-s.mouth;
  const radius=s.disc/2,neck=radius-3.1,slot=neck+s.twistGap;
  const capY=s.tubeDia/2+1.6+s.capT/2;
  const rise=Math.min(2.6,s.tray-.4)+s.twistGap;
  const start=upper+s.twistGap-rise;
  // Ease in and out of the taper. Limit radial growth to 0.85 mm per mm
  // of height even on thinner custom panels. No horizontal lug underside.
  const blend=.12,span=Math.min(2.13,.85*rise*(1-blend));
  function flare(z){
   const u=clamp((z-start)/rise,0,1);
   const v=u<blend?u*u/(2*blend):u>1-blend?1-blend-(1-u)**2/(2*blend):u-blend/2;
   return span*v/(1-blend);
  }
  return {upper,lower,lip,radius,neck,slot,capY,floor:-s.bt-s.stand,start,span,flare};
 }
 // Plain bearing surfaces. The rear pair sits between the two via rows.
 const padRadius=3.15;
 function supports(s){
  const rear=s.offset-s.bd+6;
  return [[-23,rear],[31,rear],[11,-s.rows/2+3],[-16,s.offset-4]];
 }
 function validate(s,w){
  const {upper,lip,radius,neck,capY,span}=sizes(s);
  if(span-s.twistGap<1.2)w.push('Thicken the panel or reduce turn clearance for 1.2 mm of lug engagement.');
  if(s.hole<2.9||s.back-s.rows/2<(s.hole-.05)/2+.8||s.front-s.rows/2<(s.hole-.05)/2+.8)
   w.push('Leave more material around the centre locating sockets.');
  if(ids.some(i=>{const c=config(i);return c.lt+c.lift<2.8||c.pitch/2-latch(c).slot<6.9||c.pitch/2-c.w/2<6.9||c.h<5}))
   w.push('Allow 2.8 mm rail height and 6.9 mm side land for the alignment pins.');
  if(s.wallT<2.4)w.push('Use at least 2.4 mm for the clamp spine and jaws.');
  if(s.end+1.1<(s.jaw+.6)/2+1.2)w.push('Extend the end margin around the corner clamp recesses.');
  if((s.jaw+.6)/2>reach+1-s.seam/2)w.push('Narrow the centre clamp to clear the T joint.');
  if(s.tray<2.4)w.push('Leave 1.2 mm of solid panel over each recessed catch.');
  if(s.socket-s.tubeDia<.35)w.push('Leave at least 0.35 mm diametral clearance around the tube.');
  if(s.rim-s.socket<.8)w.push('The rim needs at least 0.4 mm of support on each side.');
  if(s.tubeDia/2+1.6-1.1<Math.sqrt((s.socket/2)**2-(s.socket*.235)**2)+.18)
   w.push('The cap seal reaches the pocket edge. Reduce the tube bore.');
  if(s.capSlot<s.capDia+.6)w.push('Widen the hinge slot to clear the folded cap.');
  if(Math.hypot(s.capSlot/2,capY+s.capT/2+.5)>neck-1)
   w.push('Increase the insert diameter or reduce the cap pocket to keep a 1 mm outer wall.');
  if(s.disc+1>Math.min(s.span,s.pitch-s.span))w.push('The inserts need more separation.');
  if(s.stand-s.tubeH-s.mouth<4)w.push('Allow at least 4 mm between the tube tips and the bench.');
  if(lip-s.rimH<upper+s.twistGap+1.3)w.push('Increase PCB clearance to leave space for the locking lugs.');
  if(hoodEdge(s)-s.bw/2<2.2)w.push('Extend the cover beyond the PCB to clear the side walls.');
  if(s.front<s.offset+2||s.skirt<1.7)
   w.push('Leave at least 2 mm in front of the PCB and a 1.7 mm rear wall.');
  if(supports(s).some(([x,y])=>ids.some(i=>[-1,1].some(d=>
   Math.hypot(x-port(s,i,d),y)<radius+padRadius+.5))))
   w.push('Move the food holes away from the flat PCB supports.');
  if(s.cavity<2.6)w.push('Increase PCB clearance around the X9 solder tails.');
  if(s.jaw/2+2.1>Math.min(...ids.map(i=>s.pitch/2-latch(config(i)).slot)))
    w.push('Narrow the front clamps to clear the lids.');
  if(Math.min(...ids.flatMap(i=>[-1,1].map(d=>hoodEdge(s)-Math.abs(port(s,i,d)))))<radius+3)
    w.push('Move the outside inserts away from the panel edges.');
  if(s.offset<radius+3||s.bd-s.offset<radius+3||s.pitch/2-s.span/2<radius+4.5)
    w.push('Check the panel and centre seam around the tube sockets.');
 }
 const hoodEdge=s=>2*s.pitch+s.end;
 function circlePath(x,y,r,n=48,a=0,b=tau){
  return Array.from({length:n+(b-a<tau?1:0)},(_,i)=>[x+r*Math.cos(a+(b-a)*i/n),y+r*Math.sin(a+(b-a)*i/n)]);
 }
 // Two entry slots in the socket clear the rotated locking lugs.
 function keyway(x,r,width,v){
  const half=width/2,angle=Math.acos(half/r),end=Math.acos(half/v);
  // A circular end follows the moving lug and stays inside the grip rim.
  return [...circlePath(x,0,r,26,-angle,angle),...circlePath(x,0,v,8,end,Math.PI-end),
   ...circlePath(x,0,r,26,Math.PI-angle,Math.PI+angle),...circlePath(x,0,v,8,Math.PI+end,tau-end)];
 }
 function passage(s,capY){
  const r=s.socket/2,w=s.capSlot/2,y=capY+s.capT/2+.5;
  const stem=Math.min(r-.3,Math.max(1.6,r*.47)),angle=Math.acos(stem/r);
  const start=Math.max(s.tubeDia/2+.24,Math.sqrt(r*r-stem*stem)+.08);
  return [...circlePath(0,0,r,52,Math.PI-angle,tau+angle),[stem,start],
    [w,start],[w,y],[-w,y],[-w,start],[-stem,start]];
 }
 function render({s,mode,focus,visible,split,lo,hi,mounts,faces,prism,face,record}){
  const detail=mode==='Feeder',cut=detail&&sectioned,plate=mode==='Plate';
  const small=plate&&platePart==='small';
  const {upper,lower,lip,radius,neck,slot,capY,floor,start:ramp,span,flare}=sizes(s);
  const lipEnd=upper+s.twistGap,slotEnd=slot+span+.05;
  const keyWidth=s.lugW+2*s.twistGap;
  const {half,depth}=footprint(s);
  const pitch=s.disc+5,clipPitch=s.wallT+12;
  const h=canopy(s).top,t=s.wallT;
  const smallDepth=plateSizeFor(s)[1];
  const edge=hoodEdge(s),rear=s.offset-s.bd-s.skirt;
  const clips=[...[-2,-1,0,1,2].map(n=>[n*s.pitch,1,Math.abs(n)===2]),
   ...[-1,1].flatMap(d=>[2*s.pitch,s.pitch,s.access/2+s.jaw/2+3].map((x,i)=>[d*x,-1,i===0]))]
   .map(([x,dir,leg])=>({
    x:leg?x-Math.sign(x)*1.1:x===0?1:x,dir,leg,y:dir===1?s.front:rear
   }));
  const dy=split?-27:0,dx=split?9:0;
  const positions=xs.map((_,j)=>port(s,Math.floor(j/2),j%2?1:-1));
  const shown=j=>focus<0||Math.floor(j/2)===focus;
  const included=sign=>plate||cover==='both'||cover===(sign<0?'left':'right');
  const shade=colors.Tray;
  // Rigid group transforms preserve the shared vertices used by side faces.
  function move(start,offset,y,z,theta=0){
   const cs=Math.cos(theta),sn=Math.sin(theta),seen=new Set();
   for(let i=start;i<faces.length;i++)for(const ring of faces[i].rings)for(const p of ring){
    if(seen.has(p))continue;
    seen.add(p);
    const [u,v]=p;
    p[0]=offset+cs*u-sn*v;p[1]=y+sn*u+cs*v;p[2]+=z;
   }
  }
  function round(x,y,r,z,t,col,holes=[]){prism(circlePath(x,y,r),z,t,col,holes)}
  function box(x,y,z,w,d,h,col,r=0){if(w>0&&d>0)prism(rounded(x,y,w,d,r),z,h,col)}
  // Loft matching rings in short bands. Subdivide where the radius changes
  // so both the lugs and their seats use the same curved bearing surface.
  function loft(path,levels,col,inward=false){
   let a;
   for(const z of levels){
    const b=path(z).map(([x,y])=>[x,y,z]);
    if(a)for(let i=0;i<b.length;i++){
     const j=(i+1)%b.length,dx=b[j][0]-b[i][0],dy=b[j][1]-b[i][1];
     const f=(inward?-1:1)*(.46*dy+.89*dx)/(Math.hypot(dx,dy)||1);
     const shade=tint(col,.84-.15*f);
     face([[a[i],a[j],b[j]]],shade);
     face([[a[i],b[j],b[i]]],shade);
    }
    a=b;
   }
  }
  const bands=end=>Array.from({length:9},(_,i)=>ramp+(end-ramp)*i/8);
  const socket=(x,z)=>keyway(x,slot+flare(z),keyWidth,slotEnd);
  function panel(path,centres,pockets=[],slice=false){
   function opening(z){
    // Start at the left tangent and wrap around the rear keyway.
    const ring=socket(0,z),i=ring.findIndex(([x,y])=>x>0&&Math.abs(y)<1e-8);
    return ring.slice(ring.length/2+i).concat(ring.slice(0,i+1));
   }
   const at=(path,z)=>path.map(([x,y])=>[x,y,z]);
   const outline=z=>slice?[...path.slice(0,3),...opening(z).reverse(),path.at(-1)]:path;
   const surface=z=>[at(outline(z),z),...(slice?[]:centres.map(x=>at(socket(x,z),z)))];
   face(surface(upper),shade);
   face([...surface(lower),...pockets.map(p=>at(p,lower))],shade);
   // Each recessed catch has a short bridge, with a continuous roof.
   for(const p of pockets){
    face([at(p,lower+1.2)],'#385771');
    loft(()=>p,[lower,lower+1.2],shade,true);
   }
   const levels=[lower,...bands(upper)];
   loft(outline,slice?levels:[lower,upper],shade);
   if(!slice)for(const x of centres)loft(z=>socket(x,z),levels,shade,true);
  }
  // A pair of stops limits clockwise travel once the lugs are over the panel.
  function stops(x,half=false){
   for(const dir of half?[1]:[-1,1])
    box(x+dir*(slot+1.05),-dir*(s.lugW/2+1.2),ramp,2.1,2,upper-ramp+1.7,'#395669',.35);
  }
  function underside(sign){
   const seats=alignment(s,sign);
   if(record)record.begin('panel',sign);
   const first=faces.length,start=focus<0?0:Math.min(Math.abs(lo),Math.abs(hi));
   const end=focus<0||focus===0||focus===3?edge:Math.max(Math.abs(lo),Math.abs(hi));
   const front=s.front,near=start<.1;
   const jointLine=near?joint({...s,back:-rear},sign):[[sign*start,rear],[sign*start,front]];
   const path=[...jointLine,...arc(sign*(end-3),front-3,3,1,sign>0?0:2),
     ...arc(sign*(end-3),rear+3,3,sign>0?4:2,3)];
   if(sign>0)path.reverse();
   const centres=positions.filter((x,j)=>Math.sign(x)===sign&&shown(j));
   const pockets=clips.filter(c=>Math.sign(c.x)===sign&&c.x>=lo&&c.x<=hi)
    .map(c=>rounded(c.x,c.y-c.dir*5.7,s.jaw+.6,2.6,.35));
   if(record)record.panel({path,pockets,lower,upper,centres,holes:centres.map(x=>
    [lower,...bands(upper)].map(z=>[z,socket(x,z)]))});
   else panel(path,centres,pockets);
   positions.forEach((x,j)=>{if(Math.sign(x)===sign&&shown(j))stops(x)});
   // Perimeter walls, 14 insulated landing pads and short registration bosses.
   // The wall ends follow the two different offsets of the centre seam.
   const fx=jointLine.at(-1)[0],rx=jointLine[0][0],outside=end===edge;
   const corners=r=>[
    ...arc(end-3,front-3,r,1,0),...arc(end-3,rear+3,r,4,3)
   ].map(([x,y])=>[x*sign,y]);
   const perimeter=outside?
    [[fx,front],...corners(3),[rx,rear],[rx,rear+1.7],
     [sign*(end-3),rear+1.7],...corners(1).reverse(),[fx,front-2]]:
    null;
   if(outside){
    prism(sign>0?perimeter.reverse():perimeter,upper,-upper,shade);
   }else{
    for(const [x,y,t] of [[fx,front-1,2],[rx,rear+.85,1.7]])
     box((x+sign*end)/2,y,upper,end-sign*x,t,-upper,shade);
   }
   for(const [x,y,bore] of mounts){
    if((x===0?Math.sign(y):Math.sign(x))!==sign||x<lo||x>hi)continue;
    round(x,y,padRadius,upper,s.cavity,shade);
    const seat=[seats.centre,seats.rear].find(p=>p.x===x&&p.y===y);
    round(x,y,(bore-.5)/2,-s.bt,seat?s.bt+seat.z:Math.min(1,s.bt*.75),'#a6bcc8');
   }
   for(const [x,y] of supports(s)){
    if(Math.sign(x)!==sign||x<lo||x>hi)continue;
    round(x,y,padRadius,upper,s.cavity,'#84b4c6');
   }
   if(plate)move(first,-sign*(edge-half/2),-(front+rear)/2+sign*(depth+spacing)/2,-lower);
   else move(first,dx*sign,0,dy);
  }
  function clamps(){
   if(!plate&&!visible.has('Clamps'))return;
   // One constant-width extrusion per clip. The four long spines continue
   // directly into the feet, so all eleven parts print on a full flat side.
   for(const [i,{x,y,dir,leg}] of clips.entries()){
    if(!plate&&(x<lo||x>hi||!included(Math.sign(x))))continue;
    const out=-t-.22,bottom=lower-t;
    const outline=[[out,h+t],[7.6,h+t],[7.6,h],[-.22,h],[-.22,lower],
     [4.8,lower],[4.8,lower+.9],[6.6,lower+.9],[6.6,lower],[7.6,lower],[7.6,bottom]];
    if(leg)outline.push([out+s.runner,bottom],[out+s.runner,floor+2.6],[7.6,floor+2.6],
     [7.6,floor],[out,floor]);
    else outline.push([out,bottom]);
    const first=faces.length;
    if(record){record.clip({x,y,dir,leg,outline,width:s.jaw});continue}
    prism(outline,0,s.jaw,colors.Clamps);
    for(const f of faces.slice(first)){
     f.clip=i;
     f.rings=f.rings.map(r=>r.map(([u,z,w])=>plate?
      [(i-5)*clipPitch+u-(out+7.6)/2,z-floor-smallDepth/2+2*pitch+3.5,w]:
      [x+dx*Math.sign(x)-dir*(w-s.jaw/2),y+dir*((split?32:0)-u),z]));
    }
   }
  }
  if(plate&&!small){
   for(const sign of [-1,1])underside(sign);
   return;
  }
  if(detail){
   // Cut away the front of the PCB and socket, leaving the full removable carrier.
   const size=radius+4;
   stops(0,cut);
   if(cut){
    function section(r,z,h,c){
     const outline=[[-size,-size],[size,-size],[size,0],...arc(0,0,r,4,2,32),[-size,0]];
     prism(outline,z,h,c);
    }
    section(s.port/2,-s.bt,s.bt,materials.Board);
    prism([...arc(0,0,7.5,2,4,36),...arc(0,0,s.port/2,4,2,36)],0,.1,'#e5bf61');
    panel([[-size,-size],[size,-size],[size,0],[-size,0]],[0],[],true);
   }else{
    prism(rounded(0,0,size*2,size*2,2),-s.bt,s.bt,materials.Board,[circle(0,0,s.port)]);
    round(0,0,7.5,0,.1,'#e5bf61',[circle(0,0,s.port)]);
    panel(rounded(0,0,size*2,size*2,2),[0]);
   }
  }else if(mode!=='Section'){
   if(!small&&visible.has('Tray'))for(const sign of [-1,1])
    if(included(sign)&&(focus<0||sign===(focus<2?-1:1)))underside(sign);
   clamps();
  }
  if(mode==='Section'){
   // Cut along the unmodified food-hole row, with the tapered tube walls visible.
   const wall=(a,b,z,h,col)=>box((a+b)/2,-.25,z,b-a,.5,h,col);
   for(const sign of [-1,1]){
    if(!included(sign)||focus>=0&&(focus<2?-1:1)!==sign)continue;
    let a=sign<0?(focus<0||focus===0?-edge:lo):Math.max(s.seam/2,lo);
    const b=sign>0?(focus<0||focus===3?edge:hi):Math.min(-s.seam/2,hi);
    for(const [j,x] of positions.entries()){
     if(!shown(j)||Math.sign(x)!==sign)continue;
     if(visible.has('Tray'))wall(a,x-slot-span,lower,s.tray,shade);
     a=x+slot+span;
     const drop=18*Math.max(0,stage[j]-1),top=lip-drop,r=s.tubeDia/2,end=top-s.tubeH;
     const rim=top-s.rimH;
     for(const d of [-1,1]){
      const bar=(l,u,z,h,col)=>wall(x+(d<0?-u:l),x+(d<0?-l:u),z,h,col);
      const profile=(points,col)=>prism(points.map(([u,z])=>[x+d*u,z]),0,.5,col,[],false,false,0);
      if(visible.has('Tray'))profile([[slot+span,lower],[slot,lower],...bands(upper).map(z=>[slot+flare(z),z]),[slot+span,upper]],shade);
      if(visible.has('Inserts')){
       bar(s.socket/2,radius,lower-s.flange-drop,s.flange,colors.Inserts);
       bar(s.socket/2,neck,lower-drop,lip-s.rimH-lower,colors.Inserts);
       if(stage[j]===0)profile([...bands(lipEnd).map(z=>[neck+flare(z),z]),
        [neck+span,lipEnd+1.3],[neck,lipEnd+1.3]],'#da842b');
      }
      if(visible.has('Tubes')){
       bar(r-.58,s.rim/2,rim,s.rimH,'#95c9dc');
       const mid=end+s.tubeH*.46;
       const profile=[[r,rim],[r,mid],[1.3,end+1],[.6,end],[0,end],[0,end+.65],[.9,end+1.4],[r-.58,mid],[r-.58,rim]];
       prism(profile.map(([u,z])=>[x+d*u,z]),0,.5,'#67acc6',[],false,false,0);
      }
     }
    }
    if(visible.has('Tray'))wall(a,b,lower,s.tray,shade);
   }
   return;
  }
  function insert(active){
   const hole=passage(s,capY),z=lower-s.flange;
   // Scallops run through the flange, keeping the complete bottom face flat.
   const groove=Math.min(.68,radius-slotEnd-.16);
   const rim=circlePath(0,0,1,160).map(([x,y],i)=>{
    const r=radius-groove*.5*(1-Math.cos(tau*i/8));
    return [x*r,y*r];
   });
   prism(rim,z,s.flange,active?'#ffcf70':colors.Inserts,[hole]);
   round(0,0,neck,lower,lip-s.rimH-lower,'#edaa44',[hole]);
   for(const sign of [-1,1]){
    function wing(z){
     const r=neck+flare(z),w=s.lugW/2;
     const arc=Array.from({length:11},(_,i)=>{
      const y=w*(i/5-1);
      return [sign*Math.sqrt(r*r-y*y),sign*y];
     });
     return [[sign*(neck-1),-sign*w],...arc,[sign*(neck-1),sign*w]];
    }
    const col='#da842b';
    if(record)record.lug(bands(lipEnd).map(z=>[z,wing(z)]));
    else loft(wing,bands(lipEnd),col);
    prism(wing(lipEnd),lipEnd,1.3,col);
   }
  }
  function tube(){
   const r=s.tubeDia/2,end=lip-s.tubeH,mid=end+s.tubeH*.46;
   // Revolved, open tube with a rounded tip, inner bore and raised rim.
   const n=detail?64:24;
   const levels=[[.14,end],[.8,end+.16],[1.37,end+.67],[1.65,end+1.5],[r-.25,mid],[r,mid+1.8],[r,lip-s.rimH]];
   const rings=levels.map(([rad,z])=>circlePath(0,0,rad,n).map(([x,y])=>[x,y,z]));
   for(let j=1;j<rings.length;j++){
    const a=rings[j-1],b=rings[j];
    for(let i=0;i<n;i++){
     const angle=tau*(i+.5)/n,next=(i+1)%n;
     const glint=Math.pow(Math.max(0,Math.cos(angle-2.15)),25);
     const f=.84+.16*Math.cos(angle-2.4)+.24*glint;
     face([[a[i],a[next],b[next],b[i]]],tint('#b1e0ec',f));
    }
   }
   face([rings[0]],'#6e9db0');
   const inner=r-.58;
   round(0,0,s.rim/2,lip-s.rimH,s.rimH,'#c7eaf3',[circle(0,0,inner*2)]);
   const inside=circlePath(0,0,inner,n);
   for(let i=0;i<n;i++){
    const a=inside[i],b=inside[(i+1)%n];
    face([[[...a,mid],[...a,lip-s.rimH],[...b,lip-s.rimH],[...b,mid]]],'#6e9eb3');
   }
   round(0,0,inner,mid-.08,.09,'#457e95');
   // Moulded graduations, hinge and the open cap in its own relief.
   if(detail)for(let k=0;k<8;k++){
    const a=tau*.82,span=k%2?.33:.58;
    const ring=[...circlePath(0,0,r+.065,8,a,a+span),...circlePath(0,0,r-.05,8,a,a+span).reverse()];
    prism(ring,mid+2+k*(lip-mid-5)/8,.23,'#e1f4f4');
   }
   const cy=capY,capR=s.capDia/2,cz=lip-3-capR;
   box(0,(cy+s.rim/2)/2,lip-s.rimH,3.6,cy-s.rim/2+1.2,s.rimH,'#a4cedc',.42);
   box(0,cy,lip-3.8,3.6,1.25,3.3,'#9cc9d7',.36);
   const disk=(rad,offset,t,col,inside=0)=>prism(circlePath(0,cz,rad,n),-t/2,t,col,
    inside?[circlePath(0,cz,inside,n)]:[],false,false,cy+offset);
   disk(capR,0,s.capT,'#aad4e4');
   disk(capR-.85,s.capT/2,.35,'#c7e8f0',capR-1.5);
   disk(r-.7,-s.capT/2-.55,1.1,'#83adc0',r-1.4);
   box(0,cy,cz-capR-1,4.4,s.capT,2.1,'#aaceda',.55);
  }
  if(record){record.begin('insert',0);insert(false);return}
  for(const [j,x] of positions.entries()){
   if(!small&&(detail?j!==selected:(!shown(j)||!included(Math.sign(x)))))continue;
   const begin=faces.length,u=stage[j];
   if(small){
    insert(false);
    move(begin,(j%4-1.5)*pitch,Math.floor(j/4)*pitch+radius-smallDepth/2,s.flange-lower);
    for(let i=begin;i<faces.length;i++)faces[i].insert=j;
    continue;
   }
   if(detail||visible.has('Inserts'))insert(!detail&&selected===j);
   if(detail||visible.has('Tubes'))tube();
   const lift=detail?0:dy-(split?19:0);
   move(begin,detail?0:x+dx*Math.sign(x),0,lift-18*Math.max(0,u-1),
     (split&&!detail?1:Math.min(1,u))*Math.PI/2);
  }
 }
 const orbit=name=>name==='Under'||name==='Feeder'||name==='Plate';
 const layouts={
  panel:['Bottom panels','Outside faces down. Four flat pads support the PCB near the joint. Bridge the 2.6 mm catch recesses.'],
  small:['Inserts and clamps','Eight inserts rest on flat flanges. Seven clamps and four clamps with feet lie on their sides.'],
  base:['Chamber bases','PCB faces down. The four short pins point up. Bridge the shallow locating sockets underneath.'],
  top:['Rail tops','Place the engraved faces down. The rail lips and spring tabs start on the bed. Check bridging across the recessed numbers.']
 };
 function plateSizeFor(s){
  const {depth,half,topDepth}=footprint(s);
  const {floor}=sizes(s);
  if(platePart==='small')return [Math.max(4*s.disc+15,10*(s.wallT+12)+7.82+s.wallT),
   2*(s.disc+5)+canopy(s).top+s.wallT-floor+3.5];
  return [half,2*(platePart==='top'?topDepth:depth)+spacing];
 }
 function resetPlate(){$('#platePart').value=platePart='panel'}
 function reset(){
  resetPlate();cancelAnimationFrame(anim);stage.fill(0);selected=4;cover='both';sectioned=true;
  $('#whichTube').value=selected;$('#trayHalves').value=cover;
 }
 function view(name){
  if(name==='Plate'){tilt=1.18;yaw=0}
  if(name==='Under'){tilt=-.77;yaw=.15}
  if(name==='3D'){tilt=.43;yaw=-.24}
  if(name==='Feeder'){tilt=.33;yaw=-.62}
 }
 function choose(j){
  selected=j;
  if(exploded)exploded=false;
  if(focus>=0&&focus!==Math.floor(j/2))focus=target=Math.floor(j/2);
  if(cover!=='both')cover=j<4?'left':'right';
  $('#trayHalves').value=cover;
  if(mode==='Feeder'){sync();return}
  for(const key of ['Tray','Inserts','Tubes']){
   const box=$('#layers input[data-part="'+key+'"]');
   if(box&&!box.checked)box.click();
  }
  sync();
 }
 function setStage(value){
  cancelAnimationFrame(anim);
  for(let i=0;i<8;i++)if(i!==selected)stage[i]=Math.round(stage[i]);
  const from=stage.slice(),j=selected,start=performance.now();
  const duration=matchMedia('(prefers-reduced-motion: reduce)').matches?0:Math.abs(value-stage[j])*430;
  function tick(now){
   const u=duration?clamp((now-start)/duration,0,1):1;
   stage[j]=from[j]+(value-from[j])*(u*u*(3-2*u));
   if(u===1)stage[j]=value;
   update();
   if(u<1)anim=requestAnimationFrame(tick);
  }
  tick(start);
 }
 function setup(){
  document.body.classList.add('feeders');
  $('h1').textContent=document.title='Bee chamber · Feeder study';
  $('#save').textContent='Save revision';$('#save').classList.add('primary');
  init();
  $('#views').innerHTML=[['3D','Assembly'],['Under','Underside'],['Feeder','One feeder'],['PCB','PCB'],['Top','Top'],['Section','Section'],['Plate','Print layout']]
   .map(([id,title])=>'<button data-view="'+id+'">'+title+'</button>').join('');
  $('#platePart').replaceChildren(...Object.entries(layouts).map(([id,[label]])=>new Option(label,id)));
  resetPlate();
  $('#plates label').textContent='Parts on bed';
  const panel=document.createElement('div');panel.id='feederPanel';
  panel.innerHTML='<div class="row"><label for="whichTube">Feeder</label><select id="whichTube"></select>'+
   '<div class="group" id="motion" aria-label="Insert position"><button>Locked</button><button>Turn 90°</button><button>Lower</button></div>'+
   '<button id="seatAll">Seat all</button></div>'+
   '<div class="row" id="trayControls"><label for="trayHalves">Bottom cover</label>'+
   '<select id="trayHalves"><option value="both">Both halves</option><option value="left">Left only</option><option value="right">Right only</option><option value="none">Removed</option></select></div>'+
   '<button id="cutaway">Cutaway</button>';
  $('#scene').after(panel);
  const positions=$('#whichTube');
  for(let i=0;i<8;i++)positions.add(new Option(chamberNumber(Math.floor(i/2))+(i%2?' · Right':' · Left'),i));
  positions.value=selected;
  positions.onchange=()=>{choose(+positions.value);update()};
  $$('#motion button').forEach((b,i)=>b.onclick=()=>{choose(selected);setStage(i)});
  $('#seatAll').onclick=()=>{cancelAnimationFrame(anim);stage.fill(0);update()};
  $('#cutaway').onclick=()=>{sectioned=!sectioned;update()};
  $('#trayHalves').onchange=e=>{
   cover=e.target.value;
   if(cover==='left'||cover==='right'){
    const j=cover==='left'?0:4;
    if(Math.floor(selected/4)!==j/4)$('#whichTube').value=selected=j;
    if(focus>=0&&Math.floor(focus/2)!==j/4)focus=target=-1;
   }
   if(mode==='3D'||mode==='Top'){mode='Under';exploded=false;view(mode)}
   if(cover!=='none'&&!visible.has('Tray'))$('#layers input[data-part="Tray"]').click();
   fit();sync();
  };
  $('footer').textContent='Review model · Tube and cap dimensions are provisional. Save each revision as JSON to reopen it here.';
  mode='Under';view(mode);
 }
 function ready(){
  const panels=$$('#fields details');
  for(const d of panels)d.open=false;
  for(const d of panels.slice(-shared.length).reverse())$('#fields').prepend(d);
  panels.at(-3).open=panels.at(-2).open=true;
  const labels=$$('#layers label');
  labels.forEach((l,i)=>l.firstChild.dataset.part=Object.keys(materials)[i]);
  for(const key of ['Tubes','Inserts','Clamps','Tray'])$('#layers').prepend($('#layers input[data-part="'+key+'"]').parentElement);
  $('#layers input[data-part="Tray"]').parentElement.lastChild.textContent='Bottom';
  $('#layers input[data-part="Cover"]').parentElement.lastChild.textContent='Roof';
  $('#layers input[data-part="Tubes"]').parentElement.style.setProperty('--t','#37829b');
  $('#layers input[data-part="Inserts"]').parentElement.style.setProperty('--t','#b87312');
  $('#n_bore').closest('.field').hidden=true;
  const follow=i=>{
   if(i>=0){
    const j=i*2;
    $('#whichTube').value=selected=j;
    if(cover!=='both')$('#trayHalves').value=cover=j<4?'left':'right';
   }
  };
  $('#focus').addEventListener('change',e=>follow(+e.target.value),true);
  $('#targets').addEventListener('click',e=>{
   if(focus>=0&&e.target.matches('button'))follow(+e.target.dataset.id);
  },true);
 }
 function header(warnings){
  const detail=mode==='Feeder',under=mode==='Under',s=design.shared;
  const j=selected,u=stage[j];
  $('#feederPanel').classList.toggle('hidden',!['3D','Feeder','Under','Top'].includes(mode));
  $('#trayControls').classList.toggle('hidden',detail);
  $('#cutaway').classList.toggle('hidden',!detail);
  $('#cutaway').setAttribute('aria-pressed',sectioned);
  const plate=mode==='Plate',below=plate&&Math.sin(tilt)<0;
  $('#flip').textContent=plate?(below?'Show bed':'Bed face'):'Flip';
  $('#focus').disabled=detail||plate;
  $('#explode').disabled=detail||plate;
  $('#layers').classList.toggle('hidden',detail||['PCB','Joint','Plate'].includes(mode));
  $('#slide').parentElement.classList.toggle('hidden',detail||under||plate||mode==='PCB');
  $$('#motion button').forEach((b,i)=>b.setAttribute('aria-pressed',Math.abs(u-i)<.01));
  $('#seatAll').disabled=stage.every(v=>v===0);
  const spare=s.stand-s.tubeH-s.mouth;
  const state=u===0?'Seated':u<1?'Turning':u===1?'Unlocked':u<2?'Sliding':'Withdrawn';
  const position=chamberNumber(Math.floor(j/2))+(j%2?' right':' left');
  if(detail){
   $('#readout').innerHTML='Feeder '+position+' · '+state+'<span>Ø'+fmt(s.port)+' mm port · Ø'+fmt(s.socket)+' mm tube bore</span>';
   $('#buildNote').textContent='The rim rests on the gold insert and the cap folds through the side pocket. Turn 90° from the stops to align the lugs, then pull down.';
   $('#size').textContent='Ø'+fmt(s.disc)+' mm insert · '+fmt(s.mouth)+' mm mouth gap';
  }else if(['3D','Under','Top'].includes(mode)){
   $('#readout').innerHTML=(exploded?'Exploded assembly':focus>=0?'Chamber '+chamberNumber(focus):under?'Underside':mode==='Top'?'Top view':'Four chambers')+
    '<span>Feeder '+position+' · '+state+'</span>';
   $('#size').textContent=fmt(s.stand)+' mm stand · '+fmt(spare)+' mm below tube tips';
   $('#buildNote').textContent=exploded?'Clamps separate at the edges. The cover and all eight feeders separate below the board.':
    'Lift the arena before withdrawing a tube. The feet leave '+fmt(spare)+' mm below the tips when seated.';
  }
  if(exploded){
   $('#readout').innerHTML='Exploded assembly<span>Upper frame, PCB and bottom cover</span>';
   $('#feederPanel').classList.add('hidden');
   $('#buildNote').textContent='Flex the lower jaws past the catches to release the clamps. The tubes withdraw with their inserts.';
  }
  if(mode==='Section'){
   $('#buildNote').textContent='Section through the food holes. Each tube rim rests on the gold insert below the PCB.';
   $('#size').textContent=fmt(s.stand)+' mm stand · '+fmt(spare)+' mm tip clearance';
  }
  if(!warnings.length)$('#issues').textContent=mode==='PCB'?'PCB artwork is a visual reference.':
   'Four panel pins pass through the PCB into the frames. Four frame pins locate the rails. Test the tight lid fit with your acrylic.';
  if(plate){
   const [label,note]=layouts[platePart],dims=plateSizeFor(s);
   const fits=Math.max(...dims)<=plateSize;
   $('#readout').innerHTML=label+'<span>X1 Carbon · 256 × 256 mm</span>';
   $('#buildNote').textContent=below?
    (platePart==='panel'?'The eleven catch recesses are 1.2 mm deep. Bridge each across its short side.':
     platePart==='top'?'The numbered faces sit on the bed. The four recessed digits need local bridging.':
     platePart==='base'?'The four shallow sockets receive the bottom panel pins. Bridge their short spans.':
     'The broad contact faces start on the bed.') : note;
   $('#size').textContent=(fits?'Layout ':'Requested layout ')+dims.map(fmt).join(' × ')+' mm';
   if(!fits){
    $('#issues').className='warn';
    $('#issues').prepend('The set exceeds one bed. Split the layout before printing. ');
   }else if(!warnings.length)$('#issues').textContent='Orientation study · Check first layers and bridges in the slicer before printing.';
  }
  $('#derived').textContent='Body clearance '+fmt((s.socket-s.tubeDia)/2)+' mm per side · Rim support '+fmt((s.rim-s.socket)/2)+' mm per side · Gap between inserts '+fmt(Math.min(s.span,s.pitch-s.span)-s.disc)+' mm.';
 }
 return {keys,port,orbit,setup,ready,reset,view,header,render,validate,sizes,plateSizeFor,init,alignment,seated};
})();
