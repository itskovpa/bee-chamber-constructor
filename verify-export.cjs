const {chromium}=require('playwright');
const {unzipSync}=require('fflate');
const {readFile,mkdir}=require('node:fs/promises');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const assert=require('node:assert/strict');

function bounds(bytes,engraved=0,shoulder=0){
 let bridges=0,hooks=0;
 const data=Buffer.from(bytes);
 assert.equal(84+50*data.readUInt32LE(80),data.length);
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(let off=84;off<data.length;off+=50){
  for(let i=0;i<9;i++){
   const k=i%3,x=data.readFloatLE(off+12+4*i);
   assert.ok(Number.isFinite(x));
   lo[k]=Math.min(lo[k],x);hi[k]=Math.max(hi[k],x);
  }
  if(data.readFloatLE(off+8)<-1e-5){
   const z=[20,32,44].map(i=>data.readFloatLE(off+i));
   if(z.some(h=>h>1e-5)){
    if(shoulder&&z.every(h=>Math.abs(h-shoulder)<1e-5))hooks++;
    else{
     assert.ok(engraved>0&&z.every(h=>Math.abs(h-engraved)<1e-5));
     bridges++;
    }
   }
  }
 }
 assert.equal(bridges>0,engraved>0);
 assert.equal(hooks>0,shoulder>0);
 assert.ok(Math.abs(lo[2])<1e-5);
 return hi.map((x,i)=>+(x-lo[i]).toFixed(3));
}
function checkStep(data,count=1){
 const s=Buffer.from(data).toString('ascii');
 assert.ok(s.startsWith('ISO-10303-21;')&&s.trimEnd().endsWith('END-ISO-10303-21;'));
 assert.equal(s.match(/MANIFOLD_SOLID_BREP\(/g)?.length,count);
 assert.match(s,/CYLINDRICAL_SURFACE/);
 assert.match(s,/SI_UNIT\(\.MILLI\.,\.METRE\.\)/);
}

(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 const out=path.resolve('print/browser-tests');
 await mkdir(out,{recursive:true});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:840},offline:true});
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  page.on('request',req=>{if(/^https?:/.test(req.url()))errors.push(req.url())});
  const open=()=>page.click('#export');
  const select=pick=>page.selectOption('#exportSelection',pick);
  const format=f=>page.click('[data-format='+f+']');
  async function download(expected,saveAs=expected){
   const result=Promise.race([
    page.waitForEvent('download',{timeout:60000}),
    page.waitForSelector('#exportStatus.error',{timeout:60000}).then(el=>el.innerText())
   ]);
   await page.click('#download');
   const file=await result;
   if(typeof file==='string')throw Error(file);
   assert.equal(file.suggestedFilename(),expected);
   const name=path.join(out,saveAs);
   await file.saveAs(name);
   return readFile(name);
  }
  await page.goto(pathToFileURL(path.resolve('print/Bee-chamber-constructor.html')).href);
  await page.click('[data-view=PCB]');
  await page.evaluate('draw()');
  assert.ok(await page.evaluate(`!artwork(design.shared)||(
    boardData.pins.length===10&&boardData.vias.length>600&&boardData.parts.length===73)`));
  await page.click('#flip');
  await page.evaluate('draw()');
  await open();
  assert.equal(await page.inputValue('#exportSelection'),'parts');
  assert.equal(await page.getAttribute('[data-format=both]','aria-pressed'),'true');
  const files=unzipSync(await download('bee-parts-both.zip'));
  assert.equal(Object.keys(files).length,8);
  for(const kind of ['base','top'])for(const side of ['left','right']){
   const key='bee-'+kind+'-'+side;
   const size={base:[189,106.817,25.8],top:[189,112.317,5.8]};
   assert.deepEqual(bounds(files[key+'.stl'],kind==='top'?.2:0),size[kind]);
   checkStep(files[key+'.stp']);
  }
  await format('stp');
  await select('assembly');
  checkStep(await download('bee-assembly.stp'),4);
  await format('stl');
  await select('plates');
  const plates=unzipSync(await download('bee-plates-stl.zip'));
  assert.equal(Object.keys(plates).length,2);
  assert.deepEqual(bounds(plates['bee-base-plate.stl']),[189,221.634,25.8]);
  assert.deepEqual(bounds(plates['bee-top-plate.stl'],.2),[189,232.634,5.8]);
  await select('joint-test');
  assert.deepEqual(bounds(await download('bee-joint-test.stl')),[34,78,4]);
  await page.keyboard.press('Escape');
  await page.selectOption('#focus','3');
  await page.fill('#n_h','26');
  await page.click('#explode');
  await page.locator('#layers input').nth(1).uncheck();
  await page.locator('#slide').press('End');
  await open();
  assert.equal(await page.inputValue('#exportSelection'),'parts');
  assert.equal(await page.getAttribute('[data-format=both]','aria-pressed'),'true');
  await select('base-right');
  const changed=unzipSync(await download('bee-base-right-both.zip'));
  assert.deepEqual(bounds(changed['bee-base-right.stl']),[189,106.817,29.8]);
  checkStep(changed['bee-base-right.stp']);
  assert.equal(await page.inputValue('#focus'),'3');
  assert.equal(await page.inputValue('#slide'),'100');
  assert.equal(await page.isChecked('#layers label:nth-child(2) input'),false);
  await page.keyboard.press('Escape');
  await page.fill('#n_gripRadius','5');
  await open();
  await page.click('#download');
  assert.match(await page.innerText('#exportStatus'),/Check dimensions/);
  await page.keyboard.press('Escape');
  await page.click('#reset');
  await open();
  await page.click('#download');
  await page.click('#download');
  assert.match(await page.innerText('#exportStatus'),/cancelled/);
  await page.keyboard.press('Escape');
  await page.setViewportSize({width:320,height:680});
  await open();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth&&
   document.querySelector('#download').getBoundingClientRect().right<=innerWidth));
  // Also exercise the source checkout's lazy engine loading with no network.
  await page.goto(pathToFileURL(path.resolve('index.html')).href);
  await open();
  await format('stp');
  await select('top-left');
  checkStep(await download('bee-top-left.stp'));
  await page.keyboard.press('Escape');
  await page.locator('summary').filter({hasText:'Top engraving'}).click();
  for(const depth of [.4,0]){
   await page.fill('#n_relief',String(-depth));
   await open();await format('stl');await select('top-left');
   assert.deepEqual(bounds(await download('bee-top-left.stl'),depth),[189,112.317,5.8]);
   await page.keyboard.press('Escape');
  }
  await page.goto(pathToFileURL(path.resolve('print/Bee-screw-free.html')).href);
  await page.evaluate(`(()=>{
    const points=geometry().flatMap(f=>f.rings.flat());
    if(points.some(([x,y,z])=>Math.abs(x)>186||Math.abs(y)>68||z>32.56||z< -5.21))
      throw Error('Fasteners outside the assembly');
    if(!points.some(p=>Math.abs(p[2]-32.55)<.001))throw Error('Missing pin heads');
  })()`);
  await page.click('[data-view=Mount]');
  const steps=new Set();
  for(const button of await page.locator('#mountSteps button').all()){
   await button.click();
   steps.add(await page.evaluate('draw();canvas.toDataURL()'));
  }
  assert.equal(steps.size,3);
  assert.ok(await page.evaluate('document.documentElement.scrollWidth<=innerWidth'));
  await page.setViewportSize({width:1280,height:840});
  await open();await select('kit');
  const kit=unzipSync(await download('bee-kit-both.zip'));
  assert.deepEqual(bounds(kit['bee-fastener-test.stl']),[7,68.25,2]);
  assert.deepEqual(bounds(kit['bee-fasteners.stl']),[163,68.25,2]);
  for(const [part,n] of [['assembly',46],['fasteners',42],['fastener-test',3]]){
   const lines=Buffer.from(kit['bee-'+part+'.stp']).toString('ascii');
   assert.equal(lines.match(/MANIFOLD_SOLID_BREP\(/g)?.length,n);
  }
  await page.keyboard.press('Escape');
  await page.fill('#n_h','26');
  await page.locator('summary').filter({hasText:'Snap fasteners'}).click();
  assert.equal(await page.inputValue('#n_pinPlay'),'0.15');
  await page.fill('#n_pinPlay','0.25');
  await open();await format('stl');await select('fastener-test');
  assert.deepEqual(bounds(await download('bee-fastener-test.stl')),[7,72.35,2]);
  await page.goto(pathToFileURL(path.resolve('print/Bee-integrated.html')).href);
  assert.deepEqual(await page.evaluate('inspect().warnings'),[]);
  await page.click('[data-view=Clip]');
  await page.locator('canvas').press('q');
  assert.match(await page.innerText('#size'),/0.2 mm/);
  await page.setViewportSize({width:320,height:820});
  assert.ok(await page.evaluate('document.documentElement.scrollWidth<=innerWidth'));
  await page.setViewportSize({width:1280,height:840});
  await open();await select('kit');
  const clips=unzipSync(await download('bee-kit-both.zip','bee-integrated-kit.zip'));
  assert.equal(Object.keys(clips).length,14);
  checkStep(clips['bee-assembly.stp'],4);
  for(const side of ['left','right']){
    checkStep(clips['bee-top-'+side+'.stp']);
    assert.deepEqual(bounds(clips['bee-top-'+side+'.stl'],.2,29.6),[191.8,112.317,34]);
  }
  assert.deepEqual(bounds(clips['bee-clip-test.stl'],0,29.6),[46,12,32.25]);
  await page.keyboard.press('Escape');
  await page.locator('summary').filter({hasText:'Integral clips'}).click();
  await page.fill('#n_clipPlay','0.35');
  await open();await format('stl');await select('clip-test');
  assert.deepEqual(bounds(await download('bee-clip-test.stl'),0,29.75),[46,12,32.4]);
  assert.deepEqual(errors,[]);
  console.log('Passed: offline export, separate parts, assembly, plates, test print, overrides, validation and cancellation.');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
