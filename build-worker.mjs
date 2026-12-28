import { readFileSync, writeFileSync, renameSync, mkdirSync, copyFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { workerApp } from './worker.mjs';
process.chdir(fileURLToPath(new URL('.',import.meta.url)));
delete process.env.STATIC_SITE;
await import('./build.mjs');
const read=p=>readFileSync(p,'utf8');
const seed=JSON.parse(read('edition.json'));
const original=read('dist/index.html');
const urls=Array.from(read('dist/sitemap.xml').matchAll(/<loc>(.*?)<\/loc>/g),m=>new URL(m[1]));
const site=urls[0].origin;
const pictures=Object.fromEntries(urls.map(({pathname},i)=>[pathname,'/share/g'+i+'.png']));
const shell=original
 .replace(/<title>.*?<\/title>/,'<title>@@title@@</title>')
 .replace(/(<meta (?:name="description"|property="og:description") content=")[^"]*"/g,'$1@@description@@"')
 .replace(/(<meta property="og:title" content=")[^"]*"/,'$1@@title@@"')
 .replace(/(<link rel="canonical" href="|<meta property="og:url" content=")[^"]*"/g,'$1@@target@@"')
 .replace(/(<meta property="og:image" content=")[^"]*"/,'$1@@picture@@"')
 .replace(/<main tabindex="-1">[\s\S]*?<\/main>/,'<main tabindex="-1">@@content@@</main>')
 .replace(/<span id="footweek">.*?<\/span>/,'<span id="footweek">@@date@@</span>')
 .replace(/(<script type="application\/json" id="edition">).*?<\/script>/,'$1@@state@@</script>');
const worker=workerApp(seed,shell,site,pictures);
for(const url of urls){
 const page=await worker.fetch(new Request(url),{});
 const actual=await page.text();
 const check=read('dist'+decodeURIComponent(url.pathname)+'index.html');
 if(page.status!==200||actual!==check)throw Error('Worker HTML mismatch: '+url.pathname);
}
// No dynamic code execution on the Worker. Bundle just the shared pure ESM modules.
const js=['engine.mjs','view.mjs','genrank.mjs','weekly.mjs','worker.mjs'].map(file=>
 read(file).replace(/^import .*$/gm,'').replace(/^export \{.*$/gm,'').replace(/^export /gm,'')).join('\n');
const bundle=js+'\nexport default workerApp('+[seed,shell,site,pictures].map(item=>JSON.stringify(item)).join(',')+');\n';
if(/grk_[a-z0-9._~-]{10,}/i.test(bundle))throw Error('Unpublishable bundle');
mkdirSync('dist/server',{recursive:true});mkdirSync('dist/client',{recursive:true});
writeFileSync('dist/server/index.js',bundle);
for(const file of ['street.svg','icon.svg','jua.woff2','Jua-LICENSE.txt','style.css','app.js','demo.mp4','robots.txt','share']){
 renameSync('dist/'+file,'dist/client/'+file);
}
// Only the public assets and the module are needed. Keep generated pages out of the archive.
for(const file of ['index.html','q','c','b','sitemap.xml']){
 const {rmSync}=await import('node:fs');
 rmSync('dist/'+file,{recursive:true,force:true});
}
mkdirSync('dist/.openai',{recursive:true});
copyFileSync('.openai/hosting.json','dist/.openai/hosting.json');
console.log('Verified server HTML for',urls.length,'routes.');
