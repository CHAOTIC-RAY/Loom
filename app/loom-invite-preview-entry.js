import {mountDateInvite} from './loom-date-invite.js';
const next=new Date();next.setDate(next.getDate()+2);
const date=[next.getFullYear(),String(next.getMonth()+1).padStart(2,'0'),String(next.getDate()).padStart(2,'0')].join('-');
mountDateInvite(document.querySelector('#invite-preview'),{title:'Dinner for two',date,sample:true,codec:()=>import('./loom-invite-gif.js').then(()=>globalThis.LoomGif)});