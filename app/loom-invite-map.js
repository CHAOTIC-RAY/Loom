const point=(x,y,exact=true)=>{
 const a=String(x??'').trim(),b=String(y??'').trim();
 if(!/^-?\d{1,3}(?:\.\d{1,12})?$/.test(a)||!/^-?\d{1,3}(?:\.\d{1,12})?$/.test(b)||Math.abs(+a)>84.9||Math.abs(+b)>179.98)return null;
 return {lat:(+a).toFixed(5),lon:(+b).toFixed(5),exact};
};
const comma=/^(-?\d{1,3}(?:\.\d{1,12})?)\s*,\s*(-?\d{1,3}(?:\.\d{1,12})?)$/;
export function inviteMapPoint(input){
 const raw=String(input??'').trim();if(raw.length>1800)return null;
 const coord=raw.match(comma);if(coord)return point(coord[1],coord[2]);
 let u;try{u=new URL(raw)}catch{return null}
 if(u.protocol!=='https:'||u.username||u.password||u.port)return null;
 if(['www.openstreetmap.org','openstreetmap.org'].includes(u.hostname)){
  const marked=point(u.searchParams.get('mlat'),u.searchParams.get('mlon'));if(marked)return marked;
  const hash=u.hash.match(/^#map=\d{1,2}\/(-?\d{1,3}(?:\.\d+)?)\/(-?\d{1,3}(?:\.\d+)?)/);
  return hash?point(hash[1],hash[2],false):null;
 }
 if(!['google.com','www.google.com','maps.google.com'].includes(u.hostname)||(!/^\/maps(?:\/|$)/.test(u.pathname)&&!(u.hostname==='maps.google.com'&&u.pathname==='/')))return null;
 for(const field of ['query','q']){
  const m=(u.searchParams.get(field)||'').match(comma);if(m)return point(m[1],m[2]);
 }
 const specific=u.pathname.match(/!3d(-?\d{1,3}(?:\.\d+)?)!4d(-?\d{1,3}(?:\.\d+)?)/);
 if(specific)return point(specific[1],specific[2]);
 const center=u.pathname.match(/\/@(-?\d{1,3}(?:\.\d+)?),(-?\d{1,3}(?:\.\d+)?),/);
 return center?point(center[1],center[2],false):null;
}
export function openInviteMapUrl(p){
 return p?'https://www.openstreetmap.org/?mlat='+p.lat+'&mlon='+p.lon+'#map=17/'+p.lat+'/'+p.lon:null;
}
export function renderInviteMap(payload,palette,{exact=true}={}){
 const data=payload?.lines;if(!Array.isArray(data)||data.length===0||data.length>220)return null;
 const colors={water:['#bddce0',14],park:['#c8d8bd',12],road:['#faf5ef',3],major:['#fff3d8',5]};
 const rows=[];let points=0,streetCount=0;
 for(const x of data){
  if(!x||!Object.hasOwn(colors,x.kind)||!Array.isArray(x.points)||x.points.length<2||x.points.length>700)continue;
  points+=x.points.length;if(points>6000)return null;
  if(x.points.some(v=>!Array.isArray(v)||v.length!==2||v.some(k=>!Number.isFinite(k)||k<0||k>1)))continue;
  if(x.kind==='road'||x.kind==='major')streetCount++;
  rows.push(x);
 }
 if(!rows.length)return null;
 const out=Object.assign(document.createElement('canvas'),{width:640,height:356}),c=out.getContext('2d');
 c.fillStyle='#e8e0d6';c.fillRect(0,0,640,356);c.lineJoin='round';c.lineCap='round';
 for(const kind of ['park','water','road','major']){
  for(const x of rows.filter(y=>y.kind===kind)){
   c.beginPath();for(const [i,[a,b]] of x.points.entries()){if(i===0)c.moveTo(640*a,308*b);else c.lineTo(640*a,308*b)}
   c.strokeStyle=colors[kind][0];c.lineWidth=colors[kind][1];
   const first=x.points[0],last=x.points.at(-1);
   if((kind==='park'||kind==='water')&&Math.abs(first[0]-last[0])+Math.abs(first[1]-last[1])<.003){c.closePath();c.fillStyle=colors[kind][0];c.fill();}
   else c.stroke();
  }
 }
 c.beginPath();c.arc(320,154,15,0,2*Math.PI);c.fillStyle=palette.accent;c.fill();c.lineWidth=3;c.strokeStyle='#fff';c.stroke();
 if(!exact){c.beginPath();c.arc(320,154,28,0,2*Math.PI);c.lineWidth=2;c.strokeStyle=palette.accent;c.stroke()}
 c.fillStyle='#fbf7ef';c.fillRect(0,308,640,48);
 c.fillStyle='#302934';c.font='bold 19px system-ui';
 c.fillText(exact?'Location pin':'Map center (approximate)',13,331);
 c.font='20px system-ui';c.textAlign='right';
 const credits=String(payload?.attribution||'').includes('OpenFreeMap')?'OpenFreeMap / OpenMapTiles / \u00a9 OpenStreetMap contributors':'\u00a9 OpenStreetMap contributors';
 c.fillText(credits,627,348);
 c.textAlign='left';
 return out;
}
