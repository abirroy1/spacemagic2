/* ============================================================
   UTILITY
============================================================ */
const $=id=>document.getElementById(id);
const PI2=Math.PI*2;
const rand=(a,b)=>Math.random()*(b-a)+a;
const randInt=(a,b)=>Math.floor(rand(a,b+1));
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v));
const lerp=(a,b,t)=>a+(b-a)*t;
const dist=(ax,ay,bx,by)=>Math.hypot(bx-ax,by-ay);

/* ============================================================
   WITCH SPRITE — black-bg removal via offscreen pixel processing
============================================================ */
// WITCH_CANVAS holds the fully processed (transparent BG) sprite
let WITCH_CANVAS = null;
const WITCH_IMG = new Image();
WITCH_IMG.onload = () => {
  // Draw onto an offscreen canvas and strip near-black pixels
  const oc = document.createElement('canvas');
  oc.width  = WITCH_IMG.naturalWidth;
  oc.height = WITCH_IMG.naturalHeight;
  const octx = oc.getContext('2d');
  octx.drawImage(WITCH_IMG, 0, 0);
  const id = octx.getImageData(0, 0, oc.width, oc.height);
  const d  = id.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i+1], b = d[i+2];
    // Luminance of the pixel
    const lum = 0.299*r + 0.587*g + 0.114*b;
    // If very dark (black / near-black background), make transparent
    // Threshold tuned for the chibi image's solid black BG
    if (lum < 30 && d[i+3] > 10) {
      d[i+3] = 0;
    } else if (lum < 60) {
      // Soft edge: partial transparency for anti-alias fringe
      d[i+3] = Math.round(d[i+3] * ((lum - 30) / 30));
    }
  }
  octx.putImageData(id, 0, 0);
  WITCH_CANVAS = oc;
};
WITCH_IMG.src = "assets/witch-sprite.png";

/* ============================================================
   CUSTOM LOGO SPRITE
============================================================ */
// Custom logo — black background removed via pixel processing
let CUSTOM_LOGO_CANVAS = null;
const CUSTOM_LOGO_IMG = new Image();
CUSTOM_LOGO_IMG.onload = () => {
  const oc = document.createElement('canvas');
  oc.width  = CUSTOM_LOGO_IMG.naturalWidth;
  oc.height = CUSTOM_LOGO_IMG.naturalHeight;
  const octx = oc.getContext('2d');
  octx.drawImage(CUSTOM_LOGO_IMG, 0, 0);
  const id = octx.getImageData(0, 0, oc.width, oc.height);
  const d  = id.data;
  for (let i = 0; i < d.length; i += 4) {
    const r = d[i], g = d[i+1], b = d[i+2];
    const lum = 0.299*r + 0.587*g + 0.114*b;
    if (lum < 30 && d[i+3] > 10) {
      d[i+3] = 0;
    } else if (lum < 60) {
      d[i+3] = Math.round(d[i+3] * ((lum - 30) / 30));
    }
  }
  octx.putImageData(id, 0, 0);
  CUSTOM_LOGO_CANVAS = oc;
};
CUSTOM_LOGO_IMG.src = "assets/custom-logo.png";

// Aliases so the rest of the code can reference a single logo
const SOL_IMG  = CUSTOM_LOGO_IMG;
const USDC_IMG = CUSTOM_LOGO_IMG;
/* ============================================================
   AUDIO ENGINE
============================================================ */
const Audio=(()=>{
  let ctx=null;
  function init(){if(!ctx)ctx=new(window.AudioContext||window.webkitAudioContext)()}
  function tone(freq,type,vol,dur,detune=0){
    if(!ctx)return;
    try{
      const o=ctx.createOscillator(),g=ctx.createGain();
      o.type=type;o.frequency.setValueAtTime(freq,ctx.currentTime);
      o.detune.setValueAtTime(detune,ctx.currentTime);
      g.gain.setValueAtTime(vol,ctx.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001,ctx.currentTime+dur);
      o.connect(g);g.connect(ctx.destination);o.start();o.stop(ctx.currentTime+dur);
    }catch(e){}
  }
  return{
    init,
    shoot(){tone(880,"sine",.1,.15);tone(1100,"triangle",.05,.1,150)},
    flowerBlast(){tone(660,"sine",.12,.2);tone(880,"triangle",.08,.18,200);tone(1320,"sine",.05,.12,400)},
    bloomShield(){[392,523,659,784].forEach((f,i)=>setTimeout(()=>tone(f,"sine",.13,.3),i*60))},
    petalStorm(){
      for(let i=0;i<8;i++)setTimeout(()=>{
        tone(rand(300,800),"sawtooth",.08,.2);
        tone(rand(400,1000),"sine",.06,.25,rand(-200,200));
      },i*80);
    },
    collect(){[523,659,784,1047].forEach((f,i)=>setTimeout(()=>tone(f,"sine",.12,.2),i*50))},
    hit(){tone(160,"sawtooth",.14,.22);tone(100,"square",.07,.28,-100)},
    enemyDie(){tone(280,"sawtooth",.1,.28);tone(140,"sine",.08,.35)},
    gameOver(){[440,392,349,294,262].forEach((f,i)=>setTimeout(()=>tone(f,"sine",.14,.4),i*130))},
    noPower(){tone(200,"square",.06,.15);tone(150,"square",.04,.12)}
  };
})();

/* ============================================================
   LEADERBOARD
============================================================ */
const LB={
  key:"magicspace_lb_v3",
  load(){try{return JSON.parse(localStorage.getItem(this.key))||[]}catch{return[]}},
  save(name,score,flowers,enemies){
    const e=this.load();
    e.push({name,score,flowers,enemies,date:Date.now()});
    e.sort((a,b)=>b.score-a.score);e.splice(10);
    localStorage.setItem(this.key,JSON.stringify(e));return e;
  },
  render(currentName){
    const el=$("lbEntries"),entries=this.load();
    if(!entries.length){el.innerHTML='<div style="color:rgba(255,255,255,.3);font-size:.72rem;text-align:center;padding:8px 0">No records yet</div>';return}
    el.innerHTML=entries.map((e,i)=>`<div class="lb-entry ${e.name===currentName?"highlight":""}"><span class="lb-rank">#${i+1}</span><span class="lb-name">${e.name}</span><span class="lb-score">${e.score}</span></div>`).join("");
  }
};

const User={
  get:()=>localStorage.getItem("magicspace_user")||"",
  set:n=>localStorage.setItem("magicspace_user",n),
  clear:()=>localStorage.removeItem("magicspace_user")
};

const Screens={
  login:$("loginScreen"),game:$("gameScreen"),gameover:$("gameOverScreen"),
  show(name){["login","game","gameover"].forEach(s=>this[s].classList.toggle("hidden",s!==name))}
};

/* ============================================================
   PARTICLE
============================================================ */
class Particle{
  constructor(x,y,opts={}){
    this.x=x;this.y=y;
    this.vx=opts.vx??rand(-2,2);this.vy=opts.vy??rand(-3,-.5);
    this.life=opts.life??rand(.4,1);this.maxLife=this.life;
    this.size=opts.size??rand(2,5);
    this.color=opts.color??`hsl(${rand(280,330)},100%,70%)`;
    this.gravity=opts.gravity??0.05;this.shrink=opts.shrink??.97;
    this.glow=opts.glow??false;this.emoji=opts.emoji??null;
    this.spin=opts.spin??0;this.angle=opts.angle??0;
    this.petal=opts.petal??false;
  }
  update(dt){
    this.x+=this.vx*dt*60;this.y+=this.vy*dt*60;
    this.vy+=this.gravity*dt*60;this.size*=this.shrink;
    this.life-=dt;this.angle+=this.spin*dt*60;
  }
  get alive(){return this.life>0&&this.size>.3}
  draw(ctx){
    const alpha=clamp(this.life/this.maxLife,0,1);
    ctx.save();ctx.globalAlpha=alpha;
    if(this.emoji){
      ctx.translate(this.x,this.y);ctx.rotate(this.angle);
      ctx.font=`${this.size*3}px serif`;ctx.textAlign="center";ctx.textBaseline="middle";
      ctx.fillText(this.emoji,0,0);
    }else if(this.petal){
      ctx.translate(this.x,this.y);ctx.rotate(this.angle);
      ctx.fillStyle=this.color;ctx.shadowBlur=8;ctx.shadowColor=this.color;
      ctx.beginPath();ctx.ellipse(0,0,this.size,this.size*.5,0,0,PI2);ctx.fill();
    }else{
      if(this.glow){ctx.shadowBlur=12;ctx.shadowColor=this.color}
      ctx.fillStyle=this.color;ctx.beginPath();ctx.arc(this.x,this.y,this.size,0,PI2);ctx.fill();
    }
    ctx.restore();
  }
}

/* ============================================================
   SKILLS DEFINITION
============================================================ */
const SKILLS=[
  {
    id:1,name:"Flower Blast",icon:"🌸",key:"1",
    cost:20,cooldownMax:1.5,cooldown:0,
    desc:"Rapid magic flower projectile",
    color:"#ff6eb4"
  },
  {
    id:2,name:"Bloom Shield",icon:"🛡️",key:"2",
    cost:35,cooldownMax:8,cooldown:0,
    desc:"Pink shield blocks damage 3s",
    color:"#a855f7",
    shieldDur:3
  },
  {
    id:3,name:"Petal Storm",icon:"🌪️",key:"3",
    cost:60,cooldownMax:14,cooldown:0,
    desc:"Area petal spin damages enemies",
    color:"#6366f1",
    radius:140,duration:2.5
  }
];

/* ============================================================
   GAME ENGINE
============================================================ */
class Game{
  constructor(canvas){
    this.canvas=canvas;this.ctx=canvas.getContext("2d");
    this.resize();

    this.running=false;this.username="";
    this.score=0;this.flowers_collected=0;this.enemies_killed=0;
    this.lastTime=0;

    this.worldW=2400;this.worldH=2400;
    this.cam={x:0,y:0};

    this.keys={};this.mouse={x:0,y:0,down:false};
    this.shootCooldown=0;

    this.player=null;
    this.flowers=[];this.enemies=[];
    this.projectiles=[];this.particles=[];
    this.starField=this._buildStars();

    this.wave=1;this.waveTimer=0;
    this.enemySpawnTimer=0;this.flowerSpawnTimer=0;
    this.diffMult=1;

    // Shield state
    this.shieldActive=false;this.shieldTimer=0;this.shieldRipple=null;
    // Petal storm state
    this.stormActive=false;this.stormTimer=0;this.stormAngle=0;
    this.stormRipple=null;this.zoomEffect=null;

    window.addEventListener("keydown",e=>{
      this.keys[e.code]=true;
      if(e.code==="Space")this._tryShoot();
      if(e.code==="Digit1")this._useSkill(0);
      if(e.code==="Digit2")this._useSkill(1);
      if(e.code==="Digit3")this._useSkill(2);
      e.preventDefault();
    });
    window.addEventListener("keyup",e=>{this.keys[e.code]=false});
    canvas.addEventListener("mousemove",e=>{
      const r=canvas.getBoundingClientRect();
      this.mouse.x=(e.clientX-r.left)*(canvas.width/r.width);
      this.mouse.y=(e.clientY-r.top)*(canvas.height/r.height);
    });
    canvas.addEventListener("mousedown",e=>{this.mouse.down=true;Audio.init();this._tryShoot()});
    canvas.addEventListener("mouseup",()=>{this.mouse.down=false});
    window.addEventListener("resize",()=>this.resize());
  }

  resize(){this.canvas.width=window.innerWidth;this.canvas.height=window.innerHeight}

  _buildStars(){
    return Array.from({length:300},()=>({
      x:rand(0,2400),y:rand(0,2400),r:rand(.5,2.5),
      alpha:rand(.2,.9),parallax:rand(.05,.35),
      twinkleSpeed:rand(.5,2),twinklePhase:rand(0,PI2)
    }));
  }

  start(username){
    this.username=username;
    this.score=0;this.flowers_collected=0;this.enemies_killed=0;
    this.wave=1;this.waveTimer=0;this.diffMult=1;

    this.player={
      x:this.worldW/2,y:this.worldH/2,
      vx:0,vy:0,speed:210,
      health:100,maxHealth:100,
      power:100,maxPower:100,
      invincible:0,
      glowPhase:0,spinPhase:0,sparkTimer:0,
      powerRegen:6, // power per second
      facingRight:true
    };

    // Reset skills cooldowns
    SKILLS.forEach(s=>s.cooldown=0);

    this.shieldActive=false;this.shieldTimer=0;
    this.stormActive=false;this.stormTimer=0;this.stormAngle=0;

    this.flowers=[];this.enemies=[];this.projectiles=[];this.particles=[];

    for(let i=0;i<12;i++)this._spawnToken();

    this.running=true;this.lastTime=performance.now();
    requestAnimationFrame(t=>this._loop(t));

    $("hudName").textContent=username.slice(0,12);
    $("hudScore").textContent="0";
    $("hudWave").textContent="1";
    $("hudHealthFill").style.width="100%";
    $("hudHealthVal").textContent="100";
    $("hudPowerFill").style.width="100%";
    $("hudPowerVal").textContent="100";
    this._updateSkillUI();
    LB.render(username);
  }

  _loop(timestamp){
    if(!this.running)return;
    const dt=clamp((timestamp-this.lastTime)/1000,0,.05);
    this.lastTime=timestamp;
    this._update(dt);this._draw();
    requestAnimationFrame(t=>this._loop(t));
  }

  /* =========================================================
     UPDATE
  ========================================================= */
  _update(dt){
    const p=this.player;
    const t=performance.now()/1000;

    // Movement
    let mx=0,my=0;
    if(this.keys["KeyW"]||this.keys["ArrowUp"])my-=1;
    if(this.keys["KeyS"]||this.keys["ArrowDown"])my+=1;
    if(this.keys["KeyA"]||this.keys["ArrowLeft"]){mx-=1;p.facingRight=false}
    if(this.keys["KeyD"]||this.keys["ArrowRight"]){mx+=1;p.facingRight=true}
    const ml=Math.hypot(mx,my)||1;
    p.vx=lerp(p.vx,(mx/ml)*p.speed,.18);
    p.vy=lerp(p.vy,(my/ml)*p.speed,.18);
    p.x=clamp(p.x+p.vx*dt,30,this.worldW-30);
    p.y=clamp(p.y+p.vy*dt,30,this.worldH-30);

    // Check facing from mouse
    if(this.mouse.x+this.cam.x>p.x)p.facingRight=true;
    else p.facingRight=false;

    p.glowPhase+=dt*2.5;p.spinPhase+=dt*3;

    // Power regen
    p.power=clamp(p.power+p.powerRegen*dt,0,p.maxPower);

    // Invincibility
    if(p.invincible>0)p.invincible-=dt;

    // Sparkles — denser orbiting emission with varied hue
    p.sparkTimer-=dt;
    if(p.sparkTimer<=0){
      p.sparkTimer=.04; // faster emission
      // Orbital sparkle
      const angle=rand(0,PI2);
      const orbitR=rand(22,52);
      this.particles.push(new Particle(
        p.x+Math.cos(angle)*orbitR,
        p.y+Math.sin(angle)*orbitR,
        { vx:Math.cos(angle)*rand(.4,1.8),
          vy:Math.sin(angle)*rand(.4,1.8)-rand(.5,1.5),
          life:rand(.5,1.1),size:rand(1.8,4.5),
          color:`hsl(${rand(270,360)},100%,${rand(70,90)}%)`,
          gravity:-.015,glow:true,shrink:.96 }
      ));
      // Rising ember spark (every 3rd frame)
      if(Math.random()<.35){
        this.particles.push(new Particle(
          p.x+rand(-18,18),p.y+rand(0,10),
          { vx:rand(-.8,.8),vy:rand(-2.5,-1),
            life:rand(.4,.8),size:rand(1.5,3),
            color:`hsl(${rand(300,340)},100%,80%)`,
            gravity:-.03,glow:true,shrink:.95 }
        ));
      }
    }

    // Auto-shoot
    if(this.mouse.down)this._tryShoot();
    this.shootCooldown-=dt;

    // Camera
    const sw=this.canvas.width,sh=this.canvas.height;
    this.cam.x=lerp(this.cam.x,p.x-sw/2,.1);
    this.cam.y=lerp(this.cam.y,p.y-sh/2,.1);
    this.cam.x=clamp(this.cam.x,0,this.worldW-sw);
    this.cam.y=clamp(this.cam.y,0,this.worldH-sh);

    // Skill cooldowns
    SKILLS.forEach(s=>{if(s.cooldown>0)s.cooldown-=dt});
    this._updateSkillUI();

    // Shield timer
    if(this.shieldActive){
      this.shieldTimer-=dt;
      if(this.shieldTimer<=0){this.shieldActive=false}
      else{
        // Shield particles
        if(Math.random()<.25){
          const ang=rand(0,PI2),r=rand(36,44);
          this.particles.push(new Particle(p.x+Math.cos(ang)*r,p.y+Math.sin(ang)*r,{
            vx:Math.cos(ang)*.5,vy:Math.sin(ang)*.5-1,
            life:rand(.3,.7),size:rand(2,5),color:"#c084fc",gravity:0,glow:true
          }));
        }
      }
    }

    // Petal storm
    if(this.stormActive){
      this.stormTimer-=dt;
      this.stormAngle+=dt*7;
      if(this.stormTimer<=0){this.stormActive=false}
      else{
        // Spawn petal particles orbiting player
        for(let k=0;k<3;k++){
          const ang=this.stormAngle+k*(PI2/3)+rand(-.3,.3);
          const r=rand(60,140);
          this.particles.push(new Particle(p.x+Math.cos(ang)*r,p.y+Math.sin(ang)*r,{
            petal:true,vx:Math.cos(ang+.5)*rand(1,3),vy:Math.sin(ang+.5)*rand(1,3),
            life:rand(.3,.6),size:rand(4,9),
            color:`hsl(${rand(300,360)},100%,${rand(60,80)}%)`,
            gravity:0,shrink:.98,spin:rand(-4,4)
          }));
        }
        // Damage nearby enemies
        for(let j=this.enemies.length-1;j>=0;j--){
          const e=this.enemies[j];
          if(dist(p.x,p.y,e.x,e.y)<SKILLS[2].radius){
            e.health-=55*dt;
            if(e.health<=0){this._killEnemy(j)}
          }
        }
      }
    }

    // Projectiles
    for(let i=this.projectiles.length-1;i>=0;i--){
      const b=this.projectiles[i];
      b.x+=b.vx*dt;b.y+=b.vy*dt;b.life-=dt;b.phase+=dt*8;
      // Spark trail
      const trailChance=b.isBlast?.75:.55;
      if(Math.random()<trailChance){
        this.particles.push(new Particle(b.x,b.y,{
          vx:rand(-.8,.8),vy:rand(-.8,.8),
          life:b.isBlast?.32:.22,size:rand(b.isBlast?3:2,b.isBlast?6:4),
          color:`hsl(${rand(b.isBlast?285:300,345)},100%,${rand(70,90)}%)`,gravity:0,glow:true
        }));
      }
      if(b.life<=0||b.x<0||b.x>this.worldW||b.y<0||b.y>this.worldH){
        this.projectiles.splice(i,1);continue;
      }
      // Hit enemies
      for(let j=this.enemies.length-1;j>=0;j--){
        const e=this.enemies[j];
        if(dist(b.x,b.y,e.x,e.y)<e.r+9){
          e.health-=b.dmg;
          this.projectiles.splice(i,1);
          const hitCols=b.isBlast
            ?["#ff6eb4","#ff94d2","#ffd6f0","#a855f7"]
            :["#c084fc","#e879f9","#fff","#ff6eb4"];
          for(let k=0;k<(b.isBlast?18:12);k++){
            const a=rand(0,PI2);
            this.particles.push(new Particle(e.x,e.y,{
              vx:Math.cos(a)*rand(2,b.isBlast?7:5),
              vy:Math.sin(a)*rand(2,b.isBlast?7:5),
              life:rand(.3,.8),size:rand(3,b.isBlast?9:6),
              color:hitCols[k%hitCols.length],glow:true,gravity:.02
            }));
          }
          for(let k=0;k<8;k++){
            const a=(k/8)*PI2,r=e.r;
            this.particles.push(new Particle(e.x+Math.cos(a)*r,e.y+Math.sin(a)*r,{
              vx:Math.cos(a)*2,vy:Math.sin(a)*2,
              life:.25,size:rand(2,4),color:"#fff",glow:true,gravity:0
            }));
          }
          if(e.health<=0)this._killEnemy(j);
          break;
        }
      }
    }

    // Tokens (custom logo collectibles)
    for(let i=this.flowers.length-1;i>=0;i--){
      const f=this.flowers[i];
      f.phase+=dt*(1.2+f.speed);
      f.angle+=f.spinRate*dt;
      if(dist(p.x,p.y,f.x,f.y)<36){
        const pts=f.score||10;
        this.score+=pts;this.flowers_collected++;Audio.collect();
        // Burst color — magical purple/rose palette
        const col=['#a855f7','#ff6eb4','#6366f1'];
        for(let k=0;k<20;k++){
          this.particles.push(new Particle(f.x,f.y,{
            vx:rand(-4,4),vy:rand(-5,1),
            life:rand(.5,1.2),size:rand(3,7),
            color:col[k%col.length],glow:true
          }));
        }
        // Score popup particle
        this.particles.push(new Particle(f.x,f.y,{
          emoji:'✨',
          size:rand(3,5),vx:0,vy:-2.2,life:.9,gravity:0,spin:0
        }));
        this.flowers.splice(i,1);this._updateHUD();
      }
    }

    // Enemies
    for(let i=this.enemies.length-1;i>=0;i--){
      const e=this.enemies[i];
      const dx=p.x-e.x,dy=p.y-e.y,d=Math.hypot(dx,dy);
      if(d>0){e.vx=lerp(e.vx,(dx/d)*e.speed,.06);e.vy=lerp(e.vy,(dy/d)*e.speed,.06)}
      e.x+=e.vx*dt;e.y+=e.vy*dt;e.phase+=dt*3;

      if(p.invincible<=0&&dist(p.x,p.y,e.x,e.y)<e.r+18){
        if(!this.shieldActive){
          p.health-=e.dmg;p.invincible=1.2;Audio.hit();
          const ang=Math.atan2(p.y-e.y,p.x-e.x);
          p.vx+=Math.cos(ang)*200;p.vy+=Math.sin(ang)*200;
          for(let k=0;k<8;k++){
            this.particles.push(new Particle(p.x,p.y,{
              vx:rand(-4,4),vy:rand(-4,4),life:rand(.4,.8),size:rand(3,7),color:"#ff4466",glow:true
            }));
          }
          this._updateHUD();
          if(p.health<=0){this._gameOver();return}
        }else{
          // Shield deflects
          p.invincible=.5;
          const ang=Math.atan2(e.y-p.y,e.x-p.x);
          e.vx=-Math.cos(ang)*150;e.vy=-Math.sin(ang)*150;
          for(let k=0;k<6;k++){
            this.particles.push(new Particle(
              p.x+Math.cos(ang)*40,p.y+Math.sin(ang)*40,{
              vx:Math.cos(ang+rand(-.5,.5))*3,vy:Math.sin(ang+rand(-.5,.5))*3,
              life:rand(.3,.6),size:rand(3,6),color:"#c084fc",glow:true
            }));
          }
        }
      }
    }

    // Particles
    for(let i=this.particles.length-1;i>=0;i--){
      this.particles[i].update(dt);
      if(!this.particles[i].alive)this.particles.splice(i,1);
    }

    // Spawn tokens
    this.flowerSpawnTimer-=dt;
    if(this.flowerSpawnTimer<=0&&this.flowers.length<20){
      this._spawnToken();this.flowerSpawnTimer=rand(1.5,3.5);
    }
    this.enemySpawnTimer-=dt;
    if(this.enemySpawnTimer<=0&&this.enemies.length<6+this.wave*2){
      this._spawnEnemy();this.enemySpawnTimer=rand(2,5)/this.diffMult;
    }

    // Wave progression
    this.waveTimer+=dt;
    if(this.waveTimer>30){
      this.wave++;this.waveTimer=0;this.diffMult=1+(this.wave-1)*.3;
      $("hudWave").textContent=this.wave;
    }
  }

  /* ============== SKILL SYSTEM ============== */
  _useSkill(idx){
    if(!this.running)return;
    Audio.init();
    const sk=SKILLS[idx];
    const p=this.player;
    if(sk.cooldown>0||p.power<sk.cost){Audio.noPower();return}
    p.power-=sk.cost;

    if(idx===0){
      // FLOWER BLAST - 5 spread projectiles, higher damage
      Audio.flowerBlast();
      const mx=this.mouse.x+this.cam.x,my=this.mouse.y+this.cam.y;
      const baseAngle=Math.atan2(my-p.y,mx-p.x);
      for(let i=-2;i<=2;i++){
        const ang=baseAngle+i*0.18;
        this.projectiles.push({
          x:p.x+Math.cos(ang)*26,y:p.y+Math.sin(ang)*26,
          vx:Math.cos(ang)*620,vy:Math.sin(ang)*620,
          life:1.8,phase:0,angle:ang,dmg:70,isBlast:true
        });
      }
      for(let k=0;k<22;k++){
        const a=rand(0,PI2),r=rand(10,50);
        this.particles.push(new Particle(p.x+Math.cos(a)*r,p.y+Math.sin(a)*r,{
          vx:Math.cos(a)*rand(3,7),vy:Math.sin(a)*rand(3,7),
          life:rand(.4,1.0),size:rand(4,10),
          color:`hsl(${rand(290,360)},100%,78%)`,glow:true,gravity:-.01
        }));
      }
      this._screenShake();
      this._flashSkillSlot(0);
    }
    else if(idx===1){
      // BLOOM SHIELD
      Audio.bloomShield();
      this.shieldActive=true;this.shieldTimer=sk.shieldDur;
      for(let k=0;k<36;k++){
        const ang=(k/36)*PI2,r=rand(30,56);
        this.particles.push(new Particle(
          p.x+Math.cos(ang)*r,p.y+Math.sin(ang)*r,{
          vx:Math.cos(ang)*rand(2,5),vy:Math.sin(ang)*rand(2,5),
          life:rand(.9,1.8),size:rand(4,9),
          color:k%3===0?"#ff6eb4":"#c084fc",glow:true,gravity:0
        }));
      }
      this.shieldRipple={r:0,maxR:90,alpha:1};
      this._flashSkillSlot(1);
    }
    else if(idx===2){
      // PETAL STORM — ULTIMATE
      Audio.petalStorm();
      this.stormActive=true;this.stormTimer=sk.duration;
      for(let k=0;k<52;k++){
        const ang=rand(0,PI2),r=rand(5,150);
        this.particles.push(new Particle(
          p.x+Math.cos(ang)*r,p.y+Math.sin(ang)*r,{
          petal:true,vx:Math.cos(ang)*rand(3,7),vy:Math.sin(ang)*rand(3,7)-2,
          life:rand(.7,1.8),size:rand(6,14),
          color:`hsl(${rand(270,360)},100%,${rand(62,85)}%)`,
          gravity:-.015,shrink:.96,spin:rand(-6,6)
        }));
      }
      this.stormRipple={r:0,maxR:160,alpha:1};
      this.zoomEffect={scale:1.08,timer:.6};
      this._screenShake(.45);
      this._flashSkillSlot(2);
    }

    sk.cooldown=sk.cooldownMax;
    this._updateHUD();
  }

  _flashSkillSlot(idx){
    const el=$(`skill${idx+1}Slot`);
    if(!el)return;
    el.classList.add("active-glow");
    setTimeout(()=>el.classList.remove("active-glow"),600);
  }

  _screenShake(dur=.3){
    const c=this.canvas;
    c.classList.remove("shake");
    void c.offsetWidth;
    c.classList.add("shake");
    setTimeout(()=>c.classList.remove("shake"),(dur*1000)|0);
  }

  _tryShoot(){
    if(this.shootCooldown>0||!this.running)return;
    Audio.init();Audio.shoot();
    this.shootCooldown=.15;
    const p=this.player;
    const mx=this.mouse.x+this.cam.x,my=this.mouse.y+this.cam.y;
    const angle=Math.atan2(my-p.y,mx-p.x);
    const speed=560;
    this.projectiles.push({
      x:p.x+Math.cos(angle)*22,y:p.y+Math.sin(angle)*22,
      vx:Math.cos(angle)*speed,vy:Math.sin(angle)*speed,
      life:1.5,phase:0,angle,dmg:45
    });
    for(let i=0;i<8;i++){
      this.particles.push(new Particle(
        p.x+Math.cos(angle)*22,p.y+Math.sin(angle)*22,{
        vx:Math.cos(angle+rand(-.6,.6))*rand(2,6),vy:Math.sin(angle+rand(-.6,.6))*rand(2,6),
        life:.28,size:rand(2,6),color:`hsl(${rand(290,360)},100%,80%)`,gravity:0,glow:true
      }));
    }
  }

  _spawnToken(){
    // Custom logo collectible with magical purple/rose glow
    const types=[
      {img:SOL_IMG,  kind:'MAGIC', glowColor:'#a855f7', glowColor2:'#ff6eb4', score:15},
      {img:USDC_IMG, kind:'MAGIC', glowColor:'#ff6eb4', glowColor2:'#a855f7', score:10},
    ];
    const t=types[Math.random()<.5?0:1];
    const pad=100;
    let x,y;
    do{x=rand(pad,this.worldW-pad);y=rand(pad,this.worldH-pad)}
    while(this.player&&dist(x,y,this.player.x,this.player.y)<150);
    this.flowers.push({
      x,y,
      img:t.img, kind:t.kind,
      glowColor:t.glowColor, glowColor2:t.glowColor2,
      score:t.score,
      phase:rand(0,PI2),
      speed:rand(.4,.9),
      scale:rand(.85,1.1),
      spinRate:rand(-.4,.4),
      angle:rand(0,PI2),
    });
  }

  _spawnEnemy(){
    const side=randInt(0,3);let x,y;const pad=40;
    if(side===0){x=rand(pad,this.worldW-pad);y=pad}
    else if(side===1){x=rand(pad,this.worldW-pad);y=this.worldH-pad}
    else if(side===2){x=pad;y=rand(pad,this.worldH-pad)}
    else{x=this.worldW-pad;y=rand(pad,this.worldH-pad)}
    const types=[
      {r:18,speed:80+this.wave*8,dmg:12,color:"#6600cc",hue:270,health:100,emoji:"👾"},
      {r:22,speed:55+this.wave*5,dmg:18,color:"#003399",hue:230,health:150,emoji:"🔮"},
      {r:15,speed:120+this.wave*12,dmg:8,color:"#990066",hue:320,health:70,emoji:"🦇"},
    ];
    const t=types[randInt(0,types.length-1)];
    this.enemies.push({x,y,vx:0,vy:0,phase:rand(0,PI2),...t});
  }

  _killEnemy(idx){
    const e=this.enemies[idx];
    this.score+=25;this.enemies_killed++;Audio.enemyDie();
    for(let k=0;k<20;k++){
      this.particles.push(new Particle(e.x,e.y,{
        vx:rand(-5,5),vy:rand(-5,5),life:rand(.5,1.2),size:rand(3,8),
        color:`hsl(${e.hue},100%,60%)`,glow:true
      }));
    }
    this.particles.push(new Particle(e.x,e.y,{emoji:"💥",size:4,vx:0,vy:-1.5,life:.7,gravity:0}));
    this.enemies.splice(idx,1);this._updateHUD();
  }

  _updateHUD(){
    const p=this.player;
    $("hudScore").textContent=this.score;
    const hp=clamp(p.health,0,p.maxHealth);
    $("hudHealthFill").style.width=(hp/p.maxHealth*100)+"%";
    $("hudHealthVal").textContent=Math.ceil(hp);
    const pw=clamp(p.power,0,p.maxPower);
    $("hudPowerFill").style.width=(pw/p.maxPower*100)+"%";
    $("hudPowerVal").textContent=Math.ceil(pw);
    LB.render(this.username);
  }

  _updateSkillUI(){
    const p=this.player;
    SKILLS.forEach((sk,i)=>{
      const slot=$(`skill${i+1}Slot`);
      const bar=$(`skill${i+1}Bar`);
      const cd=$(`skill${i+1}CD`);
      const onCD=sk.cooldown>0;
      const noPower=p&&p.power<sk.cost;
      slot.classList.toggle("on-cooldown",onCD||noPower);
      if(onCD){
        const pct=1-sk.cooldown/sk.cooldownMax;
        bar.style.width=(pct*100)+"%";
        cd.textContent=sk.cooldown.toFixed(1)+"s";
      }else{
        bar.style.width="100%";
        if(noPower)cd.textContent="⚡";
        else cd.textContent="";
      }
    });
    // Also update power in HUD continuously
    if(p){
      const pw=clamp(p.power,0,p.maxPower);
      $("hudPowerFill").style.width=(pw/p.maxPower*100)+"%";
      $("hudPowerVal").textContent=Math.ceil(pw);
    }
  }

  _gameOver(){
    this.running=false;Audio.gameOver();
    LB.save(this.username,this.score,this.flowers_collected,this.enemies_killed);
    $("goName").textContent=this.username;
    $("goScore").textContent=this.score;
    $("goFlowers").textContent=this.flowers_collected;
    $("goEnemies").textContent=this.enemies_killed;
    setTimeout(()=>Screens.show("gameover"),500);
  }

  /* =========================================================
     DRAW
  ========================================================= */
  _draw(){
    const ctx=this.ctx,sw=this.canvas.width,sh=this.canvas.height;
    const cx=this.cam.x,cy=this.cam.y;
    const t=performance.now()/1000;

    ctx.clearRect(0,0,sw,sh);

    // Zoom effect during ultimate (petal storm)
    let _zoomActive=false;
    if(this.zoomEffect&&this.zoomEffect.timer>0){
      this.zoomEffect.timer-=.016;
      const s=lerp(1,this.zoomEffect.scale,clamp(this.zoomEffect.timer/.6,0,1));
      ctx.save();ctx.translate(sw/2,sh/2);ctx.scale(s,s);ctx.translate(-sw/2,-sh/2);
      _zoomActive=true;
    }else if(this.zoomEffect&&this.zoomEffect.timer<=0){this.zoomEffect=null;}

    // ── Deep space base gradient ──────────────────────────────────
    const bg=ctx.createRadialGradient(sw/2,sh/2,0,sw/2,sh/2,Math.max(sw,sh)*.85);
    bg.addColorStop(0,"#1e0650");bg.addColorStop(.3,"#130a30");
    bg.addColorStop(.65,"#0d0720");bg.addColorStop(1,"#04020e");
    ctx.fillStyle=bg;ctx.fillRect(0,0,sw,sh);

    // ── Nebula cloud patches (parallax drifting) ──────────────────
    const nebulas=[
      {ox:.08,oy:.06,rx:.35,ry:.28,c:"rgba(80,20,160,.18)",t:t*.015},
      {ox:.72,oy:.20,rx:.30,ry:.22,c:"rgba(160,20,100,.14)",t:-t*.012},
      {ox:.20,oy:.75,rx:.40,ry:.25,c:"rgba(40,10,140,.16)",t:t*.01},
      {ox:.60,oy:.65,rx:.28,ry:.30,c:"rgba(120,30,80,.12)", t:-t*.018},
    ];
    for(const nb of nebulas){
      ctx.save();
      // Subtle world-offset so nebulas drift with camera (at 5% parallax)
      const nbx=(nb.ox*sw)-cx*.05+Math.cos(nb.t)*40;
      const nby=(nb.oy*sh)-cy*.05+Math.sin(nb.t)*30;
      const ng=ctx.createRadialGradient(nbx,nby,0,nbx,nby,sw*nb.rx);
      ng.addColorStop(0,nb.c);ng.addColorStop(.5,nb.c.replace(/[\d.]+\)$/,.08+")"));ng.addColorStop(1,"rgba(0,0,0,0)");
      ctx.fillStyle=ng;
      // Elliptical nebula using scale
      ctx.scale(1,nb.ry/nb.rx);
      ctx.beginPath();ctx.arc(nbx,nby*(nb.rx/nb.ry),sw*nb.rx,0,PI2);ctx.fill();
      ctx.restore();
    }

    // Stars
    for(const s of this.starField){
      const sx=((s.x-cx*s.parallax)%sw+sw)%sw;
      const sy=((s.y-cy*s.parallax)%sh+sh)%sh;
      const tw=.4+.6*Math.sin(t*s.twinkleSpeed+s.twinklePhase);
      ctx.globalAlpha=s.alpha*tw;ctx.fillStyle="#fff";
      ctx.beginPath();ctx.arc(sx,sy,s.r,0,PI2);ctx.fill();
    }
    ctx.globalAlpha=1;

    // Grid
    ctx.save();ctx.strokeStyle="rgba(100,50,180,.06)";ctx.lineWidth=1;
    const gs=120,gox=-(cx%gs),goy=-(cy%gs);
    for(let gx=gox;gx<sw;gx+=gs){ctx.beginPath();ctx.moveTo(gx,0);ctx.lineTo(gx,sh);ctx.stroke()}
    for(let gy=goy;gy<sh;gy+=gs){ctx.beginPath();ctx.moveTo(0,gy);ctx.lineTo(sw,gy);ctx.stroke()}
    ctx.restore();

    // World border
    ctx.save();
    ctx.strokeStyle="rgba(168,85,247,.5)";ctx.lineWidth=4;
    ctx.shadowBlur=20;ctx.shadowColor="rgba(168,85,247,.8)";
    ctx.strokeRect(-cx,-cy,this.worldW,this.worldH);
    ctx.restore();

    // Token logos (custom logo)
    for(const f of this.flowers){
      const sx=f.x-cx,sy=f.y-cy;
      if(sx<-70||sx>sw+70||sy<-70||sy>sh+70)continue;
      ctx.save();ctx.translate(sx,sy);

      const bob=Math.sin(f.phase)*4;
      ctx.translate(0,bob);
      ctx.rotate(f.angle);

      const logoSz=44*f.scale;
      const pulse=.88+.12*Math.sin(f.phase*1.8);

      // ── soft magical glow disc ──────────────────────────────────
      const gc1='rgba(168,85,247,0.18)';
      const gc2='rgba(255,110,180,0.08)';
      const gDisc=ctx.createRadialGradient(0,0,0,0,0,logoSz);
      gDisc.addColorStop(0,gc1);
      gDisc.addColorStop(.6,gc2);
      gDisc.addColorStop(1,'rgba(0,0,0,0)');
      ctx.fillStyle=gDisc;ctx.beginPath();ctx.arc(0,0,logoSz,0,PI2);ctx.fill();

      // ── rotating dashed ring ────────────────────────────────────
      const ringAlpha=.28+.15*Math.sin(f.phase*2);
      ctx.strokeStyle=`rgba(168,85,247,${ringAlpha})`;
      ctx.lineWidth=1.5;ctx.setLineDash([4,6]);
      ctx.shadowBlur=5;ctx.shadowColor='rgba(168,85,247,0.5)';
      ctx.beginPath();ctx.arc(0,0,logoSz*.78,f.phase*.6,f.phase*.6+Math.PI*1.6);ctx.stroke();
      ctx.setLineDash([]);ctx.shadowBlur=0;

      // ── logo sprite ─────────────────────────────────────────────
      ctx.scale(pulse,pulse);
      ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
      const half=logoSz/2;
      const logoSrc=CUSTOM_LOGO_CANVAS||CUSTOM_LOGO_IMG;
      if(logoSrc&&(logoSrc instanceof HTMLCanvasElement?true:logoSrc.complete&&logoSrc.naturalWidth>0)){
        ctx.globalAlpha=0.92;
        ctx.shadowBlur=8;ctx.shadowColor='rgba(168,85,247,0.40)';
        ctx.drawImage(logoSrc,-half,-half,logoSz,logoSz);
        ctx.shadowBlur=0;ctx.globalAlpha=1;
      }else{
        // Fallback orb while image loads
        ctx.fillStyle='rgba(168,85,247,0.7)';
        ctx.beginPath();ctx.arc(0,0,half*.8,0,PI2);ctx.fill();
        ctx.fillStyle='white';ctx.font=`bold ${half*.7}px Arial`;
        ctx.textAlign='center';ctx.textBaseline='middle';
        ctx.fillText('✨',0,0);
      }
      ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;

      ctx.restore();
    }

    // Enemies
    for(const e of this.enemies){
      const sx=e.x-cx,sy=e.y-cy;
      if(sx<-80||sx>sw+80||sy<-80||sy>sh+80)continue;
      ctx.save();ctx.translate(sx,sy);
      const pulse=.85+.15*Math.sin(e.phase);
      ctx.scale(pulse,pulse);
      const sg=ctx.createRadialGradient(0,0,0,0,0,e.r*2);
      sg.addColorStop(0,`hsla(${e.hue},100%,30%,.8)`);
      sg.addColorStop(.5,`hsla(${e.hue},80%,20%,.5)`);sg.addColorStop(1,"transparent");
      ctx.fillStyle=sg;ctx.beginPath();ctx.arc(0,0,e.r*2,0,PI2);ctx.fill();
      ctx.rotate(Math.sin(e.phase*.7)*.3);
      ctx.font=`${e.r*1.8}px serif`;ctx.textAlign="center";ctx.textBaseline="middle";
      ctx.shadowBlur=15;ctx.shadowColor=e.color;ctx.fillText(e.emoji,0,0);
      const maxHp=["👾","🔮","🦇"].indexOf(e.emoji)>-1?[100,150,70][["👾","🔮","🦇"].indexOf(e.emoji)]:100;
      const hpPct=clamp(e.health/maxHp,0,1),bw=e.r*2.5;
      ctx.shadowBlur=0;
      ctx.fillStyle="rgba(0,0,0,.5)";ctx.fillRect(-bw/2,-e.r-10,bw,5);
      const hg=ctx.createLinearGradient(-bw/2,0,bw/2,0);
      hg.addColorStop(0,"#ff4466");hg.addColorStop(1,"#ff6eb4");
      ctx.fillStyle=hg;ctx.fillRect(-bw/2,-e.r-10,bw*hpPct,5);
      ctx.restore();
    }

    // Projectiles — elongated bolt with multi-layer bloom
    for(const b of this.projectiles){
      const sx=b.x-cx,sy=b.y-cy;
      ctx.save();ctx.translate(sx,sy);ctx.rotate(b.angle);

      const big=b.isBlast;
      const coreR=big?9:6;
      const bloomR=big?34:22;
      const tailLen=big?42:28;

      // Tail gradient (elongated glow behind bolt)
      const tailGrd=ctx.createLinearGradient(-tailLen,0,coreR,0);
      tailGrd.addColorStop(0,"rgba(168,85,247,0)");
      tailGrd.addColorStop(.5,`rgba(${big?"255,100,200":"200,80,255"},.35)`);
      tailGrd.addColorStop(1,`rgba(${big?"255,180,230":"220,130,255"},.7)`);
      ctx.fillStyle=tailGrd;
      ctx.beginPath();
      ctx.ellipse(-tailLen/2,0,tailLen/2,big?5:3.5,0,0,PI2);
      ctx.fill();

      // Outer bloom
      const outerG=ctx.createRadialGradient(0,0,0,0,0,bloomR);
      outerG.addColorStop(0,`rgba(255,200,255,.0)`);
      outerG.addColorStop(.4,`rgba(${big?"255,110,180":"200,80,255"},.3)`);
      outerG.addColorStop(.7,`rgba(${big?"255,80,160":"168,85,247"},.15)`);
      outerG.addColorStop(1,"rgba(168,85,247,0)");
      ctx.fillStyle=outerG;ctx.beginPath();ctx.arc(0,0,bloomR,0,PI2);ctx.fill();

      // Mid glow
      const midG=ctx.createRadialGradient(0,0,0,0,0,big?14:10);
      midG.addColorStop(0,"rgba(255,230,255,1)");
      midG.addColorStop(.35,`rgba(${big?"255,100,200":"200,80,255"},1)`);
      midG.addColorStop(1,"rgba(168,85,247,0)");
      ctx.fillStyle=midG;ctx.shadowBlur=big?24:16;ctx.shadowColor=big?"#ff6eb4":"#c084fc";
      ctx.beginPath();ctx.arc(0,0,big?14:10,0,PI2);ctx.fill();

      // Bright core
      ctx.fillStyle="#fff";ctx.shadowBlur=big?12:8;ctx.shadowColor="#fff";
      ctx.beginPath();ctx.arc(0,0,coreR,0,PI2);ctx.fill();

      // Flower emoji on tip
      ctx.shadowBlur=0;ctx.rotate(-b.angle);
      ctx.font=`${big?15:12}px serif`;ctx.textAlign="center";ctx.textBaseline="middle";
      ctx.fillText("🌸",0,0);
      ctx.restore();
    }

    // Petal storm — EPIC rendering
    if(this.stormActive){
      const sx=this.player.x-cx,sy=this.player.y-cy;
      ctx.save();ctx.translate(sx,sy);
      const pct=this.stormTimer/SKILLS[2].duration;
      const R=SKILLS[2].radius;
      const stG=ctx.createRadialGradient(0,0,0,0,0,R);
      stG.addColorStop(0,`rgba(168,85,247,${.12*pct})`);
      stG.addColorStop(.6,`rgba(255,110,180,${.07*pct})`);
      stG.addColorStop(1,"rgba(0,0,0,0)");
      ctx.fillStyle=stG;ctx.beginPath();ctx.arc(0,0,R,0,PI2);ctx.fill();
      for(let ri=0;ri<3;ri++){
        const cols=["168,85,247","255,110,180","99,102,241"];
        ctx.strokeStyle=`rgba(${cols[ri]},${(pct*.55)-ri*.1})`;
        ctx.lineWidth=2-ri*.4;ctx.setLineDash(ri===1?[8,4]:[4,8]);
        ctx.shadowBlur=12+ri*4;ctx.shadowColor=ri===0?"#a855f7":"#ff6eb4";
        ctx.beginPath();ctx.arc(0,0,R-ri*6,t*(1.5+ri*.5),t*(1.5+ri*.5)+Math.PI*1.7);ctx.stroke();
      }
      ctx.setLineDash([]);ctx.shadowBlur=0;
      for(let k=0;k<8;k++){
        const a=(k/8)*PI2+t*3;
        ctx.save();ctx.translate(Math.cos(a)*R,Math.sin(a)*R);ctx.rotate(a+t*4);
        ctx.font=`${12+4*pct}px serif`;ctx.textAlign="center";ctx.textBaseline="middle";
        ctx.fillText("\uD83C\uDF38",0,0);
        ctx.restore();
      }
      ctx.restore();
    }
    // Storm ripple
    if(this.stormRipple){
      const rp=this.stormRipple;rp.r+=6;rp.alpha-=.04;
      if(rp.alpha<=0){this.stormRipple=null;}else{
        const sx2=this.player.x-cx,sy2=this.player.y-cy;
        ctx.save();ctx.translate(sx2,sy2);
        ctx.strokeStyle=`rgba(168,85,247,${rp.alpha})`;
        ctx.lineWidth=3;ctx.shadowBlur=15;ctx.shadowColor="#a855f7";
        ctx.beginPath();ctx.arc(0,0,rp.r,0,PI2);ctx.stroke();
        ctx.shadowBlur=0;ctx.restore();
      }
    }
    // Shield ripple
    if(this.shieldRipple){
      const rp=this.shieldRipple;rp.r+=5;rp.alpha-=.05;
      if(rp.alpha<=0){this.shieldRipple=null;}else{
        const sx2=this.player.x-cx,sy2=this.player.y-cy;
        ctx.save();ctx.translate(sx2,sy2);
        ctx.strokeStyle=`rgba(192,132,252,${rp.alpha})`;
        ctx.lineWidth=2.5;ctx.shadowBlur=12;ctx.shadowColor="#c084fc";
        ctx.beginPath();ctx.arc(0,0,rp.r,0,PI2);ctx.stroke();
        ctx.shadowBlur=0;ctx.restore();
      }
    }

    // Shield ring
    if(this.shieldActive){
      const sx=this.player.x-cx,sy=this.player.y-cy;
      const pct=this.shieldTimer/SKILLS[1].shieldDur;
      ctx.save();ctx.translate(sx,sy);
      const shg=ctx.createRadialGradient(0,0,36,0,0,48);
      shg.addColorStop(0,`rgba(192,132,252,${.15*pct})`);
      shg.addColorStop(.6,`rgba(168,85,247,${.3*pct})`);
      shg.addColorStop(1,`rgba(168,85,247,0)`);
      ctx.fillStyle=shg;ctx.beginPath();ctx.arc(0,0,50,0,PI2);ctx.fill();
      // Hexagonal shield outline rotating
      ctx.strokeStyle=`rgba(192,132,252,${.7*pct})`;
      ctx.lineWidth=2.5;ctx.shadowBlur=15;ctx.shadowColor="#c084fc";
      ctx.beginPath();
      for(let k=0;k<6;k++){
        const a=(k/6)*PI2+t;
        const r=44+4*Math.sin(t*4+k);
        k===0?ctx.moveTo(Math.cos(a)*r,Math.sin(a)*r):ctx.lineTo(Math.cos(a)*r,Math.sin(a)*r);
      }
      ctx.closePath();ctx.stroke();
      ctx.restore();
    }

    // Particles
    for(const p of this.particles){
      const sx=p.x-cx,sy=p.y-cy;
      if(sx<-30||sx>sw+30||sy<-30||sy>sh+30)continue;
      const ox=p.x,oy=p.y;p.x=sx;p.y=sy;p.draw(ctx);p.x=ox;p.y=oy;
    }

    // WIZARD (custom sprite)
    this._drawWizard(ctx);

    // Vignette
    const vig=ctx.createRadialGradient(sw/2,sh/2,sh*.3,sw/2,sh/2,sh*.8);
    vig.addColorStop(0,"rgba(0,0,0,0)");vig.addColorStop(1,"rgba(0,0,0,.5)");
    ctx.fillStyle=vig;ctx.fillRect(0,0,sw,sh);

    // Close zoom transform if active
    if(_zoomActive)ctx.restore();

    // Wave announcement
    if(this.waveTimer<2.5&&this.wave>1){
      const alpha=clamp(1-(this.waveTimer-1.5)/1,0,1);
      ctx.save();ctx.globalAlpha=alpha;
      ctx.font="bold 32px \'Cinzel Decorative\', serif";
      ctx.textAlign="center";ctx.textBaseline="middle";
      ctx.fillStyle="#fff";ctx.shadowBlur=20;ctx.shadowColor="#a855f7";
      ctx.fillText(`✦ Wave ${this.wave} ✦`,sw/2,sh/2-60);
      ctx.restore();
    }
    // Close zoom transform
    if(this.zoomEffect&&this.zoomEffect.timer>0)ctx.restore();
    else if(this.zoomEffect&&this.zoomEffect.timer<=0)this.zoomEffect=null;
  }

  _drawWizard(ctx){
    const p=this.player;
    const t=performance.now()/1000;
    const sx=p.x-this.cam.x,sy=p.y-this.cam.y;
    ctx.save();ctx.translate(sx,sy);

    // Invincibility flash
    const invFlash=p.invincible>0&&Math.sin(p.invincible*28)>0;
    if(invFlash)ctx.globalAlpha=.35;

    // ── SKILL AURA — fiery energy when skill active ──────────────
    const skillActive=this.stormActive||this.shieldActive;
    if(skillActive){
      for(let k=0;k<3;k++){
        const aA=(k/3)*PI2+t*2.5;
        const aR=55+10*Math.sin(t*4+k*2);
        const ag=ctx.createRadialGradient(Math.cos(aA)*20,Math.sin(aA)*20,0,0,0,aR);
        ag.addColorStop(0,this.stormActive?"rgba(255,110,180,.22)":"rgba(192,132,252,.22)");
        ag.addColorStop(.5,this.stormActive?"rgba(168,85,247,.10)":"rgba(99,102,241,.10)");
        ag.addColorStop(1,"rgba(0,0,0,0)");
        ctx.fillStyle=ag;ctx.beginPath();ctx.arc(0,0,aR,0,PI2);ctx.fill();
      }
    }
    // ── LAYER 1: Wide outer bloom (soft, large) ──────────────────
    const outerR=65+8*Math.sin(p.glowPhase*.7);
    const outerG=ctx.createRadialGradient(0,0,10,0,0,outerR);
    outerG.addColorStop(0,"rgba(255,110,180,.09)");
    outerG.addColorStop(.4,"rgba(168,85,247,.06)");
    outerG.addColorStop(.75,"rgba(99,102,241,.03)");
    outerG.addColorStop(1,"rgba(99,102,241,0)");
    ctx.fillStyle=outerG;ctx.beginPath();ctx.arc(0,0,outerR,0,PI2);ctx.fill();

    // ── LAYER 2: Mid aura (pulsing rose) ─────────────────────────
    const midR=44+5*Math.sin(p.glowPhase*1.4);
    const midG=ctx.createRadialGradient(0,0,4,0,0,midR);
    midG.addColorStop(0,"rgba(255,160,200,.20)");
    midG.addColorStop(.5,"rgba(255,110,180,.11)");
    midG.addColorStop(1,"rgba(255,110,180,0)");
    ctx.fillStyle=midG;ctx.beginPath();ctx.arc(0,0,midR,0,PI2);ctx.fill();

    // ── LAYER 3: Inner tight core glow ───────────────────────────
    const coreR=26+3*Math.sin(p.glowPhase*2.5);
    const coreG=ctx.createRadialGradient(0,0,0,0,0,coreR);
    coreG.addColorStop(0,"rgba(255,220,240,.28)");
    coreG.addColorStop(.6,"rgba(255,110,180,.14)");
    coreG.addColorStop(1,"rgba(168,85,247,0)");
    ctx.fillStyle=coreG;ctx.beginPath();ctx.arc(0,0,coreR,0,PI2);ctx.fill();

    // ── Orbit rings (3 rings, varying speed) ─────────────────────
    const rings=[
      {r:40,speed:1,   dash:[4,7],  color:"255,110,180",  alpha:.30},
      {r:52,speed:-.65,dash:[3,9],  color:"168,85,247",   alpha:.22},
      {r:62,speed:.42, dash:[2,12], color:"99,102,241",   alpha:.15},
    ];
    for(const rg of rings){
      const rA=p.spinPhase*rg.speed;
      ctx.strokeStyle=`rgba(${rg.color},${rg.alpha})`;
      ctx.lineWidth=1.5;ctx.setLineDash(rg.dash);
      ctx.shadowBlur=5;ctx.shadowColor=`rgba(${rg.color},.5)`;
      ctx.beginPath();ctx.arc(0,0,rg.r,rA,rA+Math.PI*1.35);ctx.stroke();
    }
    ctx.setLineDash([]);ctx.shadowBlur=0;

    // ── Sparkle crown (6 orbiting dots) ──────────────────────────
    for(let k=0;k<6;k++){
      const a=p.spinPhase*1.2+(k/6)*PI2;
      const r=44+4*Math.sin(p.glowPhase*2+k*1.1);
      const dotX=Math.cos(a)*r,dotY=Math.sin(a)*r;
      const dotAlpha=.28+.22*Math.sin(p.glowPhase*3+k*0.9);
      const hue=290+k*12;
      ctx.fillStyle=`hsla(${hue},100%,75%,${dotAlpha})`;
      ctx.shadowBlur=5;ctx.shadowColor=`hsl(${hue},100%,65%)`;
      ctx.beginPath();ctx.arc(dotX,dotY,2+.9*Math.sin(p.glowPhase*2+k),0,PI2);ctx.fill();
    }
    ctx.shadowBlur=0;

    // ── Ground shadow ─────────────────────────────────────────────
    ctx.globalAlpha=invFlash?.12:.22;
    const shadowGrd=ctx.createRadialGradient(0,20,0,0,20,22);
    shadowGrd.addColorStop(0,"rgba(100,0,180,.5)");
    shadowGrd.addColorStop(1,"rgba(0,0,0,0)");
    ctx.fillStyle=shadowGrd;
    ctx.beginPath();ctx.ellipse(0,22,20,8,0,0,PI2);ctx.fill();
    ctx.globalAlpha=invFlash?.35:1;

    // ── Witch sprite (processed transparent canvas) ───────────────
    const spriteW=110,spriteH=110;
    ctx.save();
    ctx.imageSmoothingEnabled=true;
    ctx.imageSmoothingQuality="high";
    if(!p.facingRight)ctx.scale(-1,1);
    // Single-pass draw — no stacking shadow
    ctx.shadowBlur=10;ctx.shadowColor="rgba(255,110,180,.35)";
    const src=WITCH_CANVAS||WITCH_IMG;
    if(src&&(src instanceof HTMLCanvasElement?true:src.complete&&src.naturalWidth>0)){
      ctx.drawImage(src,-spriteW/2,-spriteH/2,spriteW,spriteH);
    }else{
      ctx.font="64px serif";ctx.textAlign="center";ctx.textBaseline="middle";
      ctx.fillText("🧙‍♀️",0,0);
    }
    ctx.shadowBlur=0;
    ctx.restore();

    // ── Bloomstick (wand tip pointing at mouse) ───────────────────
    const staffAngle=Math.atan2(this.mouse.y+this.cam.y-p.y,this.mouse.x+this.cam.x-p.x);
    ctx.save();ctx.rotate(staffAngle);

    // Staff shaft
    const staffGrd=ctx.createLinearGradient(8,0,38,0);
    staffGrd.addColorStop(0,"#8b5e3c");staffGrd.addColorStop(1,"#c97a40");
    ctx.strokeStyle=staffGrd;ctx.lineWidth=3.5;
    ctx.shadowBlur=8;ctx.shadowColor="rgba(255,160,80,.6)";
    ctx.lineCap="round";
    ctx.beginPath();ctx.moveTo(10,0);ctx.lineTo(36,0);ctx.stroke();

    // Bloom tip orb
    const tipPulse=1+.15*Math.sin(t*4);
    const tipG=ctx.createRadialGradient(40,0,0,40,0,14*tipPulse);
    tipG.addColorStop(0,"rgba(255,240,255,1)");
    tipG.addColorStop(.3,"rgba(255,130,210,.9)");
    tipG.addColorStop(.7,"rgba(168,85,247,.5)");
    tipG.addColorStop(1,"rgba(168,85,247,0)");
    ctx.fillStyle=tipG;ctx.shadowBlur=10;ctx.shadowColor="#ff6eb4";
    ctx.beginPath();ctx.arc(40,0,14*tipPulse,0,PI2);ctx.fill();
    // White core
    ctx.fillStyle="rgba(255,255,255,.95)";ctx.shadowBlur=8;
    ctx.beginPath();ctx.arc(40,0,4,0,PI2);ctx.fill();
    // Flower emoji on tip
    ctx.shadowBlur=0;ctx.rotate(-staffAngle);
    ctx.font="14px serif";ctx.textAlign="center";ctx.textBaseline="middle";
    const tcos=Math.cos(staffAngle)*40,tsin=Math.sin(staffAngle)*40;
    ctx.fillText("🌸",tcos,tsin);
    ctx.restore();

    ctx.restore();
  }
}

/* ============================================================
   APP BOOTSTRAP
============================================================ */
let game=null;
function initGame(username){
  if(!game)game=new Game($("gameCanvas"));
  Screens.show("game");
  game.start(username);
}

const loginBtn=$("enterBtn");
const usernameInput=$("usernameInput");
const loginError=$("loginError");

function attemptLogin(){
  Audio.init();
  const name=usernameInput.value.trim();
  if(!name){
    loginError.style.display="block";
    loginError.style.animation="none";
    requestAnimationFrame(()=>loginError.style.animation="shake .3s ease");
    return;
  }
  loginError.style.display="none";
  User.set(name);initGame(name);
}

loginBtn.addEventListener("click",attemptLogin);
usernameInput.addEventListener("keydown",e=>{
  if(e.key==="Enter")attemptLogin();
  if(usernameInput.value.trim())loginError.style.display="none";
});

$("restartBtn").addEventListener("click",()=>{Audio.init();initGame(User.get())});
$("logoutBtn").addEventListener("click",()=>{User.clear();usernameInput.value="";Screens.show("login")});

const saved=User.get();
if(saved)usernameInput.value=saved;
Screens.show("login");
