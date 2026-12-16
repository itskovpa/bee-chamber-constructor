const {chromium}=require('playwright');
const {unzipSync}=require('fflate');
const {readFile,mkdir}=require('node:fs/promises');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
const assert=require('node:assert/strict');

function bounds(bytes){
 const data=Buffer.from(bytes);
 assert.equal(84+50*data.readUInt32LE(80),data.length);
 const lo=[Infinity,Infinity,Infinity],hi=[-Infinity,-Infinity,-Infinity];
 for(let off=84;off<data.length;off+=50){
  for(let i=0;i<9;i++){
   const k=i%3,x=data.readFloatLE(off+12+4*i);
   assert.ok(Number.isFinite(x));
   lo[k]=Math.min(lo[k],x);hi[k]=Math.max(hi[k],x);
  }
  if(data.readFloatLE(off+8)<-1e-5)
   for(const offset of [20,32,44])assert.ok(Math.abs(data.readFloatLE(off+offset))<1e-5);
 }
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
  async function download(expected){
   const result=Promise.race([
    page.waitForEvent('download',{timeout:60000}),
    page.waitForSelector('#exportStatus.error',{timeout:60000}).then(el=>el.innerText())
   ]);
   await page.click('#download');
   const file=await result;
   if(typeof file==='string')throw Error(file);
   assert.equal(file.suggestedFilename(),expected);
   const name=path.join(out,expected);
   await file.saveAs(name);
   return readFile(name);
  }
  await page.goto(pathToFileURL(path.resolve('print/Bee-chamber-constructor.html')).href);
  await open();
  assert.equal(await page.inputValue('#exportSelection'),'parts');
  assert.equal(await page.getAttribute('[data-format=both]','aria-pressed'),'true');
  const files=unzipSync(await download('bee-parts-both.zip'));
  assert.equal(Object.keys(files).length,8);
  for(const kind of ['base','top'])for(const side of ['left','right']){
   const key='bee-'+kind+'-'+side;
   const size={base:[189,106.817,25.8],top:[189,155.634,5.8]};
   assert.deepEqual(bounds(files[key+'.stl']),size[kind]);
   checkStep(files[key+'.stp'],kind==='base'?1:2);
   if(kind==='top')assert.ok(Buffer.from(files[key+'.stp']).includes('Number strip '+side));
  }
  await format('stp');
  await select('assembly');
  checkStep(await download('bee-assembly.stp'),6);
  await format('stl');
  await select('plates');
  const plates=unzipSync(await download('bee-plates-stl.zip'));
  assert.equal(Object.keys(plates).length,3);
  assert.deepEqual(bounds(plates['bee-base-plate.stl']),[189,221.634,25.8]);
  assert.deepEqual(bounds(plates['bee-top-plate.stl']),[189,232.634,5.8]);
  assert.deepEqual(bounds(plates['bee-numbers-plate.stl']),[189,78.634,1.4]);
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
  checkStep(await download('bee-top-left.stp'),2);
  assert.deepEqual(errors,[]);
  console.log('Passed: offline export, separate parts, assembly, plates, test print, overrides, validation and cancellation.');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
