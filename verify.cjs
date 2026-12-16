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
  assert.deepEqual(await value('inspect()'),{warnings:[],half:189,depth:106.817});
  assert.deepEqual(await value('[-1,1].map(side=>rearMounts(design.shared,side).map(p=>p.map(fmt)))'),
   [[['-177','-54.317','3.2'],['-180.1','-62.317','3']],[['177','-54.317','3.2'],['180.1','-62.317','3']]]);
  assert.deepEqual(await value('[-1,1].map(side=>{const path=joint(design.shared,side); return [path[0][0],path.at(-1)[0]].map(fmt)})'),
   [['4','-4.3'],['4.3','-4']]);
  await page.click('[data-view=Joint]');
  assert.match(await page.innerText('#readout'),/0.3 mm gap/);
  assert.equal(await page.isDisabled('#focus'),true);
  await page.click('[data-view="3D"]');
  assert.equal(await value('footprint(design.shared).both'),true);
  const hood=await value('canopy(design.shared)');
  assert.equal(hood.top,28);
  assert.equal(hood.entry,12);
  // All non-vertical underside runs of the roof and rails rise at 45 degrees.
  const slope=(a,b)=>Math.abs((b[1]-a[1])/(b[0]-a[0]));
  for(let i=1;i<hood.profile.length-2;i++){
   const a=hood.profile[i-1],b=hood.profile[i];
   if(a[0]!==b[0]&&a[1]+b[1]>0)assert.ok(Math.abs(slope(a,b)-1)<1e-8);
  }
  const rail=await value('railProfile(config(0))');
  assert.ok(Math.abs(slope(rail.at(-2),rail.at(-1))-1)<1e-8);
  for(const x of [45,135]){
   assert.ok(hood.cells.some(([a,b])=>a<=x-9.9&&b>=x+9.9));
  }
  assert.equal(await value(`(()=>{
   const old=fresh();old.version=1;
   for(const [k] of groups[3][1])delete old.shared[k];
   return validate(old).shared.air;
  })()`),2);
  await page.click('[data-view=Rear]');
  assert.match(await page.innerText('#readout'),/28 mm/);
  await page.locator('summary').filter({hasText:'Electronics cover'}).click();
  await change('plugW',25);
  assert.match(await page.innerText('#issues'),/Widen the cable/);
  await change('plugW',22);await change('plugH',13);
  assert.equal(await value('canopy(design.shared).top'),31);
  await page.click('#reset');
  await page.click('[data-view=Plate]');
  const bounds=await value(`(()=>{
   const pts=geometry().filter(f=>f.color!=='#547176'&&f.rings.flat().some(p=>p[2]>.1)).flatMap(f=>f.rings.flat());
   return [0,1,2].map(j=>[Math.min(...pts.map(p=>p[j])),Math.max(...pts.map(p=>p[j]))]);
  })()`);
  assert.deepEqual(bounds[0],[-94.5,94.5]);
  assert.ok(Math.abs(bounds[1][0]+110.817)<1e-6&&Math.abs(bounds[1][1]-110.817)<1e-6);
  assert.equal(bounds[2][0],0);
  assert.ok(Math.abs(bounds[2][1]-29.8)<1e-6);
  await value('design.shared.bd=130;update()');
  assert.match(await page.innerText('#issues'),/separately/);
  await value('design.shared.pitch=130;update()');
  assert.match(await page.innerText('#issues'),/exceeds/);
  await page.click('#reset');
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
  for(const name of ['Top','Joint','Section','Rear','Plate','3D']){view(name);draw()}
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
