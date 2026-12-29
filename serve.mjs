import {createServer} from 'node:http'
import {existsSync,readFileSync,statSync} from 'node:fs'
import {resolve,sep,extname} from 'node:path'
import worker from './worker.mjs'
import {DatabaseSync} from 'node:sqlite';
const local=new DatabaseSync(':memory:');
for(const file of ['0000_editions.sql','0001_invites.sql'])local.exec(readFileSync('drizzle/'+file,'utf8'));
const DB={prepare(sql){
 const stmt=local.prepare(sql);
 const run=(...a)=>({first:()=>stmt.get(...a),all:()=>({results:stmt.all(...a)}),run:()=>({meta:stmt.run(...a)})});
 return {...run(),bind:run};
}};
const root=resolve('dist/client');
const assets={fetch(req){
 let path;try{path=resolve(root,'.'+decodeURIComponent(new URL(req.url).pathname))}catch{}
 if(!path||!path.startsWith(root+sep)||!existsSync(path)||!statSync(path).isFile())return new Response('Missing',{status:404});
 const type={'.jpg':'image/jpeg','.webp':'image/webp','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.js':'text/javascript','.css':'text/css','.txt':'text/plain','.mp4':'video/mp4'}[extname(path)];
 return new Response(readFileSync(path),{headers:{'Content-Type':type||'application/octet-stream','Cache-Control':'no-store'}})
}};
const port=Number(process.env.PORT||4529);
createServer(async(req,res)=>{
 try{
 let body='';for await(const chunk of req){body+=chunk;if(body.length>4096){res.writeHead(413);res.end();return}}
 const result=await worker.fetch(new Request('http://127.0.0.1:'+port+req.url,{method:req.method,headers:req.headers,body:req.method==='POST'?body:undefined}),{DB,ASSETS:assets});
 res.writeHead(result.status,{...Object.fromEntries(result.headers),'cache-control':'no-store'});res.end(Buffer.from(await result.arrayBuffer()))
 }catch{res.writeHead(500);res.end('Server error')}
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port+'/'))


