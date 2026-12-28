import test from 'node:test'
import assert from 'node:assert/strict'
import {encode,readInk,blank,size,any} from '../ink.mjs'
import {pack,heart} from '../note.mjs'
import qr from '../qr.mjs'
test('the drawn example keeps the same sentence and pen coordinates',()=>{
 const token='v2.Ag7soIDrhYEg6rCZ7J20P_8CSFu2WQ'
 const p=readInk(token)
 assert.equal(p.text,'저녁 같이?')
 assert.equal(p.lines.length,1)
 assert.equal(encode(p),token)
 const v1=pack(heart()); assert.equal(encode(readInk(v1)),v1)
})
test('the longest supported drawing can be made into an invitation QR',()=>{
 const p={text:'한'.repeat(24),tint:3,lines:[{ink:1,xy:Array.from({length:998},(_,i)=>i%128)}]}
 assert.equal(size(p),500)
 assert.deepEqual(readInk(encode(p)),p)
 const url='https://neoji.jssush728.chatgpt.site/play/#n1.2026-12-27.1bz8phrsx~'+encode(p)
 const code=qr(0,'M');code.addData(url,'Byte');code.make()
 assert.ok(code.getModuleCount()>0)
 p.lines[0].xy.push(1,3)
 assert.throws(()=>encode(p))
})
test('invalid letters and blank content',()=>{
 assert.ok(!any(blank()))
 for(const s of ['v2.','v2.!!!!','v2.Ag7soIDrhYEg6rCZ7J20P_8CSFu2W','v2.AAAB',encode(blank())])assert.throws(()=>readInk(s))
})
