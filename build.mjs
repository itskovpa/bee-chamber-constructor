import {boardArtwork} from './board-import.mjs';
import {build} from 'esbuild';
import {gzipSync} from 'node:zlib';
import {readFile,mkdir,writeFile} from 'node:fs/promises';

// A classic script plus a blob worker works under file:// without a server.
// Bundle the unmodified OpenCascade WASM from npm. Rebuild to replace it.
const {outputFiles}=await build({
  entryPoints:['export-worker.js'],bundle:true,write:false,format:'iife',
  platform:'browser',target:'es2022',minify:true,external:['node:*'],
  define:{'import.meta.url':'"file:///bee-worker.js"','globalThis.process':'undefined'},
  loader:{'.wasm':'binary'},legalComments:'inline'
});
const notices=[];
for(const pkg of ['manifold-3d','replicad','replicad-opencascadejs','fflate','opentype.js','flatbush']){
  const path='node_modules/'+pkg+'/';
  const {version}=JSON.parse(await readFile(path+'package.json','utf8'));
  notices.push(pkg+' '+version+' | https://www.npmjs.com/package/'+pkg+'/v/'+version+'\n'+await readFile(path+'LICENSE','utf8'));
}
const packed=gzipSync(outputFiles[0].contents,{level:9}).toString('base64');
const script='window.beeEngine="'+packed+'";';
await writeFile('export-engine.js',script);
const art=process.argv[2]?boardArtwork(await readFile(process.argv[2])):null;
const renderer=await readFile('pcb.js','utf8');
const html=(await readFile('index.html','utf8')).replace('<script src="pcb.js"></script>',
  ()=>'<script>const boardData='+JSON.stringify(art)+';\n'+renderer+'</script>');
if(art)console.log('Embedded PCB layers with '+art.vias.length+' vias and '+art.parts.length+' components.');
const footer='<script>'+script+'</script>\n<!--\n'+notices.join('\n\n').replaceAll('--','- -')+'\n-->\n</body>';
await mkdir('print',{recursive:true});
await writeFile('print/Bee-chamber-constructor.html',html.replace('</body>',()=>footer));
const profiles=await readFile('screw-free/profiles.json','utf8');
const mounts=await readFile('mount-kit.js','utf8');
const variant=html.replace('<script>',()=>'<script>const fastenerProfiles='+profiles+';\n'+mounts+'</script>\n<script>');
await writeFile('print/Bee-screw-free.html',variant.replace('</body>',()=>footer));
const integral=await readFile('integral.js','utf8');
const clipEdition=html.replace('<script>',()=>'<script>'+integral+'</script>\n<script>');
await writeFile('print/Bee-integrated.html',clipEdition.replace('</body>',()=>footer));
const feederUI=await readFile('feeders.js','utf8');
const feederStyle=await readFile('feeders.css','utf8');
// This review model deliberately ships without an export engine. Retain
// the constructor's shared dimension controls, JSON and board artwork.
const review=html.replace(/<button class="primary" id="export"[^>]*>Export<\/button>/,'')
  .replace(/<section popover id="exportPanel"[\s\S]*?<\/section>/,'')
  .replace(/\/\/ Exports are complete parts[\s\S]*?(?=\$\('#load'\).onclick)/,'')
  .replace('</style>',()=>feederStyle+'\n</style>')
  .replace('<script>',()=>'<script>'+feederUI+'</script>\n<script>');
if(review.includes('id="exportPanel"')||review.includes('function loadEngine('))throw Error('Remove CAD exports from review mode');
await writeFile('print/Bee-feeders.html',review);
console.log('Offline constructor built. Compressed engine size '+(packed.length/1048576).toFixed(1)+' MiB.');
