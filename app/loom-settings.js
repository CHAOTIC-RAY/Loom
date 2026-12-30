import {backArrow,floralIcon} from './floral-icons.js';

const sections=[
 ['preferences','Preferences','settings'],
 ['privacy','Privacy & data','journal'],
 ['device','AI & device','tools'],
 ['about','About Loom','today']
];

export function settingsCards({node,add}){
 const actions=(...rows)=>add(node('div',null,'settings-actions'),...rows);
 const details=(name,...rows)=>rows.some(Boolean)&&add(node('details',null,'settings-details'),node('summary',name),actions(...rows));
 function appendGroup(where,name,detail,...rows){
  const card=add(node('section',null,'panel settings-section'),node('h3',name),detail&&node('p',detail,'settings-note'),rows.some(Boolean)&&actions(...rows));
  where.append(card);
  return card;
 }
 return {details,appendGroup};
}

export function mountLoomSettings({node,add,button,onBack,eyebrow='YOUR LOOM'}){
 const root=node('div',null,'loom-settings');
 const jumps=node('nav',null,'settings-jumps');
 jumps.setAttribute('aria-label','Settings sections');
 const stack=node('div',null,'settings-groups');
 const groups={};
 const search=Object.assign(node('input',null,'preferences-find'),{type:'search',placeholder:'Find a setting',autocomplete:'off',maxLength:60});
 search.setAttribute('aria-label','Search settings');
 const empty=node('p','No settings found. Try a shorter search.','muted');empty.hidden=true;empty.setAttribute('role','status');
 function filter(){
  const value=search.value.trim().toLowerCase();let total=0;
  for(const [id,group] of Object.entries(groups)){
   let count=0;
   for(const article of group.children){
    const words=(article.querySelector('.scenery-settings')?'skins wallpapers backgrounds colors appearance studio ':'')+Array.from(article.querySelectorAll('h3,summary,button,label,select,.settings-note'),el=>el.textContent).join(' ').toLowerCase();
    article.hidden=!!value&&!words.includes(value);
    if(!article.hidden)count++;
   }
   group.parentElement.hidden=!count;
   jumps.querySelector('[href="#settings-'+id+'"]').hidden=!count;
   total+=count;
  }
  empty.hidden=total!==0;
 }
 search.oninput=filter;
 for(const [id,name,glyph] of sections){
  const heading=Object.assign(node('h2',name),{id:'settings-'+id,tabIndex:-1});
  const list=node('div',null,'settings-grid');
  const section=add(node('section',null,'settings-group'),add(node('div',null,'settings-group-heading'),floralIcon(glyph),heading),list);
  section.setAttribute('aria-labelledby',heading.id);
  const jump=add(node("a"),floralIcon(glyph),node("span",name));jump.href='#'+heading.id;
  jump.addEventListener('click',event=>{
   event.preventDefault();
   heading.focus({preventScroll:true});
   heading.scrollIntoView({block:'start'});
  });
  jumps.append(jump);stack.append(section);groups[id]=list;
 }
 const {details,appendGroup}=settingsCards({node,add});
 function appearance({studio,theme,onTheme,toggle}){
  const select=Object.assign(node('select'),{name:'theme'});
  for(const [key,name] of [['system','Use device setting'],['light','Light'],['dark','Dark']]){
   select.append(Object.assign(node('option',name),{value:key}));
  }
  select.value=theme||'system';
  select.onchange=()=>onTheme(select.value);
  const field=add(node('label',null,'field'),node('span','Theme'),select);
  return appendGroup(groups.preferences,'Appearance',null,studio,field,
   toggle('Reduce motion','reduced','Motion setting saved'),
   details('Layout options',toggle('Right-to-left layout preview','rtl','Layout saved')));
 }
 return {root:add(root,add(node('header',null,'title'),backArrow(button,onBack,'Back to Tools','loom-tools-back'),add(node('div'),node('p',eyebrow,'eyebrow'),node('h1','Settings'))),search,jumps,empty,stack),
  groups,details,appendGroup,appearance};
}
