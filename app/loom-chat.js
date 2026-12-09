import {animate} from './motion.js';

const prompts=[
 {label:"Name what you're feeling", lines:[
  ['gentle',"What feeling is most present right now? There's no need to explain or solve it."],
  ['gentle',"If the feeling is hard to name, close enough is fine. What word comes to mind first?"],
  ['gentle',"Two feelings can show up at once. Is there one you could give a little room to right now?"],
  ['practical',"Try finishing one short sentence: “Right now I feel ___.” You can leave it at that."],
  ['practical',"What were you doing just before the feeling shifted? One small detail is enough."],
  ['practical',"If you had to describe today in three words, which one would you keep?"],
 ]},
 {label:'Find one small next step',lines:[
  ['gentle',"What would make the next hour a little easier? It could be a pause, a quieter place, or asking someone you trust to check in."],
  ['gentle',"Is there anything you can leave for later, without having to decide about it right now?"],
  ['gentle',"If today has already asked a lot of you, what would be enough for the rest of it?"],
  ['practical',"Pick one thing that fits into five minutes. What could you do first, without needing to finish the rest?"],
  ['practical',"What do you need next: a little space, something to eat, or a hand with one task? Pick just one."],
  ['practical',"What's one thing in your way right now? Could you move it, ask someone for help, or set it aside for today?"],
 ]},
 {label:'Think about support',lines:[
  ['gentle',"Is there someone you'd feel comfortable talking to? You don't have to tell them everything."],
  ['gentle',"Think of someone who lets you take your time. Would a quiet check-in with them feel easier than explaining it all?"],
  ['gentle',"If talking feels like too much, would it help to ask someone just to sit with you for a bit?"],
  ['practical',"If you want a starting line, try: “Do you have a few minutes? I'd like someone to listen.”"],
  ['practical',"Would a text, a call, or a short walk be easiest? Pick the one that takes the least effort today."],
  ['practical',"What would actually help: being heard, getting help with one task, or making plans to check in later? You can ask for just that."],
 ]},
];
const toneActions=[
 {key:'gentle',label:'A gentler prompt',aliases:['gentle','gentler','a gentler prompt','gentler prompt','something gentler','make it gentler','can i get a gentler prompt','give me a gentler prompt']},
 {key:'practical',label:'Something more practical',aliases:['practical','more practical','something practical','something more practical','a practical prompt','a more practical prompt','make it practical','can i get a more practical prompt']},
 {key:'another',label:'Try another prompt',aliases:['another','another prompt','try another','try another prompt','different prompt','show me another prompt','give me another prompt']},
];
const typedChoices=[
 ['feelings','name what i am feeling','name what im feeling','name what youre feeling','how i feel','how im feeling','name it'],
 ['next step','a small next step','one small next step','find one small next step','one thing i can do'],
 ['support','think about support','who can i talk to','someone to talk to','ask for support'],
];
function localIntent(value){
 const text=String(value).normalize('NFKC').toLowerCase().replace(/['’]/gu,'').replace(/[^a-z]+/gu,' ').trim();
 if(/\b(?:suicid\w*|self harm|kill myself|hurt myself|want to die|end my life|dont want to live)\b/u.test(text))return 'urgent';
 if(['journal','write in journal','write privately in journal','open journal'].includes(text))return 'journal';
 const action=toneActions.find(({aliases})=>aliases.includes(text));
 if(action)return action.key;
 const index=typedChoices.findIndex(phrases=>phrases.includes(text));
 return index<0?null:index;
}

// Curated IDs only, held in the current conversation. A tone may run out before
// the other tone; do not repeat it until the full topic has been explored.
function usePrompt(session,focus,tone){
 const lines=prompts[focus].lines;
 const deck=session.decks[focus]??={used:[],last:null};
 const cycled=deck.used.length===lines.length;
 if(cycled)deck.used=[];
 const candidates=lines.flatMap(([style],id)=>!deck.used.includes(id)&&(!tone||tone===style)?[id]:[]);
 const id=candidates.find(candidate=>!cycled||candidate!==deck.last)??candidates[0];
 if(id===undefined)return null;
 deck.used.push(id);deck.last=id;
 return id;
}
export function mountLoomChat({main,node,add,button,state,back,getAvatar,getPresence,writeJournal}){
 const isReflection=state.kind==='reflection';
 const shell=node('section',null,'loom-chat');shell.dataset.mode=state.kind;shell.dataset.session=String(state.token);
 const exit=button('',back,'loom-chat-back quiet');exit.id='loom-chat-back';
 exit.setAttribute('aria-label',state.from==='Ask'?'Back to Ask Loom':'Back to '+state.from);
 add(exit,node('span','‹'),node('span','Back'));
 const title=node('h1',isReflection?'Take a moment':'Ask Loom');title.id='loom-chat-title';title.tabIndex=-1;
 shell.setAttribute('aria-labelledby',title.id);
 const avatar=()=>Object.assign(node('img'),{src:getAvatar(),alt:'',width:42,height:42});
 const heading=add(node('header',null,'loom-chat-top'),add(node('div',null,'loom-chat-top-inner'),exit,
  avatar(),add(node('div',null,'loom-chat-title-group'),title,node('p','Loom · On this device','muted'))));
 const body=node('div',null,'loom-chat-content');shell.append(heading,body);main.append(shell);
 if(isReflection){
  const presence=getPresence();
  const session=state.reflection??={focus:null,decks:{},turns:[]};
  const opening=node('div',null,'loom-chat-turn is-loom');
  add(opening,avatar(),add(node('div',null,'loom-chat-bubble'),
   node('p','Loom','eyebrow'),node('p',presence.greet+" We can take a minute here. Want to name what you're feeling, find one next step, or think about who might help?")));
  const thread=node('div',null,'loom-chat-reflection-thread');
  thread.setAttribute('aria-live','polite');
  const choices=node('div',null,'loom-chat-choices');choices.setAttribute('aria-label','Reflection prompts');
  const caution=node('p','Loom is not a therapist. If you are in immediate danger or need urgent help, contact your local emergency service.','loom-chat-caution muted');
  const composer=node('form',null,'loom-chat-composer loom-reflection-compose');
  const field=Object.assign(node('input'),{type:'text',name:'reflection-intent',autocomplete:'off',spellcheck:false,maxLength:120,
   placeholder:'e.g. a gentler prompt',required:true});
  const send=Object.assign(node('button','Reply','primary'),{type:'submit'});
  const typedStatus=node('p','','loom-chat-reflection-status muted');typedStatus.setAttribute('role','status');
  add(composer,add(node('label',null,'field'),node('span','Or reply in your own words'),field),send);
  function choose(kind){
   typedStatus.textContent='';
   const isTopic=Number.isInteger(kind);
   const focus=isTopic?kind:(session.focus??0);
   const action=isTopic?null:toneActions.find(item=>item.key===kind);
   const tone=action&&action.key!=='another'?action.key:null;
   const id=usePrompt(session,focus,tone);
   if(id===null){
    typedStatus.textContent=tone==='gentle'
     ? 'That’s all the gentler prompts for this topic for now. Want something more practical, or a different topic?'
     : 'That’s all the practical prompts for this topic for now. Want something gentler, or a different topic?';
    return;
   }
   session.focus=focus;
   session.turns.push({focus,id,action:action?.key??null});
   if(session.turns.length>3)session.turns.shift();
   draw();
   const latest=thread.querySelector('.is-loom:last-child h2');
   latest?.focus({preventScroll:true});latest?.scrollIntoView({block:'nearest'});
  }
  function draw(){
   thread.replaceChildren();choices.replaceChildren();
   for(const turn of session.turns){
    const prompt=prompts[turn.focus];
    const label=toneActions.find(item=>item.key===turn.action)?.label??prompt.label;
    const answer=node('h2',prompt.lines[turn.id][1],'loom-chat-reflection-answer');answer.tabIndex=-1;
    add(thread,add(node('div',null,'loom-chat-turn is-you'),node('p',label,'loom-chat-bubble')),
     add(node('div',null,'loom-chat-turn is-loom'),avatar(),add(node('div',null,'loom-chat-bubble'),node('p','Loom','eyebrow'),answer)));
   }
   if(session.focus===null){
    for(const [i,{label}] of prompts.entries()){
     choices.append(button(label,()=>choose(i),'quiet loom-chat-choice'));
    }
   }else{
    const tweaks=node('div',null,'loom-chat-prompt-tweaks');tweaks.setAttribute('role','group');
    tweaks.setAttribute('aria-label','Change the kind of prompt');
    for(const {label,key} of toneActions)tweaks.append(button(label,()=>choose(key),'quiet loom-chat-choice'));
    choices.append(tweaks,button('Pick a different topic',()=>{
     session.focus=null;typedStatus.textContent='';draw();choices.querySelector('button')?.focus();
    },'quiet loom-chat-choice'));
   }
   choices.append(button('Write privately in Journal',writeJournal,'quiet loom-chat-choice'));
  }
  composer.addEventListener('submit',event=>{
   event.preventDefault();
   const picked=localIntent(field.value);
   field.value='';
   if(picked==='journal'){typedStatus.textContent='';writeJournal();return}
   if(picked==='urgent'){
    typedStatus.textContent='If you may be in immediate danger, contact your local emergency service or seek urgent in-person help now. Do not wait for Loom.';
    return;
   }
   if(picked!==null){choose(picked);return}
   typedStatus.textContent='I can help pick a prompt, but not interpret private messages. Try “a gentler prompt”, “something more practical”, or “support”. If you want to write more, your Journal is private.';
  });
  add(body,opening,thread,choices,composer,typedStatus,caution);draw();
 }
 return {shell,body,title};
}

export function animateLoomChat(shell,origin){
 if(!shell||!origin)return;
 // The paper opens from the actual control. Clip only during the transition,
 // so the final layout and native focus/scroll remain unchanged.
 const bounds=shell.getBoundingClientRect();
 const inset=(n,limit)=>Math.round(Math.max(0,Math.min(n,limit)));
 const top=inset(origin.top-bounds.top,bounds.height-1);
 const right=inset(bounds.right-origin.right,bounds.width-1);
 const bottom=inset(bounds.bottom-origin.bottom,bounds.height-1-top);
 const left=inset(origin.left-bounds.left,bounds.width-1-right);
 animate(shell,[{clipPath:'inset('+top+'px '+right+'px '+bottom+'px '+left+'px round 34px)',opacity:.75},
  {clipPath:'inset(0px 0px 0px 0px round 0px)',opacity:1}],310);
}
