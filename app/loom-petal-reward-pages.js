// Stable artwork and region order for unlockable pages and their local coloring saves.
const circle=(x,y,r)=>`M${x-r} ${y}a${r} ${r} 0 1 0 ${2*r} 0a${r} ${r} 0 1 0 ${-2*r} 0Z`;
const leaf=(x,y,r,angle)=>{
 const p=(a,b)=>[+(x+a*Math.cos(angle)-b*Math.sin(angle)).toFixed(2),+(y+a*Math.sin(angle)+b*Math.cos(angle)).toFixed(2)].join(' ');
 return `M${p(0,0)}Q${p(r*.5,-r*.32)} ${p(r,0)}Q${p(r*.5,r*.32)} ${p(0,0)}Z`;
};
const points=(x,y,r,n=8)=>Array.from({length:n},(_,i)=>{
 const a=i*2*Math.PI/n, s=i%2?r*.32:r;
 return [+(x+s*Math.sin(a)).toFixed(1),+(y+s*Math.cos(a)).toFixed(1)].join(' ');
});
const star=(x,y,r)=>'M'+points(x,y,r).join('L')+'Z';
const ellipse=(x,y,rx,ry)=>`M${x-rx} ${y}a${rx} ${ry} 0 1 0 ${2*rx} 0a${rx} ${ry} 0 1 0 ${-2*rx} 0Z`;
const ring=(x,y,r,n,len,label)=>Array.from({length:n},(_,i)=>{
 const a=i*2*Math.PI/n;
 return [label+' petal '+(i+1),leaf(x+r*Math.cos(a),y+r*Math.sin(a),len,a)];
});
const moss=(x,y,i)=>[[`Sprout ${i}, left leaf`,leaf(x,y,23,-2.55)],[`Sprout ${i}, right leaf`,leaf(x,y,21,-.65)]];
const make=(id,title,unlock,hint,shapes,lines)=>({id,title,unlock,hint,category:'petal-rewards',vector:true,regions:shapes.map(([label,d])=>({label,d})),lines});
export const petalColoringCategory={id:'petal-rewards',title:'Petal rewards',filter:'Rewards',ink:'#965984'};
export const petalRewardPages=Object.freeze([
 make('reward-moonlit-bloom','Moonlit Bloom','moonlit-bloom','A little flower under a crescent moon.',[
  ['Moon','M209 37C181 37 161 59 161 86c0 28 23 48 50 48 16 0 29-8 36-18-23 3-47-13-52-36-4-18 2-33 14-43Z'],
  ...[[105,52,13],[71,87,8],[233,62,10],[258,93,6],[265,164,11],[61,186,10],[126,109,6]].map(([x,y,r],i)=>['Star '+(i+1),star(x,y,r)]),
  ...ring(150,198,16,7,45,'Moon flower'),['Flower center',circle(150,198,15)],
  ['Left leaf',leaf(148,263,62,-2.53)], ['Right leaf',leaf(149,275,56,-.64)],
  ...moss(70,280,1), ...moss(242,274,2),
 ],['M150 212Q142 251 153 291','M37 285Q106 300 162 287T284 287']),
 make('reward-garden-gate','The Garden Gate','secret-garden','An arched door wrapped in roses.',[
  ['Left arch','M75 252V151a85 85 0 0 1 85-85v15a70 70 0 0 0-70 70v101Z'],
  ['Right arch','M245 252V151a85 85 0 0 0-85-85v15a70 70 0 0 1 70 70v101Z'],
  ['Left door','M98 247v-96a62 62 0 0 1 59-62v158Z'], ['Right door','M222 247v-96a62 62 0 0 0-59-62v158Z'],
  ...[[55,142],[263,154],[63,215],[258,222]].flatMap(([x,y],i)=>[...ring(x,y,7,5,18,'Rose '+(i+1)),['Rose '+(i+1)+' center',circle(x,y,6)]]),
  ...moss(45,264,1),...moss(274,266,2),['Path','M136 257H183l43 48H94Z'],
  ['Left handle',circle(145,199,4)],['Right handle',circle(175,199,4)],
 ],['M28 261Q75 255 113 265M206 266Q247 255 293 264','M109 227v-72a48 48 0 0 1 36-47m66 119v-72a48 48 0 0 0-36-47']),
 make('reward-hidden-fountain','The Hidden Fountain','secret-garden','A quiet fountain surrounded by lilies.',[
  ['Fountain pedestal','M150 181h20v54l20 18v10h-60v-10l20-18Z'],
  ['Fountain basin','M98 172h124c-5 19-24 26-62 26s-57-7-62-26Z'],
  ['Fountain rim','M98 165h124q7 0 7 4t-7 4H98q-7 0-7-4t7-4Z'],
  ...[[160,84,9],[130,103,7],[101,127,6],[188,104,7],[222,125,6]].map(([x,y,r],i)=>['Water droplet '+(i+1),`M${x} ${y-r*1.4}Q${x+r*1.5} ${y+r*.75} ${x} ${y+r}Q${x-r*1.5} ${y+r*.75} ${x} ${y-r*1.4}Z`]),
  ...[[65,225],[254,211],[65,273],[247,264]].flatMap(([x,y],i)=>[
   ['Lily pad '+(i+1),ellipse(x,y+17,25,8)],...ring(x,y,6,5,16,'Lily '+(i+1)),['Lily '+(i+1)+' center',circle(x,y,5)]
  ]),
 ],['M41 286Q160 313 282 282M41 193Q65 180 86 185m153 1q27-6 47 8M159 130q-27-25-38 16m41-16q27-25 38 16']),
]);
export function petalRewardPreview(id){
 const page=petalRewardPages.find(page=>page.unlock===id);
 if(!page)return '';
 const illustration=page.regions.map(({d})=>'<path d="'+d+'"/>').join('');
 const details=page.lines.map(d=>'<path fill="none" d="'+d+'"/>').join('');
 return 'data:image/svg+xml,'+encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 320"><rect x="5" y="5" width="310" height="310" rx="28" fill="#fff7f5"/><g stroke="#995c79" stroke-linecap="round" stroke-linejoin="round" stroke-width="2.5" fill="#f8e2ea">'+illustration+details+'</g></svg>');
}
