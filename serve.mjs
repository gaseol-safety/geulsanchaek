import {createServer} from 'node:http';
import {existsSync,createReadStream,statSync} from 'node:fs';
import {resolve,sep,extname} from 'node:path';
import {fileURLToPath} from 'node:url';
import edition from './api/edition.mjs';
const root=fileURLToPath(new URL('dist/',import.meta.url));
const port=Number(process.env.PORT||4217);
const mime={'.css':'text/css','.js':'text/javascript','.mjs':'text/javascript','.html':'text/html','.svg':'image/svg+xml','.png':'image/png','.woff2':'font/woff2','.xml':'application/xml','.txt':'text/plain','.mp4':'video/mp4'};
createServer(async(req,res)=>{
 try{
  const u=new URL(req.url,'http://localhost');
  if(u.pathname==='/api/edition')return await edition(req,res);
  let p=resolve(root,'.'+decodeURIComponent(u.pathname));
  if(!p.startsWith(root)&&p+sep!==root)throw Error();
  if(statSync(p).isDirectory())p=resolve(p,'index.html');
  if(!existsSync(p))throw Error();
  const size=statSync(p).size;
  res.setHeader('Content-Type',(mime[extname(p)]||'application/octet-stream')+(extname(p)==='.html'?';charset=utf-8':''));
  res.setHeader('Content-Length',size);createReadStream(p).pipe(res)
 }catch{res.statusCode=404;res.end('Not found')}
}).listen(port,'127.0.0.1',()=>console.log('http://127.0.0.1:'+port));
