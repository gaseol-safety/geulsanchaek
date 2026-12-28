import {archive} from './weekly.mjs';
const fail=(status,message)=>{throw Object.assign(new Error(message),{status})};
export const validRoom=s=>typeof s==='string'&&/^[0-9a-f]{32}$/.test(s);
export async function getRoom(db,id,now=Date.now()){
 if(!db||!validRoom(id))fail(404,'도전방 주소를 확인해 주세요.');
 const {results}=await db.prepare('SELECT seat,week,item,ms,stumble,expires FROM rounds WHERE room=? AND expires>? ORDER BY seat').bind(id,now).all();
 if(!results.length)fail(404,'도전방이 끝났거나 주소가 달라요.');
 const {item,week,expires}=results[0];
 return {id,item,week,expires,entries:results.map(({seat,ms,stumble})=>({seat,ms,stumble}))};
}
export async function submit(req,db,seed,now=Date.now()){
 if(!db)fail(503,'도전방 준비 중입니다.');
 const url=new URL(req.url);
 if(req.headers.get('Origin')!==url.origin||req.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()!=='application/json')fail(403,'이 페이지에서만 기록할 수 있습니다.');
 if(Number(req.headers.get('Content-Length'))>512)fail(413,'기록이 너무 큽니다.');
 const raw=await req.text();if(new TextEncoder().encode(raw).length>512)fail(413,'기록이 너무 큽니다.');
 let body;try{body=JSON.parse(raw)}catch{fail(400,'기록 형식이 맞지 않습니다.')}
 const {id,item,week,ms,stumble}=body||{};
 if(!Number.isInteger(ms)||ms<250||ms>30000||!Number.isInteger(stumble)||stumble<0||stumble>4||
  typeof item!=='string'||!/^[a-z]{1,16}$/.test(item)||typeof week!=='string')fail(400,'시간이나 주문을 다시 확인해 주세요.');
 if(id!==undefined&&id!==null&&!validRoom(id))fail(400,'올바른 방 주소가 아니에요.');
 const edition=await archive(db,seed,week);
 if(!edition?.items.some(z=>z.id===item))fail(404,'저장된 주문이 없습니다.');
 if(id===undefined||id===null){
  const room=crypto.randomUUID().replaceAll('-','');
  await db.prepare('DELETE FROM rounds WHERE expires<=?').bind(now).run();
  await db.prepare('INSERT INTO rounds(room,seat,week,item,ms,stumble,expires) VALUES (?,1,?,?,?,?,?)').bind(room,week,item,ms,stumble,now+7*86400000).run();
  return {room:await getRoom(db,room,now),seat:1};
 }
 // Append and allocate the seat atomically. Neither client names nor recordings are accepted.
 const result=await db.prepare(`INSERT INTO rounds(room,seat,week,item,ms,stumble,expires)
 SELECT room,MAX(seat)+1,week,item,?,?,MIN(expires) FROM rounds
 WHERE room=? AND week=? AND item=? AND expires>? GROUP BY room,week,item HAVING MAX(seat)<24
 RETURNING seat`).bind(ms,stumble,id,week,item,now).first();
 if(!result)fail(409,'도전방이 마감됐어요. 새 방에서 이어가세요.');
 return {room:await getRoom(db,id,now),seat:result.seat};
}
