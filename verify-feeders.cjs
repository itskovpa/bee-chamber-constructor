// Offline review only. No fabricated parts, slicer or CAD engine.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const fs=require('node:fs/promises');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  const page=await browser.newPage({offline:true,reducedMotion:'reduce'});
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('request',r=>{if(/^https?:/.test(r.url()))errors.push(r.url())});
  const value=expr=>page.evaluate(expr);
  const open=name=>page.goto(pathToFileURL(path.resolve(__dirname,name)).href);
  const view=name=>page.click('[data-view="'+name+'"]');
  const select=j=>page.selectOption('#whichTube',String(j));
  const motion=n=>page.locator('#motion button').nth(n).click();
  const edit=async(k,v)=>{
   await page.fill('#n_'+k,String(v));
   await page.press('#n_'+k,'Enter');
  };
  await open('print/Bee-feeders.html');
  assert.equal(await value('mode'),'Under');
  assert.deepEqual(await value('((s)=>[s.gap,s.lift,s.lip,s.arm,s.flex,s.beam,s.split,s.bite,s.play])(design.shared)'),
   [.15,.15,6,4.3,2.4,55,1.7,1.7,.4]);
  assert.deepEqual(await value('inspect()'),{warnings:[],half:189.05,depth:106.817});
  assert.equal(await value('design.shared.seam'),.2);
  assert.deepEqual(await value('[-1,1].map(side=>joint(design.shared,side)[1].map(fmt))'),
   [['4.05','-26.1'],['4.25','-25.9']]);
  assert.equal(await value('!!($("#export")||$("#exportPanel")||globalThis.beeEngine)'),false);
  assert.equal(await page.locator('#whichTube option').count(),8);
  const count=()=>value("geometry().filter(f=>f.color==='#c7eaf3'&&f.rings.length===2).length/2");
  assert.equal(await count(),8);
  const alignment=await value(`(()=>{
   const faces=geometry();
   const top=(color,z)=>faces.filter(f=>f.color===color&&Math.abs(f.rings[0][0][2]-z)<1e-6);
   const centres=rings=>rings.map(r=>[0,1].map(i=>{
    const a=r.map(p=>p[i]);
    return +( (Math.min(...a)+Math.max(...a))/2+(i?0:182) ).toFixed(4)
   })).sort((a,b)=>a[0]-b[0]);
   return {
    rims:centres(top('#c7eaf3',-2.1).map(f=>f.rings[0])),
    sockets:centres(top(materials.Tray,-5.6).flatMap(f=>f.rings.slice(1))),
    ports:centres(faces.find(f=>f.pcb===1).rings.slice(-8)),
    supports:centres(top('#84b4c6',-1.6).map(f=>f.rings[0])),
    bosses:top('#a6bcc8',-.6).length,
    lowerPins:top('#a6bcc8',1.6).length,
    upperPins:top('#c28b44',24).length,
    stops:top('#395669',-3.9).length,
    catches:top('#385771',-7.6).filter(f=>{
     const ys=f.rings[0].map(p=>p[1]);
     return Math.abs(Math.max(...ys)-Math.min(...ys)-2.6)<1e-6;
    }).length,
    lugs:top('#da842b',-4).length,
    clamps:new Set(faces.filter(f=>f.clip!==undefined).map(f=>f.clip)).size,
    legs:new Set(faces.filter(f=>f.clip!==undefined&&f.rings[0].some(p=>p[2]===-49.6)).map(f=>f.clip)).size
   }
  })()`);
  const centres=[27.0069,67.0069,116.9655,156.9655,207.0069,247.0069,297.0207,337.0207].map(x=>[x,0]);
  assert.deepEqual(alignment,{rims:centres,sockets:centres,ports:centres,
   supports:[[159,-58.317],[166,33],[193,-32],[213,-58.317]],bosses:10,lowerPins:4,upperPins:4,stops:16,catches:11,lugs:16,clamps:11,legs:4});
  // Sample the competing radial profiles over a quarter turn. The stops
  // sit behind the seated lugs. Withdrawal uses the two straight keyways.
  const sweep=await page.evaluate(()=>{
   const s=design.shared,{neck,slot,span,flare,start,upper}=feeders.sizes(s);
   let growth=0,clearance=Infinity,stopGap=Infinity;
   for(let z=start;z<upper+s.twistGap;z+=.01){
    growth=Math.max(growth,flare(z+.2)-flare(z));
    if(z<=upper)clearance=Math.min(clearance,slot+flare(z)-neck-flare(z));
    const r=neck+flare(z);
    for(let i=0;i<=90;i++){
     const a=i*Math.PI/180;
     for(const y of [-s.lugW/2,0,s.lugW/2]){
      const x=Math.sqrt(r*r-y*y),v=x*Math.sin(a)+y*Math.cos(a);
      stopGap=Math.min(stopGap,v+s.lugW/2+1.2-1);
     }
    }
   }
   return {growth,clearance,stopGap,retention:neck+span-slot};
  });
  assert.ok(sweep.growth<.17&&sweep.clearance>.299&&sweep.stopGap>.19&&sweep.retention>1.8);
  // Check real socket and flange vertices, including clearance at the two
  // ends of the keyway and minimum rim coverage throughout rotation.
  assert.ok(await page.evaluate(()=>{
   const faces=geometry(),cx=-154.9931;
   const socket=faces.find(f=>f.color===materials.Tray&&f.rings.length>5).rings[1];
   const flange=faces.find(f=>f.color===materials.Inserts&&f.rings[0].length===160).rings[0];
   const radial=([x,y])=>Math.hypot(x-cx,y);
   const v=Math.max(...socket.map(radial));
   const minGrip=Math.min(...flange.map((p,i)=>{
    const q=flange[(i+1)%flange.length];
    return radial([(p[0]+q[0])/2,(p[1]+q[1])/2]);
   }));
   return v>16.33&&minGrip-v>.14;
  }));
  await page.evaluate("$('#n_cavity').closest('details').open=true");
  await edit('cavity',5);
  assert.deepEqual(await value("Array.from(new Set(geometry().filter(f=>f.color==='#84b4c6').map(f=>fmt(f.rings[0][0][2])))).sort()"),['-1.6','-6.6']);
  await edit('cavity',4);
  await view('Plate');
  await page.click('#flip'); // Hide the bed itself, leaving only print geometry.
  for(const [layout,height] of [['panel',10.4],['small',9],['base',25.55],['top',5.55]]){
   await page.selectOption('#platePart',layout);
   const report=await page.evaluate(()=>{
    const faces=geometry();
    function bounds(fs){
     const pts=fs.flatMap(f=>f.rings.flat());
     return [0,1,2].map(a=>{
      const values=pts.map(p=>p[a]);
      return [Math.min(...values),Math.max(...values)].map(v=>+v.toFixed(5));
     });
    }
    const parts=[];
    if(platePart==='small'){
     for(const [part,n] of [['clip',11],['insert',8]])for(let i=0;i<n;i++)
      parts.push(bounds(faces.filter(f=>f[part]===i)));
    }
    // Orthographic footprint test at 0.125 mm. Allow the intentional
    // short bridges over the shallow catches and recessed numbers only.
    const size=2048;
    const mask=filter=>{
     const ctx=new OffscreenCanvas(size,size).getContext('2d');
     ctx.translate(size/2,size/2);
     ctx.scale(8,8);
     for(const f of faces.filter(filter)){
      ctx.beginPath();
      for(const path of f.rings){
       ctx.moveTo(...path[0].slice(0,2));
       for(const [x,y] of path)ctx.lineTo(x,y);
       ctx.closePath();
      }
      ctx.fill('evenodd');
     }
     return ctx.getImageData(0,0,size,size).data;
    };
    // The four 2 mm deep PCB locator sockets open towards the bed.
    const contact=mask(f=>f.rings[0].every(p=>Math.abs(p[2])<1e-6)||
     (platePart==='base'&&f.rings[0].every(p=>Math.abs(p[2]-2)<1e-6))||
     ['#385771','#665f4e'].includes(f.color));
    const projected=mask(()=>true);
    let extra=0;
    for(let i=3;i<contact.length;i+=4)if(contact[i]<10&&projected[i]>245)extra++;
    return {extra,parts,bounds:bounds(faces),dims:feeders.plateSizeFor(design.shared)};
   });
   const {bounds:[x,y,z],dims,parts,extra}=report;
   console.log(layout,x,y,z,'uncovered pixels',extra);
   assert.deepEqual(z,[0,height]);
   assert.ok([...x,...y].every(v=>Math.abs(v)<128));
   assert.ok(Math.abs(x[1]-x[0]-dims[0])<.001&&Math.abs(y[1]-y[0]-dims[1])<.001);
   assert.ok(extra<10,layout+' extends outside its first-layer footprint');
   for(const [i,a] of parts.entries()){
    assert.equal(a[2][0],0);
    for(const b of parts.slice(i+1))
     assert.ok([0,1].some(k=>a[k][1]+4<=b[k][0]||b[k][1]+4<=a[k][0]));
   }
  }
  await view('Under');
  for(const [half,n] of [['left',4],['right',4],['none',0],['both',8]]){
   await page.selectOption('#trayHalves',half);
   assert.equal(await count(),n);
  }
  await page.selectOption('#focus','0');
  assert.equal(await count(),2);
  await page.click('#targets [data-id="3"]');
  assert.equal(await page.inputValue('#whichTube'),'6');
  await view('Feeder');
  const faces=await value('geometry().length');
  await page.click('#cutaway');
  assert.notEqual(await value('geometry().length'),faces);
  await page.click('#cutaway');
  const bounds=()=>value(`(()=>{
   const cloud=color=>geometry().filter(f=>f.color===color).flatMap(f=>f.rings.flat());
   const lugs=cloud('#da842b');
   return [Math.max(...lugs.map(p=>p[0])),Math.max(...lugs.map(p=>p[1])),
    Math.max(...cloud('#c7eaf3').map(p=>p[2])),Math.max(...cloud('#aad4e4').map(p=>p[1]))].map(fmt)
  })()`);
  assert.deepEqual(await bounds(),['16.03','2.5','-2.1','9.4']);
  await motion(1);
  assert.deepEqual(await bounds(),['2.5','16.03','-2.1','6.3']);
  await motion(2);
  assert.equal((await bounds())[2],'-20.1');
  await select(1);
  assert.equal((await bounds())[2],'-2.1');
  await motion(2);
  await view('Under');
  assert.equal(await page.inputValue('#focus'),'0');
  await page.selectOption('#focus','-1');
  const lowered=()=>value("geometry().filter(f=>f.color==='#c7eaf3'&&f.rings[0][0][2]<-18).length/2");
  assert.equal(await lowered(),2);
  await page.click('#seatAll');
  assert.equal(await lowered(),0);
  await view('Section');
  assert.equal(await value('geometry().some(f=>f.color===materials.Clamps)'),false);
  assert.ok(await value("geometry().filter(f=>f.color==='#67acc6').length===32"));
  await page.click('#explode');
  assert.equal(await value("mode==='3D'&&exploded"),true);
  await view('Under');
  await edit('socket',10.7);
  assert.match(await page.innerText('#issues'),/diametral clearance/);
  await edit('socket',11.6);
  await edit('tubeH',46);
  assert.match(await page.innerText('#issues'),/bench/);
  await edit('tubeH',40);
  assert.deepEqual(await value('inspect().warnings'),[]);
  await page.click('#targets [data-id="1"]');
  await page.evaluate("$('#n_h').closest('details').open=true");
  await edit('h',23);
  const saved=await value('design');
  assert.equal(saved.overrides[1].h,23);
  const [file]=await Promise.all([page.waitForEvent('download'),page.click('#save')]);
  assert.equal(file.suggestedFilename(),'bee-feeders.json');
  const data=await fs.readFile(await file.path());
  assert.deepEqual(JSON.parse(data),saved);
  await page.click('#reset');
  assert.equal(await value('design.shared.tubeH'),39);
  assert.equal(await value('design.shared.seam'),.2);
  await page.setInputFiles('#file',{name:'revision.json',mimeType:'application/json',buffer:data});
  await page.waitForFunction('design.shared.tubeH===40');
  assert.deepEqual(await value('design'),saved);
  for(const width of [320,390,728,1024,1280]){
   await page.setViewportSize({width,height:820});
   for(const name of ['Under','Feeder','3D','Plate']){
    await view(name);
    assert.ok(await value('document.documentElement.scrollWidth<=innerWidth'),width+' '+name);
   }
  }
  await open('index.html');
  await assert.rejects(page.evaluate(obj=>validate(obj),saved),/Bee-feeders/);
  assert.deepEqual(errors,[]);
  console.log('Passed feeder alignment, motion, sections, controls, revision round-trip and layout.');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
