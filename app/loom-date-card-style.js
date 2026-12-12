export const inviteArtList=[
 ['candlelight-for-two','Candlelight for Two',true],['beach-date','Beach Date',true],['lagoon-swim','Lagoon Swim',true],
 ['two-cocoa-cups','Two Cocoa Cups',true],['lantern-steps','Lantern Steps',true],['lagoon-picnic','Lagoon Picnic',true],
 ['after-the-rain','After the Rain',false],['moon-ferry','Moon Ferry',false],['peach-hour','Peach Hour',false]
];
export const inviteThemes={
 midnight:{name:'Midnight',bg:'#251b37',text:'#fff3ee',muted:'#e1c6de',accent:'#f5a8c0',line:'#563a60'},
 petal:{name:'Petal pink',bg:'#fff4f3',text:'#482441',muted:'#71465f',accent:'#984566',line:'#eccbd7'},
 ivory:{name:'Warm ivory',bg:'#fcf1de',text:'#3b2d43',muted:'#634d58',accent:'#8d4c59',line:'#e3c9b5'},
 cherry:{name:'Black cherry',bg:'#391e30',text:'#fff4ed',muted:'#e6c8c9',accent:'#ffb7a8',line:'#684356'}
};
export const defaultInviteArt=id=>({preview:'./assets/date-invites/'+id+'.webp',gif:'./assets/date-invites/'+id+'.gif',still:'./assets/date-invites/'+id+'-still.webp'});

export const isInviteArt=id=>inviteArtList.some(([key])=>key===id);
export const isInviteTheme=id=>typeof id==='string'&&Object.hasOwn(inviteThemes,id);
export function paintInvitePalette(card,theme){
 const palette=inviteThemes[isInviteTheme(theme)?theme:'midnight'];
 for(const [key,value] of Object.entries(palette))if(key!=='name')card.style.setProperty('--invite-'+key,value);
}
