// Six locally drawn felt toys for the guide shelves. The fills and fibres are
// small SVG patterns, so the art stays sharp and follows the tile's theme.
const toy=(shape,tone='cream')=>'<path class="plush-nap" d="'+shape+'"/><path class="plush-edge" d="'+shape+'" fill="url(#@-'+tone+')"/><path d="'+shape+'" fill="url(#@-fibre)"/>';
const round=(x,y,rx,ry,tone='cream')=>'<ellipse class="plush-edge" cx="'+x+'" cy="'+y+'" rx="'+rx+'" ry="'+ry+'" fill="url(#@-'+tone+')"/>';
const glint=(x,y,r)=>'<path class="plush-glint" d="M'+x+' '+(y-r)+'q0 '+r+' '+r+' '+r+'q-'+r+' 0 -'+r+' '+r+'q0 -'+r+' -'+r+' -'+r+'q'+r+' 0 '+r+' -'+r+'Z"/>';
const ground=(x,y,rx)=>'<ellipse cx="'+x+'" cy="'+y+'" rx="'+rx+'" ry="9" fill="url(#@-ground)"/>';
const scenes=Object.freeze({
 cramps:ground(80,85,51)+
  '<path class="plush-thread" d="M37 25c-10 5-15 12-17 19m105-18c11 4 17 10 20 20"/>'+
  '<g transform="rotate(-8 81 51)">'+
  toy('M41 38q0-14 15-15h49q15 0 16 15v26q0 15-15 16H56q-15 0-15-14Z','soft')+
  '<path class="plush-piping" d="M47 39q0-10 10-10h47q11 0 11 10v25q0 10-10 10H57q-10 0-10-10Z"/>'+
  toy('M86 35 67 53h13l-5 17 19-21H81Z','petal')+
  '<path class="plush-shine" d="m84 39-10 10m-17-11 5-3m40 26 5-2"/></g>'+
  glint(32,53,4)+glint(128,59,5)+glint(113,19,3),
 products:ground(80,86,51)+
  '<g transform="rotate(-21 67 52)">'+
  toy('M56 23q11-7 21 1l4 18 12 5v12l-13 5-3 14q-11 10-22 0l-3-15-12-5V47l13-5Z','soft')+
  toy('M59 28q8-5 15 0l3 20-3 26q-8 6-15 0l-3-26Z','cream')+
  '<path class="plush-piping" d="M61 34q6-5 11 0m-13 9h15m-15 7h15m-14 8h13m-12 7h11"/></g>'+
  '<g transform="rotate(19 105 49)">'+
  toy('M99 28q0-8 6-8 7 0 7 8v39q-6 7-13 0Z','petal')+
  '<path class="plush-thread" d="M105 69c12 6 16 8 13 13"/><path class="plush-shine" d="M102 32v20"/></g>'+
  glint(33,31,4)+glint(130,54,5),
 capsule:ground(80,84,54)+
  '<g transform="rotate(-24 81 48)">'+
  toy('M54 30h51q19 0 19 19t-19 19H54q-19 0-19-19t19-19Z','soft')+
  toy('M54 30h25v38H54q-19 0-19-19t19-19Z','petal')+
  '<path class="plush-loop" d="M79 32v34"/><path class="plush-loop-shine" d="M79 34v30"/>'+
  '<path class="plush-piping" d="M50 37q-9 3-9 12t9 12h54q13 0 13-12t-13-12Z"/><path class="plush-shine" d="M48 42l4-2m45 0h8"/></g>'+
  glint(40,20,4)+glint(133,58,5),
 cycle:ground(80,84,50)+
  '<path class="plush-thread" d="M44 80C20 68 19 36 41 22m78-1c23 13 25 45 4 59"/><path class="plush-arrow" d="m35 21 11-2-3 11m87 46-11 7 1-11"/>'+
  '<g transform="rotate(-9 80 48)">'+
  toy('M47 30c0-10 6-15 16-15l34 1c11 0 17 4 18 14l-1 35c0 11-7 17-17 17l-35-1c-10 0-17-5-17-16Z')+
  toy('M46 37v-7c0-10 7-15 17-15l34 1c11 0 17 4 18 14v8c-18-3-47-4-69-1Z','petal')+
  '<path class="plush-piping" d="M51 41v21q0 13 13 14h31q13 0 14-13V42"/><path class="plush-loop" d="M63 15v7m34-6v7"/><path class="plush-loop-shine" d="M62 15v5m34-4v5"/>'+
  round(63,51,3.7,3.1,'soft')+round(79,51,3.7,3.1,'soft')+round(95,51,3.7,3.1,'soft')+
  round(63,64,3.7,3.1,'soft')+round(79,64,6.1,5.2,'petal')+round(95,64,3.7,3.1,'soft')+
  '</g>'+glint(124,14,5)+glint(23,62,3),
 comfort:ground(82,85,50)+
  '<path class="plush-thread" d="M41 45c-9-6 5-11-1-18m80 18c-6-9 5-13 0-21"/>'+
  '<g transform="rotate(10 80 48)">'+
  toy('M69 22q0-6 7-7h10q8 1 8 7l-2 18c14 7 19 16 19 27-1 15-12 21-31 21S49 82 48 69c-1-12 5-24 17-30Z','petal')+
  toy('M48 62q8-19 22-18c7 1 14 3 21-1 12 3 19 13 20 24 0 14-12 21-31 21-20 0-30-4-32-17Z','soft')+
  toy('M66 24q0-8 8-9l14-1q9 0 10 8-1 7-10 7H74q-7 0-8-5Z')+
  '<path class="plush-piping" d="M54 64c2-8 8-14 16-15m33 10c4 7 2 15-5 19-11 7-29 6-40-1"/><path class="plush-ink" d="M74 20v4m7-5v5m7-5v5"/>'+
  '<path class="plush-knit" d="M65 60l3 3 3-3m8 0 3 3 3-3m8 0 3 3 3-3m-31 8 3 3 3-3m8 0 3 3 3-3m8 0 3 3 3-3"/>'+
  '</g>'+glint(35,53,4)+glint(119,61,5)+glint(111,17,3),
 pill:ground(79,85,56)+
  '<g transform="rotate(-12 78 49)">'+
  toy('M43 30q0-13 14-14l48 1q14 0 14 14v37q-1 14-16 15H56q-15-1-15-16Z','soft')+
  toy('M43 27q0-12 13-13h47q14 0 15 12v34q-1 15-15 16H55q-14 0-14-15Z')+
  '<path class="plush-piping" d="M50 27q0-7 8-7h42q10 0 11 10v27q0 11-11 12H57q-9 0-9-10Z"/>'+
  round(60,34,8.4,7.5,'petal')+round(79,34,8.4,7.5,'petal')+round(99,34,8.4,7.5,'petal')+
  round(60,55,8.4,7.5,'soft')+round(79,55,8.4,7.5,'soft')+round(99,55,8.4,7.5,'soft')+
  '<path class="plush-shine" d="M57 32l2-1m18 1 2-1m17 1 2-1m-40 22 2-1m18 1 2-1m17 1 2-1"/></g>'+
  '<g transform="rotate(-34 121 73)">'+toy('M106 67h23q8 0 8 7t-8 7h-22q-8 0-8-7t7-7Z','petal')+
  '<path class="plush-ink" d="M117 68v12"/><path class="plush-shine" d="M104 73q2-3 7-2"/></g>'+glint(131,22,5)+glint(29,56,4),
 journal:ground(80,84,56)+
  toy('M30 30q2-6 8-7c17-3 33-2 42 5 11-7 29-9 42-5q8 1 8 8v43q0 7-6 9c-17-4-32-1-44 4-13-6-28-8-43-4q-8-2-8-9Z','petal')+
  toy('M34 33q0-8 8-9c15-2 28 0 38 7 11-6 24-10 39-7q8 1 8 9v35q-1 7-7 7c-17-1-31 2-40 7-13-6-26-8-40-6q-7-1-7-8Z')+
  '<path class="plush-piping" d="M79 36c-10-5-25-7-36-5m39 5c10-5 24-7 35-5M41 68c13-1 25 0 34 5m11 0c9-4 22-5 33-6"/><path class="plush-ink" d="M80 32v48M46 43q12-1 23 4m-23 5q11-1 20 3m24-7q9-5 21-5m-21 13q10-4 21-5"/>'+
  toy('M99 27c7-2 8-2 13-2v24l-6-3-7 6Z','petal')+
  '<g transform="rotate(-36 126 72)">'+toy('M107 68h28q6 0 6 5t-6 5h-28l-8-5Z','soft')+'<path class="plush-ink" d="M130 69v8m-28-3 3-3"/></g>'+
  glint(27,18,4)+glint(137,44,5),
 intimacy:ground(81,83,54)+
  '<g transform="rotate(12 108 47)">'+toy('M108 31c7-10 20-12 26-5 11 15-9 31-25 43-13-10-34-24-30-39 3-11 19-12 29 1Z','soft')+
   '<path class="plush-piping" d="M118 29c13-5 19 6 13 15-5 7-11 12-18 17"/></g>'+
  '<g transform="rotate(-10 66 52)">'+toy('M67 35c8-12 24-16 32-6 12 17-8 37-30 55-22-13-43-32-38-48 5-15 26-15 36-1Z','petal')+
   '<path class="plush-piping" d="M64 40c-9-12-24-10-27 0-3 12 10 26 23 34m9 3c15-11 22-19 26-28"/><path class="plush-shine" d="M81 31q6-4 12 0"/></g>'+
  toy('M113 74c9-10 19-12 28-8-3 10-13 16-28 8Z')+'<path class="plush-ink" d="M112 77q9-3 19-8"/>'+
  glint(30,68,4)+glint(121,13,5)+glint(144,52,3),
 hormones:ground(79,85,54)+
  '<path class="plush-thread" d="M23 66c25 6 41-37 62-19 15 11 30 10 51-18"/>'+
  '<g transform="rotate(14 42 59)">'+toy('M39 39q2-3 4 0c8 9 14 17 14 24 0 9-6 14-14 14s-15-4-15-13c0-8 5-15 11-25Z','soft')+
  '<path class="plush-piping" d="M34 62c-1 6 3 10 8 10"/><path class="plush-shine" d="M38 53l2-4"/></g>'+
  '<g transform="rotate(-8 79 49)">'+toy('M76 17q3-5 6 0c11 13 21 25 21 38s-10 22-23 22c-12 0-21-8-21-21 0-12 8-24 17-39Z','petal')+
  '<path class="plush-piping" d="M65 52c-2 11 3 18 14 19 7 1 13-2 17-8"/><path class="plush-shine" d="M70 41q1-5 5-9"/></g>'+
  '<g transform="rotate(12 118 41)">'+toy('M116 24q2-3 4 0c8 8 13 15 13 23s-6 13-14 13-14-5-14-13 5-15 11-23Z')+
  '<path class="plush-shine" d="M112 44l2-5"/></g>'+glint(40,26,5)+glint(115,72,4)+glint(137,56,3),
});
const topics={
 'Cycle basics':'cycle','Period comfort':'comfort','Your pill':'pill','Your journal':'journal',
 'Sex & fertility':'intimacy','Hormones':'hormones','Research':'cycle','Book summaries':'journal'
};
let sequence=0;
const defs='<defs>'+
 ['cream','petal','soft'].map(tone=>'<radialGradient id="@-'+tone+'" cx=".33" cy=".27" r=".83"><stop class="fluff-'+tone+'-hi"/><stop class="fluff-'+tone+'-mid" offset=".56"/><stop class="fluff-'+tone+'-shade" offset="1"/></radialGradient>').join('')+
 '<radialGradient id="@-ground"><stop class="plush-shadow"/><stop class="plush-shadow" offset="1" stop-opacity="0"/></radialGradient>'+
 '<pattern id="@-fibre" width="13" height="11" patternUnits="userSpaceOnUse"><path class="fibre-lit" d="M2 3l.6-.2m6 2l.4-.5m2.1 4.4.5-.3m-6.7.3.4-.5"/><path class="fibre-dark" d="M4.4 2l.5.3m6.1-.2.5.3m-9 5.2.5.4m5.4-1.4.4-.3"/></pattern>'+
 '</defs>';
export function guideTopicArtwork(topic,artwork){
 const category=Object.hasOwn(topics,topic)?topics[topic]:'journal';
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 160 96');
 svg.setAttribute('aria-hidden','true');
 svg.setAttribute('focusable','false');
 svg.classList.add('guide-topic-illustration');
 svg.innerHTML=(defs+scenes[Object.hasOwn(scenes,artwork)?artwork:category]).replaceAll('@','loom-felt-'+(++sequence));
 return {svg,category};
}
