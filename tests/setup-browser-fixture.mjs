// Complete the required name step with synthetic data in browser fixtures.
export async function completeWelcomeName(evaluate){
 await evaluate(`(()=>{const input=document.getElementById('loom-welcome-first-name');
  if(!input)throw Error('Expected the walkthrough name step');
  input.value='Sample';input.dispatchEvent(new Event('input',{bubbles:true}));
  const next=[...document.querySelectorAll('#main button')].find(b=>b.textContent.trim()==='Continue to setup');
  if(!next)throw Error('Expected name submit in the walkthrough');next.click();return true;
 })()`);
}
