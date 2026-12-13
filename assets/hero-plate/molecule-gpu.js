/* On-demand WebGPU renderer. Coordinates are orthographic, in angstroms.
   One indexed mesh and one uniform write per frame. The reference stills
   remain the first paint and work even when GPU access is disabled. */
(() => {
 'use strict';
 const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]];
 const add=(a,b)=>[a[0]+b[0],a[1]+b[1],a[2]+b[2]];
 const scale=(a,k)=>[a[0]*k,a[1]*k,a[2]*k];
 const mix=(a,b,t)=>add(scale(a,1-t),scale(b,t));
 const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
 const cross=(a,b)=>[a[1]*b[2]-b[1]*a[2],a[2]*b[0]-b[2]*a[0],a[0]*b[1]-b[0]*a[1]];
 const norm=a=>scale(a,1/(Math.hypot(...a)||1));
 const tau=2*Math.PI;
 function geometry(model,close){
  const coords=[],idx=[];
  function vertex(p,n,c){coords.push(...p,...n,c)}
  function join(first,n){
   for(let k=0;k<n;k++){
    const i=first+k,j=first+(k+1)%n;
    idx.push(i,j,i+n,j,j+n,i+n);
   }
  }
  function tube(a,b,r,c){
   const axis=norm(sub(b,a)),x=norm(cross(axis,Math.abs(axis[0])<.9?[1,0,0]:[0,1,0])),y=cross(axis,x);
   const start=coords.length/7,N=12;
   for(const p of [a,b])for(let i=0;i<N;i++){
    const n=add(scale(x,Math.cos(tau*i/N)),scale(y,Math.sin(tau*i/N)));
    vertex(add(p,scale(n,r)),n,c);
   }
   join(start,N);
  }
  function ball(pos,r,c){
   const N=close?22:12;
   for(let row=0;row<=N/2;row++){
    const a=row*tau/N,start=coords.length/7;
    for(let col=0;col<N;col++){
     const b=col*tau/N,n=[Math.sin(a)*Math.cos(b),Math.sin(a)*Math.sin(b),Math.cos(a)];
     vertex(add(pos,scale(n,r)),n,c);
    }
    if(row)join(start-N,N);
   }
  }
  function sticks({atoms,bonds},protein){
   const colours=atoms.map(a=>({C:protein?0:1,N:2,O:3,S:4,P:5,Cl:6,F:6,Br:7})[a[3]]??8);
   atoms.forEach((a,i)=>ball(a.slice(0,3),close?(protein ? .39 : .52):.76,colours[i]));
   for(const [i,j] of bonds){
    const a=atoms[i].slice(0,3),b=atoms[j].slice(0,3),m=mix(a,b,.5);
    tube(a,m,protein ? .17 : .22,colours[i]);tube(m,b,protein ? .17 : .22,colours[j]);
   }
  }
  // Cubic interpolation of contiguous C-alpha segments. Orient the ribbon using
  // the local peptide oxygen, reversing alternating vectors in beta sheets.
  function ribbon(chain){
   const dirs=[],points=[],N=8,steps=4;
   let last=null;
   for(const row of chain){
    let d=norm(row.slice(3,6));
    if(last&&dot(d,last)<0)d=scale(d,-1);
    dirs.push(d);last=d;
   }
   for(let i=0;i<chain.length-1;i++){
    const a=chain[Math.max(i-1,0)],b=chain[i],c=chain[i+1],d=chain[Math.min(i+2,chain.length-1)];
    for(let j=0;j<steps;j++){
     const t=j/steps;
     const pos=[0,1,2].map(k=>b[k]+.5*t*(c[k]-a[k]+t*(2*a[k]-5*b[k]+4*c[k]-d[k]+t*(3*(b[k]-c[k])+d[k]-a[k]))));
     points.push([pos,mix(dirs[i],dirs[i+1],t),b[6]]);
    }
   }
   points.push([chain.at(-1).slice(0,3),dirs.at(-1),chain.at(-1)[6]]);
   let prior=null;
   points.forEach(([p,d,ss],j)=>{
    const t=norm(sub(points[Math.min(j+1,points.length-1)][0],points[Math.max(0,j-1)][0]));
    let n=norm(cross(t,d)),x=cross(n,t);
    if(prior&&dot(prior,x)<0){n=scale(n,-1);x=scale(x,-1)}
    prior=x;
    const width=ss?1.03:.32,depth=ss ? .18 : .32,start=coords.length/7;
    for(let k=0;k<N;k++){
     const u=Math.cos(tau*k/N),v=Math.sin(tau*k/N);
     vertex(add(p,add(scale(x,u*width),scale(n,v*depth))),norm(add(scale(x,u/width),scale(n,v/depth))),0);
    }
    if(j)join(start-N,N);
   });
  }
  if(close){
   const c=model.contact;
   sticks(c.lig,false);sticks(c.res,true);
   const [a,b]=c.ends;
   for(let i=1;i<11;i+=2)tube(mix(a,b,i/12),mix(a,b,(i+1)/12),.052,9);
  }else{
   model.chains.forEach(ribbon);
   if(model.lig)sticks(model.lig,false);
  }
  return [new Float32Array(coords),new Uint32Array(idx)];
 }
 const shader=`
 struct Scene { basis: mat4x4f, camera: vec4f, receptor: vec4f, ink: vec4f }
 @group(0) @binding(0) var<uniform> s: Scene;
 struct Out { @builtin(position) clip:vec4f, @location(0) normal:vec3f, @location(1) colour:vec3f }
 @vertex fn vs(@location(0) p:vec3f,@location(1) n:vec3f,@location(2) code:f32)->Out{
  let v=s.basis*vec4f(p,1);
  var o:Out;
  o.clip=vec4f(v.xy*s.camera.xy,0.5-v.z*s.camera.z,1);
  o.normal=(s.basis*vec4f(n,0)).xyz;
  let colors=array<vec3f,10>(s.receptor.rgb,s.ink.rgb,vec3f(.22,.4,.99),vec3f(.98,.2,.18),
   vec3f(.98,.77,.12),vec3f(1,.53,.16),vec3f(.29,.85,.52),vec3f(.71,.32,.19),vec3f(.72,.76,.8),vec3f(1,.6,.78));
  o.colour=colors[u32(code)];
  return o;
 }
 @fragment fn fs(in:Out)->@location(0) vec4f{
  let n=normalize(in.normal);
  let l=normalize(vec3f(-.5,.65,.8));
  let diffuse=max(0.,dot(n,l));
  let shine=pow(max(0.,dot(n,normalize(l+vec3f(0,0,1)))),32.);
  let rim=pow(1.-abs(n.z),3.);
  let shade=clamp(1.3-in.clip.z*.6,.65,1.1);
  return vec4f(in.colour*(.45+.6*diffuse)*shade+vec3f(.24*shine+.13*rim),1);
 }`;
 let core;
 async function pipeline(){
  const adapter=await navigator.gpu?.requestAdapter();
  if(!adapter)throw Error('WebGPU unavailable');
  const dev=await adapter.requestDevice(),fmt=navigator.gpu.getPreferredCanvasFormat();
  const module=dev.createShaderModule({code:shader});
  const pipe=await dev.createRenderPipelineAsync({
   layout:'auto',vertex:{module,entryPoint:'vs',buffers:[{arrayStride:28,attributes:[
    {shaderLocation:0,offset:0,format:'float32x3'},{shaderLocation:1,offset:12,format:'float32x3'},{shaderLocation:2,offset:24,format:'float32'}]}]},
   fragment:{module,entryPoint:'fs',targets:[{format:fmt}]},
   primitive:{topology:'triangle-list'},depthStencil:{format:'depth24plus',depthWriteEnabled:true,depthCompare:'less'},
   multisample:{count:4}
  });
  return {dev,fmt,pipe};
 }
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');
 async function create(canvas,onLost){
  const {dev,fmt,pipe}=await (core??=pipeline());
  const ctx=canvas.getContext('webgpu');
  if(!ctx)throw Error('No WebGPU context');
  ctx.configure({device:dev,format:fmt,alphaMode:'premultiplied'});
  const buffer=(data,usage)=>{
   const buf=dev.createBuffer({size:data.byteLength,usage:usage|GPUBufferUsage.COPY_DST});
   dev.queue.writeBuffer(buf,0,data);return buf;
  };
  const scene=new Float32Array(28),uniform=buffer(scene,GPUBufferUsage.UNIFORM);
  const group=dev.createBindGroup({layout:pipe.getBindGroupLayout(0),entries:[{binding:0,resource:{buffer:uniform}}]});
  let playing=false,onscreen=true;
  let depth,aa,vertices,indices,count,width,angle=0,pitch=0,spin=0,zoom=1,drag=null,frame=0,then=0,alive=true;
  function resize(){
   if(!alive||!canvas.clientWidth)return;
   const dpr=Math.min(2,devicePixelRatio,1440/canvas.clientWidth);
   const w=Math.max(1,Math.round(canvas.clientWidth*dpr)),h=Math.max(1,Math.round(canvas.clientHeight*dpr));
   if(depth&&canvas.width===w&&canvas.height===h)return;
   canvas.width=w;canvas.height=h;
   const tex=format=>dev.createTexture({size:[w,h],sampleCount:4,format,usage:GPUTextureUsage.RENDER_ATTACHMENT});
   depth?.destroy();aa?.destroy();depth=tex('depth24plus');aa=tex(fmt);request();
  }
  function request(){if(!frame&&alive)frame=requestAnimationFrame(draw)}
  function draw(now){
   frame=0;
   if(!alive||!count||!depth||canvas.hidden||document.hidden||!onscreen)return;
   const dt=Math.min(32,now-then||16);then=now;
   if(playing&&!drag){angle+=dt*.00054;request()}
   if(!drag&&Math.abs(spin)>.00003&&!reduced.matches){
    angle+=spin*dt;spin*=Math.exp(-dt/255);request();
   }
   const cy=Math.cos(angle),sy=Math.sin(angle),cx=Math.cos(pitch),sx=Math.sin(pitch),k=2*zoom/width;
   scene.set([cy,sx*sy,-cx*sy,0,0,cx,sx,0,sy,-sx*cy,cx*cy,0,0,0,0,1,k,k*canvas.width/canvas.height,.55/width,0]);
   dev.queue.writeBuffer(uniform,0,scene);
   const encoder=dev.createCommandEncoder(),pass=encoder.beginRenderPass({
    colorAttachments:[{view:aa.createView(),resolveTarget:ctx.getCurrentTexture().createView(),
      clearValue:[0,0,0,0],loadOp:'clear',storeOp:'discard'}],
    depthStencilAttachment:{view:depth.createView(),depthClearValue:1,depthLoadOp:'clear',depthStoreOp:'discard'}});
   pass.setPipeline(pipe);pass.setBindGroup(0,group);pass.setVertexBuffer(0,vertices);
   pass.setIndexBuffer(indices,'uint32');pass.drawIndexed(count);pass.end();dev.queue.submit([encoder.finish()]);
  }
  const observer=new ResizeObserver(resize);
  observer.observe(canvas);
  const visible=new IntersectionObserver(([entry])=>{
   onscreen=entry.isIntersecting;
   if(onscreen){then=0;request()}
  });
  visible.observe(canvas);
  function reset(){
   zoom=1;angle=pitch=spin=0;request();
  }
  function moveZoom(z){zoom=Math.max(.6,Math.min(3.5,z));request()}
  canvas.onpointerdown=e=>{
   if(drag||e.button!==0)return;
   canvas.focus({preventScroll:true});canvas.setPointerCapture(e.pointerId);
   drag={x:e.clientX,y:e.clientY,id:e.pointerId,time:e.timeStamp};spin=0;
  };
  canvas.onpointermove=e=>{
   if(drag?.id!==e.pointerId)return;
   const dx=(e.clientX-drag.x)*.012;
   pitch+=(e.clientY-drag.y)*.012;angle+=dx;
   spin=Math.max(-.006,Math.min(.006,dx/Math.max(9,e.timeStamp-drag.time)));
   drag.x=e.clientX;drag.y=e.clientY;drag.time=e.timeStamp;request();
  };
  canvas.onlostpointercapture=e=>{if(drag?.id===e.pointerId){if(e.timeStamp-drag.time>80)spin=0;drag=null;request()}};
  canvas.ondblclick=reset;
  canvas.onwheel=e=>{if(document.activeElement===canvas&&!e.ctrlKey){e.preventDefault();moveZoom(zoom*Math.exp(-e.deltaY*.002))}};
  canvas.onkeydown=e=>{
   const dx={ArrowLeft:-1,ArrowRight:1}[e.key],dy={ArrowUp:-1,ArrowDown:1}[e.key];
   spin=0;
   if(dx)angle+=dx*.18;else if(dy)pitch+=dy*.18;
   else if(e.key==='+'||e.key==='=')moveZoom(zoom*1.15);
   else if(e.key==='-')moveZoom(zoom/1.15);
   else if(e.key==='0'||e.key==='Home')reset();
   else return;
   request();e.preventDefault();
  };
  const resume=()=>{if(!document.hidden)request()};
  document.addEventListener('visibilitychange',resume);
  // tokens.css owns both colours: the receptor is --strawberry and ligand carbon is --fig-ink,
  // which follows the text colour. Read again when the theme changes.
  function paint(){
   const css=getComputedStyle(document.documentElement);
   [['--strawberry',20],['--fig-ink',24]].forEach(([token,at])=>{
    const hex=css.getPropertyValue(token).trim();
    scene.set([1,3,5].map(i=>parseInt(hex.slice(i,i+2),16)/255),at);
   });
   request();
  }
  const themed=new MutationObserver(paint);
  themed.observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  dev.lost.then(()=>{alive=false;observer.disconnect();visible.disconnect();themed.disconnect();document.removeEventListener('visibilitychange',resume);core=null;onLost()});
  return {
   show(model,close){
    const [v,i]=geometry(model,close);
    vertices?.destroy();indices?.destroy();
    vertices=buffer(v,GPUBufferUsage.VERTEX);indices=buffer(i,GPUBufferUsage.INDEX);
    count=i.length;width=(close?model.contact.width:model.width);
    paint();
    reset();resize();
    if(!reduced.matches){angle=-.48;spin=.00195}
    request();
   },play(on){playing=on;spin=0;request()},reset
  };
 }
 // Compile during idle time on visible pages. No model or render loop until requested.
 function warm(){
  if(!core&&navigator.gpu&&!document.hidden&&!navigator.connection?.saveData){
   core=pipeline();
   core.catch(()=>{core=null});
  }
 }
 if(window.requestIdleCallback)requestIdleCallback(warm,{timeout:2000});
 else setTimeout(warm,600);
 window.MolecularGPU={create};
})();
