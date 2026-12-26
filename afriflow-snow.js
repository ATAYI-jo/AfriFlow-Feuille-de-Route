// Decorative snowfall. Keep the storefront controls above the snow.
(() => {
  'use strict';
  if (document.getElementById('afSnow')) return;
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  canvas.id = 'afSnow';
  canvas.setAttribute('aria-hidden', 'true');
  canvas.style.cssText = 'position:fixed;top:0;left:0;width:100%;height:100%;height:100dvh;pointer-events:none!important;z-index:34;user-select:none';
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const print = matchMedia('print');
  const { sin, exp, random, min, max } = Math;
  let density, w, h, floor, nextCheck, span, peak, flakes, frame, last, time = 0;
  const banks = [new Float32Array(65), new Float32Array(65)];

  // Cache a soft ice-blue fringe and a bright, slightly irregular core.
  const sprites = [0.26, 0.39, 0.48, 0.22].map(core => {
    const tile = document.createElement('canvas');
    tile.width = tile.height = 32;
    const c = tile.getContext('2d');
    const glow = c.createRadialGradient(14, 12, 0, 16, 16, 16);
    glow.addColorStop(0, '#fff');
    glow.addColorStop(core, '#fffffff5');
    glow.addColorStop(0.62, '#b6d2e768');
    glow.addColorStop(1, '#729ac000');
    c.fillStyle = glow;
    c.fillRect(0, 0, 32, 32);
    c.fillStyle = '#ffffffab';
    c.beginPath();
    c.arc(13, 14, core * 10, 0, Math.PI * 2);
    c.fill();
    return tile;
  });

  // Render the six-fold crystals once, including bevels for close views.
  function crystal(kind, resolution = 192) {
    const tile = document.createElement('canvas');
    tile.width = tile.height = resolution;
    const c = tile.getContext('2d');
    c.scale(resolution/240,resolution/240);
    c.translate(120,120);
    const ice = c.createLinearGradient(-70,-50,60,55);
    ice.addColorStop(0,'#e4faff');
    ice.addColorStop(.42,'#fff');
    ice.addColorStop(.65,'#8cc4e8');
    ice.addColorStop(1,'#f4ffff');
    function branch(len,r) {
      c.beginPath();
      c.moveTo(-r,0); c.lineTo(-r*.72,-len+r);
      c.lineTo(0,-len); c.lineTo(r*.72,-len+r); c.lineTo(r,0);
      c.closePath();
      c.fillStyle=ice; c.fill();
      c.fillStyle='#5487a87a';
      c.beginPath(); c.moveTo(0,0); c.lineTo(0,-len);
      c.lineTo(r*.72,-len+r); c.lineTo(r,0); c.fill();
      c.strokeStyle='white'; c.lineWidth=1.6;
      c.beginPath(); c.moveTo(0,0); c.lineTo(0,-len); c.stroke();
    }
    const rows = [
      [[24,27],[45,42],[59,32],[73,22],[87,13]],
      [[18,22],[39,34],[66,38],[80,21]],
      [[30,24],[47,41],[70,28],[92,12]]
    ][kind];
    for(let i=0;i<6;i++) {
      branch(109,kind===1?6:4.7);
      for(const [at,len] of rows) {
        for(const sign of [-1,1]) {
          c.save(); c.translate(0,-at); c.rotate(sign*Math.PI/3);
          branch(len,kind===2?4.6:3.3);
          if(len>31) {
            c.translate(0,-len*.52); c.rotate(-sign*Math.PI/3);
            branch(15,2.1);
          }
          c.restore();
        }
      }
      c.rotate(Math.PI/3);
    }
    for(const radius of [kind===1?30:19,10]) {
      c.beginPath();
      for(let j=0;j<6;j++) {
        c.lineTo(radius*sin(j*Math.PI/3),-radius*Math.cos(j*Math.PI/3));
      }
      c.closePath(); c.lineWidth=radius===10?3:5;
      c.strokeStyle=ice; c.stroke();
    }
    // Bake a soft blue rim once per crystal so white branches read on ivory.
    const shaded = document.createElement('canvas');
    shaded.width = shaded.height = resolution;
    const layer = shaded.getContext('2d');
    layer.shadowColor = 'rgba(38, 89, 124, .56)';
    layer.shadowBlur = resolution * .045;
    layer.shadowOffsetY = resolution * .012;
    layer.filter = 'blur(1.65px)';
    layer.drawImage(tile, 0, 0);
    return shaded;
  }
  const crystals = [0,1,2].map(k=>crystal(k));

  // Only the small launcher receives events during ordinary browsing.
  const host = document.createElement('div');
  host.id = 'afWinter';
  host.style.cssText = 'position:fixed;left:calc(8px + env(safe-area-inset-left));bottom:12px;z-index:36;width:42px;height:42px';
  const root = host.attachShadow({mode:'open'});
  root.innerHTML = `<style>
    button,output{font:600 13px/1.3 system-ui;color:#123e35}
    button{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:42px;border:1px solid #c5dbe2;border-radius:22px;background:#f6fbff;cursor:pointer;padding:0 12px}
    button:focus-visible{outline:3px solid #df9223}
    #start{width:42px;padding:0;color:#255a71;box-shadow:0 3px 12px #163c462b}
    dialog{position:fixed;inset:0;margin:0;padding:0;border:0;width:100%;height:100%;max-width:none;max-height:none;background:transparent;overflow:hidden}
    dialog::backdrop{background:#092c3c17}
    #field{position:absolute;inset:0;touch-action:none;cursor:crosshair;user-select:none;-webkit-touch-callout:none}
    section{position:absolute;top:max(8px,env(safe-area-inset-top));left:50%;transform:translateX(-50%);background:#fffffff7;padding:7px;border-radius:24px;box-shadow:0 4px 24px #00283b40;max-width:94vw;width:max-content;text-align:center}
    output{display:block;padding:3px 5px 8px;font-size:12px}
    button[aria-pressed=true]{color:white;background:#104b38}
    #end{width:42px;font-size:21px}
    @media(max-width:350px){button{padding:0 7px;font-size:12px}}
  </style>
  <button id="start" type="button" aria-label="Jouer avec la neige" title="Jouer avec la neige"><svg width="26" height="26" viewBox="-16 -16 32 32" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.7" aria-hidden="true">${Array.from({length:6},(_,i)=>'<path transform="rotate('+60*i+')" d="M0 0V-14 M-4 -11L0 -7L4 -11 M-2 -4L2 -4"/>').join('')}</svg></button>
  <dialog aria-label="Jouer avec la neige"><div id="field"></div><section>
  <output></output>
  <button id="sweep" aria-pressed="true" autofocus>Balayer</button>
  <button id="build" aria-pressed="false">Bonhomme</button>
  <button id="end" aria-label="Quitter le jeu">×</button>
  </section></dialog>`;
  const el = selector => root.querySelector(selector);
  const dialog = el('dialog'), field = el('#field'), status = el('output');
  const cover = new WeakMap(), people = [], dust = [];
  let ledges = [], tool = 'sweep', finger = null, collected = 0;
  banks.forEach(b => b.fill(.36));

  // Track only visible controls. Preserve their snow when they leave the viewport.
  let candidates=[];
  const spills=[];
  function corner(value,width,height) {
    const [a,b=a]=value.split(/\s+/);
    const length=(s,size)=>s.endsWith('%')?parseFloat(s)*size/100:parseFloat(s)||0;
    const rx=length(a,width),ry=length(b,height);
    const scale=min(1,width/(2*rx||1),height/(2*ry||1));
    return {rx:rx*scale,ry:ry*scale};
  }
  function geometry(node,r) {
    const style=getComputedStyle(node);
    const left=corner(style.borderTopLeftRadius,r.width,r.height);
    const right=corner(style.borderTopRightRadius,r.width,r.height);
    const start=max(1,left.rx*.42),end=max(1,right.rx*.42);
    const width=r.width-start-end;
    const arc=(distance,c)=>distance>=c.rx?0:
      c.ry*(1-Math.sqrt(max(0,1-(1-distance/c.rx)**2)));
    const offsets=new Float32Array(49);
    for(let i=0;i<=48;i++) {
      const px=start+width*i/48;
      offsets[i]=max(arc(px,left),arc(r.width-px,right));
    }
    return {start,width,offsets,w:r.width,h:r.height};
  }
  function scan() {
    if(dialog.open) return;
    if(drawerOpen){candidates=[];track();return;}
    const under=document.elementsFromPoint(29,h-parseFloat(host.style.bottom)-21).find(n=>n!==host && n.closest('button,a,input,select,textarea,[role=button]'));
    host.style.left=under?'auto':'calc(8px + env(safe-area-inset-left))';
    host.style.right=under?'calc(8px + env(safe-area-inset-right))':'auto';
    candidates=Array.from(document.querySelectorAll('button:not([hidden]):not(:disabled)'))
      .filter(node=>!node.closest('#side, dialog, .afm-customer-dock, [aria-hidden=true]'));
    track(true);
  }
  // Paint in button coordinates so compositor scrolling moves both together.
  function detach(b) {
    b.layer?.remove();
    if(b.positioned && b.node.style.position==='relative')
      b.node.style.position=b.previous;
    b.positioned=false;
  }
  function attach(b,node,r) {
    const style=getComputedStyle(node);
    if(style.position==='static') {
      b.previous=node.style.position;
      node.style.position='relative';
      b.positioned=true;
    }
    const layer=b.layer ||= document.createElement('canvas');
    layer.setAttribute('aria-hidden','true');
    layer.className='af-button-snow';
    const scale=min(2,devicePixelRatio||1);
    const width=node.offsetWidth || r.width;
    const inset=style.overflowY==='visible'?12:0;
    layer.style.cssText='position:absolute!important;pointer-events:none!important;display:block!important;max-width:none!important;margin:0!important;padding:0!important;border:none!important;'+
      'left:'+(-node.clientLeft)+'px!important;top:'+(-node.clientTop-inset)+'px!important;width:'+width+'px!important;height:16px!important';
    const pixels=Math.ceil(width*scale);
    if(layer.width!==pixels || layer.height!==16*scale) {
      layer.width=pixels;layer.height=Math.round(16*scale);
    }
    b.local=layer.getContext('2d');
    b.local.setTransform(layer.width/r.width,0,0,layer.height/16,0,0);
    b.base=inset?12.65:Math.min(7,r.height*.19);
    b.node=node;
    if(layer.parentNode!==node) node.appendChild(layer);
  }
  function track(refresh=false) {
    const visible=[];
    for(const node of candidates) {
      if(node.closest("#side"))continue;
      const r=node.getBoundingClientRect();
      if(r.width<38 || r.height<28 || r.height>94 || r.top<0 ||
         r.top>floor-6 || r.right<1 || r.left>=w) continue;
      const hit=document.elementFromPoint(r.left+r.width/2,r.top+6);
      if(!node.contains(hit)) continue;
      let b=cover.get(node);
      if(!b) {
        b={snow:Float32Array.from({length:25},()=>.17+random()*.10),
          phase:random()*6.28,side:random()<.5?-1:1,next:time+5+random()*5};
        cover.set(node,b);
      }
      if(refresh || b.w!==r.width || b.h!==r.height || b.layer?.parentNode!==node) {
        Object.assign(b,geometry(node,r));
        attach(b,node,r);
      }
      b.x=r.left+b.start;
      b.y=r.top+.65;
      visible.push(b);
      if(visible.length===35) break;
    }
    for(const b of ledges) if(!visible.includes(b)) detach(b);
    ledges=visible;
  }
  function heightAt(b,i) {
    const k=i>>1;
    const load=i%2?(b.snow[k]+b.snow[k+1])*.5:b.snow[k];
    return load*(7+1.1*sin(i*.41+b.phase)+.65*sin(i*.8))*min(1,i/5,(48-i)/5);
  }
  function cap(b,dt) {
    const {width,snow,offsets}=b;
    const ctx=b.local,x=b.start,y=b.base;
    ctx.clearRect(0,0,b.w,16);
    for(let i=0;i<=24;i++)
      snow[i]=min(1,snow[i]+dt*(.043+.009*sin(i*.7+b.phase)));
    // Shed a small section at a time, leaving a gap that fills up again.
    if(time>=b.next && spills.length<24) {
      const k=b.side<0?3:21;
      if(snow[k]>.46) {
        const mass=snow[k];
        for(let j=k-3;j<=k+3;j++) snow[j]*=.18+.2*Math.abs(j-k);
        for(let j=0;j<4;j++) spills.push({
          x:b.x+width*k/24,y:b.y+offsets[k*2]-2,
          vx:b.side*(24+random()*34),vy:random()*12,
          size:j===0?3+mass*3:1.4+random()*2, age:0
        });
        b.side*=-1;b.next=time+6+random()*7;
      } else b.next=time+1;
    }
    ctx.beginPath();
    for(let i=0;i<=48;i++) {
      const px=x+i*width/48,py=y+offsets[i]-heightAt(b,i);
      if(i===0) ctx.moveTo(px,py); else ctx.lineTo(px,py);
    }
    for(let i=48;i>=0;i--) ctx.lineTo(x+i*width/48,y+offsets[i]);
    ctx.closePath();
    const shade=ctx.createLinearGradient(0,y-5,0,y+3);
    shade.addColorStop(0,'#fff');shade.addColorStop(.65,'#edf7ff');shade.addColorStop(1,'#b1cee3');
    ctx.fillStyle=shade;ctx.shadowColor='#315a724d';ctx.shadowBlur=2;
    ctx.fill();ctx.shadowBlur=0;
  }
  function fallingSnow(dt) {
    for(let i=spills.length-1;i>=0;i--) {
      const f=spills[i],old=f.y;
      f.age+=dt;f.vy+=410*dt;f.x+=f.vx*dt;f.y+=f.vy*dt;
      const side=f.x<w/2?0:1,u=(side?w-f.x:f.x)/span;
      const ledge=f.age>.22 && landing(f.x,old,f.y);
      if(ledge || f.y>=floor-depth(side,u) || f.x<0 || f.x>w) {
        if(ledge) deposit(ledge,f.x,.23);
        else if(u>=0 && u<1) banks[side][Math.round(64*u)]+=.15;
        if(f.size>3.5) puff(f.x,min(f.y,floor));
        spills.splice(i,1);
        continue;
      }
      ctx.fillStyle='#f8fcff';ctx.strokeStyle='#8baec78c';ctx.lineWidth=.85;
      ctx.beginPath();ctx.ellipse(f.x,f.y,f.size,f.size*.73,f.age*6,0,Math.PI*2);
      ctx.fill();ctx.stroke();
    }
  }
  function landing(x,old,y) {
    for(const b of ledges) {
      if(x<b.x || x>b.x+b.width || y<b.y-10 || old>b.y+16) continue;
      const i=Math.round(48*(x-b.x)/b.width);
      const top=b.y+b.offsets[i]-heightAt(b,i);
      if(old<top && y>=top) return b;
    }
  }
  function deposit(b,x,amount) {
    const k=Math.round(24*(x-b.x)/b.width);
    for(let j=max(0,k-2);j<=min(24,k+2);j++)
      b.snow[j]=min(1,b.snow[j]+amount/(1+Math.abs(k-j)));
  }
  function puff(x,y) {
    for(let i=0;i<7 && dust.length<90;i++)
      dust.push({x,y,vx:random()*106-53,vy:-25-random()*64,life:.52});
  }
  function brush(x,y,direct=false) {
    let amount=0;
    function clear(row,i) { amount+=row[i]; row[i]=0; }
    for(const b of ledges) if(Math.abs(y-b.y)<(direct?17:28))
      for(let i=0;i<25;i++) if(Math.abs(x-b.x-i*b.width/24)<28) clear(b.snow,i);
    if(y>floor-peak-30 && (!direct || y<=floor+4)) for(let j=0;j<=64;j++){
      if(Math.abs(x-j*span/64)<32) clear(banks[0],j);
      if(Math.abs(w-x-j*span/64)<32) clear(banks[1],j);
    }
    if(!direct) for(let i=balls.length-1;i>=0;i--) {
      const b=balls[i];
      if(Math.hypot(b.x-x,b.y-y)<radius(b)+14) {
        amount+=b.mass; balls.splice(i,1);
      }
    }
    if(!direct) for(let i=people.length-1;i>=0;i--){
      const p=people[i];
      if(Math.hypot(x-p.x*w,y-p.y*floor+36)<44) {
        people.splice(i,1); amount+=6;
      }
    }
    if(amount>0) {
      if(!direct || amount>.12) puff(x,y);
      if(direct && stroke) stroke.mass+=amount;
      else if(direct) {
        // Keep recently swept powder available when the mouse approaches a pile.
        const now=performance.now();
        const nearby=loose && now-loose.time<650 && Math.hypot(x-loose.x,y-loose.y)<55;
        loose={x,y,time:now,mass:min(32,amount+(nearby?loose.mass:0))};
      } else collected=min(40,collected+amount);
      if(!direct) status.textContent='Neige ramassée · Choisis Bonhomme';
    }
    return amount>0;
  }
  // A return stroke packs the loose powder, a single pass just sweeps.
  const balls=[];
  const grain=Array.from({length:85},()=>{
    const angle=random()*Math.PI*2,r=Math.sqrt(random())*.94;
    return [r*Math.cos(angle),r*sin(angle),.015+.054*random()];
  });
  const radius=b=>min(32,9*Math.cbrt(b.mass));
  function roll(p) {
    const s=stroke;
    const dx=p.x-s.last.x;
    if(!s.ball) {
      if(!s.direction && Math.abs(p.x-s.start.x)>=14) {
        s.direction=Math.sign(p.x-s.start.x);
        s.edge=p.x;
      }
      if(!s.direction) return;
      if((p.x-s.edge)*s.direction>0) s.edge=p.x;
      if((s.edge-p.x)*s.direction<12 || s.mass<.35) return;
      s.ball={mass:0,angle:0};
      balls.push(s.ball);
      if(balls.length>8) balls.shift();
    }
    const b=s.ball;
    b.mass+=s.mass;
    s.mass=0;
    b.age=0;
    const r=radius(b);
    b.angle+=dx/r;
    b.x=max(r,min(w-r,p.x));
    b.y=max(r,min(floor-r,p.y-r-(s.touch?15:3)));
    s.hit=true;
  }
  function drawBalls(dt) {
    for(let i=balls.length-1;i>=0;i--) {
      const b=balls[i];
      if(stroke?.ball!==b) b.age+=dt;
      if(b.age>45){ balls.splice(i,1);continue; }
      const r=radius(b)*min(1,(45-b.age)/10);
      ctx.save();
      ctx.translate(b.x,b.y);
      const shade=ctx.createRadialGradient(-r*.36,-r*.45,0,0,0,r);
      shade.addColorStop(0,'#fff');
      shade.addColorStop(.52,'#eff9ff');
      shade.addColorStop(.84,'#c6deef');
      shade.addColorStop(1,'#93b7d2');
      ctx.shadowColor='#204a6155';ctx.shadowBlur=5;ctx.shadowOffsetY=3;
      ctx.fillStyle=shade;
      ctx.beginPath();ctx.arc(0,0,r,0,Math.PI*2);ctx.fill();
      ctx.shadowColor='transparent';
      ctx.rotate(b.angle);
      for(const [x,y,size] of grain) {
        ctx.fillStyle=size>.044?'#ffffff96':'#6089ae40';
        ctx.beginPath();ctx.arc(x*r,y*r,size*r,0,Math.PI*2);ctx.fill();
      }
      ctx.restore();
    }
  }

  // Observe native gestures without taking pointer capture or changing touch-action.
  // Touch events keep reporting the stroke after a browser takes over a pan.
  let stroke=null, hover=null, release=null, loose=null, lastTap=null;
  function resetSweep() { stroke=hover=release=null; }
  function sweepLine(a,b) {
    const dx=b.x-a.x,dy=b.y-a.y;
    const steps=min(120,max(1,Math.ceil(Math.hypot(dx,dy)/12)));
    let hit=false;
    for(let i=0;i<=steps;i++)
      if(brush(a.x+dx*i/steps,a.y+dy*i/steps,true)) hit=true;
    return hit;
  }
  function directMove(e) {
    if(drawerOpen || dialog.open || !canvas.isConnected || (e.target===host && !stroke)) { resetSweep(); return; }
    const touch=e.type.startsWith('touch');
    if(!touch && (e.pointerType==='touch' || !e.isPrimary)) return;
    if(touch && e.touches.length>1) {resetSweep();return;}
    const source=touch?e.changedTouches[0]:e;
    if(!source) return;
    const p={x:source.clientX,y:source.clientY};
    if(e.type==='touchstart' || e.type==='pointerdown') {
      resetSweep();
      if((!touch && e.button!==0) || e.target.closest?.('input,textarea,select,[contenteditable=true],[role=slider]')) return;
      const ball=balls.slice().reverse().find(b=>Math.hypot(p.x-b.x,p.y-b.y)<radius(b)+6);
      // Double toucher sur une boule : elle éclate en particules de neige.
      if(ball) {
        const now=performance.now();
        if(lastTap && lastTap.ball===ball && now-lastTap.time<380) {
          lastTap=null;
          balls.splice(balls.indexOf(ball),1);
          for(let i=0;i<26 && dust.length<140;i++) {
            const a=random()*Math.PI*2, v=40+random()*130;
            dust.push({x:ball.x,y:ball.y,vx:Math.cos(a)*v,vy:Math.sin(a)*v-40,life:.7});
          }
          return;
        }
        lastTap={ball,time:now};
      }
      const mass=!touch && loose && performance.now()-loose.time<900 &&
        Math.hypot(p.x-loose.x,p.y-loose.y)<55 ? loose.mass : 0;
      loose=null;
      stroke={start:p,last:p,touch,ball,mass,button:e.target.closest?.('button,a[href],[role=button]')};
      return;
    }
    const end=e.type==='touchend'||e.type==='pointerup';
    if(!stroke) {
      // A mouse can brush powder away with a simple pass, without clicking.
      if(!touch && !end && e.buttons===0) {
        const now=performance.now();
        if(hover && now-hover.time<100) sweepLine(hover,p);
        hover={...p,time:now};
      }
      return;
    }
    if(touch!==stroke.touch) return;
    const dx=Math.abs(p.x-stroke.start.x),dy=Math.abs(p.y-stroke.start.y);
    if(!stroke.active && max(dx,dy)>=(touch?10:6)) {
      if(touch && dy>dx) {stroke=null;return;}
      stroke.active=true;
    }
    if(stroke.active) {
      if(sweepLine(stroke.last,p)) stroke.hit=true;
      roll(p);
      stroke.last=p;
    }
    if(end) {
      // Some browsers synthesize a click after dragging across the same button.
      if(!stroke.ball) collected=min(40,collected+stroke.mass);
      if(stroke.hit && stroke.button)
        release={button:stroke.button,time:performance.now()};
      stroke=null;
    }
  }
  function afterDrag(e) {
    if(!release || !e.isTrusted || !e.detail) return;
    const last=release;
    release=null;
    if(performance.now()-last.time<420 && last.button.contains(e.target)) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  }
  const gestures=['pointerdown','pointermove','pointerup','touchstart','touchmove','touchend'];
  function directEvents(enabled) {
    resetSweep();
    const method=enabled?'addEventListener':'removeEventListener';
    for(const name of gestures) window[method](name,directMove,{capture:true,passive:true});
    for(const name of ['touchcancel','blur']) window[method](name,resetSweep);
    window[method]('pointercancel',cancelPointer,true);
    window[method]('click',afterDrag,true);
  }
  function cancelPointer(e) {
    if(e.pointerType!=='touch') resetSweep();
  }

  function choose(mode) {
    tool=mode;
    for(const id of ['sweep','build']) el('#'+id).setAttribute('aria-pressed',String(mode===id));
    status.textContent=mode==='sweep'?'Glisse sur les boutons ou les tas de neige':'Touche l’écran pour placer un bonhomme';
  }
  el('#start').onclick=()=>{
    scan(); choose('sweep'); dialog.showModal(); el('#start').style.visibility='hidden';
  };
  el('#end').onclick=()=>dialog.close();
  dialog.onclose=()=>{
    finger=null;nextCheck=0;el('#start').style.visibility='';
    if(host.isConnected) el('#start').focus({preventScroll:true});
  };
  field.onwheel=e=>e.preventDefault();
  el('#build').onclick=()=>choose('build');
  el('#sweep').onclick=()=>choose('sweep');
  field.onpointerdown=e=>{
    if(!e.isPrimary || e.button!==0) return;
    field.setPointerCapture(e.pointerId);
    finger={id:e.pointerId,x:e.clientX,y:e.clientY};
    if(tool==='sweep') brush(finger.x,finger.y);
  };
  field.onpointermove=e=>{
    if(finger?.id!==e.pointerId || tool!=='sweep') return;
    const dx=e.clientX-finger.x,dy=e.clientY-finger.y;
    const steps=max(1,Math.ceil(Math.hypot(dx,dy)/14));
    for(let i=1;i<=steps;i++) brush(finger.x+dx*i/steps,finger.y+dy*i/steps);
    finger.x=e.clientX;finger.y=e.clientY;
  };
  field.onpointercancel=()=>{finger=null;};
  field.onpointerup=e=>{
    if(finger?.id!==e.pointerId) return;
    finger=null;
    if(tool!=='build') return;
    // Use brushed snow first, then scoop from the deeper bank.
    if(collected<3) {
      for(const row of banks) {
        for(let i=0;i<row.length && collected<3;i++) {
          const scoop=min(row[i],.13);
          row[i]-=scoop; collected+=scoop;
        }
      }
    }
    if(collected<3) {status.textContent='Balaye un peu de neige pour en ramasser';return;}
    collected-=3;
    const x=max(31,min(w-31,e.clientX)), y=max(90,min(floor,e.clientY+36));
    if(people.length===6) people.shift();
    people.push({x:x/w,y:y/floor,age:0});
    puff(x,y-8);
    status.textContent='Balaye un bonhomme pour le retirer';
  };

  function snowman(p,dt) {
    p.age+=dt;
    ctx.save();
    ctx.translate(p.x*w,p.y*floor);
    const scale=min(1,p.age*4);
    ctx.scale(scale,scale);
    function disc(x,y,r,fill) {
      ctx.fillStyle=fill;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();
    }
    function ball(y,r) {
      const g=ctx.createRadialGradient(-r*.34,y-r*.44,1,0,y,r);
      g.addColorStop(0,'white');g.addColorStop(.67,'#eaf7ff');g.addColorStop(1,'#9bbbd0');
      disc(0,y,r,g);
    }
    ctx.lineWidth=2;ctx.strokeStyle='#70503b';ctx.lineCap='round';
    for(const sign of [-1,1]){
      ctx.beginPath();ctx.moveTo(sign*9,-37);ctx.lineTo(sign*28,-49);
      ctx.moveTo(sign*22,-45);ctx.lineTo(sign*23,-52);ctx.stroke();
    }
    ball(-17,18);ball(-39,14);ball(-59,12);
    ctx.fillStyle='#aa392d';ctx.fillRect(-12,-51,24,5);ctx.fillRect(5,-50,5,14);
    for(const y of [-40,-31,-21]) disc(0,y,1.8,'#183743');
    for(const x of [-4,4]) disc(x,-61,1.55,'#183743');
    ctx.fillStyle='#e77820';ctx.beginPath();ctx.moveTo(-1,-59);ctx.lineTo(10,-56);ctx.lineTo(-1,-55);ctx.fill();
    ctx.fillStyle='#154537';ctx.fillRect(-9,-78,18,11);ctx.fillRect(-14,-69,28,4);
    ctx.fillStyle='#eab750';ctx.fillRect(-9,-72,18,3);
    ctx.restore();
  }

  function resize() {
    const oldW=w,oldH=h;
    const box=canvas.getBoundingClientRect();
    w=max(1,box.width);
    h=max(1,box.height);
    nextCheck = scanAt = 0;
    density=devicePixelRatio;
    const scale = min(density, 2, Math.sqrt(3200000 / (w*h)));
    if(canvas.width!==Math.ceil(w*scale)) canvas.width=Math.ceil(w*scale);
    if(canvas.height!==Math.ceil(h*scale)) canvas.height=Math.ceil(h*scale);
    ctx.setTransform(canvas.width/w, 0, 0, canvas.height/h, 0, 0);
    span = min(265, w * 0.29);
    peak = min(w < 650 ? 22 : 44, h * 0.055);
    if(flakes && Math.abs(w-oldW)<64 && Math.abs(h-oldH)<180) {
      for(const f of flakes) {
        f.x*=w/oldW;
        if(f.y>h) f.y-=oldH;
      }
      return;
    }
    flakes = Array.from({length: min(185, Math.ceil(w*h/7800)+18)}, () => {
      const z = random() ** 1.5;
      return {x:random()*w, y:random()*h, z, phase:random()*6.28,
        speed: 24 + 59*z + random()*15, size: 3 + 9*z,
        sprite:sprites[Math.floor(z*3.2)]};
    });
    const count = min(16, max(6, Math.ceil(w/100)));
    for(let i=0;i<count;i++) {
      const side = i%2;
      const lane = (0.09+random()*0.16)*w;
      flakes.push({x:side?w-lane:lane, y:(i+0.5)*h/count,
        speed:43+random()*21, size:min(54,w*.121)*(0.64+random()*.36),
        phase:random()*6.28, z:1, spin:(random()-.5)*.8,
        sprite:crystals[i%3], near:true});
    }
  }

  function depth(side, u) {
    if (u >= 1) return 0;
    const i = u * 64, k = Math.floor(i), b = banks[side];
    const deposit = b[k] + (b[k+1]-b[k])*(i-k);
    const slope = (1-u)**1.36 * (0.91 + 0.14*sin(16*u+side*4) + 0.045*sin(37*u+side));
    return peak * slope * (1-exp(-deposit));
  }

  function drawBank(side) {
    ctx.save();
    if (side) { ctx.translate(w,0); ctx.scale(-1,1); }
    ctx.translate(0,floor);
    const shade = ctx.createLinearGradient(0,-peak,0,0);
    shade.addColorStop(0,'#fff');
    shade.addColorStop(0.63,'#e5f5ff');
    shade.addColorStop(1,'#a9cee7e6');
    ctx.fillStyle = shade;
    ctx.beginPath();
    ctx.moveTo(-2,2);
    for (let x=0; x<=span; x++) {
      const grain = (0.48*sin(x*1.6)+0.4*sin(x*0.52+side))*(1-x/span);
      ctx.lineTo(x,-depth(side,x/span)+grain);
    }
    ctx.lineTo(span,2);
    ctx.shadowColor = '#35638755';
    ctx.shadowBlur = 4;
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = '#ffffff88';
    ctx.lineWidth = 2;
    ctx.restore();
  }

  function tick(now) {
    frame = requestAnimationFrame(tick);
    // A scrollbar can change the CSS width of the canvas without window.resize.
    // Reconcile before drawing, so resizing never clears an already painted frame.
    if (viewportDirty || moving || now>=nextCheck) alignViewport();
    const box=canvas.getBoundingClientRect();
    const resized=density!==devicePixelRatio || box.width!==w || box.height!==h;
    if(resized) resize();
    if (!resized && !moving && now-last < 31) return;
    const dt = min(0.08,(now-last)/1000);
    last = now;
    time += dt;
    ctx.clearRect(0,0,w,h);
    // The mobile dock is mounted independently when switching views.
    if (now >= nextCheck) {
      nextCheck = now + 400;
      const dock = document.querySelector('body.af-market-mode > nav.afm-customer-dock:not([hidden]):not([aria-hidden="true"])');
      const box = dock?.getBoundingClientRect();
      floor = box?.height && box.height<=min(150,h*.28) && Math.abs(box.bottom-h)<=3 &&
          box.top<h && getComputedStyle(dock).visibility!=='hidden' && getComputedStyle(dock).opacity!=='0'
        ? Math.round(box.top + 1) : h;
      host.style.bottom=(h-floor+8)+'px';
    }
    if(now>=scanAt) {scanAt=now+650;scan();}
    else if(moving && !dialog.open) track();
    moving=false;
    for (const row of banks) for(let j=0;j<65;j++) row[j]=min(4,row[j]+dt/33);
    for(const b of ledges) cap(b,dt);
    const wind = 7 + 16*sin(time*0.43) + 6*sin(time*1.13);
    for (const f of flakes) {
      const sway = sin(time*(1.1+f.z)+f.phase);
      f.x += dt*(wind*(0.6+f.z)+13*sway)*(f.near ? .38 : 1);
      if (f.near) {
        const margin = f.size*.8;
        f.x += dt*1.6*(max(0,margin-f.x)-max(0,margin-w+f.x));
      }
      else if (f.x < 0) f.x += w;
      else if (f.x >= w) f.x -= w;
      const previousY=f.y;
      f.y += dt*(f.speed + 5*sway);
      if(!f.near && f.z>.38) {
        const surface=landing(f.x,previousY,f.y);
        if(surface) {
          deposit(surface,f.x,.1);
          f.y=-10; f.x=random()*w;
          continue;
        }
      }
      const side = f.x < w/2 ? 0 : 1;
      const u = (side ? w-f.x : f.x)/span;
      if (f.y >= floor-depth(side,u)) {
        if (u < 1) {
          const k = Math.round(u*64);
          for (let j=max(0,k-8); j<=min(64,k+8); j++)
            banks[side][j] += (0.07+0.12*f.z)*exp(-((j-k)**2)/24);
        }
        f.y = -f.size;
        f.x = random()*w;
        if(f.near) {
          const lane = w*(.06+random()*.22);
          f.x = random()<.5 ? lane : w-lane;
        }
        continue;
      }
      ctx.globalAlpha = (0.46+0.46*f.z)*(1-(f.near ? 0.32 : 0.46)*min(1,u))*(0.94+0.06*sway);
      const d = f.size;
      if (f.near) {
        ctx.save();
        ctx.globalAlpha *= min(1,(floor-depth(side,u)-f.y)/(d*.6));
        ctx.translate(f.x,f.y);
        ctx.imageSmoothingQuality = 'high';
        ctx.rotate(f.phase+time*f.spin+.21*sway);
        ctx.scale(1,.86+.13*sin(time*1.6+f.phase));
        ctx.drawImage(f.sprite,-d/2,-d/2,d,d);
        ctx.restore();
      } else ctx.drawImage(f.sprite,f.x-d/2,f.y-d/2,d,d);
    }
    ctx.globalAlpha = 1;
    fallingSnow(dt);
    drawBank(0);
    drawBank(1);
    drawBalls(dt);
    for(const p of people) snowman(p,dt);
    for(let i=dust.length-1;i>=0;i--){
      const d=dust[i];
      d.life-=dt;
      if(d.life<=0){dust.splice(i,1);continue;}
      d.x+=d.vx*dt;d.y+=d.vy*dt;d.vy+=230*dt;
      ctx.globalAlpha=d.life/.52;
      ctx.drawImage(sprites[1],d.x-4,d.y-4,8,8);
    }
    ctx.globalAlpha=1;
  }

  let scanAt=0,moving=false;
  function followScroll() {
    if(!dialog.open) {moving=true;stroke=loose=null;}
  }
  // Keep the drawer clear, including its translucent areas and its animation.
  const sidebar=document.getElementById('side');
  let drawerOpen=false,viewportDirty=true,shift=0;
  function alignDrawer() {
    drawerOpen=!!sidebar?.classList.contains('on');
    if(drawerOpen){
      resetSweep();
      candidates=[];track();
    }
    host.style.visibility=drawerOpen?'hidden':'';
    canvas.style.clipPath=drawerOpen?'inset(0 0 0 '+Math.ceil(sidebar.getBoundingClientRect().width)+'px)':'';
    scanAt=0;
  }
  const drawerChanges=new MutationObserver(alignDrawer);
  const probe=document.createElement('div');
  probe.setAttribute('aria-hidden','true');
  probe.style.cssText='position:fixed;inset:0 auto 0 0;width:0;pointer-events:none;visibility:hidden';
  const ruler=document.createElement('div');
  ruler.style.cssText='height:100%;height:100dvh';
  probe.append(ruler);
  const standalone=matchMedia('(display-mode: standalone)');
  const mobileViewport=matchMedia('(pointer:coarse)');
  function alignViewport(){
    viewportDirty=false;
    const vv=window.visualViewport;
    const normal=!vv || Math.abs(vv.scale-1)<.02;
    const mobile=mobileViewport.matches||standalone.matches||navigator.standalone;
    const layout=probe.getBoundingClientRect().height;
    // A standalone WebKit view can retain a keyboard-sized fixed layer.
    // Reconcile against the current window without chasing pinch zoom.
    let target=ruler.getBoundingClientRect().height||layout;
    const typing=document.activeElement?.matches('input,textarea,[contenteditable="true"]');
    if(mobile && normal && !typing)target=max(target,window.innerHeight,vv?.height||0);
    if(!mobile||!normal||typing)target=layout;
    const delta=Math.round(target-layout);
    if(delta!==shift){
      shift=delta;
      if(shift)document.documentElement.style.setProperty('--af-bottom-shift',shift+'px');
      else document.documentElement.style.removeProperty('--af-bottom-shift');
    }
    const size=target>0?target+'px':'100%';
    if(canvas.style.height!==size)canvas.style.height=size;
    if(drawerOpen)canvas.style.clipPath='inset(0 0 0 '+Math.ceil(sidebar.getBoundingClientRect().width)+'px)';
  }
  function viewportChanged(){viewportDirty=true;nextCheck=0;scanAt=0;}
  for(const name of ['resize','orientationchange','pageshow','focusin','focusout'])
    window.addEventListener(name,viewportChanged,{passive:true});
  window.visualViewport?.addEventListener('resize',viewportChanged,{passive:true});
  window.visualViewport?.addEventListener('scroll',viewportChanged,{passive:true});
  function sync() {
    cancelAnimationFrame(frame);
    directEvents(false);
    drawerChanges.disconnect();

    document.removeEventListener('scroll',followScroll,true);
    if (motion.matches || print.matches || document.hidden) {
      if(dialog.open) dialog.close();
      ledges.forEach(detach);ledges=[];
      host.remove();canvas.remove();probe.remove();
      shift=0;document.documentElement.style.removeProperty("--af-bottom-shift");
      return;
    }
    document.body.append(probe,canvas,host);
    alignViewport();
    for(const node of [sidebar]) if(node)
      drawerChanges.observe(node,{attributeFilter:['class']});
    alignDrawer();
    directEvents(true);
    document.addEventListener('scroll',followScroll,{capture:true,passive:true});
    resize();

    last = performance.now();
    frame = requestAnimationFrame(tick);
  }
  motion.addEventListener('change',sync);
  print.addEventListener('change',sync);
  document.addEventListener('visibilitychange',sync);
  sync();
})();
