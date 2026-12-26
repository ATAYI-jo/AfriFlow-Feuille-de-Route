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
    {u:.04, delay:0,  tau:30}, {u:.16, delay:0,  tau:30},
    {u:.30, delay:8,  tau:51}, {u:.46, delay:18, tau:63},
    {u:.62, delay:6,  tau:45}, {u:.78, delay:14, tau:57},
    {u:.90, delay:2,  tau:36}, {u:.98, delay:10, tau:42}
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
  // Bonhomme pro construit par l'utilisateur, n'importe où : toute boule
  // de neige de l'écran (les trois du bonhomme comme une boule roulée
  // ailleurs) peut être prise, roulée et empilée ; le bonhomme se forme
  // là où l'on empile, pas seulement en bas à gauche. Snap magnétique,
  // animé dès le 2e empilement, vivant au 3e. Aucun bouton, aucune
  // indication. L'ancre (cx, ground) suit le lieu d'empilement choisi.
  const builder = {
    balls: [
      {r:88, seed:11, placed:false, x:0, y:0},
      {r:56, seed:23, placed:false, x:0, y:0},
      {r:40, seed:37, placed:false, x:0, y:0}
    ],
    stage2At:0, stage3At:0, laid:false, cx:null, ground:null
  };
  const builderScale = () => min(w < 650 ? .50 : .72, h / 980);
  const builderCx = () => builder.cx == null
    ? max(96, min(150, w * .30))
    : max(builder.balls[0].r * builderScale(), min(w - builder.balls[0].r * builderScale(), builder.cx));
  const builderGround = () => min(builder.ground ?? floor - 4, floor - 4);
  // Hauteur du centre de chaque boule au-dessus du sol de l'ancre.
  function builderOffset(i) {
    const sc = builderScale(), r = builder.balls.map(b => b.r * sc);
    if (i === 0) return r[0] * .82;
    if (i === 1) return r[0] * .82 + r[0] * .62 + r[1] * .55;
    return r[0] * .82 + r[0] * .62 + r[1] * .55 + r[1] * .58 + r[2] * .55;
  }
  function builderTarget(i) {
    return {x:builderCx(), y:builderGround() - builderOffset(i)};
  }
  // Pose l'ancre pour que la boule i se retrouve exactement en (x, y),
  // bornée pour que le bonhomme entier reste à l'écran.
  function builderAnchorAt(i, x, y) {
    const sc = builderScale(), baseR = builder.balls[0].r * sc;
    builder.cx = max(baseR, min(w - baseR, x));
    const minGround = builderOffset(2) + builder.balls[2].r * sc + 6;
    builder.ground = max(minGround, min(floor - 4, y + builderOffset(i)));
  }
  function builderLayout() {
    const sc = builderScale(), cx = builderCx(), g = floor - 4;
    const homes = [cx + 128 * sc + 40, max(52, cx - 118 * sc - 18), min(w - 46, cx + 215 * sc + 70)];
    builder.balls.forEach((b, i) => {
      b.R = b.r * sc;
      if (b.placed) { const t = builderTarget(i); b.x = t.x; b.y = t.y; }
      else if (!builder.laid) { b.x = homes[i]; b.y = g - b.R * .82; }
      else if (stroke?.build !== b) {
        b.x = max(b.R * .7, min(w - b.R * .7, b.x));
        b.y = min(b.y, g - b.R * .82);
      }
    });
    builder.laid = true;
  }
  function builderPlace(i) {
    const b = builder.balls[i], t = builderTarget(i);
    b.x = t.x; b.y = t.y;
    if (!b.placed) {
      b.placed = true;
      if (i === 1) builder.stage2At = performance.now();
      if (i === 2) builder.stage3At = performance.now();
      puff(b.x, b.y + b.R * .6);
    }
  }
  // Empile jusqu'à la boule i à l'endroit (x, y) : l'ancre s'y déplace et
  // les boules du dessous suivent, où que l'utilisateur ait empilé.
  function builderStackAt(i, x, y) {
    builderAnchorAt(i, x, y);
    for (let j = 0; j <= i; j++) builderPlace(j);
  }
  const builderNext = () => builder.balls.findIndex(b => !b.placed);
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
    const start=max(3,left.rx*.30),end=max(3,right.rx*.30);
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
    candidates=Array.from(document.querySelectorAll(
      'button:not([hidden]):not(:disabled), a[href], [role=button], ' +
      'input:not([type=hidden]):not([type=checkbox]):not([type=radio]), select, textarea, ' +
      'article, [class*="card" i], [class*="panel" i], [class*="tile" i], ' +
      '[class*="box" i], [class*="chapter" i], [class*="banner" i]'))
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
    const inset=(style.overflowY==='visible'&&style.overflowX==='visible')?14:2;
    layer.style.cssText='position:absolute!important;pointer-events:none!important;display:block!important;max-width:none!important;margin:0!important;padding:0!important;border:none!important;'+
      'left:'+(-node.clientLeft)+'px!important;top:'+(-node.clientTop-inset)+'px!important;width:'+width+'px!important;height:26px!important';
    const pixels=Math.ceil(width*scale);
    if(layer.width!==pixels || layer.height!==26*scale) {
      layer.width=pixels;layer.height=Math.round(26*scale);
    }
    b.local=layer.getContext('2d');
    b.local.setTransform(layer.width/r.width,0,0,layer.height/26,0,0);
    b.base=inset>2?14.65:8.65;
    b.node=node;
    if(layer.parentNode!==node) node.appendChild(layer);
  }
  function track(refresh=false) {
    const visible=[];
    for(const node of candidates) {
      if(node.closest("#side"))continue;
      const r=node.getBoundingClientRect();
      if(r.width<54 || r.height<30 || r.height>640 || r.top<-24 ||
         r.top>floor-10 || r.bottom<18 || r.right<4 || r.left>=w-4) continue;
      const style=getComputedStyle(node);
      if(style.visibility==='hidden' || style.opacity==='0' || style.display==='none') continue;
      const radius=parseFloat(style.borderTopLeftRadius)||0;
      const filled=style.backgroundColor && !/rgba\(0, 0, 0, 0\)|transparent/.test(style.backgroundColor);
      if(radius<9 && !filled) continue;
      const hit=document.elementFromPoint(max(2,min(w-2,r.left+r.width/2)),max(2,min(h-2,r.top+8)));
      if(hit && !node.contains(hit) && !hit.contains(node)) continue;
      if(visible.some(b=>Math.abs(b.y-r.top)<13 && Math.abs(b.w-r.width)<34 && Math.abs(b.x-b.start-r.left)<20)) continue;
      let b=cover.get(node);
      if(!b) {
        b={snow:Float32Array.from({length:25},()=>.18+random()*.10),
          phase:random()*6.28,side:random()<.5?-1:1,next:time+6+random()*6,
          born:time,delay:random()*3,tau:10+random()*12,
          void:/^(INPUT|SELECT|TEXTAREA)$/.test(node.tagName)};
        cover.set(node,b);
      }
      if(refresh || b.w!==r.width || b.h!==r.height || (!b.void && b.layer?.parentNode!==node)) {
        Object.assign(b,geometry(node,r));
        if(!b.void) attach(b,node,r);
      }
      b.x=r.left+b.start; b.y=r.top+.65;
      visible.push(b);
      if(visible.length===48) break;
    }
    for(const b of ledges) if(!visible.includes(b)) detach(b);
    ledges=visible;
  }
  function heightAt(b,i) {
    const k=i>>1;
    const load=i%2?(b.snow[k]+b.snow[k+1])*.5:b.snow[k];
    return load*(10+2*sin(i*.41+b.phase))*min(1,i/5,(48-i)/5);
  }
  function cap(b,dt) {
    const {width,snow,offsets}=b;
    const local=!b.void, c=local?b.local:ctx;
    if(!c) return;
    const x=local?b.start:b.x, y=local?b.base:b.y+8;
    if(local) c.clearRect(0,0,b.w,26);
    const age=introOn?0:min(groundAge(),max(0,time-b.born));
    const grow=age<=b.delay?0:1-exp(-(age-b.delay)/b.tau);
    if(grow<.02) return;
    if(!introOn) for(let i=0;i<=24;i++) snow[i]=min(1,snow[i]+dt*(.070+.012*sin(i*.7+b.phase)));
    if(!introOn && time>=b.next && spills.length<24 && b.h<=110) {
      const k=b.side<0?3:21;
      if(snow[k]>.55) {
        const mass=snow[k];
        for(let j=k-3;j<=k+3;j++) snow[j]*=.30+.2*Math.abs(j-k);
        for(let j=0;j<4;j++) spills.push({x:b.x+width*k/24,y:b.y+offsets[k*2]-2,
          vx:b.side*(24+random()*34),vy:random()*12,size:j===0?3+mass*3:1.4+random()*2,age:0});
        b.side*=-1;b.next=time+7+random()*8;
      } else b.next=time+1;
    }
    const domeW=max(17,min(26,width/9));
    const topAt=i=>{
      const px=i*width/96,k=i/4,k0=min(23,Math.floor(k));
      const load=snow[k0]+(snow[k0+1]-snow[k0])*(k-k0);
      const dome=Math.abs(sin((px+b.phase*7)/domeW*Math.PI));
      const edge=min(1,i/7,(96-i)/7);
      return y+offsets[Math.round(i/2)]-(3.5+8.5*dome)*load*grow*edge;
    };
    c.beginPath();
    for(let i=0;i<=96;i++){const px=x+i*width/96,py=topAt(i);
      if(i===0)c.moveTo(px,py);else c.lineTo(px,py);}
    for(let i=96;i>=0;i--)c.lineTo(x+i*width/96,y+offsets[Math.round(i/2)]+2.5);
    c.closePath();
    const shade=c.createLinearGradient(0,y-11,0,y+4);
    shade.addColorStop(0,'#ffffff');shade.addColorStop(.62,'#f2f8ff');shade.addColorStop(1,'#c3d9ec');
    c.fillStyle=shade;c.shadowColor='rgba(49,90,114,.30)';c.shadowBlur=2.5;c.shadowOffsetY=1;
    c.fill();c.shadowBlur=0;c.shadowOffsetY=0;
    c.fillStyle='rgba(255,255,255,.85)';
    for(let px=domeW*.5;px<width-4;px+=domeW){
      const i=Math.round(px/width*96);
      c.beginPath();c.ellipse(x+px,y+offsets[Math.round(i/2)]-8.5*grow,domeW*.20,2.2*grow,0,0,7);c.fill();
    }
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
      if((s.edge-p.x)*s.direction<8 || s.mass<.2) return;
      s.ball={mass:0,angle:0};
      balls.push(s.ball);
      if(balls.length>8) balls.shift();
    }
    const b=s.ball;
    b.mass+=s.mass;
    s.mass=0;
    b.age=0;
    const r=radius(b);
    // Target under the finger; drawBalls eases the ball to it every frame,
    // so it glides instead of jumping or sticking between touch events.
    b.tx=max(r,min(w-r,p.x));
    b.ty=max(r,min(floor-r,p.y-r-(s.touch?15:3)));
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
          const k=1-exp(-dt*18);
          const nx=b.x+(b.tx-b.x)*k, ny=b.y+(b.ty-b.y)*k;
          if(dt>0){b.vx=(nx-b.x)/dt;b.vy=(ny-b.y)/dt;}
          b.angle+=(nx-b.x)/max(1,rr);
          b.x=nx;b.y=ny;
        } else if(b.vx||b.vy||b.y<floor-rr) {
          // Pas de gravité ni de rebond : la boule redescend en douceur
          // jusqu'au sol, puis roule/glisse au sol sans jamais sauter.
          b.vy=0;
          b.x+=b.vx*dt;
          b.y+=(floor-rr-b.y)*(1-exp(-dt*7));
          if(floor-rr-b.y<.5)b.y=floor-rr;
          b.angle+=b.vx*dt/max(1,rr);
          if(b.x<rr){b.x=rr;b.vx=0;}
          if(b.x>w-rr){b.x=w-rr;b.vx=0;}
          b.vx*=exp(-dt*2.2);
          if(Math.abs(b.vx)<4)b.vx=0;
        }
      }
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

  // Une boule roulée n'importe où sur l'écran peut former le bonhomme :
  // lâchée sur une autre boule, elle s'empile là et le bonhomme naît à
  // cet endroit ; amenée près de l'emplacement libre du bonhomme, elle
  // s'y pose comme base, ventre ou tête selon ce qui manque.
  function looseStack(ball, final) {
    const pos = {x: ball.tx ?? ball.x, y: ball.ty ?? ball.y};
    const r = radius(ball);
    const consume = extra => {
      balls.splice(balls.indexOf(ball), 1);
      if (extra && balls.includes(extra)) balls.splice(balls.indexOf(extra), 1);
      puff(pos.x, pos.y);
    };
    if (final) {
      // Empilement sur une autre boule, où qu'elle soit : la paire devient
      // base + ventre à cet endroit précis.
      let lower = null, lowerD = 1e9;
      // Zone généreuse : la boule suit le doigt avec un léger retard,
      // un lâcher rapide au-dessus d'une autre boule doit empiler.
      const onTop = (lx, ly, lr) =>
        Math.abs(pos.x - lx) < r + lr + 62 &&
        ly - pos.y > -lr * .5 && ly - pos.y < (r + lr) * 2.5;
      for (const other of balls) {
        if (other === ball || other.x === undefined) continue;
        const d = Math.hypot(pos.x - other.x, pos.y - other.y);
        if (onTop(other.x, other.y, radius(other)) && d < lowerD) {
          lower = {x:other.x, y:other.y, loose:other}; lowerD = d;
        }
      }
      for (const bb of builder.balls) {
        if (bb.placed) continue;
        const d = Math.hypot(pos.x - bb.x, pos.y - bb.y);
        if (onTop(bb.x, bb.y, bb.R) && d < lowerD) {
          lower = {x:bb.x, y:bb.y, loose:null}; lowerD = d;
        }
      }
      if (lower) {
        consume(lower.loose);
        builder.balls.forEach(b => b.placed = false);
        builder.stage2At = builder.stage3At = 0;
        builderStackAt(1, lower.x, lower.y - (builderOffset(1) - builderOffset(0)));
        const head = builder.balls[2], baseR = builder.balls[0].R;
        head.x = builderCx() + baseR + head.R + 16 <= w - head.R * .7
          ? builderCx() + baseR + head.R + 16
          : max(head.R * .7, builderCx() - baseR - head.R - 16);
        head.y = builderGround() - head.R * .82;
        return true;
      }
    }
    const next = builderNext();
    if (next < 0) return false;
    const t = builderTarget(next), slotR = builder.balls[next].R;
    const reach = final ? max(115, slotR * 2.3) : max(36, slotR * .8);
    if (Math.hypot(pos.x - t.x, pos.y - t.y) < reach) {
      consume(null);
      builderStackAt(next, t.x, t.y);
      return true;
    }
    return false;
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
      // Toute boule peut être prise où qu'elle soit, empilée ou non
      // (nearest wins), generous zone: grabbing the belly before the
      // base, or a placed ball to restack it elsewhere, must not feel dead.
      let build=null, buildD=1e9;
      for(const b of builder.balls){
        const d=Math.hypot(p.x-b.x,p.y-b.y);
        const zone=b.placed ? max(52,b.R*1.25) : max(64,b.R*1.7);
        if(d<zone && d<buildD){build=b;buildD=d;}
      }
      let ball=balls.slice().reverse().find(b=>b.x!==undefined &&
        Math.hypot(p.x-b.x,p.y-b.y)<max(46,radius(b)+30));
      // Une boule roulée posée sur le bonhomme reste prenable si le doigt
      // est nettement plus près d'elle que de la boule du bonhomme.
      if(ball && build && Math.hypot(p.x-ball.x,p.y-ball.y) > buildD-24) ball=null;
      if(ball) build=null;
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
      if(ball){ball.vx=ball.vy=0;ball.tx=ball.x;ball.ty=ball.y;}
      if(build && e.cancelable) e.preventDefault();
      stroke={start:p,last:p,touch,ball,build,buildDx:build?build.x-p.x:0,buildDy:build?build.y-p.y:0,
        buildWasPlaced:!!build?.placed,buildHome:build?{x:build.x,y:build.y}:null,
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
    if(stroke.build && e.cancelable) e.preventDefault();
    const dx=Math.abs(p.x-stroke.start.x),dy=Math.abs(p.y-stroke.start.y);
    if(!stroke.active && max(dx,dy)>=(touch?6:4)) {
      if(touch && dy>dx && !stroke.ball && !stroke.build) {stroke=null;return;}
      stroke.active=true;
      // Reprendre une boule déjà empilée la désempile, elle et celles
      // du dessus, pour la reposer où l'on veut.
      if(stroke.build && stroke.buildWasPlaced) {
        const i=builder.balls.indexOf(stroke.build);
        for(let j=i;j<3;j++) builder.balls[j].placed=false;
        if(i<=1) builder.stage2At=0;
        builder.stage3At=0;
      }
    }
    if(stroke.active) {
      if(stroke.build) {
        // Keep the gesture: without this the page scrolls under the finger
        // and the ball is dropped before it can ever reach its slot.
        if(e.cancelable) e.preventDefault();
        const b=stroke.build, i=builder.balls.indexOf(b), t=builderTarget(i);
        b.x=max(b.R*.6,min(w-b.R*.6,p.x+stroke.buildDx));
        b.y=max(b.R*.6,min(p.y+stroke.buildDy,floor-4-b.R*.82));
        const dx=t.x-b.x, dy=t.y-b.y, d=Math.hypot(dx,dy);
        const reach=max(120,b.R*2.3);
        if(d<reach){
          // Alignment aid only, no snap while moving: passing near the
          // old slot on the way elsewhere must not trap the ball there.
          // Stacking happens on release, where the user actually drops.
          const k=.18+.62*(1-d/reach);
          b.x+=dx*k; b.y+=dy*k*.85;
        }
      } else {
        if(sweepLine(stroke.last,p)) stroke.hit=true;
        roll(p);
      }
      stroke.last=p;
    }
    if(end) {
      if(stroke.build) {
        const b=stroke.build, i=builder.balls.indexOf(b);
        const moved=Math.hypot(b.x-stroke.buildHome.x,b.y-stroke.buildHome.y);
        if(!stroke.active || moved<10) {
          // Simple toucher : la boule reste ou revient à sa place.
          b.x=stroke.buildHome.x; b.y=stroke.buildHome.y;
          if(stroke.buildWasPlaced) for(let j=0;j<=i;j++) builderPlace(j);
        } else {
          // Lâchée n'importe où après un vrai déplacement : le bonhomme
          // se forme là, cette boule à l'endroit du lâcher.
          builderStackAt(i,b.x,b.y);
        }
        stroke.hit=true;
      } else if(stroke.ball && stroke.active) {
        // Boule roulée lâchée sur une autre boule ou près du bonhomme :
        // elle s'empile et forme le bonhomme à cet endroit.
        if(looseStack(stroke.ball,true)) stroke.ball=null;
        stroke.hit=true;
      }
      // Some browsers synthesize a click after dragging across the same button.
      if(!stroke.ball && !stroke.build) collected=min(40,collected+stroke.mass);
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
    if (e.type==='touchmove') {
      for (const t of e.changedTouches)
        if (t.identifier===bottomTouch && e.cancelable) e.preventDefault();
    } else bottomTouch=null;
  }
  const gestures=['pointerdown','pointermove','pointerup','touchstart','touchmove','touchend'];
  function directEvents(enabled) {
    resetSweep();
    const method=enabled?'addEventListener':'removeEventListener';
    for(const name of gestures)
      window[method](name,directMove,{capture:true,passive:name!=='touchmove'});
    for(const name of ['touchstart','touchmove','touchend','touchcancel'])
      window[method](name,bottomGuard,{capture:true,passive:false});
    for(const name of ['touchcancel','blur']) window[method](name,resetSweep);
    window[method]('pointercancel',cancelPointer,true);
    window[method]('click',afterDrag,true);
  }
  function cancelPointer(e) {
    if(e.pointerType!=='touch') resetSweep();
  }

  // Rendu pro de l'aperçu validé : grains, scintillements, ombre de
  // contact, écharpe pagne, visage vivant. Animé dès le ventre posé.
  function builderBall(b, now) {
    const sc = builderScale();
    let R = b.R, ox = 0;
    if (b === builder.balls[1] && b.placed && !builder.balls[2].placed) {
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
    builderLayout();
    const sc = builderScale(), cx = builderCx();
    const [base, belly, head] = builder.balls, full = head.placed;
    if (stroke?.build || stroke?.ball) {
      // Anneau là où la boule va réellement se poser : sous le doigt pour
      // une boule du bonhomme (elle forme le bonhomme où on la lâche),
      // sur l'emplacement libre pour une boule roulée qui s'en approche.
      let gx, gy, gr;
      if (stroke.build) {
        const gi = builder.balls.indexOf(stroke.build), b = stroke.build;
        const baseR = builder.balls[0].R;
        gx = max(baseR, min(w - baseR, b.x));
        const minGround = builderOffset(2) + builder.balls[2].R + 6;
        gy = max(minGround, min(floor - 4, b.y + builderOffset(gi))) - builderOffset(gi);
        gr = b.R;
      } else {
        const next = builderNext();
        if (next >= 0) {
          const t = builderTarget(next);
          const px = stroke.ball.tx ?? stroke.ball.x, py = stroke.ball.ty ?? stroke.ball.y;
          if (Math.hypot(px - t.x, py - t.y) < max(150, builder.balls[next].R * 3)) {
            gx = t.x; gy = t.y; gr = builder.balls[next].R;
          }
        }
      }
      if (gx !== undefined) {
        const pulse = .55 + .3 * sin(now / 180);
        ctx.save();
        ctx.strokeStyle = 'rgba(255,255,255,' + pulse + ')';
        ctx.lineWidth = 3; ctx.setLineDash([7, 7]);
        ctx.shadowColor = 'rgba(120,190,235,.9)'; ctx.shadowBlur = 12;
        ctx.beginPath(); ctx.arc(gx, gy, gr * 1.04, 0, 7); ctx.stroke();
        ctx.restore();
      }
    }
    builderBall(base, now);
    if (belly.placed) { // bras en branches dès le 2e empilement
      const grow = full ? 1 : easeOut((now - builder.stage2At) / 900);
      const sway = sin(now / (full ? 300 : 620)) * (full ? .18 : .10) * grow;
      ctx.strokeStyle = '#6b4630'; ctx.lineCap = 'round';
      for (const [sd, a] of [[-1, .42 + sway], [1, full ? -.62 + sin(now/240)*.30 : -.30 - sway]]) {
        const sx = cx + sd * belly.R * .74, sy = belly.y - belly.R * .12;
        const len = belly.R * 1.18 * grow;
        const ex = sx + sd * Math.cos(a) * len, ey = sy + sin(a) * len;
        ctx.lineWidth = 5 * sc; ctx.beginPath(); ctx.moveTo(sx, sy);
        ctx.quadraticCurveTo(sx + sd*len*.5, sy - belly.R*.16*grow + sway*10*sc, ex, ey); ctx.stroke();
        ctx.lineWidth = 3 * sc;
        for (let f = -1; f <= 1; f += 2) {
          ctx.beginPath(); ctx.moveTo(ex, ey);
          ctx.lineTo(ex + sd*16*sc*grow, ey + (f*13 - 6)*sc*grow); ctx.stroke();
        }
      }
    }
    builderBall(belly, now);
    if (belly.placed && !full) { // boutons un par un + scintillements au 2e
      [-.28, .05, .38].forEach((o, i) => {
        const pop = full ? 1 : easeOut(((now - builder.stage2At) - 250 - i*260) / 420);
        if (pop <= 0) return;
        const r = 5.8 * sc * pop * (1 + sin(now/500 + i) * .05);
        const yy = belly.y + o * belly.R + (full ? 0 : sin(now/620) * 2 * sc);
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
    builderBall(head, now);
    if (full) { // 3e empilement : visage vivant + écharpe pagne
      const R = head.R, hy = head.y + sin(now/420) * 2 * sc, sy = hy + R * .78;
      ctx.save(); ctx.translate(cx, sy);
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
        ctx.moveTo(cx+R*(.38+i*.10),sy+R*1.10);
        ctx.lineTo(cx+R*(.38+i*.10),sy+R*1.26); ctx.stroke(); }
      const blink = ((now/1000) % 3.4) < .12;
      for (const sd of [-1, 1]) {
        ctx.fillStyle = '#1c2b33'; ctx.beginPath();
        if (blink) ctx.ellipse(cx + sd*R*.34, hy - R*.16, R*.085, R*.018, 0, 0, 7);
        else ctx.arc(cx + sd*R*.34, hy - R*.16, R*.085, 0, 7);
        ctx.fill();
        if (!blink) { ctx.fillStyle = '#fff'; ctx.beginPath();
          ctx.arc(cx + sd*R*.34 - R*.03, hy - R*.19, R*.028, 0, 7); ctx.fill(); }
        ctx.fillStyle = 'rgba(244,150,140,.22)'; ctx.beginPath();
        ctx.ellipse(cx + sd*R*.55, hy + R*.14, R*.16, R*.10, 0, 0, 7); ctx.fill();
      }
      g = ctx.createLinearGradient(cx, hy, cx + R*.95, hy + R*.12);
      g.addColorStop(0,'#fb923c'); g.addColorStop(1,'#ea580c');
      ctx.fillStyle = g; ctx.beginPath();
      ctx.moveTo(cx - R*.02, hy - R*.02); ctx.lineTo(cx + R*.98, hy + R*.13);
      ctx.lineTo(cx - R*.02, hy + R*.20); ctx.closePath(); ctx.fill();
      ctx.strokeStyle = '#334155'; ctx.lineWidth = 3 * sc;
      ctx.beginPath(); ctx.arc(cx - R*.08, hy + R*.16, R*.34, Math.PI*.18, Math.PI*.78); ctx.stroke();
    }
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
    const grow = side ? growth(9, 46) : growth(0, 34);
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

  // Layered full-width drifts along the very bottom: higher at the corners,
  // dipping in the middle so dock icons and labels stay readable, and
  // swallowing the safe-area strip where a stray swipe leaves the app.
  // Aucun tas pendant la vidéo d'intro ; après, accumulation progressive :
  // d'abord une couche fine, puis chaque tas monte à son rythme.
  function drawGround() {
    if (!gtx || !w) return;
    const H = 72;
    gtx.clearRect(0, 0, w, H);
    if (introOn) return;
    const base = 11 + safeBottom * .62;
    const layers = [
      {lift: 13, a: '#dcefffcc', b: '#a9cee7b8', f: 1.7, p: 2.1, delay: 6, tau: 45},
      {lift: 6, a: '#f4fbff', b: '#c3ddef', f: 2.6, p: .4, delay: 2, tau: 30},
      {lift: 0, a: '#ffffff', b: '#d7ecfa', f: 3.9, p: 4.0, delay: 0, tau: 21}
    ];
    // Hauteur accumulée en u pour une couche, entre 0 et sa hauteur finale.
    const heightAt = (u, L) => {
      const edge = Math.pow(Math.abs(u - .5) * 2, 2.4);
      const sheet = growth(L.delay, L.tau);
      let domes=0; const amps=[24,17,27,19,25,18,29,21];
      mounds.forEach((m,i)=>{domes+=amps[i]*Math.exp(-((u-m.u)**2)/.0032)*growth(m.delay+L.delay,m.tau);});
      return (base*.34+L.lift*.7)*sheet+(base*.30+edge*10)*moundGrowth(u)+domes*(L.lift?.55:1)
        + (3.2 * sin(u * 19 * L.f + L.p) + 1.7 * sin(u * 47 * L.f + L.p * 2)) * sheet;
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
      introLayer();
      const dock = document.querySelector('body.af-market-mode > nav.afm-customer-dock:not([hidden]):not([aria-hidden="true"])');
      const box = dock?.getBoundingClientRect();
      floor = box?.height && box.height<=min(150,h*.28) && Math.abs(box.bottom-h)<=3 &&
          box.top<h && getComputedStyle(dock).visibility!=='hidden' && getComputedStyle(dock).opacity!=='0'
        ? Math.round(box.top + 1) : h;
    }
    if(now>=scanAt) {scanAt=now+650;scan();}
    else if(moving && !dialog.open) track();
    moving=false;
    if (!introOn) for (const row of banks) for(let j=0;j<65;j++) row[j]=min(4,row[j]+dt/33);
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
      ctx.globalAlpha=d.life/.52;
      ctx.drawImage(sprites[1],d.x-4,d.y-4,8,8);
    }
    ctx.globalAlpha=1;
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
    introOn=playing;
    if (playing) groundT0=null;
    else if (groundT0===null) groundT0=time;
    canvas.style.zIndex=playing?'10001':'34';
    ground.style.zIndex=playing?'10002':'900';
  }
  function followScroll() {
    if(!dialog.open) {moving=true;if(!stroke?.ball && !stroke?.build)stroke=null;loose=null;}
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
