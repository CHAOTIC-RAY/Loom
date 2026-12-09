// Original, local SVG illustrations for the Loom guide shelves.
// Each silhouette uses the existing paper/plum palette through inherited CSS variables.
const scenes=Object.freeze({
 cycle:[
 '<ellipse class="wash" cx="80" cy="48" rx="53" ry="37"/>',
 '<path class="line seam" d="M37 28c-14 19-5 43 14 52m49 1c22-8 36-28 27-51"/>',
 '<path class="solid" d="m45 78 8 4-8 3m75-57 6-5 4 9"/>',
 '<g transform="rotate(-10 78 48)"><rect class="paper" x="54" y="26" width="52" height="46" rx="8"/><path class="line" d="M54 39h52m-38-17v9m24-9v9"/>',
 '<path class="soft-line" d="M65 49h6m7 0h6m7 0h5m-31 12h6m7 0h6m7 0h5"/><circle class="accent" cx="81" cy="60" r="5"/></g>',
 '<path class="line" d="M113 15v10m-5-5h10M36 56v7m-3.5-3.5h7"/>'
 ],
 comfort:[
 '<path class="wash" d="M22 60c0-21 16-34 34-34 16 0 25 8 36 4 22-6 42 1 43 20 2 22-18 34-40 34H55C37 84 22 77 22 60Z"/>',
 '<path class="soft-line" d="M38 73c13 3 24 3 34 1m33-1c8 0 14-3 19-8"/>',
 '<g transform="rotate(12 76 52)"><path class="paper" d="M68 29h19l2 12c11 3 15 13 12 27-2 11-8 14-23 14S54 78 52 68c-3-13 3-23 14-27Z"/>',
 '<rect class="accent bordered" x="66" y="23" width="23" height="9" rx="4"/><path class="soft-line" d="M61 59c6-5 11 5 17 0s11 5 17 0m-34 9c6-5 11 5 17 0s11 5 17 0"/>',
 '<path class="line" d="M72 28v-2m6 2v-2m6 2v-2"/></g>',
 '<path class="line" d="M46 34c-4-4 4-7 1-12m69 20c-4-4 4-7 1-12m8 20c-3-4 4-6 1-10"/>'
 ],
 pill:[
 '<ellipse class="wash" cx="78" cy="49" rx="53" ry="32"/>',
 '<g transform="rotate(-16 79 47)"><rect class="accent bordered" x="46" y="25" width="69" height="48" rx="10"/>',
 '<rect class="paper" x="44" y="22" width="69" height="47" rx="10"/><path class="soft-line seam" d="M78 24v42"/>',
 '<circle class="dose" cx="59" cy="37" r="6"/><circle class="dose" cx="91" cy="37" r="6"/><circle class="dose" cx="59" cy="54" r="6"/><circle class="dose" cx="91" cy="54" r="6"/>',
 '<path class="line" d="M59 36v2m32-2v2m-32 15v2m32-2v2"/></g>',
 '<path class="line" d="M126 26v10m-5-5h10M29 58v8m-4-4h8"/><circle class="solid" cx="117" cy="69" r="2"/>'
 ],
 journal:[
 '<path class="wash" d="M31 68c-16-16-4-39 15-46 22-9 41 1 59 0 18 0 32 10 32 27 0 24-26 35-52 35-24 0-43-4-54-16Z"/>',
 '<path class="accent bordered" d="M35 36c17-5 32-3 45 4 11-7 27-9 44-5v36c-16-2-31 0-44 7-13-6-28-8-45-5Z"/>',
 '<path class="paper" d="M38 28c16-3 30-1 42 5 11-6 26-8 41-4v37c-15-3-30-1-41 6-12-7-27-8-42-5Z"/>',
 '<path class="line" d="M80 33v39"/><path class="soft-line" d="M48 42c8-1 17 0 23 3m-23 7c8-1 16 0 22 3m19-10c7-3 15-4 22-3m-22 13c7-3 14-4 21-3"/>',
 '<path class="accent bordered" d="M99 28v14l5-4 5 2V27"/><path class="line" d="M111 75l22-19 4 5-22 19-6 1Z"/>'
 ],
 intimacy:[
 '<ellipse class="wash" cx="80" cy="52" rx="55" ry="34"/>',
 '<path class="line" d="M78 79c8-19 17-38 34-51m-22 32c-12-9-23-18-39-24m46 12c8 0 16-3 20-8m-55 4c-2-8-7-12-16-12m34 40c-6-6-12-8-20-7"/>',
 '<path class="paper" d="M52 48C39 40 32 33 35 26c3-7 13-8 17-1 4-7 14-6 17 1 3 7-4 14-17 22Z"/>',
 '<path class="accent bordered" d="M106 39c-9-6-15-11-13-16 2-6 10-6 13-1 4-5 11-5 13 1 2 5-4 10-13 16Z"/>',
 '<path class="paper" d="M98 61c5-7 11-9 19-8-3 7-9 11-19 8Zm-19 10c-8 3-14 2-20-3 7-4 13-3 20 3Z"/>',
 '<path class="line" d="M126 28v8m-4-4h8M31 58v8m-4-4h8"/>'
 ],
 hormones:[
 '<path class="wash" d="M27 42c4-18 27-23 43-21 12 2 22-6 37-4 21 3 29 17 25 36-3 17-23 26-45 28-23 2-66-8-60-39Z"/>',
 '<path class="line seam" d="M40 62c13 0 20-16 31-16 10 0 12 10 22 10 11 0 19-15 29-15"/>',
 '<path class="paper" d="M46 56c0 5-4 9-9 9s-9-4-9-9 9-16 9-16 9 11 9 16Z"/>',
 '<path class="accent bordered" d="M86 44c0 6-5 10-10 10s-10-4-10-10 10-18 10-18 10 12 10 18Z"/>',
 '<path class="paper" d="M126 37c0 5-4 8-8 8s-8-3-8-8 8-14 8-14 8 10 8 14Z"/>',
 '<circle class="solid" cx="65" cy="68" r="2"/><circle class="solid" cx="101" cy="28" r="2"/><path class="line" d="M114 63v8m-4-4h8m-65-38v8m-4-4h8"/>'
 ]
});
const topics={
 'Cycle basics':'cycle','Period comfort':'comfort','Your pill':'pill','Your journal':'journal',
 'Sex & fertility':'intimacy','Hormones':'hormones'
};
export function guideTopicArtwork(topic){
 const category=Object.hasOwn(topics,topic)?topics[topic]:'journal';
 const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
 svg.setAttribute('viewBox','0 0 160 96');
 svg.setAttribute('aria-hidden','true');
 svg.setAttribute('focusable','false');
 svg.classList.add('guide-topic-illustration');
 svg.innerHTML=scenes[category].join('');
 return {svg,category};
}
