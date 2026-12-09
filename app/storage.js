import {blank,migrate} from './model.js';
const opening=indexedDB.open('loom-journal',1);
opening.onupgradeneeded=()=>{const db=opening.result;if(!db.objectStoreNames.contains('state'))db.createObjectStore('state')};
const db=new Promise((resolve,reject)=>{opening.onsuccess=()=>resolve(opening.result);opening.onerror=()=>reject(opening.error);opening.onblocked=()=>reject(Error('Close other Loom tabs and reopen this one.'))});
export async function read(){const x=await db;return new Promise((ok,no)=>{const q=x.transaction('state').objectStore('state').get('local');q.onerror=()=>no(q.error);q.onsuccess=()=>{try{ok(migrate(q.result))}catch(e){no(e)}}})}
export async function transact(change){const x=await db;return new Promise((ok,no)=>{const t=x.transaction('state','readwrite'),s=t.objectStore('state'),q=s.get('local');let next,err;q.onsuccess=()=>{try{next=migrate(q.result);change(next);s.put(next,'local')}catch(e){err=e;t.abort()}};t.onabort=()=>no(err||t.error||Error('Unable to save.'));t.oncomplete=()=>ok(next)})}
export async function erase(){const x=await db;return new Promise((ok,no)=>{const t=x.transaction('state','readwrite');t.objectStore('state').delete('local');t.oncomplete=()=>ok(blank());t.onabort=()=>no(t.error)})}
