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
  assert.ok(Math.abs(hood.top-27.8)<1e-6);
  assert.ok(Math.abs(hood.under-25.8)<1e-6);
  assert.equal(await value('footprint(design.shared).topDepth'),112.317);
  assert.deepEqual(await page.locator('#targets button').allTextContents(),['All','4','3','2','1']);
  assert.deepEqual(await page.locator('#focus option').allTextContents(),
   ['Full board','Chamber 4','Chamber 3','Chamber 2','Chamber 1']);
  await page.selectOption('#focus','3');
  assert.match(await page.innerText('#readout'),/Chamber 1/);
  assert.match(await page.innerText('#scopeHint'),/Chamber 1/);
  assert.equal(await page.innerText('label[for=slide]'),'Slide lid 1');
  await page.click('#reset');
  await value(`(()=>{
   const solids=[];geometry(solids);
   const pieces=solids.filter(f=>f.part==='numbers');
   const strips=pieces.filter(f=>f.holes.length);
   if(strips.map(f=>f.holes.length).join()!=='5,4')throw Error('rear mounting pattern');
   const digits=pieces.filter(f=>!f.holes.length);
   if(digits.length!==4)throw Error('missing numeral');
   for(const [i,d] of digits.entries()){
    const xs=d.outer.map(p=>p[0]),ys=d.outer.map(p=>p[1]);
    // The outlines of 4, 3, 2 and 1 each have a distinct width at 14 mm.
    if(Math.abs(Math.max(...xs)-Math.min(...xs)-[10.5,9.275,9.625,8.225][i])>1e-6)
     throw Error('digit order');
    if(Math.abs((Math.min(...xs)+Math.max(...xs))/2-(i-1.5)*90)>.3||
       Math.min(...ys)>-58||Math.max(...ys)>-44||Math.max(...ys)-Math.min(...ys)!==14||
       Math.abs(d.start-29)>1e-6||d.length!==.8)throw Error('raised number position');
   }
   const old=fresh();old.version=5;old.overrides[3].h=26;
   for(const k of ['digit','strip','relief'])delete old.shared[k];
   const saved=validate(old);
   if(saved.overrides[3].h!==26||saved.shared.relief!==.8)throw Error('old settings');
  })()`);
  // Four full-height corner bevels per opening. The joint and latch stay square.
  await value(`(()=>{
   const solids=[];geometry(solids);
   const fillets=solids.filter(f=>f.hull);
   if(fillets.length!==24||fillets.some(f=>f.hull.some(p=>![11,13.5].includes(p[2]))))
    throw Error('missing lower grip bevels');
   const bases=solids.filter(f=>f.part==='base'&&f.holes?.some(h=>h.length===8));
   if(bases.length!==8)throw Error('missing chamber layers');
   for(const [j,base] of bases.entries()){
    const upper=j%2,x=(Math.floor(j/2)-1.5)*90;
    if(base.outer.filter(([,y])=>y===40.5).length!==(upper?4:2))throw Error('front edge interrupted');
    const grip=base.outer.filter(([u])=>Math.abs(u-x)<20).map(([u,v])=>[u-x,v]);
    const expected=[[14.5,40.5],[12,38],[12,35],[9.5,32.5],[-9.5,32.5],[-12,35],[-12,38],[-14.5,40.5]];
    if(JSON.stringify(grip)!==JSON.stringify(upper?expected:[]))throw Error('incorrect grip profile');
    const path=base.holes.find(h=>h.length===8);
    if(base.start!==11*upper||base.length!==11)throw Error('incorrect grip height');
    let area=0;
    for(let i=0;i<8;i++){
     const [x,y]=path[i],[u,v]=path[(i+1)%8];
     area+=x*v-y*u;
     if(i%2===0&&(Math.abs(x-u)!==4||Math.abs(y-v)!==4))throw Error('incorrect setback');
    }
    if(Math.abs(area/2-(71.7*61.7-32))>1e-6)throw Error('incorrect area');
   }
   for(const side of [-1,1]){
    for(const [y,inside,kinds] of [[40.5,37.5,['base','base','top','top']],[-66.317,-63.317,['base','top','numbers']]]){
     const hit=(f,x,v)=>f.outer?.some(([a,b])=>a===side*x&&Math.abs(v-b)<1e-6);
     const run=solids.filter(f=>hit(f,182,y)&&hit(f,185,inside));
     if(run.map(f=>f.part).join()!==kinds.join())throw Error('misaligned outer bevels');
    }
   }
   const previous=fresh();previous.version=6;
   delete previous.shared.gripBevel;delete previous.shared.corner;
   if(validate(previous).shared.corner!==3||validate(previous).shared.gripBevel!==2.5)throw Error('grip defaults');
   const old=fresh();old.version=4;delete old.shared.bevel;
   if(validate(old).shared.bevel!==0)throw Error('old geometry changed');
  })()`);
  await scope(3);await change('h',26);await change('gripBevel',0);
  assert.match(await page.innerText('#derived'),/Grip height 13 mm/);
  assert.deepEqual(await value('ids.map(i=>fingerRecess(0,config(i)).length)'),[8,8,8,4]);
  await change('gripBevel',5);
  assert.match(await page.innerText('#issues'),/Chamber 1.*grip bevel/);
  await page.click('#reset');
  await value('design.shared.corner=6;update()');
  assert.match(await page.innerText('#issues'),/outer bevel/);
  await page.click('#reset');
  await scope(1);await change('bevel',0);await scope(-1);await change('bevel',5);
  assert.deepEqual(await value('ids.map(i=>chamberOpening(0,config(i)).length)'),[8,4,8,8]);
  await change('bevel',20);await change('d',40);
  assert.match(await page.innerText('#issues'),/reduce the inner bevel/);
  await page.click('#reset');
  await value(`(()=>{
   const solids=[];visible.delete("Board");visible.delete("Lids");geometry(solids);
   visible.add("Board");visible.add("Lids");
   for(const side of [-1,1]){
    for(const kind of ["arm","tooth"]){
     if(solids.filter(f=>f.side===side&&f.tab===kind).length!==2)throw Error("tab count");
    }
    const key=joint(design.shared,side);
    if(key.some(([x,y],j)=>j&&key[j-1][0]!==x&&key[j-1][1]!==y))throw Error("sloping key");
   }
   for(const f of solids){
    if(f.tab&&f.outer.some(([x,y],j)=>j&&f.outer[j-1][0]!==x&&f.outer[j-1][1]!==y))
      throw Error("non-square tooth");
   }
  })()`);
  await page.click('#release');
  assert.equal(await page.getAttribute('#release','aria-pressed'),'true');
  await page.click('#release');
  const tooth=await value('latch(config(0))');
  assert.equal(tooth.catchY,35.5);assert.equal(tooth.tooth,23);
  assert.equal(tooth.tip,46);
  assert.equal(await value(`(()=>{
    const old=fresh();old.version=3;delete old.shared.flex;
    old.shared.r=9;old.overrides[0].web=2.6;
    return validate(old).shared.flex;
  })()`),1.8);
  assert.equal(await value(`(()=>{
   const old=fresh();old.version=1;
   for(const [k] of groups[3][1])delete old.shared[k];
   return validate(old).shared.air;
  })()`),2);
  await page.click('[data-view=Rear]');
  assert.match(await page.innerText('#readout'),/27.8 mm/);
  await page.locator('summary').filter({hasText:'Electronics cover'}).click();
  await change('plugW',25);
  assert.match(await page.innerText('#issues'),/Widen the cable/);
  await change('plugW',22);await change('plugH',13);
  assert.ok(Math.abs(await value('canopy(design.shared).top')-27.8)<1e-6);
  await change('plugH',25);
  assert.match(await page.innerText('#issues'),/roof is too low/);
  await page.click('#reset');
  await page.click('[data-view=Plate]');
  const bounds=await value(`(()=>{
   const pts=geometry().filter(f=>f.color!=='#547176'&&f.rings.flat().some(p=>p[2]>.1)).flatMap(f=>f.rings.flat());
   return [0,1,2].map(j=>[Math.min(...pts.map(p=>p[j])),Math.max(...pts.map(p=>p[j]))]);
  })()`);
  assert.deepEqual(bounds[0],[-94.5,94.5]);
  assert.ok(Math.abs(bounds[1][0]+110.817)<1e-6&&Math.abs(bounds[1][1]-110.817)<1e-6);
  assert.equal(bounds[2][0],0);
  assert.ok(Math.abs(bounds[2][1]-25.8)<1e-6);
  await page.selectOption('#platePart','top');
  const topBounds=await value(`(()=>{
   const pts=geometry().filter(f=>f.color!=='#547176'&&f.rings.flat().some(p=>p[2]>.1)).flatMap(f=>f.rings.flat());
   return [0,1,2].map(j=>[Math.min(...pts.map(p=>p[j])),Math.max(...pts.map(p=>p[j]))]);
  })()`);
  assert.deepEqual(topBounds[0],[-94.5,94.5]);
  assert.ok(Math.abs(topBounds[1][0]+116.317)<1e-6&&Math.abs(topBounds[1][1]-116.317)<1e-6);
  assert.ok(Math.abs(topBounds[2][0])<1e-6&&Math.abs(topBounds[2][1]-5.8)<1e-6);
  await page.selectOption('#platePart','numbers');
  assert.deepEqual(await value(`(()=>{
   const pts=geometry().filter(f=>f.rings.flat().some(p=>p[2]>.1)).flatMap(f=>f.rings.flat());
   return [0,1,2].map(j=>[Math.min(...pts.map(p=>p[j])),Math.max(...pts.map(p=>p[j]))].map(fmt));
  })()`),[['-94.5','94.5'],['-39.317','39.317'],['0','2']]);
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
  await change('lw',60);assert.match(await page.innerText('#issues'),/Chamber 3.*seating/);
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
  await page.goto(pathToFileURL(path.resolve(__dirname,'sliding-lid.html')).href);
  for(const [pos,open,raised] of [[0,false,false],[4600,false,true],[8700,true,true],[12600,false,true],[15100,false,false]]){
   await page.click('[data-pos="'+pos+'"]');
   const state=await value(`(()=>{
    const sheet=$('sheet').getCTM(), tooth=$('hook').getBBox();
    return {travel:$('sheet').transform.baseVal.getItem(0).matrix.e,
      top:tooth.y+tooth.height,dy:$('sheet').transform.baseVal.getItem(0).matrix.f};
   })()`);
   assert.equal(state.travel>0,open);
   assert.equal(state.dy,0);
   assert.equal(state.top<401,raised);
  }
  assert.ok(await value('document.documentElement.scrollWidth<=innerWidth'));
  await page.click('#play');
  await page.waitForFunction('playing&&time!==15100');
  assert.deepEqual(errors,[]);
  console.log('Passed: geometry, views, linked edits, file round-trip, widths, tab release and horizontal travel.');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
