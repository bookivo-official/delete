import { chromium } from "playwright";
import {writeFile,mkdir} from "node:fs/promises";
import assert from "node:assert/strict";
await mkdir("shots",{recursive:true});
const b=await chromium.launch({executablePath:process.env.CHROMIUM??'/tmp/chromium',args:['--no-sandbox','--use-angle=swiftshader','--enable-unsafe-swiftshader']});
try {
 const p=await b.newPage({viewport:{width:770,height:480}}), errors=[];
 p.on("pageerror",e=>errors.push(e.message));
 p.on("console",m=>{if(m.type()==="error")errors.push(m.text())});
 await p.addInitScript(()=>{let q=[],t=0;window.requestAnimationFrame=f=>q.push(f);window.vxTick=()=>{const a=q;q=[];t+=100;for(const f of a)f(t)}});
 const act=async n=>{const l=p.locator('[data-a="'+n+'"]').first();await l.waitFor({state:"attached"});await l.evaluate(e=>e.click())};
 for(const [route,q] of [[6,3],[2,3],[6,0],[2,0]]){
  await p.goto(process.env.VX_DEV??"http://127.0.0.1:4196/");
  await p.evaluate(async()=>{window.Three=await import('/node_modules/three/build/three.module.js')});
  await act("Settings");await p.locator("[data-k=Quality]").selectOption(String(q));await act("Home");
  await act("Mode");await act("mode3");await act("Home");await act("Tracks");await act("track"+route);await act("Home");await act("Play");
  await p.locator("#hud").waitFor({state:"attached",timeout:60000});
  await p.evaluate(()=>window.vxTick());
  const site=await p.evaluate(()=>{const z=window.vxWildlifeCamera.scene.userData.featuredWildlife;return {bird:z.bird?.start,monkey:z.monkey?.start}});
  console.log({route,q,site});
  for(const k of route===6?["bird","monkey"]:["bird"]){
   assert.ok(site[k],"missing opening "+k);
   const name=k==="bird"?"Roadside bird":"Roadside macaque";
   const result=await p.evaluate(([s,name])=>{
    const r=window.qa.r;r.me.s=s-33;r.me.v=14;r.me.x=0;
    const {renderer,camera,scene}=window.vxWildlifeCamera;
    const canvas=renderer.domElement, w=canvas.width, h=canvas.height;
    const copy=document.createElement("canvas");copy.width=w;copy.height=h;
    const ctx=copy.getContext("2d",{willReadFrequently:true});
    const g=scene.getObjectByName(name), center=new window.Three.Vector3(), box=new window.Three.Box3();
    let top=null, poses=[];
    for(let i=0;i<22;i++){
      window.vxTick();if(!g.visible||i%3!==1)continue;
      g.updateMatrixWorld(true);box.setFromObject(g).getCenter(center).project(camera);
      if(Math.abs(center.x)>.87||Math.abs(center.y)>.8||center.z>1)continue;
      poses.push(g.position.toArray());
      renderer.render(scene,camera);ctx.drawImage(canvas,0,0);
      const x=Math.round((center.x+1)*w/2),y=Math.round((1-center.y)*h/2);
      const X=Math.max(0,x-33),Y=Math.max(0,y-28),W=Math.min(w-X,66),H=Math.min(h-Y,56);
      const a=ctx.getImageData(X,Y,W,H).data;
      g.visible=false; renderer.render(scene,camera);ctx.drawImage(canvas,0,0);g.visible=true;
      const b=ctx.getImageData(X,Y,W,H).data;
      let count=0;for(let j=0;j<a.length;j+=4)if(Math.abs(a[j]-b[j])+Math.abs(a[j+1]-b[j+1])+Math.abs(a[j+2]-b[j+2])>26)count++;
      if(!top||count>top.count){renderer.render(scene,camera);top={count,x,y,w,h,s:r.me.s,view:window.vxWildlifeCamera.view,jpg:canvas.toDataURL("image/jpeg",.94).split(",")[1]};}
    }
    return {best:top,poses:new Set(poses.map(v=>v.join(","))).size};
   },[site[k],name]);
   const {jpg,...best}=result.best??{};
   console.log({route,q,k,poses:result.poses,best});
   if(jpg)await writeFile("shots/pixels-"+route+"-"+q+"-"+k+".jpg",Buffer.from(jpg,"base64"));
   await writeFile("shots/pixels-"+route+"-"+q+"-"+k+".json",JSON.stringify(best));
   assert.ok(best.view===0 && best.count>=10 && result.poses>2,JSON.stringify({route,q,k,best}));
  }
 }
 assert.deepEqual(errors,[]);
 console.log("PASS: actual chase-camera wildlife contributed visible rendered pixels at both quality settings on their intended routes");
}finally{await b.close();}
