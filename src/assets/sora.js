// Filters: any .filters group toggles items with a matching data-t
document.querySelectorAll('.filters').forEach(group=>{
  const items=document.querySelectorAll(group.dataset.target||'[data-t]');
  group.querySelectorAll('button').forEach(b=>b.addEventListener('click',()=>{
    group.querySelectorAll('button').forEach(x=>x.setAttribute('aria-pressed',x===b));
    items.forEach(p=>p.hidden=!(b.dataset.f==='all'||p.dataset.t.split(' ').includes(b.dataset.f)));
    document.querySelectorAll('[data-group]').forEach(g=>g.hidden=!g.querySelector('[data-t]:not([hidden])'));
  }));
  // Optional data-default="<filter>": start with that filter selected
  const d=group.dataset.default&&group.querySelector(`button[data-f="${group.dataset.default}"]`);
  if(d)d.click();
});

// The colour switch was removed: forget any choice saved by earlier visits.
try{localStorage.removeItem('theme')}catch(e){}

// Home page only: highlight the nav item of the section in view
const sections=document.querySelectorAll('body.home section[id]');
if(sections.length){
  const links=[...document.querySelectorAll('.nav a')];
  const io=new IntersectionObserver(es=>es.forEach(e=>{
    if(e.isIntersecting)links.forEach(l=>l.classList.toggle('active',l.dataset.section===e.target.id));
  }),{rootMargin:'-30% 0px -65% 0px'});
  sections.forEach(s=>io.observe(s));
}

// Project grids: on every visit show only half of the project images, picked at random.
// The others fall back to the line drawing underneath. The home page's chosen projects always keep their image.
const cardImgs=[...document.querySelectorAll('.project .ph img')].filter(img=>!img.closest('#projects'));
for(let i=cardImgs.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[cardImgs[i],cardImgs[j]]=[cardImgs[j],cardImgs[i]]}
cardImgs.slice(0,Math.floor(cardImgs.length/2)).forEach(img=>{img.hidden=true;img.removeAttribute('src')});

// Generative backgrounds: every [data-gen] panel gets two overlapping circles placed at random on each visit.
// Everything (base colour, circles, blend, grain) is painted ONCE into a single <canvas>, so the browser
// keeps one flat image instead of blending several big layers on every frame. Repainted only on resize
// or theme change. data-variants="a b cbw d e f" picks one variant at random; data-regen="<selector>" redraws.
const GEN={ // s: circle diameter (share of width) · x, y: where the first centre may fall (0–1)
  a:{s:[.38,.56],x:[.15,.6],y:[-.15,.35]},
  b:{s:[.5,.75],x:[.35,.85],y:[-.2,.4]},
  cbw:{s:[.38,.56],x:[.15,.65],y:[-.15,.35]},
  d:{s:[.4,.6],x:[.35,.75],y:[-.1,.4]},
  e:{s:[.45,.65],x:[.1,.6],y:[-.2,.3]},
  f:{s:[.16,.26],x:[.65,.82],y:[.75,1]}
};
const rnd=([a,b])=>a+Math.random()*(b-a);
const isDark=()=>{const t=document.documentElement.dataset.theme;return t?t==='dark':matchMedia('(prefers-color-scheme:dark)').matches};
// How each variant is painted: base colour, grain [opacity, blend], and per circle [gradient stops, blend, alpha, centred?]
function look(v){
  const C1='239,90,60',C2='243,154,69',C3='246,201,168';
  const L={
    a:{base:'#f4e4d8',grain:[1,'overlay'],c:[[[[0,`rgb(${C2})`],[.7,`rgb(${C1})`]],'multiply',1],[[[0,`rgb(${C3})`],[.75,`rgb(${C2})`]],'multiply',.9]]},
    b:{base:'#f7efe9',grain:[1,'overlay'],c:[[[[0,`rgba(${C1},1)`],[.7,`rgba(${C1},0)`]],'source-over',1,true],[[[0,`rgba(${C2},1)`],[.7,`rgba(${C2},0)`]],'multiply',1,true]]},
    cbw:{base:'#ffffff',grain:[.35,'multiply'],c:[[[[0,'#d9d9d9'],[.8,'#8a8a8a']],'multiply',1],[[[0,'#eeeeee'],[.8,'#a5a5a5']],'multiply',1]]},
    d:{base:'#ffffff',grain:[.3,'multiply'],lines:true},
    e:{base:'#0b0b0b',grain:[1,'soft-light'],c:[[[[0,`rgb(${C1})`],[.72,`rgba(${C1},.15)`]],'screen',1],[[[0,`rgb(${C2})`],[.72,`rgba(${C2},.1)`]],'screen',1]]},
    f:{base:'#ffffff',grain:[.28,'multiply'],c:[[[[0,`rgb(${C2})`],[.75,`rgb(${C1})`]],'multiply',1],[[[0,`rgb(${C3})`],[.75,`rgb(${C2})`]],'multiply',1]]}
  }[v];
  if(v==='b'&&isDark()){L.base='#0b0b0b';L.grain=[1,'soft-light'];L.c=L.c.map(c=>[c[0],'screen',c[2],c[3]])}
  return L;
}
let grainTile=null; // 128×128 grey noise, made once and reused by every panel
function grain(){
  if(grainTile)return grainTile;
  const g=document.createElement('canvas');g.width=g.height=128;
  const x=g.getContext('2d'),im=x.createImageData(128,128),d=im.data;
  for(let i=0;i<d.length;i+=4){const n=(Math.random()+Math.random())*127.5;d[i]=d[i+1]=d[i+2]=n;d[i+3]=(Math.random()+Math.random())*127.5} // grey and alpha both random, like the SVG noise it replaces
  x.putImageData(im,0,0);return grainTile=g;
}
function place(el){ // random layout, stored as fractions so a resize keeps the same composition
  const v=el.dataset.v,g=GEN[v],w=el.clientWidth||1,h=el.clientHeight||1;
  const s1=rnd(g.s)*w,s2=s1*rnd([.7,1]),x1=rnd(g.x)*w,y1=rnd(g.y)*h;
  const dist=(s1+s2)/2*rnd([.4,.7]); // closer than the sum of radii → they overlap
  let x2,y2,tries=0;
  do{const a=Math.random()*Math.PI*2;x2=x1+Math.cos(a)*dist;y2=y1+Math.sin(a)*dist}
  while(++tries<20&&(x2<w*.08||x2>w*.95||y2<-h*.25||y2>h*1.05));
  el._gen=[[x1/w,y1/h,s1/w,rnd([.25,.75]),rnd([.25,.75])],[x2/w,y2/h,s2/w,rnd([.25,.75]),rnd([.25,.75])]];
}
function paint(el){
  const cv=el.querySelector(':scope > canvas.bgc'),w=el.clientWidth,h=el.clientHeight;
  if(!cv||!w||!h)return;
  const dpr=Math.min(window.devicePixelRatio||1,1.5); // soft image: 1.5× is plenty and keeps memory low
  cv.width=Math.round(w*dpr);cv.height=Math.round(h*dpr);
  const x=cv.getContext('2d'),L=look(el.dataset.v);
  x.setTransform(dpr,0,0,dpr,0,0);
  x.globalCompositeOperation='source-over';x.globalAlpha=1;x.fillStyle=L.base;x.fillRect(0,0,w,h);
  const C=el._gen.map(([cx,cy,s,fx,fy])=>({cx:cx*w,cy:cy*h,r:s*w/2,fx,fy}));
  if(L.lines){ // D: two thin outlines, only the overlap filled
    x.save();x.beginPath();x.arc(C[0].cx,C[0].cy,C[0].r,0,7);x.clip();
    x.fillStyle='#ef5a3c';x.beginPath();x.arc(C[1].cx,C[1].cy,C[1].r,0,7);x.fill();x.restore();
    x.strokeStyle='#000';x.lineWidth=1/dpr*Math.max(1,Math.round(dpr));
    C.forEach(c=>{x.beginPath();x.arc(c.cx,c.cy,c.r,0,7);x.stroke()});
  }else L.c.forEach(([stops,op,alpha,centred],i)=>{
    const c=C[i];if(!c)return;
    // like CSS radial-gradient(circle at fx fy …): focal point inside the disc, reaching its farthest corner
    const px=centred?.5:c.fx,py=centred?.5:c.fy;
    const gx=c.cx-c.r+px*2*c.r,gy=c.cy-c.r+py*2*c.r,gr=2*c.r*Math.hypot(Math.max(px,1-px),Math.max(py,1-py));
    const gr8=x.createRadialGradient(gx,gy,0,gx,gy,gr);stops.forEach(([o,col])=>gr8.addColorStop(o,col));
    x.globalCompositeOperation=op;x.globalAlpha=alpha;x.fillStyle=gr8;
    x.beginPath();x.arc(c.cx,c.cy,c.r,0,7);x.fill();
  });
  x.setTransform(1,0,0,1,0,0); // grain in device pixels, one blend over the whole image
  x.globalCompositeOperation=L.grain[1];x.globalAlpha=L.grain[0];
  x.fillStyle=x.createPattern(grain(),'repeat');x.fillRect(0,0,cv.width,cv.height);
  x.globalCompositeOperation='source-over';x.globalAlpha=1;
}
const gens=[...document.querySelectorAll('[data-gen]')];
gens.forEach(el=>{
  const all=Object.keys(GEN),vs=el.dataset.variants?el.dataset.variants.split(' '):[all.find(k=>el.classList.contains(k))||'b'];
  const v=vs[Math.floor(Math.random()*vs.length)];
  el.classList.remove(...all);el.classList.add(v);el.dataset.v=v;
  if(!el.querySelector(':scope > canvas.bgc'))el.insertAdjacentHTML('afterbegin','<canvas class="bgc" aria-hidden="true"></canvas>');
  place(el);paint(el);
});
if(gens.length){
  let t;const again=()=>{clearTimeout(t);t=setTimeout(()=>gens.forEach(paint),150)}; // debounce: repaint once the size settles
  const ro=new ResizeObserver(again);gens.forEach(el=>ro.observe(el));
  new MutationObserver(()=>gens.forEach(paint)).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  matchMedia('(prefers-color-scheme:dark)').addEventListener('change',()=>gens.forEach(paint));
}
document.querySelectorAll('[data-regen]').forEach(b=>b.addEventListener('click',()=>document.querySelectorAll(b.dataset.regen).forEach(el=>{place(el);paint(el)})));

// Mondrian marks (proposals on /fons/): <svg data-mondrian="m1|m2|m3|m4"> is cut into rectangles by
// straight lines and a few cells take the colours of the background circles. New layout on every visit.
const MCOL=['#ef5a3c','#f39a45','#f6c9a8'];
function mondrian(svg){
  const v=svg.dataset.mondrian,W=40,H=72,U=4; // 4px grid keeps lines crisp
  const leaves=[],lines=[];
  if(v==='m2'){ // at most 3 columns and 3 rows: no more than two x and two y positions for the lines
    const xs=[],ys=[],maxLines=2+Math.floor(Math.random()*2); // 2–3 lines
    const pos=(arr,a,len)=>{ // reuse a position inside the rect, or a new one if fewer than two exist
      const inside=arr.filter(p=>p>a+6&&p<a+len-6);
      if(inside.length&&(arr.length>=2||Math.random()<.5))return inside[Math.floor(Math.random()*inside.length)];
      if(arr.length>=2||len<16)return null;
      const p=a+U*Math.round(len*(.3+Math.random()*.4)/U);arr.push(p);return p;
    };
    (function cut(x,y,w,h,first){
      if(lines.length>=maxLines||(!first&&lines.length>=2&&Math.random()<.3)){leaves.push([x,y,w,h]);return}
      const tryV=Math.random()<w/(w+h*.8);
      for(const vert of [tryV,!tryV]){
        const p=vert?pos(xs,x,w):pos(ys,y,h);
        if(p==null)continue;
        if(vert){lines.push([p,y,p,y+h]);const [r1,r2]=Math.random()<.5?[[x,y,p-x,h],[p,y,x+w-p,h]]:[[p,y,x+w-p,h],[x,y,p-x,h]];cut(...r1,false);cut(...r2,false)}
        else{lines.push([x,p,x+w,p]);const [r1,r2]=Math.random()<.5?[[x,y,w,p-y],[x,p,w,y+h-p]]:[[x,p,w,y+h-p],[x,y,w,p-y]];cut(...r1,false);cut(...r2,false)}
        return;
      }
      leaves.push([x,y,w,h]);
    })(0,0,W,H,true);
  }else (function cut(x,y,w,h,d){
    const canV=w>=16,canH=h>=16;
    if(d===0||(!canV&&!canH)||(d<3&&Math.random()<.25)){leaves.push([x,y,w,h]);return}
    const vert=canV&&(!canH||Math.random()<w/(w+h)); // long sides get cut more often
    const len=vert?w:h,at=U*Math.round((len*(.3+Math.random()*.4))/U);
    if(vert){lines.push([x+at,y,x+at,y+h]);cut(x,y,at,h,d-1);cut(x+at,y,w-at,h,d-1)}
    else{lines.push([x,y+at,x+w,y+at]);cut(x,y,w,at,d-1);cut(x,y+at,w,h-at,d-1)}
  })(0,0,W,H,3);
  const pick=n=>[...leaves].sort(()=>Math.random()-.5).slice(0,n);
  let fills='',extra='',stroke='var(--line)';
  if(v==='m1')fills=pick(1).map(([x,y,w,h])=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${MCOL[0]}"/>`).join('');
  if(v==='m2')fills=pick(Math.min(3,leaves.length-1)).map(([x,y,w,h],i)=>`<rect x="${x}" y="${y}" width="${w}" height="${h}" fill="${MCOL[i]}"/>`).join('');
  if(v==='m3')stroke=null; // coloured lines, no fills
  if(v==='m4'){ // two overlapping discs under the grid, like the backgrounds
    const r1=12+Math.random()*8,r2=r1*(.7+Math.random()*.3),cx=8+Math.random()*24,cy=14+Math.random()*44,a=Math.random()*6.28,d=(r1+r2)*.55;
    const id='mclip'+Math.random().toString(36).slice(2,8);
    extra=`<clipPath id="${id}"><rect width="${W}" height="${H}"/></clipPath><g clip-path="url(#${id})"><circle cx="${cx}" cy="${cy}" r="${r1}" fill="${MCOL[0]}"/><circle cx="${cx+Math.cos(a)*d}" cy="${cy+Math.sin(a)*d}" r="${r2}" fill="${MCOL[1]}" style="mix-blend-mode:multiply"/></g>`;
  }
  const ls=lines.map(([x1,y1,x2,y2],i)=>`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" style="stroke:${stroke||MCOL[i%2]}${stroke?'':';stroke-width:2'}"/>`).join('');
  svg.setAttribute('viewBox',`0 0 ${W} ${H}`);
  svg.innerHTML=extra+fills+ls;
}
document.querySelectorAll('svg[data-mondrian]').forEach(mondrian);
document.querySelectorAll('[data-remondrian]').forEach(b=>b.addEventListener('click',()=>document.querySelectorAll('svg[data-mondrian]').forEach(mondrian)));

// Logo mark (box next to the name, 56×72): one of the chosen line drawings, picked at random on every visit.
// Numbers are the ones on the "Logo box" proposals board.
const MARKS=[
  [[0,44,56,44],[6,0,40,72]],                 // 02 Horizon (same as the favicon)
  [[0,24,56,24],[28,24,28,72]],               // 05 T
  [[16,0,16,72],[40,0,40,72]],                // 07 Two verticals
  [[16,0,16,56],[16,56,56,56]],               // 09 L
  [[0,0,28,72],[28,72,56,0]],                 // 11 V
  [[0,72,28,32],[28,32,56,72]],               // 12 Roof
  [[0,40,56,0],[0,72,56,32]],                 // 17 Parallels
  [[36,0,36,72],[0,8,56,64]],                 // 19 Crossing
  [[0,40,56,40],[0,0,28,40],[28,40,56,0]],    // 21 Valley
  [[20,0,20,72],[0,52,56,52]],                // 22 Off-centre
  [[0,0,56,36],[56,36,0,72]]                  // 23 Arrow
];
const mark=document.getElementById('mark');
if(mark)mark.innerHTML=MARKS[Math.floor(Math.random()*MARKS.length)].map(([x1,y1,x2,y2])=>`<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}"/>`).join('');
