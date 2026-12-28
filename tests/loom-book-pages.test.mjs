import test from 'node:test';
import assert from 'node:assert/strict';
import {continueBooks,linkedBookScopes,bookClient,bundlePages,cleanPage,emptyPage,hasContent,pagesOf,prompts} from '../app/loom-book-model.js';
import {newShare,parseCode,getCode} from '../app/partner-crypto.js';

const photo='data:image/jpeg;base64,/9j/AAAA';
const leaf=(text='',fields={})=>({...emptyPage(),text,...fields});

test('legacy pages retain their shape and prompt IDs',()=>{
 for(const prompt of prompts.keys()){
  const old=leaf('Legacy',{prompt,photos:[photo]});
  assert.deepEqual(cleanPage({...old,unused:'discard'}),old);
  assert.deepEqual(pagesOf(old),[old]);
  assert.deepEqual(bundlePages([old]),old);
 }
});

test('a bundle has flat independent pages and detects later text or photos',()=>{
 const flat=[emptyPage(),leaf('Later',{book:'  Shared idea  ',template:'new-idea-1',photos:[photo]})];
 const envelope=bundlePages(flat);
 assert.equal(envelope.extra[0].book,'Shared idea');
 assert.equal(hasContent(envelope),true);
 assert.equal(hasContent(bundlePages([emptyPage(),leaf('',{photos:[photo]})])),true);
 assert.equal(hasContent(bundlePages([emptyPage(),leaf('    ')])),false);
 const copy=pagesOf(envelope);
 assert.equal(copy.length,2);
 assert.ok(copy.every(page=>!Object.hasOwn(page,'extra')));
 copy[1].photos.pop();flat[1].text='Edited';
 assert.equal(envelope.extra[0].text,'Later');
 assert.equal(envelope.extra[0].photos.length,1);
 assert.deepEqual(cleanPage(envelope),envelope);
});

test('envelope rejects malformed pages, slugs, headings and nested extras',()=>{
 const twelve=Array.from({length:12},emptyPage);
 assert.equal(bundlePages(twelve).extra.length,11);
 for(const invalid of [[],[...twelve,emptyPage()],[leaf('',{extra:[]})],Array(2)])assert.throws(()=>bundlePages(invalid));
 for(const bad of [{extra:null},{extra:'x'},{extra:[null]},{extra:[leaf('',{extra:[]})]},{book:7},
  {book:'a'.repeat(49)},{book:'bad\nheading'},{template:'bad slug'},{template:'../bad'},{template:'a'.repeat(41)}]){
  assert.throws(()=>cleanPage({...emptyPage(),...bad}));
 }
});

test('limits count all pages and encoded bytes before publishing',()=>{
 const words=[1800,1800,1800,600].map(n=>leaf('a'.repeat(n)));
 assert.doesNotThrow(()=>bundlePages(words));
 assert.throws(()=>bundlePages([...words,leaf('x')]),/6,000/);
 assert.throws(()=>bundlePages([leaf('x'.repeat(1801))]));
 assert.throws(()=>bundlePages([leaf('',{photos:[photo,photo]}),leaf('',{photos:[photo]})]),/two photos/);
 const big=photo.padEnd(17500,'A');
 words[0].photos=[big,big];
 assert.doesNotThrow(()=>bundlePages(words));
 for(const page of words)page.text='ހ'.repeat(page.text.length);
 assert.throws(()=>bundlePages(words),/full/);
});

test('a partner reads all pages from one encrypted revision',async()=>{
 const owner=newShare(),partner=parseCode(getCode(owner)),day='2026-12-28';
 let packet;
 const exchange=async(action,auth,fields)=>{
  if(action==='book-write'){
   assert.doesNotMatch(JSON.stringify(fields),/Private heading|Hidden text|secret-template/);
   packet={iv:fields.iv,ciphertext:fields.ciphertext.split('.')[2],revision:1};
   return {revision:1};
  }
  assert.equal(action,'book-read');
  return packet;
 };
 const note=bundlePages([leaf('First'),leaf('Hidden text',{book:'Private heading',template:'secret-template'})]);
 await bookClient(()=>owner,exchange).write(day,0,note);
 const read=await bookClient(()=>partner,exchange).read(day+'.owner');
 assert.deepEqual(read,{revision:1,page:note});
});

import {templates,books,bookName,splitWriting} from '../app/loom-book-templates.js';
test('one block of points files separate named, template and custom pages',()=>{
 const pages=splitWriting('gratitude:\n• Tea in bed\n• That call\n\n# One small step\n• Buy tickets\nOur travels:\nKyoto');
 assert.deepEqual(pages.map(bookName),['Gratitude','Dreams','Our travels']);
 assert.equal(pages[1].template,'step');
 assert.deepEqual(pagesOf(bundlePages(pages)),pages);
 assert.equal(pages[0].text,'• Tea in bed\n• That call');
 assert.equal(splitWriting('Our dinner was lovely.\nWe ate at 7:30.'),null);
 assert.equal(splitWriting('# OUR TRAVELS\nA walk',['Our travels'])[0].book,'Our travels');
});
test('every starter routes to an existing book and preserves legacy categories',()=>{
 assert.equal(new Set(templates.map(t=>t.id)).size,30);
 for(const t of templates){
  assert.ok(books.some(b=>b.title===t.book));
  assert.equal(splitWriting('# '+t.title+'\nExample')[0].template,t.id);
 }
 assert.deepEqual([0,1,2,3,4].map(prompt=>bookName({prompt})),['Our days','Our days','Hard moments','Gratitude','Dreams']);
});

test('reconnecting keeps notebook history local across renewals and separate from another partner',async()=>{
 const slots=Array.from({length:4},()=>newShare().slot),rows=new Map();
 const store=async(role,id,value)=>value?rows.set(role+id,value):rows.get(role+id);
 for(const role of ['partner','owner']){
  await continueBooks(store,role,slots[0],slots[1]);
  await continueBooks(store,role,slots[1],slots[2]);
  assert.deepEqual([...(await linkedBookScopes(store,role,slots[2]))],slots.slice(0,3).reverse());
  assert.deepEqual([...(await linkedBookScopes(store,role,slots[3]))],[slots[3]]);
  await assert.rejects(continueBooks(store,role,'personal',slots[2]));
 }
 assert.equal(rows.size,4);
});
