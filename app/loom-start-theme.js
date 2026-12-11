// Read only a local appearance hint, never the journal, before the first paint.
(() => {
 let choice;
 try { choice=localStorage.getItem('loom-appearance'); } catch {}
 const dark=choice==='dark'||(choice!=='light'&&(window.LoomAndroid?.systemDark?.()??matchMedia('(prefers-color-scheme: dark)').matches));
 document.documentElement.dataset.theme=dark?'dark':'light';
 document.querySelector('meta[name=theme-color]').content=dark?'#1a101b':'#f9f4ea';
})();
