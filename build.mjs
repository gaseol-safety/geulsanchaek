import {createRequire} from 'node:module';
import {mkdirSync,existsSync,copyFileSync,cpSync,writeFileSync,readFileSync} from 'node:fs';
import {indexList} from './view.mjs'
import {pic} from './worker.mjs'
import {skyline,food} from './art.mjs';
const require=createRequire(import.meta.url);
const {buildSync}=require('esbuild');
const data=require('./edition.json');
mkdirSync('dist/client',{recursive:true});mkdirSync('dist/server',{recursive:true});
writeFileSync('art/sky.svg',skyline());writeFileSync('art/sky-phone.svg',skyline(true));for(let i=0;i<4;i++)writeFileSync('art/m'+i+'.svg',food(i));
cpSync('art','dist/client/art',{recursive:true});
copyFileSync('style.css','dist/client/style.css')
if(existsSync('demo.mp4'))copyFileSync('demo.mp4','dist/client/demo.mp4')
if(existsSync('.openai/hosting.json')){
 mkdirSync('dist/.openai',{recursive:true});copyFileSync('.openai/hosting.json','dist/.openai/hosting.json')
}
for(const client of [true,false]){
 const outfile=client?'dist/client/app.js':'dist/server/index.js';
 buildSync({entryPoints:[client?'client.mjs':'worker.mjs'],outfile,format:client?'iife':'esm',bundle:true,minify:client,target:'es2022',platform:client?'browser':'neutral'});
 const out=readFileSync(outfile,'utf8');
 if((client&&out.includes('GENRANK_API_KEY'))||/grk_[a-zA-Z0-9_~-]{10,}/i.test(out))throw Error('check public artifacts')
}
const entries=indexList(data).map(([path,title,desc])=>({path,title,desc,file:'dist/client'+decodeURIComponent(pic(path))}));
if(!process.argv.includes('--quick'))await require('./og.cjs')({data,entries});
console.log('Built',entries.length,'routes',data.week)
