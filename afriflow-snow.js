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
  let safeBottom = 0;
  // Foreground ground drifts: tas de neige par terre covering a little of
  // the bottom edge / bar, above the dock but never taking touches.
  const ground = document.createElement('canvas');
  const gtx = ground.getContext('2d');
  ground.setAttribute('aria-hidden', 'true');
  ground.style.cssText = 'position:fixed;left:0;bottom:0;width:100%;height:72px;pointer-events:none!important;z-index:900;user-select:none';
  const banks = [new Float32Array(65), new Float32Array(65)];
  // Accumulation progressive des tas du bas : aucun tas pendant la vidéo
  // d'intro, puis chaque tas pousse à son rythme (délai et vitesse
  // propres), pas tous en même temps, jusqu'à la hauteur finale.
  let introOn = true, groundT0 = null;
  const mounds = [
    {u:.04, delay:0,   tau:11, amp:24}, {u:.16, delay:1.5, tau:14, amp:19},
    {u:.30, delay:4,   tau:17, amp:22}, {u:.46, delay:7,   tau:20, amp:12},
    {u:.62, delay:5,   tau:18, amp:13}, {u:.78, delay:3,   tau:15, amp:21},
    {u:.90, delay:1,   tau:12, amp:25}, {u:.98, delay:2.5, tau:13, amp:20}
  ];
  const groundAge = () => groundT0 === null ? 0 : max(0, time - groundT0);
  const growth = (delay, tau) => {
    const age = groundAge();
    return age <= delay ? 0 : 1 - exp(-(age - delay) / tau);
  };
  // Croissance locale : moyenne des tas voisins, chacun à son rythme.
  function moundGrowth(u) {
    let sum = 0, weight = 0;
    for (const m of mounds) {
      const g = exp(-((u - m.u) ** 2) / .012);
      sum += g * growth(m.delay, m.tau); weight += g;
    }
    return weight ? sum / weight : growth(0, 24);
  }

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

  // No launcher button: snow is played with directly on the page.
  const host = document.createElement('div');
  const dialog = {open:false, close(){}};
  const status = {textContent:''};
  const cover = new WeakMap(), dust = [];
  // Every part is a real snowball made by the user. Nothing is spawned
  // on page load, and a drop never creates a missing part.
  const builders = [];
  const maxBuilders = 8, maxStack=6, maxStackedBalls=36; // bounded canvas cost
  const builderScale = () => min(w < 650 ? .50 : .72, h / 980);
  const builderCx = builder => {
    const widest=max(0,...builder.balls.map(b=>radius(b)));
    return widest ? max(widest+4,min(w-widest-4,builder.cx)) : w/2;
  };
  const builderGround = builder => min(builder.ground ?? floor - 4, floor - 4);
  function stackTarget(builder,i,extra) {
    const parts = extra ? [...builder.balls, extra] : builder.balls;
    const r = parts.map(b => radius(b));
    let offset = r[0] * .90;
    for (let j=1; j<=i; j++) offset += (r[j-1]+r[j])*.87;
    const height = r[0]*.90 + r.slice(1).reduce((sum,v,j)=>sum+(r[j]+v)*.87,0) + r.at(-1) + 4;
    const ground = min(floor-4,max(height,builderGround(builder)));
    return {x:builderCx(builder), y:ground-offset};
  }
  function builderLayout(builder,now) {
    for(let i=0;i<builder.balls.length;i++) {
      const b=builder.balls[i], t=stackTarget(builder,i);
      b.R=radius(b);
      const u=min(1,max(0,(now-b.placedAt)/360));
      const ease=1-Math.pow(1-u,3);
      b.x=b.fromX+(t.x-b.fromX)*ease;
      b.y=b.fromY+(t.y-b.fromY)*ease - sin(u*Math.PI)*b.R*.20;
      if(u===1 && !b.landed) {
        b.landed=true; puff(t.x,t.y+b.R*.82);
        if(i>=3) {
          // Taller towers lose balance faster; larger actual spheres also
          // shorten the time slightly. The clock starts once landed.
          const delays={4:11500,5:6500,6:3200};
          const factor=max(.78,min(1.13,1.18-stackHeight(builder.balls)/max(1,floor)*.28));
          builder.collapseAt=now+delays[i+1]*factor;
          const cx=builderCx(builder);
          let left=cx,right=w-cx;
          for(const other of builders)if(other!==builder){
            const ox=builderCx(other), margin=max(...other.balls.map(radius));
            if(ox<cx)left=min(left,max(0,cx-ox-margin));
            else right=min(right,max(0,ox-cx-margin));
          }
          builder.collapseSide=right>=left?1:-1;
        }
        if(i>=1) {
          if(i===1) builder.stage2At=now;
          else if(i===2) builder.stage3At=now;
          builder.faceAt=now;
          builder.noticeAt=now;
          builder.noticeText=i===1?'Un petit bonhomme est né !':i===2?'Il a bien grandi, joyeuses fêtes !':'Il grandit encore !';
          builder.noticeSecond=null;
          builder.noticeFamily=i===1 && builders.some(other=>other!==builder && other.balls[1]?.landed);
        }
      }
    }
    const n=builder.balls.length;
    if(n<=3||!builder.collapseAt||!builder.balls.at(-1)?.landed)return;
    const remain=builder.collapseAt-now;
    const sway=max(0,min(1,1-remain/1450));
    const side=builder.collapseSide||1;
    // Visible warning: the upper column leans and rocks from its pivot.
    for(let i=3;i<n;i++) {
      const b=builder.balls[i];
      b.x+=side*(i-2)*(sway*10+sin(now/115)*sway*3);
      b.y+=sway*(i-2)*1.5;
      b.fallWarn=sway;
      b.fallSide=side;
    }
    if(remain<=0) {
      const fallen=builder.balls.slice(3);
      detachStack(builder,3);
      for(let j=0;j<fallen.length;j++){
        const b=fallen[j];b.tumbling=true;b.vx=side*(65+j*38);b.vy=30+j*18;
        delete b.releaseX;
        puff(b.x,b.y+radius(b)*.6);
      }
      builder.collapseAt=0;
      builder.noticeAt=now;builder.noticeText='Visons haut,';
      builder.noticeSecond='mais construisons sur des bases solides.';builder.noticeFamily=false;
    }
  }
  function detachStack(builder,i) {
    const removed=builder.balls.splice(i);
    for(const b of removed) {
      b.placed=false; b.age=0; b.vx=b.vy=0; b.tx=b.x; b.ty=b.y; b.fallWarn=0;
      balls.push(b);
    }
    if(i<=1) builder.stage2At=0;
    if(i<=2)builder.stage3At=0;
    builder.faceAt=performance.now();
    builder.noticeAt=0;
    if(builder.balls.length<=3)builder.collapseAt=0;
    if(!builder.balls.length) builders.splice(builders.indexOf(builder),1);
  }
  function addToStack(builder,b,now,from) {
    const idx=balls.indexOf(b);
    if(idx<0) return false;
    balls.splice(idx,1);
    b.R=radius(b); b.seed=b.seed||11+Math.floor(random()*10000);
    b.placed=true; b.placedAt=now; b.landed=false; b.tumbling=false;
    builder.collapseAt=0;b.fallWarn=0;
    for(const part of builder.balls)part.fallWarn=0;
    b.fromX=from?.x??b.x; b.fromY=from?.y??b.y;
    b.vx=b.vy=0; b.age=0;
    builder.balls.push(b);
    return true;
  }
  let ledges = [], collected = 0;
  banks.forEach(b => b.fill(.03)); // presque rien au départ, ça s'accumule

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
  // Installation/download controls are always clean, including when a theme or route changes.
  const noSnowControl = '#afCookieShortcut, #afPwaInstallBtn, #afDownloadPanel, [data-af-market-install], #afMarketInstallOptions, #side, dialog, .afm-customer-dock, [aria-hidden=true]';
  function scan() {
    if(dialog.open) return;
    if(drawerOpen){candidates=[];track();return;}
    candidates=Array.from(document.querySelectorAll('button:not([hidden]):not(:disabled)'))
      .filter(node=>!node.closest(noSnowControl));
    track(false);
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
    b.node=node;b.paintAt=0;
    if(layer.parentNode!==node) node.appendChild(layer);
  }
  function track(refresh=false) {
    const visible=[];
    // Gather layout reads first; attaching canvases during the reads
    // repeatedly forces layout on a long desktop marketplace.
    const measurements=[];
    for(const node of candidates) {
      if(node.closest(noSnowControl))continue;
      const r=node.getBoundingClientRect();
      if(r.width<38 || r.height<28 || r.height>94 || r.top<0 ||
         r.top>floor-6 || r.right<1 || r.left>=w) continue;
      const hit=document.elementFromPoint(r.left+r.width/2,r.top+6);
      if(!node.contains(hit)) continue;
      measurements.push({node,r});
      if(measurements.length===35)break;
    }
    for(const {node,r} of measurements) {
      let b=cover.get(node);
      if(!b) {
        b={snow:Float32Array.from({length:25},()=>.17+random()*.10),
          phase:random()*6.28,side:random()<.5?-1:1,next:time+5+random()*5};
        cover.set(node,b);
      }
      if(refresh || b.w!==r.width || b.h!==r.height || b.layer?.parentNode!==node || b.className!==node.className) {
        Object.assign(b,geometry(node,r));
        attach(b,node,r);b.className=node.className;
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
    // The drift changes slowly; the browser scrolls the already painted
    // canvas with its button. Update the texture at 12 Hz, not every frame.
    if(time<(b.paintAt||0))return;
    b.paintAt=time+.069+(b.phase/6.28)*.028;
    ctx.clearRect(0,0,b.w,16);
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
        else if(u>=0 && u<1 && !introOn) banks[side][Math.round(64*u)]+=.15;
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
    function clear(row,i,scale=1) { amount+=row[i]*scale; row[i]=0; }
    for(const b of ledges) if(Math.abs(y-b.y)<(direct?17:28))
      for(let i=0;i<25;i++) if(Math.abs(x-b.x-i*b.width/24)<28) clear(b.snow,i);
    if(y>floor-peak-30 && (!direct || y<=floor+4)) for(let j=0;j<=64;j++){
      if(Math.abs(x-j*span/64)<32) clear(banks[0],j,5);
      if(Math.abs(w-x-j*span/64)<32) clear(banks[1],j,5);
    }
    if(!direct) for(let i=balls.length-1;i>=0;i--) {
      const b=balls[i];
      if(Math.hypot(b.x-x,b.y-y)<radius(b)+14) {
        amount+=b.mass; balls.splice(i,1);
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
    }
    return amount>0;
  }
  // A return stroke packs the loose powder, a single pass just sweeps.
  const balls=[];
  const grain=Array.from({length:85},()=>{
    const angle=random()*Math.PI*2,r=Math.sqrt(random())*.94;
    return [r*Math.cos(angle),r*sin(angle),.015+.054*random()];
  });
  const radius=b=>min(w<650?42:52,9*Math.cbrt(max(.01,b.mass)));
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
      if((s.edge-p.x)*s.direction<8 || s.mass<.2) return;
      s.ball={mass:0,angle:0};
      balls.push(s.ball);
      if(balls.length>12) balls.shift();
    }
    const b=s.ball;
    b.mass=min(210,b.mass+s.mass);
    s.mass=0;
    b.age=0;
    const r=radius(b);
    // Target under the finger; drawBalls eases the ball to it every frame,
    // so it glides instead of jumping or sticking between touch events.
    b.tx=max(r,min(w-r,p.x));
    b.ty=max(r,min(floor-r,p.y-(s.touch?Math.min(r*.45,14):0)));
    if(b.x===undefined){b.x=b.tx;b.y=b.ty;b.vx=b.vy=0;}
    s.hit=true;
  }
  function drawBalls(dt) {
    for(let i=balls.length-1;i>=0;i--) {
      const b=balls[i];
      const held=stroke?.ball===b && stroke.active;
      if(!held) b.age+=dt;
      {
        const rr=radius(b);
        if(b.x===undefined){b.x=b.tx??w/2;b.y=b.ty??floor-rr;b.vx=b.vy=0;}
        if(held && b.tx!==undefined) {
          b.tumbling=false;
          const k=1-exp(-dt*23);
          const nx=b.x+(b.tx-b.x)*k, ny=b.y+(b.ty-b.y)*k;
          if(dt>0){b.vx=(nx-b.x)/dt;b.vy=(ny-b.y)/dt;}
          b.angle+=(nx-b.x)/max(1,rr);
          b.x=nx;b.y=ny;
        } else if(b.tumbling) {
          b.vy+=820*dt;b.x+=b.vx*dt;b.y+=b.vy*dt;
          b.angle+=b.vx*dt/max(1,rr);
          if(b.x<rr||b.x>w-rr){b.x=max(rr,min(w-rr,b.x));b.vx*=-.36;}
          if(b.y>=floor-rr){b.y=floor-rr;if(b.vy>95){puff(b.x,b.y+rr*.65);b.vy*=-.23;b.vx*=.58;}else{b.vy=0;b.tumbling=false;}}
        } else if(b.releaseX!==undefined||b.vx||b.vy||b.y<floor-rr) {
          // Pas de gravité ni de rebond : la boule redescend en douceur
          // jusqu'au sol, puis roule/glisse au sol sans jamais sauter.
          b.vy=0;
          if(b.releaseX!==undefined) {
            const nx=b.x+(b.releaseX-b.x)*(1-exp(-dt*13));
            b.angle+=(nx-b.x)/max(1,rr);
            b.x=nx;
            if(Math.abs(b.releaseX-b.x)<.5) {b.x=b.releaseX;delete b.releaseX;}
          } else b.x+=b.vx*dt;
          b.y+=(floor-rr-b.y)*(1-exp(-dt*7));
          if(floor-rr-b.y<.5)b.y=floor-rr;
          b.angle+=b.vx*dt/max(1,rr);
          if(b.x<rr){b.x=rr;b.vx=0;}
          if(b.x>w-rr){b.x=w-rr;b.vx=0;}
          b.vx*=exp(-dt*2.2);
          if(Math.abs(b.vx)<4)b.vx=0;
        }
      }
      const r=radius(b);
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

  // Only a genuinely collected ball dropped onto an existing ball can
  // form the stack. The actual radii are preserved.
  function stackHeight(parts) {const r=parts.map(radius);return r[0]*.90+r.slice(1).reduce((sum,v,j)=>sum+(r[j]+v)*.87,0)+r.at(-1)+8;}
  function stackCandidate(ball,pos) {
    const r=radius(ball);
    const fits=(lower)=>{
      const lr=radius(lower);
      // A giant head is valid too: placement depends on contact, not size.
      return Math.abs(pos.x-lower.x)<=max(15,(r+lr)*.66) &&
        lower.y-pos.y>=max(5,lr*.35) && lower.y-pos.y<=(r+lr)*1.65;
    };
    let candidate=null,d=Infinity;
    const count=builders.reduce((sum,b)=>sum+b.balls.length,0);
    if(count>=maxStackedBalls)return null;
    // Test the top of all existing snowmen independently. A completed
    // snowman does not consume any subsequent ball.
    for(const builder of builders) {
      const top=builder.balls.at(-1);
      if(builder.balls.length>=maxStack||!top.landed||!fits(top)||stackHeight([...builder.balls,ball])>floor-8)continue;
      const dist=Math.hypot(pos.x-top.x,pos.y-top.y);
      if(dist<d){candidate={lower:top,builder,x:top.x,y:top.y-(radius(top)+r)*.87};d=dist;}
    }
    if(builders.length<maxBuilders&&count+2<=maxStackedBalls) for(const other of balls) {
      if(other===ball||other.x===undefined||!fits(other)||stackHeight([other,ball])>floor-8)continue;
      // Do not create another stack right inside an existing one.
      if(builders.some(b=>Math.abs(other.x-builderCx(b))<(radius(other)+radius(b.balls[0]))*.80)) continue;
      const dist=Math.hypot(pos.x-other.x,pos.y-other.y);
      if(dist<d){candidate={lower:other,builder:null,x:other.x,y:other.y-(radius(other)+r)*.87};d=dist;}
    }
    return candidate;
  }
  function looseStack(ball) {
    const pos={x:ball.tx??ball.x,y:ball.ty??ball.y};
    const target=stackCandidate(ball,pos);
    if(!target) return false;
    const now=performance.now();
    let builder=target.builder;
    if(!builder) {
      builder={balls:[],stage2At:0,stage3At:0,cx:target.lower.x,
        ground:min(floor-4,target.lower.y+radius(target.lower)*.90)};
      if(!addToStack(builder,target.lower,now)) return false;
      builders.push(builder);
    }
    return addToStack(builder,ball,now,pos);
  }

  // A double tap on any actual ball breaks only that ball. If part of
  // a stack, pieces above it return to loose snowballs, preserving mass.
  function burstBall(ball) {
    const stack=builders.find(b=>b.balls.includes(ball));
    if(stack) detachStack(stack,stack.balls.indexOf(ball));
    const i=balls.indexOf(ball);
    if(i<0) return false;
    balls.splice(i,1);
    const r=radius(ball), count=min(54,max(22,Math.round(r*1.05)));
    for(let j=0;j<count&&dust.length<140;j++) {
      const a=random()*Math.PI*2, v=35+random()*(90+r*2), d=random()*r*.65;
      dust.push({x:ball.x+Math.cos(a)*d,y:ball.y+Math.sin(a)*d,
        vx:Math.cos(a)*v,vy:Math.sin(a)*v-40,life:.45+random()*.35});
    }
    return true;
  }

  // Optional motion effect. Nothing is sent to a server and only the
  // yes/no preference is stored on the device. Hidden tabs never listen.
  let shakeEnabled=false, shakePromptShown=false, shakePrompt=null;
  let shakeChoice=''; try {shakeChoice=localStorage.getItem('af-snow-shake-choice')||'';} catch {}
  let shakeLast=null, shakeGravity=null, lastShake=-Infinity, shakeWind=0, shakeSeen=false;
  const shakeSupported=()=>!!window.DeviceMotionEvent && window.isSecureContext &&
    matchMedia('(pointer:coarse)').matches;
  // A short, layered burst of powder and airborne crystals. Reuse cached
  // textures and keep the transient effect bounded on mobile.
  const scatter=[];
  const mist=document.createElement('canvas');mist.width=mist.height=96;
  {const m=mist.getContext('2d');const g=m.createRadialGradient(48,48,1,48,48,46);
   g.addColorStop(0,'#ffffffcd');g.addColorStop(.38,'#f1faff91');g.addColorStop(.72,'#b8daef35');g.addColorStop(1,'#b8daef00');m.fillStyle=g;m.fillRect(0,0,96,96);}
  // Shaded, irregular snow clumps: their solid shape reads as a broken
  // snowball, unlike a small ordinary snowflake.
  const chunks=Array.from({length:4},(_,k)=>{
    const tile=document.createElement('canvas');tile.width=tile.height=64;
    const c=tile.getContext('2d');const g=c.createRadialGradient(20,18,1,31,34,32);
    g.addColorStop(0,'#ffffff');g.addColorStop(.60,'#eaf6ff');g.addColorStop(1,'#96b6ce');c.fillStyle=g;
    c.beginPath();for(let j=0;j<10;j++){const a=j*Math.PI/5, r=23+4*sin(j*2.7+k*1.3);const x=32+Math.cos(a)*r,y=32+Math.sin(a)*r;j?c.lineTo(x,y):c.moveTo(x,y);}c.closePath();c.fill();
    return tile;
  });
  function scatterParticle(x,y,vx,vy,kind=0,size=0) {
    if(scatter.length>=260)return;
    const life=kind===2?1.45+random()*.7:1.05+random()*.95;
    scatter.push({x,y,vx,vy,kind,size:size||(kind===2?50+random()*84:5+random()*14),
      life,total:life,angle:random()*6.28,spin:(random()-.5)*8,gravity:kind===2?35:210+random()*100,
      sprite:kind===2?mist:kind===3?chunks[Math.floor(random()*chunks.length)]:kind===1?crystals[Math.floor(random()*crystals.length)]:sprites[1],bounces:0});
  }
  function snowScatter(direction=1) {
    resetSweep();lastTap=null;loose=null;collected=0;
    shakeWind=direction*630;scatter.length=0;
    const speed=min(620,max(270,w*.95)), lift=min(1000,max(460,h*1.10));
    // Every actual ball, loose or stacked, breaks at its current position.
    // Reserve fragments before filling the rest of the effects budget, so
    // even a screen full of snowmen visibly shatters instead of vanishing.
    const actual=[...balls,...builders.flatMap(builder=>builder.balls)];
    const pieces=min(13,max(4,Math.floor(155/max(1,actual.length))));
    for(const b of actual){
      const r=radius(b);
      for(let j=0;j<pieces;j++){
        const a=j*6.28/pieces+random()*.35,v=110+random()*speed*.77;
        scatterParticle(b.x+Math.cos(a)*r*.30,b.y+Math.sin(a)*r*.30,
          Math.cos(a)*v+direction*35,Math.sin(a)*v-90,3,max(9,min(38,r*(.42+random()*.25))));
      }
      if(actual.length<15)scatterParticle(b.x,b.y,direction*80,-135,2,r*2.2);
    }
    balls.length=0;builders.length=0;
    // Launch the snow from both corners and the entire floor, not merely
    // erase the drifts. Larger clumps lead, translucent clouds follow.
    const floorParticles=min(100,Math.floor((260-scatter.length)*.73));
    for(let i=0;i<floorParticles;i++) {
      const x=random()*w, u=x/w, side=u<.5?0:1;
      const y=floor-3-depth(side,min(.999,(side?w-x:x)/span))-random()*12;
      const away=(u-.5)*2;
      scatterParticle(x,y,(away*.55+direction*.17+(random()-.5)*1.25)*speed,
        -(lift*.38+random()*lift*.70),i%9===0?1:0);
      if(i%4===0)scatterParticle(x,y,(away*.3+direction*.25+(random()-.5)*.8)*speed,-lift*(.22+random()*.42),2);
    }
    for(const b of ledges) {
      for(let j=0;j<25;j+=2)if(b.snow[j]>.04) {
        const x=b.x+b.width*j/24;
        scatterParticle(x,b.y,(random()-.5)*speed*1.6+direction*70,-75-random()*240,j%6===0?1:0);
        if(j%8===0)scatterParticle(x,b.y,(random()-.5)*speed,-100-random()*130,2);
      }
      b.snow.fill(0);b.paintAt=0;
    }
    if(flakes)for(const f of flakes) {
      const dx=(f.x-w*.5)/max(1,w*.5),dy=(f.y-h*.5)/max(1,h*.5);
      scatterParticle(f.x,f.y,(dx*.7+direction*.24+(random()-.5)*.8)*speed,
        (dy*.68+(random()-.5)*.6)*speed,f.near?1:0,f.size*(f.near?.85:1.4));
      f.y=-f.size-random()*h*.6;
    }
    for(const row of banks) row.fill(0);
    spills.length=0;groundT0=time;groundPaintAt=-Infinity;
    // Keep a small ordinary dust component for loose powder near the floor.
    for(let i=0;i<16&&dust.length<120;i++)dust.push({x:random()*w,y:floor-8,vx:(random()-.5)*400,vy:-180-random()*220,life:.8+random()*.3});
  }
  function drawScatter(dt) {
    for(let i=scatter.length-1;i>=0;i--) {
      const p=scatter[i];p.life-=dt;
      if(p.life<=0){scatter.splice(i,1);continue;}
      p.vx*=exp(-dt*(p.kind===2?1.5:.6));p.vy+=p.gravity*dt;
      p.x+=p.vx*dt;p.y+=p.vy*dt;p.angle+=p.spin*dt;
      if(p.kind!==2&&p.y>floor-4&&p.vy>0&&p.bounces<2){p.y=floor-4;p.vy*=-.42;p.vx*=.68;p.bounces++;}
      const age=1-p.life/p.total, alpha=min(1,p.life/.5)*(p.kind===2?.55*(1-age):.96);
      const d=p.size*(p.kind===2?1+age*1.7:1+min(.45,age*.6));
      if(p.x<-d||p.x>w+d||p.y<-d||p.y>h+d)continue;
      ctx.save();ctx.globalAlpha=alpha;ctx.translate(p.x,p.y);
      if(p.kind!==2)ctx.rotate(p.angle);
      // A tiny aerodynamic streak makes the fastest grains read as motion.
      if(p.kind===0&&age<.45){ctx.strokeStyle='#e7f7ff';ctx.lineWidth=1.1;ctx.beginPath();ctx.moveTo(0,0);ctx.lineTo(-p.vx*.026,-p.vy*.026);ctx.stroke();}
      ctx.drawImage(p.sprite,-d/2,-d/2,d,d);ctx.restore();
    }
  }

  function shakeMotion(e) {
    if(!shakeEnabled||introOn||drawerOpen||dialog.open||document.hidden||motion.matches||
       document.activeElement?.matches('input,textarea,select,[contenteditable=true]')) return;
    let a=e.acceleration;
    const valid=v=>v&&[v.x,v.y,v.z].every(Number.isFinite);
    if(!valid(a)) {
      const g=e.accelerationIncludingGravity;
      if(!valid(g)) return;
      if(!shakeGravity){shakeGravity={x:g.x,y:g.y,z:g.z};return;}
      a={x:g.x-shakeGravity.x,y:g.y-shakeGravity.y,z:g.z-shakeGravity.z};
      for(const k of ['x','y','z']) shakeGravity[k]=.80*shakeGravity[k]+.20*g[k];
    }
    shakeSeen=true;
    const now=performance.now(), strength=Math.hypot(a.x,a.y,a.z);
    if(strength<12||now-lastShake<1800)return;
    const previous=shakeLast;
    if(previous&&now-previous.time>=65&&now-previous.time<=650) {
      const dot=(a.x*previous.x+a.y*previous.y+a.z*previous.z)/(strength*previous.strength);
      if(dot<-.20) {
        lastShake=now;shakeLast=null;
        snowScatter(Math.sign(a.x||a.y||1));return;
      }
    }
    if(!previous||now-previous.time>650||strength>previous.strength*1.35)
      shakeLast={x:a.x,y:a.y,z:a.z,time:now,strength};
  }
  function shakeListen(enabled) {
    window.removeEventListener('devicemotion',shakeMotion);
    shakeLast=null;shakeGravity=null;
    if(enabled&&shakeSupported())window.addEventListener('devicemotion',shakeMotion,{passive:true});
  }
  function saveShakeChoice(value) {
    shakeChoice=value;try {localStorage.setItem('af-snow-shake-choice',value);} catch {}
  }
  function hideShakePrompt() {shakePrompt?.remove();shakePrompt=null;}
  function maybeShakePrompt() {
    if(shakePromptShown||shakeSeen||shakeChoice==='declined'||shakeChoice==='enabled'||document.documentElement.classList.contains('af-choosing-cookies')||!shakeSupported()||introOn||
       drawerOpen||document.hidden||motion.matches||stroke||groundAge()<2.5||
       document.activeElement?.matches('input,textarea,select,[contenteditable=true]'))return;
    if(document.querySelector('#auth-screen:not(.off)'))return;
    shakePromptShown=true;
    const box=document.createElement('section');shakePrompt=box;
    box.setAttribute('data-af-snow-motion','');box.setAttribute('role','region');
    box.setAttribute('aria-label','Autoriser le geste de secousse');
    box.style.cssText='position:fixed;left:50%;bottom:max(100px,calc(env(safe-area-inset-bottom,0px) + 100px));transform:translateX(-50%);z-index:1200;width:min(350px,calc(100vw - 32px));padding:16px;box-sizing:border-box;border-radius:26px;background:#173e32f7;color:#fff;border:1px solid #ffffff66;box-shadow:0 10px 24px #0004;font:14px/1.45 Montserrat,system-ui,sans-serif;pointer-events:auto;';
    const title=document.createElement('strong');title.textContent='AfriFlow · Secouer pour disperser la neige';
    const copy=document.createElement('p');copy.style.margin='9px 0 12px';
    copy.textContent='AfriFlow demande l’accès au capteur de mouvement de ton téléphone pour disperser la neige lorsque tu secoues l’appareil. Les mesures sont traitées uniquement sur ton téléphone, sans être enregistrées ni envoyées. Tu peux refuser et continuer à utiliser AfriFlow normalement.';
    const row=document.createElement('div');row.style.cssText='display:flex;gap:8px;justify-content:flex-end;flex-wrap:wrap';
    function action(text,solid){const b=document.createElement('button');b.type='button';b.textContent=text;
      b.style.cssText='min-height:44px;padding:8px 14px;border:1px solid #ffffff85;border-radius:999px;font:inherit;font-weight:600;cursor:pointer;background:'+(solid?'#fff;color:#173e32':'transparent;color:#fff');
      return b;}
    const decline=action('Pas maintenant',false),allow=action('OK, activer',true);
    decline.addEventListener('click',()=>{saveShakeChoice('declined');shakeEnabled=false;shakeListen(false);hideShakePrompt();});
    allow.addEventListener('click',async()=>{
      allow.disabled=true;
      try {
        const Device=window.DeviceMotionEvent;
        const permission=typeof Device.requestPermission==='function'?await Device.requestPermission():'granted';
        shakeEnabled=permission==='granted';saveShakeChoice(shakeEnabled?'enabled':'declined');shakeListen(shakeEnabled);
      } catch {shakeEnabled=false;shakeListen(false);}
      hideShakePrompt();
    });
    row.append(decline,allow);box.append(title,copy,row);document.body.append(box);
  }

  // Observe native gestures without taking pointer capture or changing touch-action.
  // Touch events keep reporting the stroke after a browser takes over a pan.
  let stroke=null, hover=null, release=null, loose=null, lastTap=null;
  // Scroll natif d'abord : touchmove passif par défaut (le navigateur n'attend
  // pas le JS pour défiler). Le mode bloquant n'est armé que pendant le
  // déplacement effectif d'une boule saisie.
  let ballArmed=false;
  function ballMove(e){directMove(e);}
  function passiveMove(e){e.__afPassive=true;directMove(e);}
  function armBall(on){if(on===ballArmed)return;ballArmed=on;
    window[on?'addEventListener':'removeEventListener']('touchmove',ballMove,{capture:true,passive:false});}
  function resetSweep() { stroke=hover=release=null; armBall(false); }
  function sweepLine(a,b) {
    const dx=b.x-a.x,dy=b.y-a.y;
    const steps=min(120,max(1,Math.ceil(Math.hypot(dx,dy)/12)));
    let hit=false;
    for(let i=0;i<=steps;i++)
      if(brush(a.x+dx*i/steps,a.y+dy*i/steps,true)) hit=true;
    return hit;
  }
  function directMove(e) {
    if(e.type==='touchmove' && ballArmed && e.__afPassive) return;
    if(e.target.closest?.('#afCookieShortcut, #afCookieSettings')){resetSweep();return;}
    if(e.target.closest?.('[data-af-snow-motion]'))return;
    if(introOn || drawerOpen || dialog.open || !canvas.isConnected || (e.target===host && !stroke)) { resetSweep(); return; }
    const touch=e.type.startsWith('touch');
    if(!touch && (e.pointerType==='touch' || !e.isPrimary)) return;
    if(touch && e.touches.length>1) {resetSweep();return;}
    const source=touch?e.changedTouches[0]:e;
    if(!source) return;
    const p={x:source.clientX,y:source.clientY};
    if(e.type==='touchstart' || e.type==='pointerdown') {
      resetSweep();
      if((!touch && e.button!==0) || e.target.closest?.('input,textarea,select,[contenteditable=true],[role=slider]')) return;
      // No invisible hit zones around the balls or over navigation.
      const distance=b=>Math.hypot(p.x-b.x,p.y-b.y);
      const ballAt=[...balls,...builders.flatMap(b=>b.balls)].filter(b=>b.x!==undefined &&
        distance(b)<=radius(b)+6).sort((a,b)=>distance(a)-distance(b))[0];
      let ball=ballAt||null;
      const stack=builders.find(b=>b.balls.includes(ball));
      const stackIndex=stack?stack.balls.indexOf(ball):-1;
      const mass=!touch && loose && performance.now()-loose.time<900 &&
        Math.hypot(p.x-loose.x,p.y-loose.y)<55 ? loose.mass : 0;
      loose=null;
      if(ball){ball.vx=ball.vy=0;delete ball.releaseX;ball.tx=ball.x;ball.ty=ball.y;}
      if(touch && ball) armBall(true);
      stroke={start:p,last:p,touch,ball,stackIndex,stack,
        mass,button:e.target.closest?.('button,a[href],[role=button]')};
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
    if(!stroke.active && max(dx,dy)>=(touch?6:4)) {
      if(touch && dy>dx*1.25 && stroke.stackIndex<0) {stroke=null;armBall(false);return;}
    }
    // Défilement vertical franc : toujours prioritaire sur la neige,
    // même parti sur une boule libre ou après un début horizontal.
    if(touch && stroke.stackIndex<0 && dy>14 && dy>dx*1.25) {
      if(stroke.ball){stroke.ball.releaseX=stroke.ball.tx;stroke.ball.vx=stroke.ball.vy=0;}
      stroke=null;armBall(false);return;
    }
    if(!stroke.active && max(dx,dy)>=(touch?6:4)) {
      stroke.active=true;
      if(stroke.stackIndex>=0) detachStack(stroke.stack,stroke.stackIndex);
    }
    if(stroke.active) {
      if(stroke.ball && e.type==='touchmove' && e.cancelable) e.preventDefault();
      if(sweepLine(stroke.last,p)) stroke.hit=true;
      roll(p);
      if(stroke.ball && e.type==='touchmove' && e.cancelable) e.preventDefault();
      stroke.last=p;
    }
    if(end) {
      if(stroke.ball && !stroke.active) {
        const now=performance.now(),ball=stroke.ball;
        if(lastTap?.ball===ball && now-lastTap.time<=420 &&
           Math.hypot(p.x-lastTap.x,p.y-lastTap.y)<=max(14,radius(ball)*.70)) {
          lastTap=null;
          if(burstBall(ball)){stroke.ball=null;stroke.hit=true;}
        } else lastTap={ball,time:now,x:p.x,y:p.y};
      } else if(!stroke.ball) lastTap=null;
      if(stroke.ball && stroke.active) {
        lastTap=null;
        if(looseStack(stroke.ball)) stroke.ball=null;
        else {stroke.ball.releaseX=stroke.ball.tx;stroke.ball.vx=stroke.ball.vy=0;}
        stroke.hit=true;
      }
      // Some browsers synthesize a click after dragging across the same button.
      // A short press that merely brushes snow off its own button is still a
      // click: only a real drag (28px+) may swallow the synthesized click,
      // otherwise every snow-covered button needs two clicks to work.
      if(!stroke.ball) collected=min(40,collected+stroke.mass);
      if(stroke.hit && stroke.button &&
         Math.hypot(p.x-stroke.start.x,p.y-stroke.start.y)>=28)
        release={button:stroke.button,time:performance.now()};
      stroke=null;armBall(false);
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
  // Bottom guard: a swipe starting in the drifts / safe-area strip is a
  // snow gesture, not a page pull, so it cannot drag the view (or trigger
  // pull-to-refresh) by accident. Taps on real controls are left alone,
  // and the iOS home-indicator system gesture itself cannot be blocked
  // from a web page; this only removes the accidental in-page part.
  let bottomTouch=null;
  function bottomGuard(e) {
    if (e.type==='touchstart') {
      const t=e.changedTouches[0];
      const zone=min(64,max(34,safeBottom+26));
      if (t && h && t.clientY>h-zone &&
          !e.target.closest?.('button,a[href],input,textarea,select,[contenteditable=true],[role=button],[role=slider]'))
        bottomTouch=t.identifier;
      return;
    }
    if (bottomTouch===null) return;
    if (e.type!=='touchmove') bottomTouch=null;
  }
  const gestures=['pointerdown','pointermove','pointerup','touchstart','touchmove','touchend'];
  function directEvents(enabled) {
    resetSweep();
    const method=enabled?'addEventListener':'removeEventListener';
    for(const name of gestures)
      window[method](name,name==='touchmove'?passiveMove:directMove,{capture:true,passive:true});
    for(const name of ['touchstart','touchmove','touchend','touchcancel'])
      window[method](name,bottomGuard,{capture:true,passive:true});
    if(!enabled) armBall(false);
    for(const name of ['touchcancel','blur']) window[method](name,resetSweep);
    window[method]('pointercancel',cancelPointer,true);
    window[method]('click',afterDrag,true);
  }
  function cancelPointer(e) {
    if(e.pointerType!=='touch') resetSweep();
  }

  // Rendu pro de l'aperçu validé : grains, scintillements, ombre de
  // contact, écharpe pagne, visage vivant. Animé dès le ventre posé.
  function builderBall(builder,b, now) {
    if(!b) return;
    const sc = builderScale();
    let R = b.R, ox = 0;
    if (b === builder.balls[1] && b.landed && !builder.balls[2]?.placed) {
      const k = min(1, (now - builder.stage2At) / 700);
      R *= 1 + sin(now / 480) * .018 * k;
      ox = sin(now / 620) * 3.5 * sc * k;
    }
    const bx = b.x + ox, by = b.y;
    ctx.save();
    ctx.fillStyle = 'rgba(70,110,140,.26)';
    ctx.beginPath(); ctx.ellipse(bx, min(floor + 2, by + R * .88), R * .86, R * .15, 0, 0, 7);
    ctx.filter = 'blur(5px)'; ctx.fill(); ctx.restore();
    let g = ctx.createRadialGradient(bx - R*.38, by - R*.45, R*.08, bx, by, R*1.05);
    g.addColorStop(0,'#ffffff'); g.addColorStop(.45,'#f4f9fc');
    g.addColorStop(.78,'#dbeaf2'); g.addColorStop(1,'#aecadb');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(bx, by, R, 0, 7); ctx.fill();
    ctx.save(); ctx.beginPath(); ctx.arc(bx, by, R, 0, 7); ctx.clip();
    let seed = b.seed * 997;
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    for (let i = 0; i < 42; i++) {
      const a = rnd() * 7, d = Math.sqrt(rnd()) * R * .96;
      ctx.fillStyle = rnd() > .5 ? 'rgba(255,255,255,.35)' : 'rgba(150,180,200,.12)';
      ctx.beginPath(); ctx.arc(bx + Math.cos(a)*d, by + Math.sin(a)*d, .6 + rnd()*1.5, 0, 7); ctx.fill();
    }
    for (let i = 0; i < 5; i++) {
      const a = rnd() * 7, d = Math.sqrt(rnd()) * R * .9;
      const sx = bx + Math.cos(a)*d, sy = by + Math.sin(a)*d;
      ctx.strokeStyle = 'rgba(255,255,255,' + (.35 + .65*Math.abs(sin(now/700 + i))) + ')';
      ctx.lineWidth = 1; ctx.beginPath();
      ctx.moveTo(sx-3, sy); ctx.lineTo(sx+3, sy); ctx.moveTo(sx, sy-3); ctx.lineTo(sx, sy+3); ctx.stroke();
    }
    g = ctx.createRadialGradient(bx + R*.55, by + R*.6, R*.1, bx + R*.3, by + R*.3, R*1.2);
    g.addColorStop(0,'rgba(110,150,185,.28)'); g.addColorStop(1,'rgba(110,150,185,0)');
    ctx.fillStyle = g; ctx.fillRect(bx - R, by - R, R*2, R*2);
    ctx.strokeStyle = 'rgba(255,255,255,.9)'; ctx.lineWidth = max(2, R*.045);
    ctx.beginPath(); ctx.arc(bx, by, R*.965, Math.PI*1.05, Math.PI*1.55); ctx.stroke();
    ctx.restore();
    ctx.strokeStyle = 'rgba(130,165,190,.35)'; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.arc(bx, by, R - .5, 0, 7); ctx.stroke();
  }
  const easeOut = t => 1 - Math.pow(1 - max(0, min(1, t)), 3);
  function drawBuilder(now) {
    if (!w || !floor) return;
    for(const builder of [...builders]) builderLayout(builder,now);
    if(stroke?.ball && stroke.active) {
      const b=stroke.ball, target=stackCandidate(b,{x:b.tx??b.x,y:b.ty??b.y});
      if(target) {
        ctx.save();
        ctx.strokeStyle='rgba(255,255,255,.82)';
        ctx.lineWidth=2; ctx.setLineDash([5,5]);
        ctx.beginPath(); ctx.arc(target.x,target.y,radius(b)*1.04,0,Math.PI*2); ctx.stroke();
        ctx.restore();
      }
    }
    for(const builder of builders) drawSnowman(builder,now);
    // Only the most recent local announcement is drawn, so many snowmen
    // can't create a wall of overlapping banners or intercept taps.
    const recent=builders.filter(b=>b.noticeAt>0&&now-b.noticeAt<3400)
      .sort((a,b)=>b.noticeAt-a.noticeAt)[0];
    if(recent) drawSnowNotice(recent,now);
  }
  function drawSnowNotice(builder,now) {
    const elapsed=now-builder.noticeAt, top=builder.balls.at(-1);
    if(!top||elapsed<0||elapsed>=3400) return;
    const alpha=min(1,elapsed/180,(3400-elapsed)/560);
    const lines=[builder.noticeText];
    if(builder.noticeSecond)lines.push(builder.noticeSecond);
    if(builder.noticeFamily) lines.push('Toute une famille de neige sur AfriFlow !');
    ctx.save();ctx.globalAlpha=alpha;
    ctx.font='600 12px Montserrat, Arial, sans-serif';ctx.textAlign='center';ctx.textBaseline='middle';
    const width=min(w-20,max(...lines.map(line=>ctx.measureText(line).width))+24), height=lines.length*18+14;
    const x=max(width/2+10,min(w-width/2-10,top.x));
    let y=top.y-top.R-height-15;
    for(const other of builders) {
      const highest=other.balls.at(-1);
      if(highest&&Math.abs(highest.x-x)<width/2+highest.R)
        y=min(y,highest.y-highest.R-height-15);
    }
    y=max(10,y);
    ctx.fillStyle='rgba(16,54,42,.92)';ctx.strokeStyle='rgba(255,255,255,.55)';ctx.lineWidth=1;
    ctx.beginPath();ctx.roundRect(x-width/2,y,width,height,height/2);ctx.fill();ctx.stroke();
    ctx.fillStyle='#fff';
    lines.forEach((line,i)=>ctx.fillText(line,x,y+16+i*18,width-16));
    ctx.restore();
  }
  function drawSnowman(builder,now) {
    const sc=builder.balls[1]?min(builderScale(),builder.balls[1].R/56):builderScale(), cx=builderCx(builder);
    const [base,belly,head]=builder.balls, full=!!head?.landed;
    const topLanded=builder.balls.filter(b=>b.landed).at(-1);
    if(!base) return;
    builderBall(builder,base, now);
    if (belly?.landed) { // bras en branches dès le 2e empilement
      const grow = easeOut((now - builder.stage2At) / 850);
      const body=full?belly:base;
      const sway = sin(now / (full ? 300 : 620)) * (full ? .18 : .10) * grow;
      ctx.strokeStyle = '#6b4630'; ctx.lineCap = 'round';
      for (const [sd, a] of [[-1, .42 + sway], [1, full ? -.62 + sin(now/240)*.30 : -.30 - sway]]) {
        const sx = cx + sd * body.R * .74, sy = body.y - body.R * .12;
        const len = body.R * .93 * grow;
        const ex = sx + sd * Math.cos(a) * len, ey = sy + sin(a) * len;
        ctx.lineWidth = 5 * sc; ctx.beginPath(); ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(sx + sd*len*.5, sy - body.R*.16*grow + sway*10*sc, ex, ey); ctx.stroke();
        ctx.lineWidth = 3 * sc;
        for (let f = -1; f <= 1; f += 2) {
          ctx.beginPath(); ctx.moveTo(ex, ey);
          ctx.lineTo(ex + sd*16*sc*grow, ey + (f*13 - 6)*sc*grow); ctx.stroke();
        }
      }
    }
    builderBall(builder,belly, now);
    if (belly?.landed) { // boutons sur le corps, pas sur le visage
      const body=full?belly:base;
      [-.28, .05, .38].forEach((o, i) => {
        const pop = easeOut(((now - builder.stage2At) - 250 - i*220) / 420);
        if (pop <= 0) return;
        const r = 5.8 * sc * pop * (1 + sin(now/500 + i) * .05);
        const yy = body.y + o * body.R;
        ctx.fillStyle = '#24343d'; ctx.beginPath(); ctx.arc(cx, yy, r, 0, 7); ctx.fill();
        ctx.fillStyle = 'rgba(255,255,255,.75)';
        ctx.beginPath(); ctx.arc(cx - r*.3, yy - r*.3, r*.3, 0, 7); ctx.fill();
      });
      if (!full) for (let i = 0; i < 10; i++) {
        const a = now/900 + i*2.4, rr = belly.R * (1.12 + .08*sin(now/400 + i));
        const sx = cx + Math.cos(a)*rr, sy = belly.y + sin(a)*rr*.72;
        ctx.strokeStyle = 'rgba(255,255,255,' + (.25 + .55*Math.abs(sin(now/350 + i*1.7))) + ')';
        ctx.lineWidth = 1.4; ctx.beginPath();
        ctx.moveTo(sx - 4*sc, sy); ctx.lineTo(sx + 4*sc, sy);
        ctx.moveTo(sx, sy - 4*sc); ctx.lineTo(sx, sy + 4*sc); ctx.stroke();
      }
    }
    for(const part of builder.balls.slice(2))builderBall(builder,part,now);
    if (belly?.landed && topLanded) { // small snowman already has a face; when the third
      // lands, its new head inherits the face, scarf and blinking eyes.
      const face=topLanded;
      ctx.save(); ctx.globalAlpha=easeOut((now-(builder.faceAt||builder.stage2At))/400);
      const R = face.R, hy = face.y, sy = hy + R * .78, fx=face.x;
      const surprised=face.fallWarn>.08;
      const surpriseAge=face.fallWarn*1450;
      const gazeX=(face.fallSide||1)*R*.06*min(1,face.fallWarn*4);
      const gazeY=R*.055*min(1,face.fallWarn*4);
      ctx.save(); ctx.translate(fx, sy);
      ctx.save(); ctx.beginPath(); ctx.ellipse(0, 0, R*.94, R*.30, 0, 0, 7); ctx.clip();
      ['#166534','#f8c206','#dc2626','#f58200','#166534'].forEach((col,i)=>{
        ctx.fillStyle=col; ctx.fillRect(-R*.94+i*R*.376,-R*.32,R*.376,R*.64); });
      ctx.fillStyle='rgba(255,255,255,.16)'; ctx.fillRect(-R*.94,-R*.32,R*1.88,R*.14);
      ctx.restore();
      ctx.strokeStyle='rgba(20,60,35,.35)'; ctx.lineWidth=1.4*sc;
      ctx.beginPath(); ctx.ellipse(0,0,R*.94,R*.30,0,0,7); ctx.stroke();
      ctx.save(); ctx.translate(R*.52,R*.10); ctx.rotate(sin(now/380)*.06);
      ctx.fillStyle='#166534';
      ctx.beginPath(); ctx.roundRect(-R*.20,0,R*.40,R*1.02,R*.10); ctx.fill();
      ctx.fillStyle='#f8c206'; ctx.fillRect(-R*.20,R*.10,R*.40,R*.10);
      ctx.fillStyle='#dc2626'; ctx.fillRect(-R*.20,R*.24,R*.40,R*.08);
      ctx.restore(); ctx.restore();
      ctx.strokeStyle='#f8c206'; ctx.lineWidth=2.2*sc;
      for(let i=0;i<4;i++){ ctx.beginPath();
        ctx.moveTo(fx+R*(.38+i*.10),sy+R*1.10);
        ctx.lineTo(fx+R*(.38+i*.10),sy+R*1.26); ctx.stroke(); }
      const blink = !surprised && ((now/1000) % 3.4) < .12;
      for (const sd of [-1, 1]) {
        ctx.fillStyle = '#1c2b33'; ctx.beginPath();
        const ex=fx+sd*R*.34,ey=hy-R*.17;
        if(surprised) {
          ctx.fillStyle='#fff';ctx.beginPath();ctx.ellipse(ex,ey,R*.145,R*.153,0,0,7);ctx.fill();
          ctx.strokeStyle='#718fa5';ctx.lineWidth=max(.7,R*.024);ctx.stroke();
          ctx.fillStyle='#1c2b33';ctx.beginPath();ctx.arc(ex+gazeX,ey+gazeY,R*.072,0,7);ctx.fill();
          ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(ex+gazeX-R*.022,ey+gazeY-R*.025,R*.023,0,7);ctx.fill();
          ctx.strokeStyle='#405365';ctx.lineWidth=max(1,R*.035);ctx.beginPath();ctx.arc(ex,ey-R*.13,R*.16,Math.PI*1.14,Math.PI*1.86);ctx.stroke();
        } else {
          if (blink) ctx.ellipse(ex,ey,R*.085,R*.018,0,0,7);
          else ctx.arc(ex,ey,R*.085,0,7);
          ctx.fill();
          if(!blink){ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(ex-R*.03,ey-R*.03,R*.028,0,7);ctx.fill();}
        }
        ctx.fillStyle = 'rgba(244,150,140,.22)'; ctx.beginPath();
        ctx.ellipse(fx + sd*R*.55, hy + R*.14, R*.16, R*.10, 0, 0, 7); ctx.fill();
      }
      const g = ctx.createLinearGradient(fx, hy, fx + R*.95, hy + R*.12);
      g.addColorStop(0,'#fb923c'); g.addColorStop(1,'#ea580c');
      ctx.fillStyle = g; ctx.beginPath();
      ctx.moveTo(fx - R*.02, hy - R*.02); ctx.lineTo(fx + R*.98, hy + R*.13);
      ctx.lineTo(fx - R*.02, hy + R*.20); ctx.closePath(); ctx.fill();
      if(surprised){
        const open=min(1,surpriseAge/250);
        ctx.fillStyle='#263743';ctx.beginPath();ctx.ellipse(fx-R*.055+gazeX*.35,hy+R*.39,R*(.085+.075*open),R*(.05+.16*open),0,0,7);ctx.fill();
        if(open>.45){ctx.fillStyle='#cb7971';ctx.beginPath();ctx.ellipse(fx-R*.055+gazeX*.35,hy+R*.48,R*.082,R*.037,0,0,7);ctx.fill();}
      } else {
        ctx.strokeStyle = '#334155'; ctx.lineWidth = 3 * sc;
        ctx.beginPath();ctx.arc(fx-R*.08,hy+R*.16,R*.34,Math.PI*.18,Math.PI*.78);ctx.stroke();
      }
      ctx.restore();
    }
  }

  function resize() {
    const oldW=w,oldH=h;groundPaintAt=-Infinity;
    const box=canvas.getBoundingClientRect();
    w=max(1,box.width);
    h=max(1,box.height);
    nextCheck = scanAt = 0;
    density=devicePixelRatio;
    const scale = min(density, 2, Math.sqrt(3200000 / (w*h)));
    if(canvas.width!==Math.ceil(w*scale)) canvas.width=Math.ceil(w*scale);
    if(canvas.height!==Math.ceil(h*scale)) canvas.height=Math.ceil(h*scale);
    ctx.setTransform(canvas.width/w, 0, 0, canvas.height/h, 0, 0);
    if (gtx) {
      const gw = Math.ceil(w * scale), gh = Math.ceil(72 * scale);
      if (ground.width !== gw || ground.height !== gh) { ground.width = gw; ground.height = gh; }
      gtx.setTransform(ground.width / w, 0, 0, ground.height / 72, 0, 0);
    }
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
    if (u >= 1 || introOn) return 0; // aucun tas pendant l'intro
    const i = u * 64, k = Math.floor(i), b = banks[side];
    const deposit = b[k] + (b[k+1]-b[k])*(i-k);
    const slope = (1-u)**1.36 * (0.91 + 0.14*sin(16*u+side*4) + 0.045*sin(37*u+side));
    // Chaque coin pousse à son rythme après l'intro.
    const grow = side ? growth(4, 18) : growth(0, 14);
    return peak * slope * (1-exp(-deposit)) * grow;
  }

  function drawBank(side) {
    if (introOn) return;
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
    for (let x=0; x<=span; x+=2) {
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

  // Layered full-width drifts along the very bottom: higher at the corners,
  // dipping in the middle so dock icons and labels stay readable, and
  // swallowing the safe-area strip where a stray swipe leaves the app.
  // Aucun tas pendant la vidéo d'intro ; après, accumulation progressive :
  // d'abord une couche fine, puis chaque tas monte à son rythme.
  let groundPaintAt=-Infinity;
  function drawGround() {
    if (!gtx || !w) return;
    // This separate canvas has no rapidly moving particles. Repaint it
    // only eight times per second while preserving its exact geometry.
    if(time<groundPaintAt)return;
    groundPaintAt=time+.125;
    const H = 72;
    gtx.clearRect(0, 0, w, H);
    if (introOn) return;
    const base = 11 + safeBottom * .62;
    const layers = [
      {lift: 13, a: '#dcefffcc', b: '#a9cee7b8', f: 1.7, p: 2.1, delay: 3, tau: 16},
      {lift: 6, a: '#f4fbff', b: '#c3ddef', f: 2.6, p: .4, delay: 1, tau: 11},
      {lift: 0, a: '#ffffff', b: '#d7ecfa', f: 3.9, p: 4.0, delay: 0, tau: 8}
    ];
    // Geometry is identical for the three layers. Calculate the mound
    // growth once per repaint and reuse every sampled horizontal point.
    const progress=mounds.map(m=>growth(m.delay,m.tau));
    const sheets=new Map(layers.map(L=>[L,growth(L.delay,L.tau)]));
    const pointCache=new Map();
    const heightAt=(u,L)=>{
      let point=pointCache.get(u);
      if(!point){
        let weight=0,sum=0,tas=0;
        for(let i=0;i<mounds.length;i++){
          const m=mounds[i],d=(u-m.u)**2,g=exp(-d/.012);
          sum+=g*progress[i];weight+=g;tas+=m.amp*exp(-d/.0032)*progress[i];
        }
        const edge=Math.pow(Math.abs(u-.5)*2,2.4);
        point={base:(base*.35+edge*12)*(weight?sum/weight:growth(0,24)),tas};
        pointCache.set(u,point);
      }
      const sheet=sheets.get(L);
      return (base*.40+L.lift*.8)*sheet+point.base+point.tas*(L.lift?.55:1)
        +(3.2*sin(u*19*L.f+L.p)+1.7*sin(u*47*L.f+L.p*2))*sheet;
    };
    for (const L of layers) {
      gtx.beginPath();
      gtx.moveTo(-2, H + 2);
      for (let x = 0; x <= w; x += 4) {
        gtx.lineTo(x, H - heightAt(x / w, L));
      }
      gtx.lineTo(w + 2, H + 2);
      gtx.closePath();
      const shade = gtx.createLinearGradient(0, H - base - L.lift - 18, 0, H);
      shade.addColorStop(0, L.a); shade.addColorStop(1, L.b);
      gtx.fillStyle = shade;
      gtx.shadowColor = '#35638740'; gtx.shadowBlur = 5; gtx.shadowOffsetY = -2;
      gtx.fill();
      gtx.shadowBlur = 0; gtx.shadowOffsetY = 0;
    }
    // Sparkles resting in the drifts, only where snow has accumulated.
    for (let i = 0; i < 90; i++) {
      const u = (i * .6180339887) % 1;
      const hgt = heightAt(u, layers[2]);
      if (hgt < 3) continue;
      const y = H - 2 - ((i * 37) % 100) / 100 * max(0, hgt - 3);
      const tw = .35 + .65 * Math.abs(sin(time * 1.7 + i * 2.39));
      gtx.globalAlpha = tw * .8 * min(1, hgt / 14);
      gtx.fillStyle = i % 5 ? '#ffffff' : '#ffe9b0';
      gtx.beginPath(); gtx.arc(u * w, y, i % 7 ? 1.1 : 1.7, 0, Math.PI * 2); gtx.fill();
    }
    gtx.globalAlpha = 1;
  }

  function tick(now) {
    frame = requestAnimationFrame(tick);
    if(document.documentElement.classList.contains('af-choosing-cookies')&&matchMedia('(min-width: 769px) and (pointer: fine)').matches){
      last=now;return;
    }
    // A scrollbar can change the CSS width of the canvas without window.resize.
    // Reconcile before drawing, so resizing never clears an already painted frame.
    const reconcile=viewportDirty||moving||now>=nextCheck||density!==devicePixelRatio;
    if (reconcile) alignViewport();
    const box=reconcile?canvas.getBoundingClientRect():null;
    const resized=density!==devicePixelRatio || (box&&(box.width!==w || box.height!==h));
    if(resized) resize();
    // Desktop follows a normal ~60 Hz refresh, while coarse-pointer mobile
    // retains its previous battery-conscious 30 Hz cadence.
    const minimumFrame=mobileViewport.matches?31:15;
    if (!resized && !moving && now-last < minimumFrame) return;
    const dt = min(0.08,(now-last)/1000);
    last = now;
    time += dt;
    ctx.clearRect(0,0,w,h);
    // The mobile dock is mounted independently when switching views.
    if (now >= nextCheck) {
      nextCheck = now + 400;
      introLayer();
      const dock = document.querySelector('body.af-market-mode > nav.afm-customer-dock:not([hidden]):not([aria-hidden="true"])');
      const box = dock?.getBoundingClientRect();
      floor = box?.height && box.height<=min(150,h*.28) && Math.abs(box.bottom-h)<=3 &&
          box.top<h && getComputedStyle(dock).visibility!=='hidden' && getComputedStyle(dock).opacity!=='0'
        ? Math.round(box.top + 1) : h;
    }
    if(now>=scanAt) {scanAt=now+650;scan();maybeShakePrompt();}
    else if(moving && !dialog.open) track();
    moving=false;
    if (!introOn) for (const row of banks) for(let j=0;j<65;j++) row[j]=min(4,row[j]+dt/33);
    for(const b of ledges) cap(b,dt);
    shakeWind*=exp(-dt*2.7);
    const wind = 7 + 16*sin(time*0.43) + 6*sin(time*1.13)+shakeWind;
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
            if (!introOn) banks[side][j] += (0.07+0.12*f.z)*exp(-((j-k)**2)/24);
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
    drawGround();
    drawBalls(dt);
    drawBuilder(now);
    for(let i=dust.length-1;i>=0;i--){
      const d=dust[i];
      d.life-=dt;
      if(d.life<=0){dust.splice(i,1);continue;}
      d.x+=d.vx*dt;d.y+=d.vy*dt;d.vy+=230*dt;
      ctx.globalAlpha=min(1,d.life/.52);
      ctx.drawImage(sprites[1],d.x-4,d.y-4,8,8);
    }
    ctx.globalAlpha=1;
    drawScatter(dt);
  }

  let scanAt=0,moving=false;
  // Flakes fall from the intro video onward: above the intro layer while it
  // plays, back to the usual layer once it is gone. Les tas du bas, eux,
  // n'existent pas pendant l'intro : leur accumulation démarre après.
  function introLayer() {
    const intro=document.getElementById('intro');
    const playing=!!(intro && !intro.classList.contains('out') &&
      !document.documentElement.classList.contains('no-intro') &&
      !document.documentElement.classList.contains('af-intro-finished') &&
      getComputedStyle(intro).display!=='none');
    if(introOn!==playing)groundPaintAt=-Infinity;
    introOn=playing;
    if (playing) groundT0=null;
    else if (groundT0===null) groundT0=time;
    canvas.style.zIndex=playing?'10001':'34';
    ground.style.zIndex=playing?'10002':'900';
  }
  function followScroll() {
    if(!dialog.open) {moving=true;if(!stroke?.ball)stroke=null;loose=null;}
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
    canvas.style.clipPath=ground.style.clipPath=drawerOpen?'inset(0 0 0 '+Math.ceil(sidebar.getBoundingClientRect().width)+'px)':'';
    scanAt=0;
  }
  const drawerChanges=new MutationObserver(alignDrawer);
  const probe=document.createElement('div');
  probe.setAttribute('aria-hidden','true');
  probe.style.cssText='position:fixed;inset:0 auto 0 0;width:0;pointer-events:none;visibility:hidden';
  const ruler=document.createElement('div');
  ruler.style.cssText='height:100%;height:100dvh';
  const safeRuler=document.createElement('div');
  safeRuler.style.cssText='height:env(safe-area-inset-bottom,0px)';
  probe.append(ruler,safeRuler);
  const standalone=matchMedia('(display-mode: standalone)');
  const mobileViewport=matchMedia('(pointer:coarse)');
  function alignViewport(){
    viewportDirty=false;
    const vv=window.visualViewport;
    const normal=!vv || Math.abs(vv.scale-1)<.02;
    const mobile=mobileViewport.matches||standalone.matches||navigator.standalone;
    const layout=probe.getBoundingClientRect().height;
    safeBottom=safeRuler.getBoundingClientRect().height||0;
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
    if(drawerOpen)canvas.style.clipPath=ground.style.clipPath='inset(0 0 0 '+Math.ceil(sidebar.getBoundingClientRect().width)+'px)';
  }
  function viewportChanged(){viewportDirty=true;nextCheck=0;scanAt=0;}
  for(const name of ['resize','orientationchange','pageshow','focusin','focusout'])
    window.addEventListener(name,viewportChanged,{passive:true});
  window.visualViewport?.addEventListener('resize',viewportChanged,{passive:true});
  window.visualViewport?.addEventListener('scroll',viewportChanged,{passive:true});
  function sync() {
    cancelAnimationFrame(frame);
    directEvents(false);
    shakeListen(false);hideShakePrompt();
    scatter.length=0;
    drawerChanges.disconnect();

    document.removeEventListener('scroll',followScroll,true);
    if (motion.matches || print.matches || document.hidden) {
      if(dialog.open) dialog.close();
      ledges.forEach(detach);ledges=[];
      canvas.remove();ground.remove();probe.remove();
      shift=0;document.documentElement.style.removeProperty("--af-bottom-shift");
      return;
    }
    document.body.append(probe,canvas,ground);
    introLayer();
    alignViewport();
    for(const node of [sidebar]) if(node)
      drawerChanges.observe(node,{attributeFilter:['class']});
    alignDrawer();
    directEvents(true);
    if(shakeChoice==='enabled'&&shakeSupported()){shakeEnabled=true;shakeListen(true);}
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
