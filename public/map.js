const land=[
[[-168,65],[-140,70],[-122,76],[-93,74],[-80,62],[-62,55],[-56,47],[-72,42],[-79,27],[-97,20],[-89,15],[-83,9],[-77,8],[-82,25],[-105,29],[-119,33],[-129,49],[-146,60],[-168,65]],
[[-81,10],[-66,12],[-50,4],[-35,-7],[-41,-23],[-53,-33],[-65,-55],[-75,-52],[-73,-36],[-81,-10]],
[[-53,60],[-45,83],[-20,80],[-15,66],[-37,59]],
[[-10,36],[-17,32],[-17,14],[-6,4],[10,4],[13,-4],[24,-15],[19,-34],[31,-29],[40,-10],[51,11],[43,13],[33,29],[26,32],[10,36]],
[[-10,36],[-10,44],[0,50],[10,55],[5,61],[20,71],[40,68],[50,60],[66,73],[90,76],[118,73],[142,67],[179,66],[168,52],[150,47],[141,36],[127,31],[123,21],[112,17],[105,7],[102,1],[96,18],[87,22],[78,7],[72,21],[63,25],[56,27],[51,15],[43,12],[34,30],[28,40],[20,39],[14,46],[2,43]],
[[112,-11],[132,-12],[143,-10],[153,-28],[146,-39],[130,-33],[115,-34]],
[[95,5],[106,-6],[119,-8],[126,-6],[141,-6],[149,-9],[140,-1],[120,1],[112,6],[104,8]],
[[166,-34],[178,-38],[176,-47],[167,-46]],
[[47,-13],[50,-16],[45,-26],[43,-21]],
[[130,32],[135,34],[142,43],[145,45],[143,35],[136,32]]
];
export function mountMap(canvas,records,{onSelect=()=>{},mini=false}={}){
 const ctx=canvas.getContext('2d');let scale=1,dx=0,dy=0,drag=null,points=[],last={w:1,h:1};
 function draw(){const rect=canvas.getBoundingClientRect();if(!rect.width||!rect.height)return;const dpr=Math.min(2,devicePixelRatio||1);
 const width=Math.round(rect.width*dpr),height=Math.round(rect.height*dpr);
 if(width!==canvas.width||height!==canvas.height){canvas.width=width;canvas.height=height}
 ctx.setTransform(dpr,0,0,dpr,0,0);const w=rect.width,h=rect.height;last={w,h};
 const clampOffset=(value,size)=>Math.sign(value)*Math.min(Math.abs(value),size*(scale-1)/2);
 dx=clampOffset(dx,w);dy=clampOffset(dy,h);
 const project=(lon,lat)=>[(lon+180)/360*w*scale+dx+(w-w*scale)/2,(83-lat)/145*h*scale+dy+(h-h*scale)/2];
 const sea=ctx.createLinearGradient(0,0,0,h);
 sea.addColorStop(0,'#182a2c');sea.addColorStop(1,'#101d20');
 ctx.fillStyle=sea;ctx.fillRect(0,0,w,h);ctx.lineWidth=.6;ctx.strokeStyle='#32403e';for(let lon=-180;lon<=180;lon+=30){let [x]=project(lon,0);ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,h);ctx.stroke()}for(let lat=-60;lat<=80;lat+=20){let [,y]=project(0,lat);ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(w,y);ctx.stroke()}
 ctx.fillStyle='#4d5141';ctx.strokeStyle='#737966';ctx.lineWidth=1.25;for(const polygon of land){ctx.beginPath();polygon.forEach(([a,b],i)=>{const [x,y]=project(a,b);i?ctx.lineTo(x,y):ctx.moveTo(x,y)});ctx.closePath();ctx.fill();ctx.stroke()}
 ctx.font='500 '+(w<650?9:11)+'px system-ui';ctx.fillStyle='#a2aa96';ctx.textAlign='center';for(const [name,lon,lat] of [['NORTH AMERICA',-105,46],['SOUTH AMERICA',-60,-18],['EUROPE',15,56],['AFRICA',18,6],['ASIA',88,49],['AUSTRALIA',134,-24],['ATLANTIC',-38,28],['PACIFIC',-140,-8],['INDIAN OCEAN',75,-26]]){if(w<550&&scale<1.6)continue;
 const [x,y]=project(lon,lat);
 ctx.fillStyle=['ATLANTIC','PACIFIC','INDIAN OCEAN'].includes(name)?'#799595':'#d0d1b4';
 ctx.fillText(name,x,y)}
 points=[];
 for(const record of records){
  const [x,y]=project(record.lon,record.lat);
  if(x<-18||y<-18||x>w+18||y>h+18)continue;
  const group=!mini&&points.find(p=>Math.hypot(x-p.x,y-p.y)<28);
  if(group)group.items.push(record);
  else points.push({x,y,r:record,items:[record]});
 }
 for(const {x,y,r,items} of points){
  const radius=mini?2.8:items.length>1?13:6;
  const color=r.type==='civilization'?'#c5dcaa':'#f1c57c';
  ctx.beginPath();ctx.arc(x,y,radius+4,0,Math.PI*2);ctx.fillStyle=color+'30';ctx.fill();
  ctx.beginPath();ctx.arc(x,y,radius,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();
  ctx.strokeStyle='#191c15';ctx.lineWidth=1.4;ctx.stroke();
  if(items.length>1){ctx.fillStyle='#181914';ctx.font='bold 12px system-ui';ctx.fillText(String(items.length),x,y+4)}
 }
 }
 const resize=new ResizeObserver(draw);resize.observe(canvas);draw();
 const zoom=(factor,x=last.w/2,y=last.h/2)=>{
 const next=Math.max(1,Math.min(8,scale*factor)),ratio=next/scale;
 dx=dx*ratio+(x-last.w/2)*(1-ratio);
 dy=dy*ratio+(y-last.h/2)*(1-ratio);
 scale=next;draw();
 };
 if(!mini) canvas.addEventListener('wheel',e=>{
  if(!e.shiftKey)return;
  e.preventDefault();
  const bounds=canvas.getBoundingClientRect();
  zoom(e.deltaY<0?1.18:1/1.18,e.clientX-bounds.left,e.clientY-bounds.top);
 },{passive:false});
 if(!mini){canvas.addEventListener('pointercancel',()=>{drag=null});canvas.addEventListener('lostpointercapture',()=>{drag=null});canvas.addEventListener('pointerdown',e=>{if(!e.isPrimary)return;drag={x:e.clientX,y:e.clientY,dx,dy,moved:false};canvas.setPointerCapture(e.pointerId)});canvas.addEventListener('pointermove',e=>{
 if(!drag){
  const bounds=canvas.getBoundingClientRect();
  const hit=points.find(p=>Math.hypot(e.clientX-bounds.left-p.x,e.clientY-bounds.top-p.y)<16);
  canvas.title=hit?(hit.items.length>1?hit.items.length+' nearby entries':hit.r.name):'Shift + scroll to zoom';
  canvas.style.cursor=hit?'pointer':'grab';
 }
 if(drag){let a=e.clientX-drag.x,b=e.clientY-drag.y;if(Math.hypot(a,b)>4)drag.moved=true;dx=drag.dx+a;dy=drag.dy+b;draw()}});canvas.addEventListener('pointerup',e=>{if(drag&&!drag.moved){const r=canvas.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;const near=points.map(p=>({...p,d:Math.hypot(x-p.x,y-p.y)})).sort((a,b)=>a.d-b.d)[0];if(near?.d<16)onSelect(near.r,near.items)}drag=null;});canvas.addEventListener('keydown',e=>{if(e.key==='+'||e.key==='=')zoom(1.2);else if(e.key==='-')zoom(.8);else if(['ArrowUp','ArrowDown','ArrowLeft','ArrowRight'].includes(e.key)){e.preventDefault();dx+=e.key==='ArrowLeft'?40:e.key==='ArrowRight'?-40:0;dy+=e.key==='ArrowUp'?40:e.key==='ArrowDown'?-40:0;draw()}});}
 return {zoom,reset:()=>{scale=1;dx=0;dy=0;draw()},update:r=>{records=r;draw()},destroy:()=>resize.disconnect()};
}
