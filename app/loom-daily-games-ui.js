import {dailyQuietGame,getDailyGameInsights} from './loom-daily-games-model.js';
import {pigmentDay} from './loom-petal-pigments-model.js';
import {floralIcon} from './floral-icons.js';
import {pretty} from './model.js';

const cardClass='panel loom-daily-game-card';
const changeEvent='loom:daily-game-change';
const scoreLabel=row=>row.score+(row.id==='pigment'?' / 300':(' '+(row.score===1?row.unit.slice(0,-1):row.unit)));
export function refreshDailyGameCards(container){
 for(const card of container.querySelectorAll('[data-daily-game-card]'))card.dispatchEvent(new Event(changeEvent));
}
export function mountDailyGameCard({node,add,button,open,insights=false,settings={},storage}){
 if(typeof open!=='function'||insights&&(settings.discreet||settings.demo))return null;
 const root=node('section',null,cardClass);
 root.dataset.dailyGameCard=insights?'insights':'quiet';
 root.setAttribute('aria-label','Daily Games');
 const icon=add(node('span',null,'loom-daily-game-icon'),floralIcon('tool-daily-games'));
 icon.setAttribute('aria-hidden','true');
 const description=node('p',null,'muted loom-daily-game-summary');
 const head=add(node('div',null,'loom-daily-game-head'),icon,
  add(node('div'),node('h2',insights?'Daily Games':'Daily challenge'),description));
 const action=button(insights?'Play daily challenge':'Daily Games',open,'quiet loom-daily-game-open');
 const week=insights?null:node('small',null,'loom-challenge-week');
 if(insights)action.setAttribute('aria-haspopup','dialog');
 const list=insights?node('ul',null,'loom-game-history-list'):null;
 function refresh(){
  const day=pigmentDay(),challenge=dailyQuietGame(day),stats=getDailyGameInsights(day,{storage,settings});
  if(insights){
   description.textContent=stats.completed?stats.completed+' of 7 daily challenges finished.':'No daily challenges finished in the last 7 days.';
   list.replaceChildren(...stats.recent.map(row=>add(node('li'),
    add(node('span'),node('strong',row.title),node('br'),Object.assign(node('time',pretty(row.day,{month:'short',day:'numeric'})),{dateTime:row.day})),
    node('strong',scoreLabel(row)))));
   list.hidden=!stats.recent.length;
  }else{
   description.textContent=challenge?.title+(stats.today?' · Completed':'');
   week.textContent=stats.completed?stats.completed+' of 7 daily challenges finished in the last 7 days.':'';
   week.hidden=!stats.completed;
   action.textContent=stats.today?'Result':'Play';
   action.setAttribute('aria-label',stats.today?'View daily challenge result':'Play daily challenge');
  }
 }
 add(root,add(node('div',null,'loom-daily-game-row'),head,action),list,week);
 root.addEventListener(changeEvent,refresh);
 refresh();
 return root;
}
