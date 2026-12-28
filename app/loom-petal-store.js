import {petalsAllowed,petalsSummary} from './loom-petals.js';
import {readPetalRewards,clearPetalRewards} from './loom-petal-rewards.js';

export {readPetalRewards,clearPetalRewards};
export function applyPetalCosmetics(settings,root=globalThis.document.documentElement,storage){
 const equipped=petalsAllowed(settings)?readPetalRewards(undefined,{storage}).equipped:null;
 if(equipped)root.dataset.petalCosmetic=equipped;
 else delete root.dataset.petalCosmetic;
}
export const syncPetalStoreRewards=(days,storage)=>readPetalRewards(petalsSummary(days).best,{storage});
