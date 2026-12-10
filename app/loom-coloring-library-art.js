// Original offline vectors. Geometry and region order are the stable coloring-save format.
export const coloringCategories=[
 {id:'botanical',title:'Botanical',ink:'#b56782'},
 {id:'patterns',title:'Patterns',ink:'#8373ad'},
 {id:'places',title:'Quiet places',filter:'Places',ink:'#608179'},
 {id:'moments',title:'Little moments',filter:'Moments',ink:'#ac714d'},
 {id:'night',title:'After dark',ink:'#747ab0'}
];

const p=(x,y)=>[+x.toFixed(2),+y.toFixed(2)].join(' ');
const TAU=2*Math.PI;
const point=(x,y,r,a)=>[x+r*Math.cos(a),y+r*Math.sin(a)];
const angle=(i,n)=>-Math.PI/2+i*TAU/n;
const poly=(arr)=>'M'+arr.map(([x,y])=>p(x,y)).join('L')+'Z';
const ellipse=(x,y,rx,ry=rx)=>'M'+p(x-rx,y)+'a'+p(rx,ry)+' 0 1 0 '+p(rx*2,0)+'a'+p(rx,ry)+' 0 1 0 '+p(-rx*2,0)+'Z';
const tile=(x,y,w,h,r=1.8)=>'M'+p(x+r,y)+'H'+(x+w-r)+'Q'+p(x+w,y)+' '+p(x+w,y+r)+'V'+(y+h-r)+'Q'+p(x+w,y+h)+' '+p(x+w-r,y+h)+'H'+(x+r)+'Q'+p(x,y+h)+' '+p(x,y+h-r)+'V'+(y+r)+'Q'+p(x,y)+' '+p(x+r,y)+'Z';
const leaf=(x,y,a,r,w)=>{
 const u=(m,n)=>p(x+r*m*Math.cos(a)-w*n*Math.sin(a),y+r*m*Math.sin(a)+w*n*Math.cos(a));
 return 'M'+u(0,0)+'C'+u(.3,-1.3)+' '+u(.72,-1.16)+' '+u(1,0)+'C'+u(.72,1.16)+' '+u(.3,1.3)+' '+u(0,0)+'Z';
};
const star=(x,y,r,n=4)=>poly(Array.from({length:n*2},(_,i)=>point(x,y,i%2?r*.31:r,angle(i,n*2))));
const band=(x,y,r0,r1,a,b)=>{
 const big=b-a>Math.PI?1:0, q=(r,t)=>p(...point(x,y,r,t));
 return 'M'+q(r1,a)+'A'+r1+' '+r1+' 0 '+big+' 1 '+q(r1,b)+'L'+q(r0,b)+'A'+r0+' '+r0+' 0 '+big+' 0 '+q(r0,a)+'Z';
};
function drawing(id,title,category,hint,build){
 const regions=[],lines=[];
 const add=(label,d)=>{regions.push({label,d});return d};
 const line=d=>lines.push(d);
 build(add,line);
 return {id,title,category,hint,regions,lines,vector:true};
}
const petals=(add,line,label,x,y,r,n,turn=0)=>{
 for(let i=0;i<n;i++){
  const a=angle(i,n)+turn,[cx,cy]=point(x,y,r*.12,a);
  add(label+' petal '+(i+1),leaf(cx,cy,a,r*.91,r*(n>7?.20:.25)));
 }
 add(label+' center',ellipse(x,y,r*.25));
 for(let i=0;i<5;i++){
  const [u,v]=point(x,y,r*.37,angle(i,5));
  line('M'+p(x,y)+'L'+p(u,v));
 }
};
function seedArm(add,line,label,x,y,length,turn=-Math.PI/2,n=7){
 const target=point(x,y,length,turn);
 line('M'+p(x,y)+'Q'+p(...point(x,y,length*.55,turn-.09))+' '+p(...target));
 for(let i=0;i<n;i++){
  const [cx,cy]=point(x,y,(i+1)*length/(n+1),turn);
  const l=length*(.24-i*.014);
  add(label+' left leaf '+(i+1),leaf(cx,cy,turn-.89,l,l*.25));
  add(label+' right leaf '+(i+1),leaf(cx,cy,turn+.89,l*.25+l*.63,l*.22));
 }
 add(label+' tip',leaf(...point(x,y,length*.86,turn),turn,length*.18,length*.052));
}
function waves(add,anchors,count,bottom=302,top=180){
 for(let i=0;i<count;i++){
  const a=top+i*(bottom-top)/count,b=top+(i+1)*(bottom-top)/count;
  let d='M'+p(anchors[0],a);
  for(let j=0;j<anchors.length-1;j++){
   const x=anchors[j],z=anchors[j+1],g=(z-x)/3,twist=(i+j)%2?-8:8;
   d+='C'+p(x+g,a+twist)+' '+p(z-g,a-twist)+' '+p(z,a);
  }
  d+='L'+p(anchors.at(-1),b);
  for(let j=anchors.length-1;j>0;j--){
   const x=anchors[j],z=anchors[j-1],g=(x-z)/3,twist=(i+j)%2?-8:8;
   d+='C'+p(x-g,b-twist)+' '+p(z+g,b+twist)+' '+p(z,b);
  }
  add('Water ribbon '+(i+1),d+'Z');
 }
}
function flowerVase(add,line,x,y,name='Porcelain vase'){
 add(name+' body','M'+p(x-28,y)+'Q'+p(x-22,y+21)+' '+p(x-37,y+37)+'Q'+p(x-57,y+65)+' '+p(x-44,y+95)+'Q'+p(x,y+108)+' '+p(x+44,y+95)+'Q'+p(x+56,y+65)+' '+p(x+37,y+37)+'Q'+p(x+22,y+21)+' '+p(x+28,y)+'Z');
 add(name+' lip',tile(x-31,y-4,62,10,4));
 for(let i=0;i<4;i++){
  const c=x-27+i*18;
  add(name+' enamel '+(i+1),leaf(c,y+62,-Math.PI/2,27,8));
  add(name+' dot '+(i+1),ellipse(c,y+74,4));
 }
 add(name+' foot',tile(x-38,y+94,76,10,4));
 line('M'+p(x-42,y+84)+'Q'+p(x,y+90)+' '+p(x+42,y+84));
}
function mountain(add,line,label,x,base,high,w){
 add(label+' slope',poly([[x-w,base],[x-w*.56,base-(base-high)*.46],[x,high],[x+w*.44,base-(base-high)*.48],[x+w,base]]));
 add(label+' snow',poly([[x-w*.56,base-(base-high)*.46],[x,high],[x+w*.44,base-(base-high)*.48],[x+w*.19,base-(base-high)*.48],[x+w*.07,base-(base-high)*.58],[x-w*.13,base-(base-high)*.38],[x-w*.25,base-(base-high)*.56]]));
 line('M'+p(x-w*.29,base-6)+'L'+p(x-w*.13,base-31)+'M'+p(x+w*.25,base-17)+'l12 12');
}
function conifer(add,label,x,y,k){
 add(label+' trunk',tile(x-2*k,y-19*k,4*k,20*k));
 for(let i=0;i<3;i++){
  const u=y-(i*16+8)*k,w=(13-i*2)*k;
  add(label+' bough '+(i+1),'M'+p(x,u-26*k)+'L'+p(x+w,u)+'Q'+p(x,u+5*k)+' '+p(x-w,u)+'Z');
 }
}
function window(add,line,x,y,w,h,label){
 add(label+' frame',tile(x,y,w,h,3));
 for(let row=0;row<2;row++)for(let col=0;col<2;col++){
  add(label+' pane '+(row*2+col+1),tile(x+4+col*(w-4)/2,y+4+row*(h-4)/2,(w-11)/2,(h-11)/2));
 }
 line('M'+p(x-3,y+h+2)+'h'+(w+6));
}
function butterfly(add,line,name,x,y,k){
 for(const side of [-1,1]){
  const q=(a,b)=>p(x+a*side*k,y+b*k);
  for(const [sideName,path] of [
   ['upper','M'+q(0,1)+'C'+q(13,-48)+' '+q(68,-65)+' '+q(66,-30)+'C'+q(67,-8)+' '+q(35,2)+' '+q(0,1)+'Z'],
   ['lower','M'+q(0,4)+'C'+q(48,-5)+' '+q(57,23)+' '+q(42,39)+'C'+q(24,56)+' '+q(9,29)+' '+q(0,4)+'Z'],
   ['upper spot',ellipse(x+side*43*k,y-30*k,13*k,12*k)],['lower spot',ellipse(x+side*26*k,y+23*k,9*k,13*k)]
  ])add(name+' '+(side===-1?'left':'right')+' '+sideName,path);
  for(let i=0;i<3;i++)add(name+' speck '+side+' '+i,ellipse(x+side*(22+i*10)*k,y-(i*3+10)*k,2.4*k));
  line('M'+q(2,-17)+'Q'+q(4,-35)+' '+q(13,-42));
 }
 add(name+' body',ellipse(x,y,4.5*k,27*k));
}
function house(add,line,x,y,w,h,label){
 add(label+' gable',poly([[x-9,y],[x+w*.5,y-56],[x+w+9,y]]));
 add(label+' walls',tile(x,y,w,h,2));
 for(let i=0;i<6;i++){
  const t=(i+1)/8,yy=y-55+t*55, l=x+w*.5-(w*.5+7)*t,r=x+w*.5+(w*.5+7)*t;
  line('M'+p(l,yy)+'Q'+p(x+w*.5,yy+4)+' '+p(r,yy));
 }
 add(label+' door','M'+p(x+w*.4,y+h)+'V'+(y+h-47)+'A15 15 0 0 1 '+p(x+w*.4+30,y+h-47)+'V'+(y+h)+'Z');
 add(label+' door knob',ellipse(x+w*.4+23,y+h-26,3));
 window(add,line,x+9,y+17,31,34,label+' left window');
 window(add,line,x+w-40,y+17,31,34,label+' right window');
 add(label+' round attic window',ellipse(x+w*.5,y-14,9));
}
function citrus(add,line,name,x,y,r){
 add(name+' rind',ellipse(x,y,r));
 add(name+' pith',ellipse(x,y,r*.88));
 for(let i=0;i<8;i++)add(name+' wedge '+(i+1),band(x,y,r*.101,r*.77,angle(i,8)+.055,angle(i+1,8)-.055));
 add(name+' core',ellipse(x,y,r*.1));
 line('M'+p(x-r*.66,y+r*.61)+'Q'+p(x,y+r*1.13)+' '+p(x+r*.66,y+r*.61));
}

export const vectorColoringPages=[
 drawing('pressed-fern','Pressed Fern','botanical','Delicate leaflets and paper details',(a,l)=>{
  a('Archival panel',tile(27,22,266,276,14));a('Specimen backing',tile(43,37,234,217,7));
  seedArm(a,l,'Tall fern',160,244,192,-1.73,9);seedArm(a,l,'Right frond',169,242,142,-1.09,7);seedArm(a,l,'Left frond',152,240,119,-2.29,6);
  a('Paper specimen label',tile(103,256,114,23,4));
  for(let i=0;i<3;i++)l('M120 '+(263+i*4)+'h'+(73-i*5));
 }),
 drawing('poppy-vase','Poppies in Porcelain','botanical','Four poppies, leaves, and a patterned vase',(a,l)=>{
  for(const [i,x,y,r] of [[0,94,78,39],[1,193,57,33],[2,221,121,37],[3,137,137,29]]){
   l('M160 205Q'+p(x-8,155)+' '+p(x,y));petals(a,l,'Poppy '+(i+1),x,y,r,5,.18*i);
  }
  for(const [i,x,y,t] of [[0,139,184,-2.7],[1,175,188,-.44],[2,132,155,-2.6],[3,208,154,.18]])a('Poppy leaf '+(i+1),leaf(x,y,t,48,11));
  flowerVase(a,l,160,190);l('M42 293Q160 303 278 293');
 }),
 drawing('orchid-branch','Orchid Branch','botanical','A hanging orchid and its unopened buds',(a,l)=>{
  l('M82 288Q88 121 250 51M86 263Q131 186 207 166M97 193Q74 134 58 111');
  for(const [i,x,y,r] of [[0,120,142,44],[1,185,93,37],[2,239,57,30],[3,204,170,40],[4,68,111,26]]){
   petals(a,l,'Orchid '+(i+1),x,y,r,5,.22*i);a('Orchid throat '+(i+1),leaf(x-1,y+2,1.62,r*.35,r*.15));
  }
  for(const [i,x,y,r] of [[0,160,175,13],[1,229,149,10],[2,260,38,10],[3,59,87,8]])a('Orchid bud '+(i+1),ellipse(x,y,r*.77,r));
  a('Base leaf',leaf(88,267,-.26,101,17));a('Wide leaf',leaf(88,269,-2.83,66,15));
 }),
 drawing('citrus-branch','Citrus Branch','botanical','Lemon slices surrounded by glossy leaves',(a,l)=>{
  l('M34 268Q132 162 277 59M88 207Q104 125 76 88M176 135Q230 123 276 159');
  for(const [i,x,y,t,r] of [[0,62,239,2.4,42],[1,87,214,4.4,67],[2,110,186,.4,62],[3,140,160,3.8,56],[4,167,144,2.85,57],[5,211,105,5.4,69],[6,226,95,3.9,60],[7,244,74,5.2,54],[8,184,140,.42,61],[9,76,87,4.1,48]])a('Citrus leaf '+(i+1),leaf(x,y,t,r,11));
  citrus(a,l,'Large citrus',106,93,41);citrus(a,l,'Small citrus',226,213,49);
  for(let i=0;i<6;i++)a('Blossom '+(i+1),leaf(158,217,angle(i,6),24,6));
  a('Blossom center',ellipse(158,217,6));
 }),
 drawing('butterfly-meadow','Butterfly Meadow','botanical','Two butterflies over a wildflower field',(a,l)=>{
  butterfly(a,l,'Meadow butterfly',101,88,.96);butterfly(a,l,'Hill butterfly',233,123,.73);
  for(const [i,x,y,r] of [[0,68,234,31],[1,137,203,32],[2,207,244,31],[3,267,218,23]]){
   l('M'+p(x,301)+'Q'+p(x-15,270)+' '+p(x,y));petals(a,l,'Wildflower '+(i+1),x,y,r,6,.1*i);
   a('Wildflower leaf '+(i+1),leaf(x,285,-.52,26,7));
  }
 }),
 drawing('stained-glass','Stained Glass','patterns','A rose window made of independent glass panes',(a,l)=>{
  a('Outer lead frame',ellipse(160,160,145));
  let i=0;for(const [r0,r1,n,off] of [[108,137,16,0],[75,108,16,.07],[40,75,12,.14],[13,40,8,0]]){
   for(let k=0;k<n;k++)a('Glass pane '+(++i),band(160,160,r0,r1,angle(k,n)+off,angle(k+1,n)+off));
  }
  a('Center glass',ellipse(160,160,13));l('M13 160H16M304 160H307');
 }),
 drawing('woven-rosette','Woven Rosette','patterns','Braided ribbons radiating from a small center',(a,l)=>{
  for(let k=0;k<12;k++){
   const angle0=angle(k,12),[x,y]=point(160,160,22,angle0);
   a('Outer ribbon '+(k+1),leaf(x,y,angle0,125,19));
   const [u,v]=point(160,160,38,angle0+.18);
   a('Inner ribbon '+(k+1),leaf(u,v,angle0+.10,76,9));
   const [m,n]=point(160,160,109,angle0+.22);
   a('Woven bead '+(k+1),ellipse(m,n,5));
  }
  a('Center ring',ellipse(160,160,27));a('Center jewel',star(160,160,20,8));
  for(let i=0;i<16;i++){
   const [x,y]=point(160,160,148,angle(i,16));l('M'+p(x,y)+'h.5');
  }
 }),
 drawing('patchwork-corners','Patchwork Corners','patterns','Hand-stitched squares with triangles and stars',(a,l)=>{
  a('Quilt edging',tile(20,20,280,280,12));
  for(let i=0;i<36;i++){
   const col=i%6,row=Math.floor(i/6),x=30+col*43.333,y=30+row*43.333,s=43.333;
   if((row+col)%3===0){
    a('Quilt triangle '+(i+1)+' A',poly([[x,y],[x+s,y],[x,y+s]]));
    a('Quilt triangle '+(i+1)+' B',poly([[x+s,y],[x+s,y+s],[x,y+s]]));
   }else{
    a('Quilt square '+(i+1),tile(x,y,s,s,1.2));
    a('Quilt inset '+(i+1),i%2?star(x+s/2,y+s/2,16):poly([[x+s/2,y+7],[x+s-7,y+s/2],[x+s/2,y+s-7],[x+7,y+s/2]]));
   }
  }
  l('M24 32Q24 24 32 24H288Q296 24 296 32V288Q296 296 288 296H32Q24 296 24 288Z');
 }),
 drawing('deco-fans','Deco Fans','patterns','Nine scalloped fan tiles in graceful arcs',(a,l)=>{
  for(let j=0;j<3;j++)for(let i=0;i<3;i++){
   const x=68+i*92,y=97+j*92,jj=j*3+i+1;
   for(let k=0;k<5;k++){
    const aa=Math.PI+k*Math.PI/5,bb=Math.PI+(k+1)*Math.PI/5;
    a('Fan '+jj+' span '+(k+1),band(x,y,10,40,aa,bb));
    a('Fan '+jj+' rim '+(k+1),band(x,y,40,46,aa,bb));
   }
   a('Fan '+jj+' bead',ellipse(x,y,7));
  }
  l('M20 107H300M20 199H300M20 291H300');
 }),
 drawing('lighthouse-cove','Lighthouse Cove','places','A beacon with striped stonework over quiet water',(a,l)=>{
  a('Bay sky',tile(15,21,290,166,9));a('Evening sun',ellipse(227,74,31));
  for(let i=0;i<4;i++)a('Sky wisp '+(i+1),tile(222-i*16,102+i*12,53+i*12,7,3));
  waves(a,[15,77,145,218,305],9,295,171);
  a('Rock ledge',poly([[21,239],[46,203],[109,185],[151,207],[183,239],[162,262],[42,266]]));
  for(const [i,x,y,r] of [[0,60,216,12],[1,83,239,11],[2,121,211,15],[3,146,234,13]])a('Shore stone '+(i+1),ellipse(x,y,r,r*.55));
  for(let i=0;i<5;i++){
   const y=190-i*24,w=33-i*3;
   a('Lighthouse stripe '+(i+1),poly([[107-w,y],[107-w+3,y-24],[107+w-3,y-24],[107+w,y]]));
  }
  a('Lookout balcony',tile(74,67,66,8,2));window(a,l,88,42,38,25,'Beacon lantern');
  a('Beacon roof',poly([[80,42],[107,22],[134,42]]));a('Door',tile(98,166,18,24,5));
 }),
 drawing('lantern-cottage','Lantern Cottage','places','A warm house framed by a flower-lined path',(a,l)=>{
  a('Window into the field',tile(15,18,290,271,14));a('Garden ground','M16 179Q138 143 304 179V286H16Z');
  a('Curved footpath','M132 286Q141 243 154 211H178Q195 244 230 286Z');
  house(a,l,91,130,132,82,'Cottage');
  for(const [i,x,y,r] of [[0,55,245,19],[1,84,268,20],[2,266,242,21],[3,245,272,18]]){
   petals(a,l,'Path bloom '+(i+1),x,y,r,5);
  }
  for(const [i,x] of [47,263].entries()){
   a('Hanging lantern '+(i+1),tile(x-8,119,16,29,4));a('Lantern inset '+(i+1),tile(x-4,124,8,16));l('M'+p(x,119)+'v-13m-5 2h10M'+p(x,148)+'v45');
  }
 }),
 drawing('alpine-lake','Alpine Lake','places','Snow caps, dark pines, and mirrored ripples',(a,l)=>{
  a('Morning sky',tile(15,23,290,134,8));a('Sun over the pass',ellipse(218,65,23));
  mountain(a,l,'Left mountain',99,162,61,84);
  mountain(a,l,'High mountain',186,162,35,100);
  mountain(a,l,'Far ridge',253,163,91,52);
  waves(a,[15,76,152,221,305],12,295,156);
  for(const [i,x,y,k] of [[0,45,243,1.2],[1,68,259,.91],[2,89,249,.64],[3,258,247,.82],[4,281,258,1.25]])conifer(a,'Pine '+(i+1),x,y,k);
  a('Near bank','M15 259Q65 232 126 276Q160 304 305 277V298H15Z');
 }),
 drawing('dunes-at-dusk','Dunes at Dusk','places','Rolling dunes, a wide sky, and tiny desert plants',(a,l)=>{
  a('Sky frame',tile(15,20,290,275,9));
  for(let i=0;i<6;i++)a('Sun halo '+(i+1),band(218,111,32,64,angle(i,6),angle(i+1,6)));
  a('Desert sun',ellipse(218,111,32));
  for(let i=0;i<8;i++){
   const y=119+i*19;
   a('Layered dune '+(i+1),'M15 '+(y+18)+'Q'+p(72,y-42)+' '+p(156,y+9)+'Q'+p(221,y+42)+' '+p(305,y-8)+'V'+(y+29)+'Q'+p(219,y+61)+' '+p(156,y+29)+'Q'+p(76,y-23)+' '+p(15,y+44)+'Z');
  }
  for(const [i,x,y] of [[0,61,281],[1,91,275],[2,265,284]])for(let j=0;j<5;j++)a('Desert sprig '+(i+1)+' leaf '+(j+1),leaf(x,y,-2.6+j*.5,17+(j%2)*7,4));
  for(let i=0;i<5;i++)l('M'+p(30+i*17,53+i%2*7)+'h7');
 }),
 drawing('koi-pond','Koi Pond','moments','Two koi drifting between lotus pads',(a,l)=>{
  a('Water surface',ellipse(160,160,144));
  for(let i=0;i<9;i++){
   const r=31+i*10,x=i%2?195:128,y=i%2?135:179;
   l('M'+p(...point(x,y,r,2.7))+'A'+r+' '+r+' 0 0 1 '+p(...point(x,y,r,4.6)));
  }
  for(const [num,x,y,dir] of [[1,130,105,1],[2,192,211,-1]]){
   const q=(u,v)=>p(x+u*dir,y+v*dir);
   a('Koi '+num+' tail',poly([[x-dir*41,y],[x-dir*77,y-dir*25],[x-dir*69,y],[x-dir*77,y+dir*27]]));
   a('Koi '+num+' body','M'+q(-45,0)+'C'+q(-17,-37)+' '+q(58,-33)+' '+q(61,0)+'C'+q(57,35)+' '+q(-17,26)+' '+q(-45,0)+'Z');
   a('Koi '+num+' top fin',leaf(x,y-dir*19,-1.3*dir,26,7));a('Koi '+num+' lower fin',leaf(x,y+dir*20,1.5*dir,22,7));
   for(let i=0;i<4;i++)a('Koi '+num+' marking '+(i+1),ellipse(x+(-23+i*15)*dir,y+i%2*6*dir,5+i,7));
   a('Koi '+num+' eye',ellipse(x+44*dir,y+dir*3,4));
  }
  for(const [i,x,y,r] of [[0,72,182,31],[1,252,96,28],[2,259,232,25]])petals(a,l,'Lotus '+(i+1),x,y,r,6,.3);
 }),
 drawing('tea-and-citrus','Tea & Citrus','moments','A patterned cup, a saucer, and a slice of orange',(a,l)=>{
  a('Tray rim',tile(21,28,278,265,29));a('Tray lining',tile(32,39,256,242,20));
  for(let i=0;i<8;i++)a('Linen band '+(i+1),tile(45,54+i*27,229,9,4));
  a('Saucer edge',ellipse(128,158,84,78));a('Saucer inset',ellipse(128,158,72,65));
  a('Cup handle','M185 114C241 99 241 169 183 166Z');a('Handle opening','M190 126C222 112 224 149 189 154Z');
  a('Teacup body','M64 100Q70 192 127 212Q186 185 191 100Z');
  a('Cup lip',ellipse(127,100,64,18));a('Tea',ellipse(127,102,56,12));
  for(let i=0;i<6;i++)a('Cup ornament '+(i+1),leaf(86+i*16,159+Math.abs(i-2)*2,-1.3,24,5));
  citrus(a,l,'Orange',225,221,43);
 }),
 drawing('rainy-window','Rainy Window','moments','Sidewalk rain and a little plant on the sill',(a,l)=>{
  a('Window wall',tile(21,22,278,276,13));window(a,l,43,36,234,204,'Picture window');
  for(let i=0;i<22;i++){
   const x=55+(i*53)%209,y=48+(i*31)%177;
   a('Rain drop '+(i+1),leaf(x,y+.7,1.84,12+i%4,3.1));
  }
  a('Window sill',tile(25,239,273,14,6));
  a('Plant pot',poly([[181,230],[264,230],[249,288],[198,288]]));a('Plant pot lip',tile(175,225,94,11,3));
  seedArm(a,l,'Window plant',223,225,102,-1.47,6);
  for(let i=0;i<4;i++)a('Pot stripe '+(i+1),tile(198+i*3,246+i*8,52-i*5,4,1.1));
 }),
 drawing('seashell-tray','Seashell Tray','moments','Five scallop shells among tide lines and sea glass',(a,l)=>{
  a('Found objects tray',tile(21,24,278,272,27));waves(a,[28,74,133,222,292],12,285,41);
  for(const [i,x,y,r] of [[0,80,101,37],[1,215,81,34],[2,161,161,49],[3,93,238,42],[4,238,222,33]]){
   for(let j=0;j<7;j++)a('Shell '+(i+1)+' ridge '+(j+1),band(x,y,r*.16,r*(j%2?.91:1),Math.PI+j*.53,Math.PI+(j+1)*.53));
   a('Shell '+(i+1)+' hinge',ellipse(x,y,r*.29,r*.19));
  }
  for(let i=0;i<9;i++){
   const x=40+(i*27)%235,y=50+(i*43)%224;
   a('Piece of sea glass '+(i+1),star(x,y,4+i%4,5));
  }
 }),
 drawing('moth-and-moon','Moth & Moon','night','Patterned wings against a field of little stars',(a,l)=>{
  a('Night arch','M27 293V139a133 113 0 0 1 266 0v154Z');
  a('Crescent','M174 47a43 43 0 1 0 40 67a42 42 0 0 1-40-67Z');
  for(let i=0;i<15;i++){
   const x=49+(i*43)%222,y=46+(i*29)%240;
   a('Starlight '+(i+1),star(x,y,3+i%5));
  }
  butterfly(a,l,'Night moth',160,185,1.68);
  for(const [i,x,y,t] of [[0,89,278,-2.7],[1,232,272,-.4],[2,69,263,-1.9],[3,253,252,-.9]])a('Evening leaf '+(i+1),leaf(x,y,t,29,6));
 }),
 drawing('midnight-planet','Midnight Planet','night','Planet stripes, ribbons of light, and orbiting stars',(a,l)=>{
  a('Starfield',tile(16,17,288,286,13));
  a('Planet disc',ellipse(159,153,80));
  for(let i=0;i<6;i++)a('Planet latitude '+(i+1),band(159,153,13+i*10,23+i*10,-2.75+i*.1,2.7-i*.12));
  for(let i=0;i<5;i++){
   const y=140+i*10;
   a('Orbit ribbon '+(i+1),'M15 '+y+'Q142 '+(y+90)+' 305 '+(y-20)+'L305 '+(y-12)+'Q140 '+(y+99)+' 15 '+(y+8)+'Z');
  }
  for(let i=0;i<25;i++){
   const x=29+(i*101)%263,y=30+(i*59)%258;
   if(Math.hypot(x-159,y-153)>91)a('Orbit spark '+(i+1),star(x,y,3+i%5));
  }
  a('Planet jewel',ellipse(159,153,12));
 }),
 drawing('constellation-compass','Constellation Compass','night','Star-chart rings, jewel points, and map markings',(a,l)=>{
  a('Night map border',tile(18,18,284,284,12));a('Clock compass frame',ellipse(160,160,134));
  for(let i=0;i<16;i++)a('Outer sky sector '+(i+1),band(160,160,106,127,angle(i,16),angle(i+1,16)));
  for(let i=0;i<12;i++)a('Inner sky sector '+(i+1),band(160,160,73,100,angle(i,12),angle(i+1,12)));
  for(let i=0;i<8;i++){
   const aa=angle(i,8),[x,y]=point(160,160,41,aa),[a1,b1]=point(160,160,70,aa);
   a('Compass star '+(i+1),star(a1,b1,8));a('Compass leaf '+(i+1),leaf(x,y,aa+Math.PI,29,7));
  }
  a('Frosted center',ellipse(160,160,25));a('Compass center jewel',star(160,160,18,8));
  l('M160 22v10M160 288v10M22 160h10M288 160h10');
 })
];
