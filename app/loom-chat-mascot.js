// Use the same illustrated stage as With Loom and keep avatars decorative.
export function chatMascot(node,src){
 const holder=node('div',null,'talk-mascot loom-chat-mascot');
 holder.setAttribute('aria-hidden','true');
 if(src)holder.append(Object.assign(node('img'),{src,alt:'',width:180,height:180,decoding:'async'}));
 return holder;
}
