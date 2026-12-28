import {archive} from './weekly.mjs';
import {judge} from './judge.mjs';
const lifetime=120_000, maxBytes=512;
const fail=(status,message)=>{throw Object.assign(new Error(message),{status})};
export const validRoom=s=>typeof s==='string'&&/^[0-9a-f]{32}$/.test(s);
const randomId=()=>crypto.randomUUID().replaceAll('-','');
async function rejectLegacy(db,id){
 const old=await db.prepare('SELECT 1 FROM rounds WHERE room=? LIMIT 1').bind(id).first();
 if(old)fail(410,'기존 직접 판정 방이 종료됐습니다. 새 방에서 도전해 주세요.');
}
export async function getRoom(db,id,now=Date.now()){
 if(!db||!validRoom(id))fail(404,'도전방 주소를 확인해 주세요.');
 const {results}=await db.prepare('SELECT seat,week,item,ms,stumble,expires FROM voice_rounds WHERE room=? AND expires>? ORDER BY seat').bind(id,now).all();
 if(!results.length){
  await rejectLegacy(db,id);
  fail(404,'도전방이 끝났거나 주소가 달라요.');
 }
 const {item,week,expires}=results[0];
 return {id,item,week,expires,entries:results.map(({seat,ms,stumble})=>({seat,ms,stumble}))};
}
async function parse(req,db,fields){
 if(!db)fail(503,'도전방 준비 중입니다.');
 if(req.method!=='POST')fail(405,'요청 방식을 확인해 주세요.');
 const url=new URL(req.url);
 if(req.headers.get('Origin')!==url.origin||req.headers.get('Content-Type')?.split(';')[0].trim().toLowerCase()!=='application/json')fail(403,'이 페이지에서만 기록할 수 있습니다.');
 if(Number(req.headers.get('Content-Length'))>maxBytes)fail(413,'기록이 너무 큽니다.');
 const reader=req.body?.getReader(),bytes=new Uint8Array(maxBytes);
 if(!reader)fail(400,'기록이 비어 있습니다.');
 let size=0;
 while(true){
  const {done,value}=await reader.read();
  if(done)break;
  if(size+value.length>maxBytes){
   await reader.cancel().catch(()=>{});
   fail(413,'기록이 너무 큽니다.');
  }
  bytes.set(value,size);size+=value.length;
 }
 let body;
 try{body=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(bytes.subarray(0,size)))}
 catch{fail(400,'기록 형식이 맞지 않습니다.')}
 if(!body||typeof body!=='object'||Array.isArray(body)||Object.keys(body).some(k=>!fields.includes(k))||
  typeof body.item!=='string'||!/^[a-z]{1,16}$/.test(body.item)||typeof body.week!=='string')
   fail(400,'보낸 주문 정보를 확인해 주세요.');
 return body;
}
async function order(db,seed,week,item){
 const edition=await archive(db,seed,week);
 const card=edition?.items.find(z=>z.id===item);
 if(!card)fail(404,'저장된 주문이 없습니다.');
 return card;
}
export async function ticket(req,db,seed,now=Date.now()){
 const {item,week}=await parse(req,db,['item','week']);
 await order(db,seed,week,item);
 const token=randomId();
 await db.prepare('DELETE FROM voice_tickets WHERE issued<=?').bind(now-lifetime).run();
 await db.prepare('INSERT INTO voice_tickets(token,week,item,issued) VALUES (?,?,?,?)').bind(token,week,item,now).run();
 return {token};
}
export async function submit(req,db,seed,now=Date.now()){
 const {id,item,week,ms,transcript,token}=await parse(req,db,['id','item','week','ms','transcript','token']);
 if(!Number.isInteger(ms)||ms<1000||ms>30000||typeof transcript!=='string'||!validRoom(token))
  fail(400,'도전 시간과 음성 인식 결과를 확인해 주세요.');
 if(id!==undefined&&!validRoom(id))fail(400,'올바른 방 주소가 아니에요.');
 // Claim once in a single statement, even when two submit requests overlap.
 // This checks elapsed time and replay, not the authenticity of browser speech input.
 const attempt=await db.prepare('DELETE FROM voice_tickets WHERE token=? RETURNING week,item,issued').bind(token).first();
 if(!attempt||attempt.week!==week||attempt.item!==item||now-attempt.issued>=lifetime)
  fail(409,'도전 기회가 끝났습니다. 다시 도전해 주세요.');
 if(now-attempt.issued<ms-200)fail(400,'기록한 시간보다 일찍 도착했어요. 다시 도전해 주세요.');
 const card=await order(db,seed,week,item);
 const {empty,heard,similarity,stumble}=judge(card.lines,transcript);
 if(empty||(heard.match(/[가-힣]/g)?.length??0)<2||similarity<0.25)
  fail(422,'주문을 충분히 알아듣지 못했어요. 다시 읽어 주세요.');
 if(id===undefined){
  const room=randomId();
  await db.prepare('DELETE FROM rounds WHERE expires<=?').bind(now).run();
  await db.prepare('DELETE FROM voice_rounds WHERE expires<=?').bind(now).run();
  await db.prepare('INSERT INTO voice_rounds(room,seat,week,item,ms,stumble,expires) VALUES (?,1,?,?,?,?,?)').bind(room,week,item,ms,stumble,now+7*86400000).run();
  return {room:await getRoom(db,room,now),seat:1};
 }
 // Append and allocate the seat atomically. Neither client names nor recordings are accepted.
 const result=await db.prepare(`INSERT INTO voice_rounds(room,seat,week,item,ms,stumble,expires)
 SELECT room,MAX(seat)+1,week,item,?,?,MIN(expires) FROM voice_rounds
 WHERE room=? AND week=? AND item=? AND expires>? GROUP BY room,week,item HAVING MAX(seat)<24
 RETURNING seat`).bind(ms,stumble,id,week,item,now).first();
 if(!result){
  await rejectLegacy(db,id);
  fail(409,'도전방이 마감됐어요. 새 방에서 이어가세요.');
 }
 return {room:await getRoom(db,id,now),seat:result.seat};
}
