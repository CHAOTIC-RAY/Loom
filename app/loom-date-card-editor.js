import {defaultInviteArt,inviteArtList,inviteThemes,isInviteArt,isInviteTheme,paintInvitePalette} from './loom-date-card-style.js';

export function editableDateCard({node,add,button,fields,initial={}}){
 const card=node('article',null,'loom-invite-card loom-date-card-editor');
 const paper=node('div',null,'loom-invite-paper');
 const media=matchMedia('(prefers-reduced-motion: reduce)');
 const hero=Object.assign(node('img',null,'loom-invite-hero is-pixel'),{alt:'',width:640,height:360});
 const artPane=node('details',null,'loom-date-card-customize');
 const thumbnails=node('div',null,'loom-invite-thumbs');
 const palettes=node('div',null,'loom-date-card-palettes');
 palettes.setAttribute('role','group');palettes.setAttribute('aria-label','Card colour');
 let art=isInviteArt(initial.inviteArt)?initial.inviteArt:inviteArtList[0][0];
 let theme=isInviteTheme(initial.inviteTheme)?initial.inviteTheme:'midnight';
 const artButtons=new Map(),themeButtons=new Map();
 function paint(){
  paintInvitePalette(card,theme);card.dataset.inviteTheme=theme;card.dataset.inviteArt=art;
  const picture=defaultInviteArt(art),next=media.matches?picture.still:picture.preview;
  if(hero.getAttribute('src')!==next)hero.src=next;
  for(const [key,b] of artButtons)b.setAttribute('aria-pressed',String(key===art));
  for(const [key,b] of themeButtons)b.setAttribute('aria-pressed',String(key===theme));
 }
 for(const [id,name] of inviteArtList){
  const choice=button('',()=>{art=id;paint()},'loom-invite-thumb');
  choice.dataset.art=id;
  choice.append(Object.assign(node('img'),{src:defaultInviteArt(id).still,alt:'',loading:'lazy'}),node('span',name));
  artButtons.set(id,choice);thumbnails.append(choice);
 }
 for(const [id,palette] of Object.entries(inviteThemes)){
  const choice=button(palette.name,()=>{theme=id;paint()},'quiet loom-date-card-swatch');
  choice.dataset.themeOption=id;choice.style.setProperty('--date-swatch',palette.accent);
  themeButtons.set(id,choice);palettes.append(choice);
 }
 const label=(title,element,cls)=>add(node('label',null,cls),node('span',title),element);
 artPane.append(node('summary','Artwork & colour'),palettes,thumbnails);
 add(paper,node('p','SOMETHING TO LOOK FORWARD TO','eyebrow'),
  label('Date name',fields.title,'loom-date-card-name'),
  add(node('div',null,'loom-date-card-when'),label('Date',fields.day),label('Time (optional)',fields.time)),label('Place (optional)',fields.place));
 card.append(hero,paper,artPane);
 paint();media.addEventListener('change',paint);
 return {card,appearance:()=>({inviteArt:art,inviteTheme:theme}),stop:()=>media.removeEventListener('change',paint)};
}
