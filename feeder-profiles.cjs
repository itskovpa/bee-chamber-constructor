// Run the same parametric geometry as the offline viewer, without its DOM.
const fs=require('node:fs');
const vm=require('node:vm');
const source=file=>fs.readFileSync(require('node:path').join(__dirname,file),'utf8');
const core=source('index.html').split('<script>')[1].split('// Orthographic projection')[0];
const input=fs.readFileSync(0,'utf8');
const build=`
feeders.init();
if(input)design=validate(JSON.parse(input));
const report=inspect();
if(report.warnings.length)throw Error(report.warnings.join(' '));
const s=design.shared, solids=[], parts=[], clips=[], mounts=[];
visible.delete('Lids');visible.delete('Board');visible.delete('Tubes');
geometry(solids);
for(let n=-2;n<=2;n++)for(const d of [-1,1])mounts.push([n*s.pitch,d*s.rows/2,s.hole]);
const rear=[-1,1].map(side=>rearMounts(s,side));
mounts.push(...rear.flat());
const record={
 begin(kind,side){parts.push({kind,side,solids:[],lugs:[]})},
 panel(data){Object.assign(parts.at(-1),data)},
 clip(data){clips.push(data)},
 lug(data){parts.at(-1).lugs.push(data)}
};
feeders.render({s,mode:'3D',focus:-1,visible,split:false,lo:-s.bw/2,hi:s.bw/2,
 mounts,faces:[],record,prism(outer,start,length,color,holes=[]){
  parts.at(-1).solids.push({outer,start,length,holes});
 }});
JSON.stringify({design,solids,parts,clips,stations:ids.map(config),mounts,rear,
 ports:ids.flatMap(i=>[-1,1].map(sign=>feeders.port(s,i,sign))),
 seats:[-1,1].map(sign=>feeders.alignment(s,sign)),...report,...footprint(s),
 hood:canopy(s),spacing,plateSize,sizes:feeders.sizes(s)})`;
process.stdout.write(vm.runInNewContext(source('feeders.js')+'\n'+core+build,{input}));
