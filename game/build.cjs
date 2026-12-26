// No third-party build or runtime dependencies. Embed the media so file:// works offline.
const fs=require('node:fs'),path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8');
const assets={};
for(const file of fs.readdirSync(path.join(__dirname,'assets')).sort()){
  const {name,ext}=path.parse(file);
  const type={'.png':'image/png','.wav':'audio/wav','.mp3':'audio/mpeg'}[ext];
  if(!type)continue;
  assets[name]='data:'+type+';base64,'+fs.readFileSync(path.join(__dirname,'assets',file)).toString('base64');
}
const files=['hunts.js','sea.js','fish.js','art.js','audio.js','app.js'];
const script="'use strict';\nconst assets="+JSON.stringify(assets)+";\n"+files.map(read).join('\n');
const html=read('shell.html').replace('/* styles */',()=>read('ui.css')).replace('/* game */',()=>script);
const out=path.join(__dirname,'..','吞潮.html');
fs.writeFileSync(out,html);
console.log(out,fs.statSync(out).size,'bytes',Object.keys(assets).length,'assets');
