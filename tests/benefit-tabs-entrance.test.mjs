import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
const js = readFileSync(new URL('../assets/home-story-ui.js', import.meta.url), 'utf8');
const css = readFileSync(new URL('../assets/home-story-ui.css', import.meta.url), 'utf8');
const code = js.slice(js.indexOf('  function setupBenefitEntrance'), js.indexOf('  function setupFeeTabs'));
function harness({reduced=false, io=true}={}) {
 const delays=[], classes=new Set(), timers=[]; let callback, disconnected=false, observed;
 const list={classList:{add:x=>classes.add(x),remove:x=>classes.delete(x)}};
 const tabs=Array.from({length:6},()=>({style:{setProperty:(k,v)=>delays.push(v)}}));
 const window={matchMedia:()=>({matches:reduced}),setTimeout:fn=>timers.push(fn)};
 function IntersectionObserver(cb){callback=cb;this.observe=x=>observed=x;this.disconnect=()=>disconnected=true;}
 if(io)window.IntersectionObserver=IntersectionObserver;
 vm.runInNewContext(code+';setupBenefitEntrance(list,tabs)',{window,IntersectionObserver,list,tabs});
 return {delays,classes,timers,list,get observed(){return observed},get disconnected(){return disconnected},enter:()=>callback([{isIntersecting:true}]),outside:()=>callback([{isIntersecting:false}])};
}
test('scroll entrance observes tab list once, staggers left to right, and settles visibly',()=>{
 const h=harness();assert.equal(h.observed,h.list);assert.deepEqual(h.delays,['0ms','110ms','220ms','330ms','440ms','550ms']);
 assert.equal(h.classes.size,0);h.outside();assert.equal(h.classes.size,0);h.enter();assert.ok(h.disconnected);assert.ok(h.classes.has('is-entering'));h.timers[0]();assert.equal(h.classes.size,0);
});
test('reduced motion and missing observer leave controls visible without timers',()=>{for(const options of [{reduced:true},{io:false}]){const h=harness(options);assert.equal(h.observed,undefined);assert.equal(h.classes.size,0);assert.equal(h.timers.length,0);}});
test('entrance cannot select tabs or scroll and CSS has no folder bump',()=>{
 for(const token of ['activate(', 'scrollTo(', 'aria-selected']) assert.ok(!code.includes(token));
 assert.ok(!css.includes('.benefit-folder::before'));
 assert.ok(css.includes('grid-template-columns:repeat(3,minmax(0,1fr))'));
 assert.ok(css.includes('@keyframes benefit-tab-rise{from{opacity:0;transform:translateY(22px)}to{opacity:1;transform:translateY(0)}}'));
 assert.ok(css.includes('.benefit-folders.is-entering .benefit-folder{animation:none!important;opacity:1;transform:none}'));
 assert.ok(!js.includes("querySelectorAll('.meta-benefits,#fee-truth"));
});
