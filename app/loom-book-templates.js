export const books=[
 {title:'Our days',sticker:'ember-warm-mug',color:'#F9DFC7'},
 {title:'Gratitude',sticker:'pia-big-heart',color:'#F6CED4'},
 {title:'Hard moments',sticker:'together-blanket-buddies',color:'#E3D9E9'},
 {title:'Dreams',sticker:'ember-wish-on-a-star',color:'#F8E6B0'},
 {title:'Memories',sticker:'pia-caught-on-camera',color:'#DCE6CD'},
 {title:'Date nights',sticker:'together-movie-night',color:'#F4C5AA'},
];

const legacy=['Our days','Our days','Hard moments','Gratitude','Dreams'];
export const bookName=page=>page?.book||legacy[page?.prompt]||'Our days';

const pages=(book,rows)=>rows.map(([id,title,...points])=>({id,book,title,points}));
export const templates=[
 ...pages('Our days',[
  ['today','Three snapshots','How my morning started','A moment I thought of you','How I feel tonight'],
  ['smile','You made me smile','Something you said','A little thing you did','A moment I’d happily repeat'],
  ['apart','A day apart','Where I wished you were beside me','What I would have shown you','What I saved to tell you'],
  ['ritual','Our little rituals','Something we do without thinking','What I love about it','A twist we could try'],
  ['tomorrow','Tomorrow, together','What’s on my plate','One thing we could share','A quiet moment for us'],
 ]),
 ...pages('Gratitude',[
  ['noticed','I noticed','Something you quietly took care of','What it made easier for me','What I wanted to say'],
  ['thanks','Three small thank-yous','For making me laugh','For giving me time','For remembering a detail'],
  ['seen','You get me','A detail you remembered','How it felt to be understood'],
  ['admire','Something I admire','A quality I see in you','When I saw it shine','What I’ve learned from you'],
  ['return','My turn to care','A kindness I still think about','A way I’d like to show up for you'],
 ]),
 ...pages('Hard moments',[
  ['hurt','Something that hurt','What happened from my side','What I felt','What I needed then','What might help now'],
  ['listen','I could use an ear','What’s weighing on me','What I’d like you to understand','How I’d like to be supported'],
  ['pause','A little space','Why I need a pause','What would help me settle','When I’d like to check back in'],
  ['repair','A second try','What I wish I’d done differently','What I want to say now','One change I can make'],
  ['ask','A gentle request','A situation I find difficult','What matters to me here','One specific thing I’d like to ask'],
 ]),
 ...pages('Dreams',[
  ['try','Three things to try','Something we could learn','Somewhere we could go','A first for both of us'],
  ['sunday','A future Sunday','Where we wake up','What we do before lunch','How we spend the evening'],
  ['home','A place of our own','What’s by the front door','A corner for each of us','Where we gather at night'],
  ['trip','One day, let’s go','A place I keep thinking about','What I want to taste there','A view I’d love to share'],
  ['step','One small step','A dream I’d love to share','Why it matters to me','A step we could take this week'],
 ]),
 ...pages('Memories',[
  ['first','When we first met','The first thing I noticed','A detail I still remember','What I’d tell us now'],
  ['photo','Beyond the photo','Where we were','What happened just before','What the camera missed'],
  ['song','Our soundtrack','The song','Where it takes me','A moment I hear in it'],
  ['joke','Only we get it','The line that still makes us laugh','How it started','The last time it came up'],
  ['milestone','Look how far we’ve come','Something we did together','The tricky part','How we celebrated'],
 ]),
 ...pages('Date nights',[
  ['stay-in','A night in','What’s on the menu','What we’ll watch, play or make','A little surprise'],
  ['walk','A walk for two','Where to meet','A stop along the way','A question to take with us'],
  ['budget','A little goes a long way','Our spending limit','A free thing to do together','One treat to share'],
  ['remote','Across the miles','A time that works for us both','Something to do on the call','A little goodnight ritual'],
  ['after','After our date','My favourite moment','Something new I learned about you','What I’d love to do next time'],
 ]),
];

// Explicit headings let a single writing session produce separate book pages.
// Never infer a sensitive category from the contents of a paragraph.
export function splitWriting(text,customBooks=[]){
 const names=[...books.map(b=>b.title),...customBooks];
 const chunks=[];
 let current;
 for(const line of text.split(/\r?\n/u)){
  const match=line.match(/^#\s+(.+?)\s*$/u)||line.match(/^([^•#\s-][^:]{0,47}):\s*$/u);
  if(match){
   const heading=match[1].trim(),key=heading.toLowerCase();
   const t=templates.find(t=>t.title.toLowerCase()===key);
   current={book:t?.book||names.find(name=>name.toLowerCase()===key)||heading,
    ...(t?{template:t.id}:{}),lines:[]};
   chunks.push(current);
  }else if(current)current.lines.push(line);
  else if(line.trim())return null;
 }
 if(!chunks.length)return null;
 return chunks.map(({lines,...page})=>({...page,prompt:0,text:lines.join('\n').trim(),photos:[]}));
}
