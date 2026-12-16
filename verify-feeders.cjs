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
  assert.deepEqual(await value('inspect()'),{warnings:[],half:189,depth:106.817});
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
    bosses:top('#a6bcc8',-.6).length,
    stops:top('#395669',-3.9).length,
    catches:top('#385771',-8.8).length,
    hooks:top('#38546b',-8.8).length,
    lugs:top('#da842b',-4).length,
    grips:top('#d7842c',-11.2).length,
    clampJaws:top(materials.Clamps,30.8).filter(f=>{
     const ys=f.rings[0].map(p=>p[1]);
     return Math.max(...ys)-Math.min(...ys)>design.shared.wallT+.01
    }).length
   }
  })()`);
  const centres=[27.0069,67.0069,116.9655,156.9655,207.0069,247.0069,297.0207,337.0207].map(x=>[x,0]);
  assert.deepEqual(alignment,{rims:centres,sockets:centres,ports:centres,bosses:14,stops:16,catches:11,hooks:11,lugs:16,grips:48,clampJaws:11});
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
  await page.setInputFiles('#file',{name:'revision.json',mimeType:'application/json',buffer:data});
  await page.waitForFunction('design.shared.tubeH===40');
  assert.deepEqual(await value('design'),saved);
  for(const width of [320,390,728,1024,1280]){
   await page.setViewportSize({width,height:820});
   for(const name of ['Under','Feeder','3D']){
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
