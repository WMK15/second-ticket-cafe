import http from 'node:http';
import {readFile} from 'node:fs/promises';
import {waiterRequest} from './lib/waiter.mjs';
import {status,amend} from './lib/service.mjs';
const files={'/':'index.html','/diner.css':'diner.css','/diner.mjs':'diner.mjs','/diner-engine.mjs':'diner-engine.mjs','/diner-menu.mjs':'diner-menu.mjs','/barista.mjs':'barista.mjs','/cafe-sound.mjs':'cafe-sound.mjs','/diner-visual.mjs':'diner-visual.mjs',...Object.fromEntries(['coffee-house','counter-bell','coffee-flow','till-coins'].map(n=>['/audio/'+n+'.mp3','audio/'+n+'.mp3'])),'/how-to-play.html':'how-to-play.html','/how-to-play':'how-to-play.html','/demo.html':'demo.html','/demo':'demo.html','/demo-poster.webp':'demo-poster.webp','/second-ticket-demo.mp4':'second-ticket-demo.mp4',...Object.fromEntries(['ticket','stations','prep','pickup'].map(id=>['/guide-'+id+'.webp','guide-'+id+'.webp'])),'/diner-service.mjs':'diner-service.mjs','/diner-art.mjs':'diner-art.mjs','/counter':'counter.html','/counter.html':'counter.html','/styles.css':'styles.css','/game.mjs':'game.mjs','/rules.mjs':'rules.mjs'};
function send(res,r){res.writeHead(r.status,Object.fromEntries(r.headers));return r.text().then(s=>res.end(s));}
http.createServer(async(req,res)=>{
 const url=new URL(req.url,'http://localhost');
 if(req.method==='GET'&&url.pathname==='/api/status')return send(res,status());
 if(req.method==='POST'&&['/api/amend','/api/waiter'].includes(url.pathname)){
  const chunks=[];let bytes=0;for await(const chunk of req){bytes+=chunk.length;if(bytes>4000)return send(res,new Response('Oversize',{status:413}));chunks.push(chunk);}
  const request=new Request(url,{method:'POST',headers:req.headers,body:Buffer.concat(chunks)});
  return send(res,await (url.pathname==='/api/waiter'?waiterRequest(request):amend(request)));
 }
 const f=files[url.pathname];
 if(!f||req.method!=='GET'){res.writeHead(404);return res.end();}
 const mime=f.endsWith('mjs')?'text/javascript':f.endsWith('css')?'text/css':f.endsWith('webp')?'image/webp':f.endsWith('mp3')?'audio/mpeg':f.endsWith('mp4')?'video/mp4':'text/html';
 res.writeHead(200,{'Content-Type':mime+(/^(?:image|audio|video)\//.test(mime)?'':'; charset=utf-8')});
 res.end(await readFile(new URL('./public/'+f,import.meta.url)));
}).listen(process.env.PORT||8000,'0.0.0.0');
