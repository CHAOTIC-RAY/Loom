// The operating system owns this optional setting; Loom neither changes nor infers its state.
export const batterySettingsTitle='Background battery use';
export const batterySettingsAction='Open Android battery settings';
export const batterySettingsBody='Allowing background activity may help with reminders and sleep sounds, but can use more battery.';
export const batterySettingsPath='In App info, open Battery or App battery usage. Choose Unrestricted or allow background activity if available. Android can still stop Loom in the background.';
const unavailable='Open Android Settings, then Apps > Loom > Battery.';
export const batterySettingsAvailable=()=>typeof globalThis.LoomAndroid?.openBatterySettings==='function';
export function openBatterySettings(){
 try{return globalThis.LoomAndroid?.openBatterySettings()===true}catch{return false}
}
export function batterySettingsControl({node,add,button}){
 if(!batterySettingsAvailable())return null;
 const status=node('p','','muted');status.setAttribute('role','status');
 return add(node('div',null,'stack'),node('p',batterySettingsBody,'muted'),node('p',batterySettingsPath,'muted'),
  button(batterySettingsAction,()=>{status.textContent=openBatterySettings()?'':unavailable;}),status);
}
