export const INVITE_MAP_ROUTE='/api/invite-map';
const TILE_ROOT='https://tiles.openfreemap.org/planet';
const ATTRIBUTION='OpenFreeMap \u2022 OpenMapTiles \u2022 \u00a9 OpenStreetMap contributors';
const TILE_LIMIT=1536*1024,MAX_LINES=160,MAX_POINTS=2300;
const MAP_LAYERS=new Set(['transportation','water','waterway','park','landcover','landuse']);
const MAJOR=new Set(['motorway','trunk','primary','secondary','tertiary']);
const ROAD=new Set(['minor','service','track','path']);
const PARK=new Set(['park','garden','wood','grass','recreation_ground','village_green','forest','meadow']);
const decoder=new TextDecoder('utf-8');

function reply(value,status=200,headers={}){
 return Response.json(value,{status,headers:{
  'Cache-Control':'no-store','Referrer-Policy':'no-referrer','X-Content-Type-Options':'nosniff',
  'Cross-Origin-Resource-Policy':'same-origin',...headers,
 }});
}
function coord(value){
 return typeof value==='string'&&/^-?\d{1,3}(?:\.\d{1,7})?$/u.test(value)?Number(value):NaN;
}
function readCoords(target){
 if(target.search.length>80||target.searchParams.size!==2)return null;
 const lat=coord(target.searchParams.get('lat')),lon=coord(target.searchParams.get('lon'));
 if(!Number.isFinite(lat)||!Number.isFinite(lon)||Math.abs(lat)>85||Math.abs(lon)>180)return null;
 return {lat,lon};
}
function tileBounds({lat,lon},maxZoom){
 const radians=lat*Math.PI/180;
 const mercX=(lon+180)/360,mercY=(1-Math.asinh(Math.tan(radians))/Math.PI)/2;
 // At lower zoom in the very high latitudes, still use at most four tiles.
 for(let z=maxZoom;z>=10;z--){
  const world=2**z,px=mercX*world,py=mercY*world;
  const hx=.0032/(360*Math.cos(radians))*world,hy=hx*.625;
  const minX=px-hx,minY=py-hy,maxX=px+hx,maxY=py+hy;
  if(Math.floor(maxX)-Math.floor(minX)>1||Math.floor(maxY)-Math.floor(minY)>1)continue;
  const tiles=[];
  for(let x=Math.floor(minX);x<=Math.floor(maxX);x++)for(let y=Math.floor(minY);y<=Math.floor(maxY);y++){
   if(y>=0&&y<world)tiles.push({x,y,z,wrapX:(x+world)%world});
  }
  return {tiles,minX,minY,width:maxX-minX,height:maxY-minY};
 }
 return null;
}

class OversizeTile extends Error{}
async function tileBytes(response,metadata=false){
 if(!metadata&&(response.status===204||response.status===404))return new Uint8Array();
 const mime=metadata?/^application\/json(?:\s*;|$)/iu:/^application\/(?:x-protobuf|vnd\.mapbox-vector-tile|protobuf|octet-stream|x-protobuffer)(?:\s*;|$)/iu;
 if(!response.ok||!response.body||!mime.test(response.headers.get('Content-Type')??''))throw new Error('tiles unavailable');
 const cap=metadata?64*1024:TILE_LIMIT;
 const length=response.headers.get('Content-Length');
 if(length!==null&&(!/^\d{1,8}$/u.test(length)||Number(length)>cap))throw new OversizeTile();
 const reader=response.body.getReader(),chunks=[];
 let total=0;
 try{
  for(;;){
   const {value,done}=await reader.read();
   if(done)break;
   total+=value.byteLength;
   if(total>cap){void reader.cancel().catch(()=>{});throw new OversizeTile();}
   chunks.push(value);
  }
 }finally{reader.releaseLock();}
 const bytes=new Uint8Array(total);
 let i=0;
 for(const chunk of chunks){bytes.set(chunk,i);i+=chunk.byteLength;}
 return bytes;
}

// A minimal reader for the Mapbox Vector Tile 2.1 Protobuf fields this endpoint needs.
// https://github.com/mapbox/vector-tile-spec/tree/master/2.1
class Pbf{
 constructor(bytes){this.b=bytes;this.i=0;}
 get left(){return this.b.length-this.i;}
 num(){
  let value=0;
  for(let m=1,n=0;n<10&&this.left;n++,m*=128){
   const b=this.b[this.i++];
   value+=(b&127)*m;
   if(b<128)return value;
  }
  throw new Error('invalid varint');
 }
 take(n){
  if(!Number.isSafeInteger(n)||n<0||n>this.left)throw new Error('invalid protobuf length');
  const bytes=this.b.subarray(this.i,this.i+n);
  this.i+=n;
  return bytes;
 }
 data(){return this.take(this.num());}
 *fields(){
  while(this.left){
   const value=this.num(),tag=Math.floor(value/8),wire=value%8;
   if(!tag)throw new Error('invalid protobuf tag');
   if(wire===0)yield [tag,wire,this.num()];
   else if(wire===2)yield [tag,wire,this.data()];
   else if(wire===1)this.take(8);
   else if(wire===5)this.take(4);
   else throw new Error('invalid protobuf wire type');
  }
 }
}
function word(bytes){
 return bytes.length<80?decoder.decode(bytes):'';
}
function layerInfo(bytes){
 let name='',extent=4096;
 const keys=[],values=[],features=[];
 for(const [tag,wire,value] of new Pbf(bytes).fields()){
  if(tag===1&&wire===2){name=word(value);if(!MAP_LAYERS.has(name))return null;}
  if(tag===2&&wire===2&&features.length<2500)features.push(value);
  if(tag===3&&wire===2&&keys.length<5000)keys.push(word(value));
  if(tag===4&&wire===2&&values.length<6000)values.push(value);
  if(tag===5&&wire===0)extent=value;
 }
 if(!MAP_LAYERS.has(name)||!Number.isInteger(extent)||extent<256||extent>16384)return null;
 return {name,extent,keys,values,features};
}
function className(tags,keys,values){
 if(!tags||tags.byteLength>8192)return '';
 const p=new Pbf(tags);
 while(p.left){
  const key=keys[p.num()],value=values[p.num()];
  if((key==='class'||key==='subclass')&&value){
   for(const [tag,wire,text] of new Pbf(value).fields())if(tag===1&&wire===2)return word(text);
  }
 }
 return '';
}
function kindFor(name,type,cls){
 if(name==='transportation'&&type===2){
  if(MAJOR.has(cls))return 'major';
  if(ROAD.has(cls))return 'road';
 }
 if(name==='water'||name==='waterway')return 'water';
 if(name==='park'||((name==='landcover'||name==='landuse')&&PARK.has(cls)))return 'park';
 return null;
}
const zz=n=>n%2?-(n+1)/2:n/2;
function* paths(geometry,extent,ox,oy){
 const p=new Pbf(geometry);
 let x=0,y=0,points=[];
 while(p.left){
  const word=p.num(),op=word%8,count=Math.floor(word/8);
  if(count<1||count>16000)throw new Error('invalid vector command');
  if(op===7){if(count!==1||!points.length)throw new Error('invalid closepath');points.push(points[0]);continue;}
  if((op!==1&&op!==2)||count*2>p.left)throw new Error('invalid vector point count');
  for(let i=0;i<count;i++){
   x+=zz(p.num());y+=zz(p.num());
   if(Math.abs(x)>extent*8||Math.abs(y)>extent*8)throw new Error('invalid vector point');
   if(op===1){if(points.length>=2)yield points;points=[];}
   points.push([ox+x/extent,oy+y/extent]);
  }
 }
 if(points.length>=2)yield points;
}
const same=(a,b)=>a[0]===b[0]&&a[1]===b[1];
const scaled=value=>Math.round(Math.max(0,Math.min(1,value))*1000)/1000;
function clip(a,b,[l,t,r,bottom]){
 const dx=b[0]-a[0],dy=b[1]-a[1];
 let lo=0,hi=1;
 for(const [p,q] of [[-dx,a[0]-l],[dx,r-a[0]],[-dy,a[1]-t],[dy,bottom-a[1]]]){
  if(p===0){if(q<0)return null;continue;}
  const frac=q/p;
  if(p<0)lo=Math.max(lo,frac);
  else hi=Math.min(hi,frac);
  if(lo>hi)return null;
 }
 const at=i=>[scaled(a[0]+i*dx),scaled(a[1]+i*dy)];
 const start=at(lo),end=at(hi);
 return same(start,end)?null:[start,end];
}
function* clipPath(path,box,rect){
 const toView=([x,y])=>[(x-box.minX)/box.width,(y-box.minY)/box.height];
 let line=[],a=toView(path[0]);
 for(let i=1;i<path.length;i++){
  const b=toView(path[i]),segment=clip(a,b,rect);
  a=b;
  if(!segment){if(line.length>=2)yield line;line=[];continue;}
  const [start,end]=segment;
  if(line.length&&!same(line.at(-1),start)){yield line;line=[];}
  if(!line.length)line.push(start);
  line.push(end);
 }
 if(line.length>=2)yield line;
}
function mapLines(buffers,box){
 const buckets={road:[],major:[],water:[],park:[]},counts={road:0,major:0,water:0,park:0};
 const limit={road:1100,major:450,water:500,park:250};
 for(let i=0;i<buffers.length;i++){
  const {x,y}=box.tiles[i];
  // Tiles include a buffer: clipping to their own footprint prevents doubled seam strokes.
  const rect=[Math.max(0,(x-box.minX)/box.width),Math.max(0,(y-box.minY)/box.height),
   Math.min(1,(x+1-box.minX)/box.width),Math.min(1,(y+1-box.minY)/box.height)];
  for(const [id,wire,layer] of new Pbf(buffers[i]).fields()){
   if(id!==3||wire!==2)continue;
   const info=layerInfo(layer);
   if(!info)continue;
   for(const feature of info.features){
    let geometry,tagData,type;
    for(const [tag,kind,val] of new Pbf(feature).fields()){
     if(tag===2&&kind===2)tagData=val;
     if(tag===3&&kind===0)type=val;
     if(tag===4&&kind===2)geometry=val;
    }
    if(!geometry||geometry.length>40000||(type!==2&&type!==3))continue;
    const cls=className(tagData,info.keys,info.values);
    const kind=kindFor(info.name,type,cls);
    if(!kind||counts[kind]>=limit[kind]||buckets[kind].length>=80)continue;
    for(const path of paths(geometry,info.extent,x,y)){
     for(const points of clipPath(path,box,rect)){
      if(counts[kind]+points.length>limit[kind]||buckets[kind].length>=80)break;
      buckets[kind].push({kind,points});counts[kind]+=points.length;
     }
    }
   }
  }
 }
 const lines=[];
 let total=0;
 for(const kind of ['water','park','major','road'])for(const line of buckets[kind]){
  if(total+line.points.length>MAX_POINTS||lines.length>=MAX_LINES)break;
  total+=line.points.length;lines.push(line);
 }
 return lines;
}

export async function handleInviteMap(request,env,{fetcher=fetch}={}){
 const target=new URL(request.url);
 if(target.pathname!==INVITE_MAP_ROUTE)return reply({error:'not_found'},404);
 if(request.method!=='GET')return reply({error:'method_not_allowed'},405,{Allow:'GET'});
 const origin=request.headers.get('Origin');
 if((origin&&origin!==target.origin)||request.headers.get('Sec-Fetch-Site')==='cross-site')return reply({error:'not_found'},404);
 const coords=readCoords(target);
 if(!coords)return reply({error:'invalid_location'},400);
 try{
  // One provider budget per Worker region, not keyed by location, user ID or IP.
  const quota=await env.LOOM_INVITE_MAP_RATE.limit({key:'invite-map'});
  if(!quota.success)return reply({error:'rate_limited'},429,{'Retry-After':'60'});
  const signal=AbortSignal.timeout(7100);
  const options={method:'GET',redirect:'error',signal};
  const userAgent='Loom/0.1 (https://github.com/CHAOTIC-RAY/Loom)';
  const header=await fetcher(TILE_ROOT,{...options,headers:{'User-Agent':userAgent,Accept:'application/json'}});
  const metadata=JSON.parse(decoder.decode(await tileBytes(header,true)));
  const match=Array.isArray(metadata?.tiles)&&typeof metadata.tiles[0]==='string'&&
   /^https:\/\/tiles\.openfreemap\.org\/planet\/(\d{8}_\d{6}_pt)\/\{z\}\/\{x\}\/\{y\}\.pbf$/u.exec(metadata.tiles[0]);
  if(!match||!Number.isInteger(metadata.maxzoom)||metadata.maxzoom<11)return reply({error:'unavailable'},503);
  const maxZoom=Math.min(14,metadata.maxzoom);
  let zoom=tileBounds(coords,maxZoom)?.tiles[0]?.z;
  if(!zoom)return reply({error:'unavailable'},503);
  for(let attempt=0;attempt<2;attempt++,zoom--){
   const bounds=tileBounds(coords,zoom);
   if(!bounds)break;
   const results=await Promise.allSettled(bounds.tiles.map(async ({z,wrapX,y})=>{
    // Share only public tile indices; no venue text, coordinates or caller headers.
    const response=await fetcher(TILE_ROOT+'/'+match[1]+'/'+z+'/'+wrapX+'/'+y+'.pbf',{
     ...options,headers:{'User-Agent':userAgent,Accept:'application/x-protobuf'},
    });
    return tileBytes(response);
   }));
   const failures=results.filter(result=>result.status==='rejected');
   if(!failures.length){
    const lines=mapLines(results.map(result=>result.value),bounds);
    if(attempt>0&&!lines.length)break;
    return reply({lines,attribution:ATTRIBUTION});
   }
   // Large city tiles can exceed the hard decode cap. Try one coarser zoom, using
   // the original wall-clock deadline. Do not retry host, decoding or service errors.
   if(!failures.every(result=>result.reason instanceof OversizeTile)||signal.aborted)break;
  }
  return reply({error:'unavailable'},503);
 }catch{return reply({error:'unavailable'},503);}
}
