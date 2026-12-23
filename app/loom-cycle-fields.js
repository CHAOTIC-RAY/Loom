import {flows,dischargeColours,dischargeTextures,dischargeRecord,dischargeOn,dateKey} from './model.js';

function selection(name,values,current,optional=false){
 const select=document.createElement('select');
 select.name=name;select.required=!optional;
 select.append(new Option(optional?'Not recorded':'Choose…',''),...values.map(value=>new Option(value,value)));
 select.value=current||'';
 return select;
}
export function periodFlow(label,value){
 const select=selection('flow',flows,value,true);
 const root=label('Flow (optional)',select);
 function update(kind){
  select.disabled=root.hidden=kind!=='period';
 }
 return {root,update,read:()=>select.disabled?'':select.value};
}
export function dischargeForm({node,field,label,button},data,date,save,remove){
 const row=dischargeOn(data,date),form=node('form',null,'talk-form');
 const start=field('date','start',row?.start||date,{min:'1900-01-01',max:dateKey(),required:true});
 const end=field('date','end',row?.end||date,{min:start.value,max:dateKey(),required:true});
 start.onchange=()=>{end.min=start.value;if(end.value<start.value)end.value=start.value};
 const colour=selection('colour',dischargeColours,row?.colour);
 const texture=selection('texture',dischargeTextures,row?.texture);
 const action=node('button','Save discharge','primary');action.type='submit';
 form.append(label('First day',start),label('Last day',end),node('p','Includes every day from the first to the last.','talk-hint'),
  label('Colour',colour),label('Thickness / texture',texture),action);
 form.onsubmit=e=>{
  e.preventDefault();
  const item={id:row?.id||crypto.randomUUID(),start:start.value,end:end.value,colour:colour.value,texture:texture.value};
  save(x=>dischargeRecord(x,item),action);
 };
 if(row)form.append(button('Remove discharge dates…',()=>remove(x=>{x.discharges=x.discharges.filter(r=>r.id!==row.id)}),'danger'));
 return form;
}
