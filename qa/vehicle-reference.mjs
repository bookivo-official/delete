import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdir} from 'node:fs/promises';
await mkdir('shots',{recursive:true});
const b=await chromium.launch({executablePath:process.env.CHROMIUM||'/tmp/chromium',args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
const p=await b.newPage({viewport:{width:900,height:560}});
const errors=[];
p.on('pageerror',e=>errors.push(e.message));
p.on('console',m=>{if(m.type()==='error')errors.push(m.text())});
try {
await p.addInitScript(()=>{
 let q=[],t=0;
 window.requestAnimationFrame=f=>(q.push(f),q.length);
 window.advance=(n=1,dt=40)=>{for(let i=0;i<n;i++){const a=q;q=[];t+=dt;for(const f of a)f(t);}};
});
await p.goto(process.env.VX_URL||'file://'+process.cwd()+'/Velocity-X.html');
const act=async n=>{const el=p.locator('[data-a="'+n+'"]').first();await el.waitFor({state:'attached'});await el.evaluate(e=>e.click())};
const sel=async(k,v)=>p.locator('[data-k="'+k+'"]').selectOption(String(v));
const frame=(n=1)=>p.evaluate(n=>advance(n),n);
const shot=n=>p.screenshot({path:'shots/'+n+'.jpg',quality:88,timeout:90000});
for(const [id,quality] of [[8,3],[13,3],[18,3],[8,0],[13,0],[18,0]]){
 await act('Settings');await sel('Quality',quality);await act('Home');
 await act('Garage');assert.equal(await p.locator('select[data-k=Vehicle] option').count(),25);
 await sel('Vehicle',id);const title=(await p.locator('.garage h2').textContent()).trim();
 await frame(3);
 if(quality===3)await shot('vx4-garage-'+id);
 await act('Test');await p.locator('#hud').waitFor({state:'attached',timeout:60000});
 await p.keyboard.down('w');await frame(20);await p.keyboard.up('w');await frame(1);
 const speed=(await p.locator('#speed').innerText()).match(/(\d+)\s*KM\/H/i)?.[1];
 assert.ok(Number(speed)>0,'not driving '+title+' '+speed);
 await shot('vx4-drive-'+id+'-'+quality);
 console.log({id,quality,title,speed});
 await act('Paused');await act('Garage');await act('Home');
}
assert.deepEqual(errors,[]);
}finally{if(errors.length)console.log(errors);await b.close()}
