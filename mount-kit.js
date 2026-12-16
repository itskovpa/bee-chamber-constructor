// Loaded only in the screw-free edition. All three outlines also drive
// the independent mechanical checks in screw-free/.
globalThis.mountKit=(()=>{
  let stage=2;
  const colors={pin:'#df9450',washer:'#8eabb7',fork:'#007164'};
  function setup(){
    const adjustment=['pinPlay','Pin end play',fastenerProfiles.play,0,.3,.05];
    groups.push(['Snap fasteners',[adjustment]]);
    fields.push(adjustment);
    defaults.pinPlay=design.shared.pinPlay=fastenerProfiles.play;
    materials.Fasteners=colors.fork;visible.add('Fasteners');
    $('h1').textContent=document.title='Bee chambers · Screw-free';
    const b=document.createElement('button');
    b.dataset.view=b.textContent='Mount';
    $('#views').append(b);
    const controls=document.createElement('div');
    controls.id='mountSteps';controls.className='group hidden';
    for(const [i,name] of ['1 · Washer','2 · Insert pin','3 · Lock fork'].entries()){
      const button=document.createElement('button');button.textContent=name;
      button.onclick=()=>{stage=i;update()};
      controls.append(button);
    }
    $('#buildNote').before(controls);
    $('footer').textContent='PETG prototype · Check one fastener first. Keep the 14 washers clear of components. Check all forks before use.';
  }
  function updateView(warnings){
    const detail=mode==='Mount';
    $('#mountSteps').classList.toggle('hidden',!detail);
    if(!warnings.length&&['3D','Top','Mount'].includes(mode))
      $('#issues').textContent='Test one set in PETG first. Print the 14 sets flat on a separate plate, with supports off.';
    if(detail){
      $('#focus').disabled=true;
      $('#readout').innerHTML='Fastener detail<span>One of 14 · Cutaway through the mounting hole</span>';
      $('#size').textContent='Stack '+fmt(canopy(design.shared).top+design.shared.bt)+' mm';
      $('#buildNote').textContent=[
        'Put the washer on the T-pin from the narrow end. The wide head stays under the board.',
        'Push the pin up through the PCB, base and top. Align the neck with the fork opening.',
        'Slide the fork sideways into the neck until it snaps in. Pull it back along the same path to release.'
      ][stage];
      $$('#mountSteps button').forEach((b,i)=>b.setAttribute('aria-pressed',i===stage));
    }else if(['3D','Top'].includes(mode)){
      $('#size').textContent='4 main parts · 14 fastener sets';
      $('#buildNote').textContent='Select Mount for the pin and fork detail. Export the fasteners separately or choose Complete kit.';
    }
  }
  function kit(s){
    const top=canopy(s).top,parts=structuredClone(fastenerProfiles);
    const {pin,washer,fork}=parts;
    washer.start+=parts.pcb-s.bt;
    fork.start=top;
    for(const pt of pin.outer){
      const offset=pt[1]>parts.top?s.pinPlay-parts.play:0;
      pt[1]+=pt[1]<0?parts.pcb-s.bt:top-parts.top+offset;
    }
    const positions=[];
    for(let i=-2;i<=2;i++)for(const d of [-1,1])
      positions.push([i*s.pitch,d*s.rows/2,d<0?0:180]);
    for(const d of [-1,1])for(const [x,y] of rearMounts(s,d))positions.push([x,y,d*90]);
    return {profiles:{pin,washer,fork},positions,colors};
  }
  function show({s,mode,split,lo,hi,faces,prism}){
    const detail=mode==='Mount',top=canopy(s).top;
    const {profiles,positions}=kit(s);
    if(detail){
      // A section through a mounting land keeps the pin visible.
      const rail=config(0).h;
      for(const [z,h,width,d] of [[-s.bt,s.bt,18,s.hole],[0,rail,14,s.bore],[rail,top-rail,14,s.bore]]){
        const half=arc(0,0,d/2,2,4,32);
        prism([[-width/2,-7],[width/2,-7],[width/2,0],...half.reverse(),[-width/2,0]],z,h,
          (z<0?materials.Board:z===0?materials.Frame:materials.Rails));
      }
    }
    for(const [x,y,angle] of detail?[[0,0,180]]:positions){
      if(!detail&&(x<lo||x>hi))continue;
      const cos=Math.cos(angle*Math.PI/180),sin=Math.sin(angle*Math.PI/180);
      for(const [name,{outer,holes,start,length}] of Object.entries(profiles)){
        const mark=faces.length;
        prism(outer,start,length,colors[name],holes);
        const shift=detail&&stage<2&&name==='fork'?4:0;
        const dz=split?(name==='fork'?58:name==='pin'?-top-12:-5):
          detail&&stage===0&&name!=='fork'?-top-9:0;
        // The end faces and sides share vertex objects. Transform each once.
        const transformed=new Set();
        for(let i=mark;i<faces.length;i++)
          for(const ring of faces[i].rings)for(const pt of ring){
            if(transformed.has(pt))continue;
            transformed.add(pt);
            const [a,b,c]=pt,u=a,v=name==='pin'?-c:b+shift;
            pt[0]=x+u*cos-v*sin;pt[1]=y+u*sin+v*cos;
            pt[2]=dz+(name==='pin'?b:c);
          }
      }
    }
  }
  return {setup,kit,show,updateView};
})();
