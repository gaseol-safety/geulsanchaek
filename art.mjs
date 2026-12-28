import {writeFileSync} from 'node:fs'
const inks=['#346256','#97523e','#45607a','#75495a','#756635','#3c5352']
const different=[
 '<path d="M8 55L48 19 82 54M50 50L80 28 112 57M23 53L73 42 109 57"/>',
 '<path d="M3 67L35 36 59 58 84 41 118 65M48 65L77 33 117 69"/><path d="M46 40l11-23 10 23h-5l3 18h-14l2-18z"/>',
 '<path d="M3 59L37 31 90 57M50 49L82 26 120 56"/><path d="M60 68V23l31 37zM57 29L35 58H57z"/>',
 '<path d="M8 55L40 24 76 59M54 59L95 34 120 57"/><path d="M43 57V38L60 17 78 38V57M32 38h56M56 43h9v14h-9z"/>',
 '<path d="M4 55L52 12 101 55M26 55L72 24 118 63M20 61L40 41 80 66"/>',
 '<path d="M6 57L48 35 92 55M25 60L82 30 119 58"/><path d="M60 62V12m-6 18h12m-15 6h18m-11 0-6 25m10-25 6 25"/>']
export function printStamps(){
 for(let k=0;k<6;k++){
 const a=inks[k],cx=k%2?28:88;
 const wave=Array.from({length:13},(_,i)=>`<path d="M2 ${54+i*1.8} q15 -4 31 0t29 0t29 0t29 0"/>`).join('');
 const line=Array.from({length:11},(_,i)=>`<path d="M1 ${50+i*.92}l${36+2*k} -${25-i}L119 61"/>`).join('')
 const pic=`<svg xmlns="http://www.w3.org/2000/svg" width="120" height="80" viewBox="0 0 120 80">
 <g fill="none" stroke="${a}" stroke-width=".65"><circle cx="${cx}" cy="22" r="10" fill="${a}" stroke="none"/>
 <path d="M9 19h11m5-3h14m30 3h20m-58 6h17m26-2h38M21 12h32m30 1h10"/>
 <path d="M0 56L58 21 121 59M1 56L21 38 43 52L72 32 121 56" stroke-width=".4"/>
 <g opacity=".8">${line}</g><g stroke-width="1.3">${different[k]}</g>${wave}
 <path d="M0 70Q27 47 76 74L121 78V81H0Z" fill="${a}"/><path d="M24 47L31 36 37 47M19 51L28 39 39 51M28 39L28 70M16 55L27 42 41 55M14 60L28 45 42 59"/>
 </g></svg>`
 writeFileSync('art/print'+k+'.svg',pic)
 }
 writeFileSync('art/mark.svg','<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 44 44"><rect x="1" y="1" width="42" height="42" rx="9" fill="#174340"/><path d="M8 13h28v19H8zM8 13l14 12 14-12" stroke="#f6f0df" stroke-width="2" fill="none"/><circle cx="22" cy="24" r="4" fill="#b7442c"/></svg>')
}
