// Inverted rail tops carry through-hooks and four outer feet. The guide
// collars centre the bases independently of the flexible shafts.
globalThis.integral=(()=>{
  const extra=2.8;
  function setup(){
    $('h1').textContent=document.title='Bee chambers · Integral clips';
    $('footer').textContent='PETG prototype · Test one hook first. Press the tops straight down with the PCB supported and space below each hole.';
    const b=document.createElement('button');
    b.dataset.view=b.textContent='Clip';
    $('#views').append(b);
    const items=[['clipPlay','Under-board gap',.2,.1,.5,.05],
      ['barb','Hook reach',2.04,1.9,2.1,.02],['foot','Foot drop',4.6,4,8,.2]];
    groups.push(['Integral clips',items]);fields.push(...items);
    for(const [k,,v] of items)defaults[k]=design.shared[k]=v;
    for(const [k,v,label] of [['bore',4.5,'Guide bore Ø'],['back',38.2,'Rear wall reach']]){
      const f=fields.find(f=>f[0]===k);
      f[1]=label;f[2]=defaults[k]=design.shared[k]=v;
    }
  }
  function validate(s,warnings){
    if(s.bore<4.5||s.bore>4.8||s.back-s.rows/2<s.bore/2+.8)
      warnings.push('Use 4.5 to 4.8 mm guide bores and leave 0.8 mm behind them. The default rear reach is 38.2 mm.');
    if(s.hole<3||s.hole>3.25||s.barb-s.hole/2<.35)
      warnings.push('Use 3 to 3.25 mm board holes and leave at least 0.35 mm hook overlap.');
    if(ids.some(i=>config(i).h<20))
      warnings.push('Keep the chamber height at least 20 mm for the flexible clips.');
    if(s.front<35||s.bd-s.offset-s.back<22||s.bw/2>canopy(s).edge-.4)
      warnings.push('Allow more space for the outer feet alongside the PCB.');
  }
  function header(warnings){
    if(mode==='Clip'){
      $('#focus').disabled=true;
      $('#readout').innerHTML='Clip section<span>One of 14 · Seated below the board</span>';
      $('#size').textContent='PCB clearance '+fmt(design.shared.clipPlay)+' mm';
      $('#buildNote').textContent='The top carries the hook. Push the tapered tip through the base and PCB. To release it, push the tip away from the projecting lip.';
    }else if(['3D','Top'].includes(mode)){
      $('#size').textContent='4 pieces · 14 integral clips';
      $('#buildNote').textContent='Flip to see the hooks under the PCB. Clip shows the fastener in section. The four outer feet protect the hooks and solder tails.';
    }
    if(!warnings.length&&!['Joint','PCB','Plate'].includes(mode))
      $('#issues').textContent='Print the clip test in PETG first. Inspect the hook shoulders in the slicer. Keep supports clear of the engraved numbers.';
  }
  // The cantilever bends in X. At full insertion the widest section
  // is 2.32 × 1.24 mm, inside the smallest 3 mm circular hole.
  function hook(s,x,y,root,dir,prism,raise,detail=false){
    const bottom=-s.bt-s.clipPlay+raise,seat=root+raise,tip=bottom-2.65;
    const points=[[-.28,tip],[.42,tip],[s.barb,bottom-.85],[s.barb,bottom],
      [1.04,bottom],[1.04,seat-4],[1.53,seat-2.4],[1.53,seat-2.15],
      [-1.22,seat-2.15],[-1.22,seat-2.4],[-.28,seat-4]];
    prism(circle(x,y,s.bore-.5),seat-2.4,2.4,materials.Rails);
    prism(points.map(([u,z])=>[x+dir*u,z]),-.62,1.24,detail?'#d57c36':materials.Rails,[],false,false,y);
  }
  function render({s,mode,focus,visible,prism,block,setSide,raise,solids}){
    const hood=canopy(s),root=config(0).h;
    if(mode==='Clip'){
      // Sectioned land for display. Complete, circular test pieces for STL.
      const ring=(d,r,z,h,col)=>{
        if(solids)prism(circle(0,0,r*2),z,h,col,[circle(0,0,d)]);
        else prism([...arc(0,0,r,2,4,32),...arc(0,0,d/2,4,2,32)],z,h,col);
      };
      setSide(-1,'base');
      ring(3,6,-s.bt,s.bt,materials.Board);
      setSide(1,'base');
      ring(s.bore,5,0,root,materials.Frame);
      setSide(-1,'top');
      prism(circle(0,0,12),root,hood.top-root,materials.Rails);
      hook(s,0,0,root,1,prism,0,true);
      return;
    }
    for(const sign of [-1,1]){
      if(focus>=0&&sign!==(focus<2?-1:1))continue;
      if(mode==='Plate'&&!platePart.includes('-')&&!footprint(s).both&&sign===1)continue;
      setSide(sign,'top');
      const first=sign<0?0:3,second=sign<0?1:2;
      if(visible.has('Rails')&&mode!=='Rear'){
        for(const n of [0,1,2])for(const d of [-1,1]){
          if(n===0&&d!==sign)continue;
          if(focus>=0&&((n===0&&focus!==second)||(n===2&&focus!==first)))continue;
          const h=n===1?Math.min(config(first).h,config(second).h):config(n?first:second).h;
          hook(s,n*sign*s.pitch,d*s.rows/2,h,n===2?-sign:sign,prism,raise);
        }
      }
      if(focus>=0&&focus!==first)continue;
      if(visible.has('Cover'))for(const [x,y] of rearMounts(s,sign))
        hook(s,x,y,hood.under,-sign,prism,raise);
      for(const y of [s.front-17,-s.back-7]){
        if(!visible.has(y>0?'Rails':'Cover')||(mode==='Rear'&&y>0))continue;
        const z=hood.top+raise;
        block(sign*(hood.edge+extra/2),y,z-2,extra,10,2,materials.Rails);
        block(sign*(hood.edge+1.6),y,raise-s.bt-s.foot,2.4,10,hood.top+s.bt+s.foot-2,materials.Rails);
      }
    }
  }
  return {setup,validate,render,header,extra};
})();
