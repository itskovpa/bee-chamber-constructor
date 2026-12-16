// Run with Node and Playwright installed. Uses local Chrome and no server.
const {chromium}=require('playwright');
const assert=require('node:assert/strict');
const {pathToFileURL}=require('node:url');
const path=require('node:path');
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  const page=await browser.newPage({viewport:{width:1280,height:840}});
  const errors=[];
  page.on('pageerror',e=>errors.push(String(e)));
  await page.goto(pathToFileURL(path.resolve(__dirname,'index.html')).href);
  const value=expr=>page.evaluate(expr);
  const change=async(k,v)=>{
   await page.fill('#n_'+k,String(v));
   await page.press('#n_'+k,'Enter');
  };
  const scope=i=>page.click('#targets [data-id="'+i+'"]');
  assert.deepEqual(await value('inspect()'),{warnings:[],half:185,depth:78});
  assert.equal(await page.locator('.field button:visible').count(),0);
  const initial=await value('draw();canvas.toDataURL()');
  await change('h',24);
  assert.deepEqual(await value('ids.map(i=>config(i).h)'),[24,24,24,24]);
  await scope(1); await change('h',30); await scope(-1); await change('h',21);
  assert.deepEqual(await value('ids.map(i=>config(i).h)'),[21,30,21,21]);
  assert.ok(initial!==await value('draw();canvas.toDataURL()'));
  await scope(1);await page.click('#link_h');
  assert.equal(await value('config(1).h'),21);
  await page.click('#undo');assert.equal(await value('config(1).h'),30);
  await change('lw',60);assert.match(await page.innerText('#issues'),/Chamber 2.*seating/);
  await page.click('#undo');
  await page.selectOption('#focus','1');
  await page.click('[data-view=Section]');
  assert.equal(await value('mode'), 'Section');
  await page.click('#explode');
  assert.equal(await value('exploded && mode==="3D"'),true);
  await page.locator('#slide').press('End');
  assert.equal(await page.innerText('#travel'),'70 mm');
  const [download]=await Promise.all([page.waitForEvent('download'),page.click('#save')]);
  await page.click('#reset');
  assert.equal(await value('config(1).h'),22);
  await page.setInputFiles('#file',await download.path());
  await page.waitForFunction('config(1).h===30');
  await page.setInputFiles('#file',{name:'bad.json',mimeType:'application/json',buffer:Buffer.from('{}')});
  await page.waitForSelector('#message:not(:empty)');
  assert.equal(await value('config(1).h'),30);
  await page.click('#reset');
  await value(`for(const [k,,v,min,max] of fields){
   for(const n of [min,max]){
    design.shared[k]=n;
    for(const f of geometry()) for(const loop of f.rings)
     if(!loop.flat().every(Number.isFinite))throw Error(k);
   }
   design.shared[k]=v;
  }
  for(const name of ['Top','Section','3D']){view(name);draw()}
  for(const n of [3,4]){
   for(const f of fields)design.shared[f[0]]=f[n];
   if(!inspect().warnings.length)throw Error('Missing range warnings');
   draw();
  }`);
  await page.click('#reset');
  for(const width of [1440,1024,940,728,640,390,320]){
   await page.setViewportSize({width,height:820});
   assert.ok(await value('document.documentElement.scrollWidth<=innerWidth'),String(width));
  }
  assert.deepEqual(errors,[]);
  console.log('Passed: geometry, view modes, shared edits, overrides, undo, warnings, file round-trip and responsive widths.');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
