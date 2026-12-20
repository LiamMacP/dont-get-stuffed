'use strict';
// engine.js
/* Each run has its own random stream. Only nearby objects are kept. */
const Chase=(()=>{
  const HZ=120, STEP=1/HZ, RECOVERY_TICKS=HZ, X=378, FLOOR=608, HP=3, GRAVITY=2180, LIFT=910;
  // Presentation is the only mode difference. A seed and the same inputs
  // produce identical timings, pickups and collisions in either mode.
  const start=480,gain=1500,ramp=50,DECK=158;
  // One continuous collision window per batch. Scale the individual treats
  // down so even three fit under a single jump, including the outer edges.
  function batches(radius,height,spacing){
    return [1,.88,.74].map((scale,i)=>{
      const gap=spacing*scale;
      return {count:i+1,scale,gap,half:radius*scale+i*gap/2,top:height*scale}
    })
  }
  // Each row is one slide. Its posts, biscuit trail and contact window
  // are derived from the same width. Even the longest fits a single tap.
  function spans(posts,margin){
    return posts.map((post,i)=>({count:i+1,post,half:post-margin}))
  }
  const routes=[
    {name:'Pudding Pines',action:'jump',type:'pudding',batches:batches(43,92,103)},
    {name:'Bell Lane',action:'slide',type:'bells',shape:{half:132}},
    {name:'Toy Town',action:'jump',type:'train',shape:{half:81,top:108}},
    {name:'Candy Canyon',action:'slide',type:'arch',spans:spans([104,153,200],21)},
    {name:'Gingerbread Row',action:'jump',type:'gingerbread',batches:batches(51,136,128)},
    {name:'Bauble Bay',action:'slide',type:'baubles',spans:spans([86,136,187,217],26)},
    {name:'Sleigh Hill',action:'jump',type:'sleigh',shape:{half:96,top:117}},
    {name:'North Pole',action:'slide',type:'post',shape:{half:107}}
  ];
  // The art and collision checks share each box's footprint and height.
  const gifts=[
    [[.74,.74]], [[1,1]], [[1.29,1.27]],
    [[1.11,.95],[.87,.75]], [[1.18,.82],[.93,.68],[.70,.55]]
  ].map(boxes=>{
    let bottom=0;
    return boxes.map(([sx,sy])=>{
      const layer={sx,sy,bottom,half:47*sx+4,top:bottom+77*sy};
      bottom=layer.top;
      return layer;
    })
  });
  const lines=[1,2,3].map(pairs=>{
    const post=101+57*(pairs-1);
    return {pairs,post,half:post-22};
  });
  // Only break out of the sorted track once every possible obstacle is clear.
  const shapes=routes.flatMap(area=>area.spans||area.batches||[area.shape]);
  const widest=Math.max(...[...shapes,...lines,...gifts.flat()].map(shape=>shape.half));
  function speed(t){
    return start-gain*Math.expm1(-t/ramp);
  }
  const stride=v=>Math.sqrt(v*480)*.035;
  // Integral of the pace curve. Contact times hold even as the scene accelerates.
  function distance(t){
    return start*t+gain*(t+ramp*Math.expm1(-t/ramp));
  }
  function rng(seed) {
    return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296};
  }
  // Codes are portable across the local file and the static site. Generated
  // codes encode all 32 bits. Players can also agree on a word of their own.
  function course(value,kids=true){
    if(typeof value!=='number'&&typeof value!=='string')return null;
    const code=typeof value==='number'?(value>>>0).toString(16).padStart(8,'0').toUpperCase():
      String(value).trim().toUpperCase().replace(/[ -]/g,'');
    if(!/^[A-Z0-9]{1,8}$/.test(code))return null;
    const hex=/^[A-F0-9]{8}$/.test(code);
    let seed=hex?parseInt(code,16):2166136261;
    if(!hex)for(let i=0;i<code.length;i++)seed=Math.imul(seed^code.charCodeAt(i),16777619)>>>0;
    return Object.freeze({seed,code:hex?code.slice(0,4)+'-'+code.slice(4):code,kids});
  }
  function add(r,t,type,y,shape=null,style=0,action=null){
    const o={t,type,y,shape,style,action,x:distance(t)};
    r.track.push(o);
    return o
  }
  function pick(r,bag,shapes,openingChoices){
    if(!bag.length)bag.push(...shapes);
    const n=r.index<=2?Math.min(bag.length,openingChoices):bag.length;
    return bag.splice(Math.floor(r.random()*n),1)[0]
  }
  // Deal all lengths before repeating. A separate stream leaves the
  // original course, fork choices and obstacle timings intact.
  function hanging(r,area){
    const deck=r.hanging[area.type]??={bag:[]};
    if(!deck.bag.length)deck.bag.push(...area.spans);
    const bag=deck.bag,last=bag.length>1?bag.indexOf(deck.last):-1;
    const index=Math.floor(r.decorations()*(bag.length-(last>=0?1:0)));
    deck.last=bag.splice(last>=0&&index>=last?index+1:index,1)[0];
    return deck.last
  }
  function obstacle(r,t,type,action){
    const special=routes[r.route];
    if(action==='jump'){
      let boxes=type==='gift'?(r.practice?gifts[1]:pick(r,r.gifts,gifts,3)):special.shape;
      const style=Math.floor(r.random()*3);
      // Reuse the existing seeded style roll to preserve all later draws.
      if(type!=='gift'&&special.batches){
        const size=style===1?0:style===2&&t>=12?2:1;
        boxes=special.batches[size]
      }
      const high=r.random()<.45;
      add(r,t-.19,'cookie',193);
      add(r,t,type,0,boxes,style,action);
      const prize=add(r,t,'cookie',high?288+18*Math.min(t/90,1):257);
      if(type==='gift'&&boxes.length===3)prize.iced=true;
      add(r,t+.19,'cookie',193)
    }else{
      const line=type==='line'?(r.practice?lines[0]:pick(r,r.lines,lines,1)):
        special.spans?hanging(r,special):special.shape;
      const spread=Math.max(.16,(line.half-10)/speed(t));
      add(r,t-spread,'cookie',33);
      add(r,t,type,0,line,0,action);
      add(r,t,'cookie',33);
      add(r,t+spread,'cookie',33)
    }
  }
  function lowBiscuits(r,t){
    add(r,t-.094,'cookie',72);add(r,t+.094,'cookie',72)
  }
  // Deal every district in each lane before refilling. Both lanes are
  // always dealt, so a different choice never changes later fork offers.
  function district(r,lane){
    const bag=r.districts[lane];
    if(!bag.length){
      for(let i=0;i<routes.length;i++)if(routes[i].action===lane)bag.push(i);
      const last=r.previous[lane];
      if(bag.includes(last))bag.push(...bag.splice(bag.indexOf(last),1))
    }
    const n=bag.length-Number(bag.length>1&&bag[bag.length-1]===r.previous[lane]);
    const place=bag.splice(Math.floor(r.mapRandom()*n),1)[0];
    r.previous[lane]=place;
    return place
  }
  function split(r){
    const time=r.nextFork;
    const swap=r.pickIndex++%2===1;
    r.fork={time,high:district(r,'jump'),low:district(r,'slide'),
      startX:distance(time+.12),endX:distance(time+2.42),pickupX:distance(time+1.27),
      topPower:swap?'magnet':'shield',bottomPower:swap?'shield':'magnet'};
    for(const dt of [-.18,0,.24,.48,.72,.96,1.59,1.83,2.07,2.31]){
      const pair=add(r,time+dt,'cookie',dt===0?257:DECK+64);
      pair.low=48;
      pair.iced=dt===.72||dt===2.07
    }
    r.nextFork+=20
  }
  function fill(r){
    if(r.fork)return;
    while(r.nextTime<r.time+4.5){
      const i=r.index++,t=r.nextTime,rand=r.random,area=routes[r.route];
      const opposite=r.last==='jump'?'slide':'jump';
      // Route-specific stretches favour the local hazard. Mix short
      // flurries, repeat moves and breathers without a fixed six-beat cycle.
      const featured=i===2||r.newArea;
      let action=featured?area.action:rand()<(area.action==='jump'?.58:.42)?'jump':'slide';
      if(i===1||r.same>=3||r.switchNext)action=opposite;
      r.same=r.last===action?r.same+1:1;r.last=action;
      const local=action===area.action&&(featured||(i>2&&!r.wasLocal&&rand()<.72));
      r.newArea=false;r.wasLocal=local;
      obstacle(r,t,local?area.type:action==='jump'?'gift':'line',action);
      // The beat stream is independent of the scenery, route and pickups.
      // Short combinations must change action so a second jump is never
      // required before the first one has landed (0.835 s of airtime).
      const ease=Math.exp(-t/38),beat=r.rhythm(),jitter=r.rhythm();
      let gap=Math.max(.81+.46*ease,940/speed(t))+jitter*(.15+.18*ease);
      if(i<2)gap=(i===0?2.08:1.86)+jitter*.29;
      else if(r.rush>0||t>16&&beat<.17){
        if(!r.rush)r.rush=t<42?2:t<85?3:4;
        gap=.68+.47*ease+.10*jitter;r.rush--
      }else if(beat>.94)gap=1.54+ease*.44+jitter*.36;
      r.switchNext=gap<.88;
      if(t+gap>=r.nextFork-1.26){
        if(r.nextFork-t>2.5)lowBiscuits(r,(t+r.nextFork)/2);
        split(r);return
      }
      if(t+gap>=r.nextMinute-.44){
        if(r.nextMinute-t>1.6)lowBiscuits(r,(t+r.nextMinute)/2);
        lowBiscuits(r,r.nextMinute+r.flightTime);
        r.switchNext=false;r.rush=0;r.nextTime=r.nextMinute+2.13;
        r.nextMinute+=60;
        continue
      }
      if(i>=2&&gap>1.8&&rand()<.57){
        add(r,t+gap*.5-.145,'cookie',223);
        add(r,t+gap*.5,'cookie',268);
        add(r,t+gap*.5+.145,'cookie',223)
      }else if(i>=2&&gap>1.42)lowBiscuits(r,t+gap*.5);
      r.nextTime=t+gap
    }
  }
  function newRun(recipe,player,practice=false) {
    const r={player,kids:recipe.kids,seed:recipe.seed,code:recipe.code,practice,track:[],random:rng(recipe.seed),last:null,same:0,wasLocal:false,
      rhythm:rng(recipe.seed^0x5bf03635),mapRandom:rng(recipe.seed^0x782576ac),rush:0,switchNext:false,
      decorations:rng(recipe.seed^0x93ed7b21),hanging:{},
      districts:{jump:[],slide:[]},previous:{jump:recipe.seed%routes.length,slide:recipe.seed%routes.length},
      route:recipe.seed%routes.length,newArea:false,nextFork:12,fork:null,entered:0,
      bridge:null,floor:0,under:false,pickIndex:recipe.seed&1,
      shield:false,magnetEndTick:0,powerAt:-10,power:'',
      gifts:[],lines:[],ticks:0,nextMinute:60,carrot:null,flightTime:.9,
      healedAt:-10,heartsWon:0,recoveryEndTick:0,
      feats:{specials:0,gifts:0,lines:0,stacks:0,towers:0,longLines:0,shapes:0,clean:0,bestClean:0,
        upper:0,lower:0,icy:0,blocks:0,magnetic:0,districts:0,switches:0,bestSwitches:0,
        lastHeart:0,bestLast:0,firstHit:null,midair:0,low:0,chain:0,bestChain:0},
      index:0,nextTime:2.8,time:0,dist:0,y:0,vy:0,hp:HP,pace:1,cookies:0,
      slide:0,held:false,buffer:0,flash:0,ended:false,stepPhase:0,stepRate:stride(start),safe:0,score:0,metres:0};
    if(practice){
      obstacle(r,.43,'gift','jump');obstacle(r,2.23,'line','slide');
    }else{
      r.nextTime+=r.rhythm()*.52-.26;
      for(const t of [1.01,1.21,1.41])add(r,t,'cookie',70);
      fill(r);
    }
    return r;
  }
  const isSliding=r=>(r.under||r.slide>0)&&r.y<=r.floor;
  function press(r,type) {
    if(!r||r.ended)return;
    if(type==='jump'){
      r.held=false;
      if(!r.under)r.buffer=.145;
    }else{
      r.buffer=0;r.slide=.84;r.held=true;
      if(r.y>r.floor)r.vy=Math.min(r.vy,-1330);
    }
  }
  function release(r,type){
    if(r&&type==='slide')r.held=false
  }
  function checkCarrot(r,emit){
    // A fixed flight time leaves a readable cue even at top speed.
    if(r.ticks%(60*HZ)===0&&r.hp<HP){
      r.carrot={born:r.time,x:X+930,y:277};
      emit('carrot',r.carrot);
    }
    if(!r.carrot)return;
    const o=r.carrot,age=r.time-o.born;
    o.x=X+930*(1-age/r.flightTime);
    // The beak is well ahead of the feet. Count the face on approach and
    // the wing on the way past, even on a rising or falling jump.
    const dx=o.x-X,aboveFeet=o.y-r.y;
    const head=dx>=-15&&dx<=115&&aboveFeet<=182;
    const wing=dx>=-76&&dx<=55&&aboveFeet<=146;
    if(r.y>0&&(head||wing)&&r.hp<HP){
      r.hp++;
      r.feats.lastHeart=0;
      r.healedAt=r.time;
      r.heartsWon++;
      r.carrot=null;
      emit('heal',o);
    }else if(dx< -215)r.carrot=null;
  }
  function crossBridge(r,emit){
    if(r.fork&&r.time>=r.fork.time){
      const b=r.bridge=r.fork;
      // Honour even a just-pressed jump at the leading edge.
      b.up=r.y>65||r.vy>0;
      b.lip=Math.min(r.y,65);
      r.route=b.up?b.high:b.low;
      const f=r.feats;
      if(b.up)f.upper++;else f.lower++;
      f.switches=r.lastLane!==undefined&&b.up!==r.lastLane?f.switches+1:0;
      f.bestSwitches=Math.max(f.bestSwitches,f.switches);r.lastLane=b.up;
      r.entered=r.time;r.newArea=true;r.fork=null;
      // Leave a clear landing and a full action window on the far side.
      r.rush=0;r.switchNext=false;
      r.nextTime=r.time+3.48+r.rhythm()*.22;
      if(!b.up){r.vy=Math.min(0,r.vy);r.buffer=0}
      emit('route',r.route)
    }
    const b=r.bridge;
    if(!b)return;
    const age=r.time-b.time;
    r.under=!b.up&&age<2.53;
    if(b.up&&r.dist<b.endX){
      // A late jumper can catch the lip and ride up the snow bank.
      r.floor=Math.min(DECK,b.lip+(DECK-b.lip)*age/.2);
      if(r.y<r.floor){r.y=r.floor;r.vy=0}
    }else r.floor=0;
    if(!b.taken&&r.dist>=b.pickupX-48){
      b.taken=true;
      r.power=b.up?b.topPower:b.bottomPower;
      r.powerAt=r.time;
      if(r.power==='magnet')r.magnetEndTick=r.ticks+8*HZ;
      else r.shield=true;
      emit('power',r.power)
    }
    if(age>3.75)r.bridge=null
  }
  function tick(r,emit) {
    if(r.ended)return;
    r.time=++r.ticks/HZ;r.dist=distance(r.time);
    const v=speed(r.time);
    r.pace=v/start;
    r.stepRate=stride(v);r.stepPhase+=r.stepRate*STEP;
    while(r.track.length&&r.track[0].x<r.dist-640)r.track.shift();
    if(!r.practice)fill(r);
    r.flash=Math.max(0,r.flash-STEP);
    if(r.buffer>0&&r.y===r.floor&&!r.under){
      r.vy=r.floor?375:LIFT;r.buffer=0;r.slide=0;r.held=false;emit('jump');
    }
    r.buffer=Math.max(0,r.buffer-STEP);
    if(r.vy!==0||r.y>r.floor){
      r.y+=r.vy*STEP-GRAVITY*STEP*STEP/2;r.vy-=GRAVITY*STEP;
      if(r.y<=r.floor){r.y=r.floor;r.vy=0;emit('land')}
    }
    r.slide=Math.max(r.held?.06:0,r.slide-STEP);
    if(r.fork||r.bridge)crossBridge(r,emit);
    const low=isSliding(r),f=r.feats;
    for(const o of r.track){
      const dx=o.x-r.dist;
      if(dx>widest)break;
      if(o.done)continue;
      if(o.type==='cookie'){
        const height=r.y+(low?35:72);
        const reach=low?44:54;
        const bottom=o.low&&(r.bridge?!r.bridge.up:height<(o.y+o.low)/2);
        const y=bottom?o.low:o.y;
        if(Math.abs(dx)<46&&(r.magnetEndTick>r.ticks||Math.abs(y-height)<reach)){
          o.pickedY=r.magnetEndTick>r.ticks?height:y;
          o.value=o.iced&&!bottom?3:1;
          if(o.value===3)f.icy++;
          if(r.magnetEndTick>r.ticks)f.magnetic++;
          o.done=true;r.cookies+=o.value;
          if(r.y>r.floor)f.midair++;
          if(low)f.low++;
          f.bestChain=Math.max(f.bestChain,++f.chain);
          emit('cookie',o);
        }else if(dx< -48){o.done=true;f.chain=0}
        continue;
      }
      const gift=o.type==='gift';
      const half=gift?o.shape[0].half:o.shape.half;
      if(dx< -half){
        o.done=true;r.safe++;
        if(gift){
          f.gifts++;f.shapes|=1<<gifts.indexOf(o.shape);
          if(o.shape.length>1)f.stacks++;
          if(o.shape.length===3)f.towers++
        }else if(o.type==='line'){
          f.lines++;f.shapes|=1<<(4+o.shape.pairs);
          if(o.shape.pairs===3)f.longLines++
        }else{f.specials++;f.districts|=1<<r.route}
        f.bestClean=Math.max(f.bestClean,++f.clean);
        if(r.hp===1)f.bestLast=Math.max(f.bestLast,++f.lastHeart);
        emit('clear',o);continue;
      }
      if(dx>half)continue;
      const hit=gift?o.shape.some(b=>Math.abs(dx)<=b.half&&r.y<b.top-16):
        o.action==='slide'?!low:r.y<o.shape.top-13;
      if(hit){
        o.done=true;o.hit=true;o.hitAt=r.time;
        if(!r.practice){
          f.clean=0;f.lastHeart=0;
          // A touch during recovery still breaks a streak, but costs no heart or shield.
          if(r.ticks<r.recoveryEndTick)continue;
          if(r.shield){r.shield=false;f.blocks++;emit('block',o);continue}
          f.firstHit??=r.time;
          r.hp--;
          if(r.hp)r.recoveryEndTick=r.ticks+RECOVERY_TICKS;
          r.flash=.51;emit('hit',o);
          if(!r.hp)break;
        }
      }
    }
    if(!r.practice&&r.hp)checkCarrot(r,emit);
    r.metres=Math.floor(r.dist/67);
    r.score=r.metres+r.cookies*10;
    if(!r.hp){r.ended=true;emit('caught')}
  }
  function result(r){
    const {player,time,cookies,score,metres,safe,heartsWon,seed,code}=r;
    return {player,time,cookies,score,metres,safe,heartsWon,seed,code};
  }
  return {course,newRun,isSliding,tick,press,release,result,distance,speed,stride,rng,STEP,RECOVERY_TICKS,X,FLOOR,DECK,HP,gifts,lines,routes};
})();

// The LAN host replays inputs with this exact simulation.
if(typeof module!=='undefined')module.exports=Chase;
;
// wardrobe.js
const Wardrobe=(()=>{
  const hats=['Santa','Antlers','Top hat','Pudding','Crown','Bobble','Chef','Elf','Spruce','Fried egg','Wizard','Shark','UFO','Dragon','Disco'];
  const faces=['Natural','Shades','Specs','Tash','Hearts','Pirate','Superstar','Monocle','3D specs','Clown','Snorkel','Visor','Butterfly'];
  const coats=['Chestnut','Snowy','Peacock','Plum','Ginger','Mint','Aurora','Midnight','Melon','Bumble','Sprinkles','Phoenix','Galaxy','Gold'];
  const colours=[
    ['Red','#ed2332','#ad1434','#ff7555','#148c54'],
    ['Blue','#09b5c9','#087b9e','#6bf4fd','#db2940'],
    ['Purple','#a358e9','#7130b4','#e89cff','#e7631b'],
    ['Green','#12a962','#076553','#71edaa','#9644ce'],
    ['Gold','#ffb11a','#cb4e10','#fff692','#164485'],
    ['Pink','#ff5d99','#c62569','#ffe8ef','#7231ae']
  ];
  const stock={
    hat:[
      {key:'toque',part:'hat',style:6,name:'Sous chef',price:20,line:'Hide in plain sight. Ask for a pay rise.'},
      {key:'elf',part:'hat',style:7,name:'Head elf',price:65,line:'One tiny bell. Absolutely no stealth.'},
      {key:'tree',part:'hat',style:8,name:'Oh, fir!',price:150,line:'All lit up and legging it.'},
      {key:'egg',part:'hat',style:9,name:'Sunny side',price:175,line:'A breakfast disguise. Flawless logic.'},
      {key:'wizard',part:'hat',style:10,name:'Gizzard',price:250,line:'Turns a chef into a very cross chef.'},
      {key:'shark',part:'hat',style:11,name:'Fin-ished',price:340,line:'Just when it was safe to go back in the gravy.'},
      {key:'ufo',part:'hat',style:12,name:'Takeaway',price:475,line:'Beam me up. Leave the trimmings.'},
      {key:'dragon',part:'hat',style:13,name:'Dragon',price:650,line:'Breathes fire. Still terrified of ovens.'},
      {key:'disco',part:'hat',style:14,name:'Disco ball',price:900,line:'Staying alive is the whole point.'}
    ],
    face:[
      {key:'hearts',part:'face',style:4,name:'Lovebird',price:12,line:'For the turkey who only has eyes for you.'},
      {key:'pirate',part:'face',style:5,name:'Captain',price:45,line:'Aye, aye. Just the one, actually.'},
      {key:'star',part:'face',style:6,name:'Showbiz',price:100,line:'The star of the show. Definitely off the menu.'},
      {key:'monocle',part:'face',style:7,name:'Lord Peck',price:125,line:'One does not care to be carved.'},
      {key:'cinema',part:'face',style:8,name:'3D specs',price:180,line:'That chef looks awfully close.'},
      {key:'clown',part:'face',style:9,name:'Honk!',price:245,line:'A red nose. No sleigh licence.'},
      {key:'snorkel',part:'face',style:10,name:'Deep dip',price:325,line:'Prepared for a sudden flood of gravy.'},
      {key:'visor',part:'face',style:11,name:'Turbo',price:480,line:'Calculating the fastest route past the sprouts.'},
      {key:'mask',part:'face',style:12,name:'Flutter',price:720,line:'A mystery guest at the Christmas ball.'}
    ],
    coat:[
      {key:'mint',part:'coat',style:5,name:'Candy cane',price:35,line:'Mint condition. Slightly ruffled.'},
      {key:'aurora',part:'coat',style:6,name:'Aurora',price:110,line:'Northern lights at full flight.'},
      {key:'night',part:'coat',style:7,name:'Black tie',price:210,line:'Dressed for dinner. A terrible misunderstanding.'},
      {key:'melon',part:'coat',style:8,name:'Melon',price:225,line:'A slice of summer. In a blizzard.'},
      {key:'bee',part:'coat',style:9,name:'Bumble',price:305,line:'The only turkey with a pollen allergy.'},
      {key:'icing',part:'coat',style:10,name:'Sprinkles',price:390,line:'An ambitious attempt to pass as dessert.'},
      {key:'phoenix',part:'coat',style:11,name:'Phoenix',price:525,line:'Back from the ashes. Still running.'},
      {key:'galaxy',part:'coat',style:12,name:'Galaxy',price:775,line:'A long way from the nearest dinner table.'},
      {key:'bullion',part:'coat',style:13,name:'Gold rush',price:1000,line:'A thousand biscuits. Worth every crumb.'}
    ]
  };
  const items=Object.values(stock).flat();
  // Outfit numbers are saved with every score. Keep the two original
  // ranges first, then add new combinations in catalogue order. The six
  // colours are consecutive, so only index each base outfit once.
  const bases=coats.length*faces.length*hats.length;
  const count=bases*colours.length;
  const order=new Uint16Array(bases),positions=new Uint16Array(bases);
  const key=(coat,face,hat)=>(coat*faces.length+face)*hats.length+hat;
  let used=0;
  for(const [nc,nf,nh] of [[5,4,6],[8,7,9],[coats.length,faces.length,hats.length]])
    for(let coat=0;coat<nc;coat++)
      for(let face=0;face<nf;face++)
        for(let hat=0;hat<nh;hat++){
          const k=key(coat,face,hat);
          if(positions[k])continue;
          order[used]=k;
          positions[k]=++used
        }
  function index({coat,face,hat,colour}){
    if(!coats[coat]||!faces[face]||!hats[hat]||!colours[colour])return;
    return (positions[key(coat,face,hat)]-1)*colours.length+colour
  }
  function look(id){
    if(!Number.isInteger(id)||id<0||id>=count)return;
    const k=order[Math.floor(id/colours.length)],pair=Math.floor(k/hats.length);
    return {coat:Math.floor(pair/faces.length),face:pair%faces.length,hat:k%hats.length,colour:id%colours.length}
  }
  return {hats,faces,coats,colours,count,look,index,stock,items}
})();
if(typeof module!=='undefined')module.exports=Wardrobe;
;
// achievements.js
// All targets are monotone personal records or lifetime totals. Keep the
// underlying numbers, so opening the book never triggers an unlock or a save.
const Medals=(()=>{
  // The optional final field is the permanent ID of an earlier medal.
  // Retaining it keeps the album, interrupted runs and old awards in sync.
  const groups=[
    ['Out of the oven',[
      ['runs',1,'Leg It!','Finish a chase. Dinner can wait.','boot'],
      ['metres',750,'Free Range','Run 750 m in one chase. Who left the gate open?','flag','metres-100'],
      ['threeK',3,'Gone for a Waddle','Run 3 km in each of three chases. No bus pass.','boot','metres-500'],
      ['kilometres',10,'Poultry in Motion','Reach a kilometre on ten runs. Two drumsticks, no brakes.','flag','metres-1000'],
      ['metres',7500,'Catch Me in January','Cover 7,500 m in one chase. Pack a scarf.','boot','metres-2500'],
      ['minuteRuns',5,'Buying Thyme','Keep the chef waiting a minute on five runs.','clock','seconds-30'],
      ['seconds',120,'Minute to Wing It','Survive two minutes. The sprouts have gone cold.','clock','seconds-60'],
      ['seconds',300,'Dinner Is Cancelled','Survive five minutes. Someone order a pizza.','clock','seconds-180']
    ]],
    ['Presents & pants',[
      ['gifts',1,'No Peeking','Jump a present without unwrapping it.','gift'],
      ['laundryRuns',5,'Undercover Bird','Clear ten washing lines in each of five chases.','hanger','lines-1'],
      ['allStacks',75,'Stack to the Future','Jump 75 stacks across your runs. Mind the bows.','gift','stacks-5'],
      ['towers',20,'Air Mail','Clear 20 triple stacks in a single chase.','gift','towers-3'],
      ['allLong',100,'The Long Johns','Slide under 100 extra-long washing lines in total.','hanger','longLines-3'],
      ['fullSets',5,'Seen It All','Clear all five gift shapes and three line lengths in five separate runs.','gift','shapes-8'],
      ['totalGifts',500,'Return to Sender','Get past 500 presents in total. Stacks count once.','gift','totalGifts-100'],
      ['totalLines',500,'Wash Day Veteran','Duck under 500 lines in total. Still no matching socks.','hanger','totalLines-100']
    ]],
    ['Biscuit business',[
      ['cookies',40,'Crumbs!','Grab 40 biscuits in one chase. Leave room for tea.','biscuit','cookies-10'],
      ['tinRuns',5,'Dunk & Disorderly','Pocket 250 biscuits on each of five runs. What pockets?','biscuit','cookies-50'],
      ['cookies',1000,'Taking the Biscuit','Collect 1,000 biscuits in one run. All of them yours.','biscuit','cookies-150'],
      ['midair',400,'In-flight Snacks','Catch 400 stars in the air in one run. Drinks cost extra.','wing','midair-12'],
      ['low',450,'Five-Second Rule','Grab 450 stars while sliding in one run. Snow counts as icing.','hanger','low-12'],
      ['bestChain',60,'No Crumb Left Behind','Catch 60 stars in a row without missing one.','biscuit','bestChain-9'],
      ['flawlessTins',12,'Two Dozen, Please','Make a streak of 24 stars in 12 separate chases.','biscuit','bestChain-24'],
      ['totalCookies',10000,'Tin Tycoon','Collect 10,000 biscuits in total. Spent ones count too.','store','totalCookies-1500']
    ]],
    ['Close shaves',[
      ['bestClean',30,'Duck, Duck, Turkey','Clear 30 obstacles in a row without touching one.','wing','bestClean-5'],
      ['bestClean',200,'No Fowl Play','Clear 200 obstacles in a row. Shield saves break the streak.','heart','bestClean-20'],
      ['cleanTime',180,'Mint Condition','Survive three minutes without losing a heart.','clock','cleanTime-60'],
      ['bestLast',20,'Down to the Wire','Clear 20 obstacles in a row on your last heart.','heart','bestLast-5'],
      ['bestLast',60,'The Last Gobble','Clear 60 in a row on your last heart. No pressure.','heart','bestLast-12'],
      ['heartsWon',1,'Rooting for You','Jump for a minute-mark carrot and win back a heart.','carrot'],
      ['heartsWon',4,'Second Helpings','Win back four hearts in the same chase.','heart','heartsWon-2'],
      ['saladDays',5,'Five a Day','Eat a heart carrot in five different chases. Practically a salad.','carrot','allHearts-5']
    ]],
    ['Dressed to grill',[
      ['hats',3,'Hat Trick','Finish chases in three different hats. One at a time, please.','chef'],
      ['faces',8,'New Beak, Who’s This?','Finish chases with eight different face styles.','specs','faces-5'],
      ['coats',10,'Feather Forecast','Finish chases in ten feather styles. Moulting is optional.','wing','coats-6'],
      ['colours',6,'Full Spectrum','Finish chases in all six scarf colours.','biscuit'],
      ['fancy',1,'Lord of the Wings','Finish a run wearing the Top hat and Tash together.','specs'],
      ['bought',3,'Walking Receipt','Finish a run wearing a shop hat, face and feathers together.','store'],
      ['disguise',80,'Yes, Chef!','Clear 80 obstacles in one run in the chef’s hat. You work here now.','chef','disguise-5'],
      ['gold',15000,'Golden Gobbler','Score 15,000 points in Gold rush feathers in one run.','trophy','gold-1000']
    ]],
    ['Christmas legends',[
      ['score',5000,'A Good Roasting','Score 5,000 points in one chase.','trophy','score-500'],
      ['highScores',5,'Seasoned Professional','Score 10,000 points in each of five chases. Easy on the salt.','trophy','score-2000'],
      ['score',20000,'Stuff of Legend','Score 20,000 points in one chase. The chef’s gone vegetarian.','trophy','score-5000'],
      ['improvements',1,'One Better','Beat your own previous best in either mode.','flag'],
      ['modes',2,'Carrots & Consequences','Finish a chase in Kids and another in Classic. Two very different dinners.','carrot'],
      ['double',180,'Double Trouble','Survive three minutes in each mode. Your shorter time counts.','clock','double-60'],
      ['runs',25,'Advent Calamity','Finish 25 chases. One for every door.','gift'],
      ['allMetres',50000,'Turkey Trot','Run 50 km in total. Who needs a sleigh?','boot','allMetres-10000']
    ]],
    ['The scenic route',[
      ['districtCount',8,'Season Ticket','Dodge the local obstacle in all eight districts across your chases.','flag'],
      ['upper',40,'Walking in the Air','Take the high road over 40 bridges in total.','wing'],
      ['lower',40,'Under New Management','Zip under 40 bridges in total. Mind the mistletoe.','boot'],
      ['bestSwitches',12,'Make Your Mind Up','Switch between high and low at 12 consecutive forks in one run.','flag'],
      ['magnetic',500,'Attractive Plumage','Collect 500 stars with the magnet active across your runs.','magnet'],
      ['blocks',12,'A Dozen Near Misses','Let the shield take the hit 12 times in total.','shield'],
      ['icy',250,'Cold Hard Cash','Collect 250 icy blue stars across your runs.','biscuit'],
      ['specials',100,'Local Celebrity','Clear 100 district obstacles in one chase. Even the baubles know you.','trophy']
    ]]
  ];
  const catalogue=groups.flatMap(([group,rows])=>rows.map(([stat,goal,title,description,icon,old])=>
    ({id:old||stat+'-'+goal,group,stat,goal,title,description,icon,old})));
  function upgrade(s){
    if(!Array.isArray(s.pins))delete s.pins;
    if(s.edition>=2)return s;
    const pins=new Set(s.pins||[]);
    for(const m of catalogue){
      if(!m.old)continue;
      const [stat,goal]=m.old.split('-');
      if(number(s[stat])>=Number(goal))pins.add(m.id)
    }
    if(pins.size)s.pins=[...pins];
    s.edition=2;return s
  }
  const number=v=>Number.isFinite(v)&&v>=0?Math.floor(v):0;
  const count=mask=>{
    let n=0;
    for(let x=mask>>>0;x;x&=x-1)n++;
    return n
  };
  const earned=(stats,m)=>number(stats[m.stat])>=m.goal||!!stats.pins?.includes(m.id);
  const list=stats=>catalogue.filter(m=>earned(stats,m));
  // The wardrobe belongs to the device. These medals reward the pieces
  // this named player actually wore, regardless of who bought them.
  function add(s,kids,r,f={},improved=false,baseline=null){
    // The in-run view reuses one scratch record. Add the current totals
    // to the original save, never to a previous frame's snapshot.
    function total(k,v){s[k]=number((baseline||s)[k])+number(v)}
    function best(k,v){s[k]=Math.max(number(s[k]),number(v))}
    function seen(k,i){
      const mask=k+'Mask';
      s[mask]=(number(s[mask])|(1<<i))>>>0;
      s[k]=count(s[mask])
    }
    total('allMetres',r.metres);total('totalCookies',r.cookies);
    total('totalGifts',f.gifts);total('totalLines',f.lines);total('allHearts',r.heartsWon);
    for(const k of ['upper','lower','icy','magnetic','blocks'])total(k,f[k]);
    total('allStacks',f.stacks);total('allLong',f.longLines);
    best('specials',f.specials);best('bestSwitches',f.bestSwitches);
    if(f.districts){
      s.visited=number(s.visited)|f.districts;
      s.districtCount=count(s.visited)
    }
    if(improved)total('improvements',1);
    for(const k of ['metres','score','cookies','heartsWon'])best(k,r[k]);
    for(const k of ['gifts','lines','stacks','towers','longLines','midair','low','bestChain','bestClean','bestLast'])best(k,f[k]);
    best('shapes',count(f.shapes));best('seconds',r.time);
    if(f.firstHit!==undefined)best('cleanTime',f.firstHit??r.time);
    best(kids?'kidsTime':'classicTime',r.time);
    best('double',Math.min(s.kidsTime||0,s.classicTime||0));
    const look=Wardrobe.look(r.player);
    if(look?.hat===6)best('disguise',r.safe);
    if(look?.coat===13)best('gold',r.score);
    if(baseline)return;
    // Chases, outfits and playing both modes only count at the finish.
    // Multi-run goals advance only on a completed chase.
    if(r.metres>=1000)total('kilometres',1);
    if(r.metres>=3000)total('threeK',1);
    if(r.time>=60)total('minuteRuns',1);
    if(f.lines>=10)total('laundryRuns',1);
    if(count(f.shapes)===8)total('fullSets',1);
    if(r.cookies>=250)total('tinRuns',1);
    if(f.bestChain>=24)total('flawlessTins',1);
    if(r.heartsWon>0)total('saladDays',1);
    if(r.score>=10000)total('highScores',1);
    seen('modes',kids?0:1);
    total('runs',1);
    if(!look)return;
    for(const k of ['hat','face','coat','colour'])seen(k+'s',look[k]);
    best('bought',Object.entries(Wardrobe.stock).filter(([k,items])=>items.some(item=>item.style===look[k])).length);
    if(look.hat===2&&look.face===3)best('fancy',1);
  }
  function watch(stats,previousBest){
    const pending=catalogue.filter(m=>!earned(stats,m)),view={...stats},won=[];
    let next=0;
    function check(r){
      if(r.practice||!pending.length||r.ticks<next)return;
      next=r.ticks+12;
      add(view,r.kids,r,r.feats,previousBest!=null&&r.score>previousBest,stats);
      for(let i=0;i<pending.length;){
        const medal=pending[i];
        if(earned(view,medal)){won.push(medal);pending.splice(i,1)}
        else i++
      }
    }
    return {check,won}
  }
  return {catalogue,upgrade,groups:groups.map(([name])=>name),earned,list,add,number,watch}
})();
;
// star-pass.js
// An address contributes its lifetime earnings once. Merge by maximum
// credit per source and charge each unique outfit once, even on a return trip.
const StarPass=(()=>{
  const validSource=s=>typeof s==='string'&&/^[a-z0-9]{10}$/.test(s);
  const validCredit=row=>Array.isArray(row)&&row.length===2&&validSource(row[0])&&Number.isSafeInteger(row[1])&&row[1]>0;
  const spent=keys=>Wardrobe.items.reduce((sum,item)=>sum+(keys.includes(item.key)?item.price:0),0);
  const total=credits=>[...credits.values()].reduce((a,b)=>a+b,0);
  function newSource(){
    const n=new Uint32Array(2);
    if(globalThis.crypto?.getRandomValues)crypto.getRandomValues(n);
    else for(let i=0;i<2;i++)n[i]=Math.random()*2**32;
    return Array.from(n,v=>v.toString(36).padStart(5,'0').slice(-5)).join('')
  }
  function earnings(data){
    const credits=new Map(data.imports);
    const local=data.balance+spent(data.owned)-total(credits);
    if(local>0)credits.set(data.source,local);
    return credits
  }
  // This checksum catches copy errors. Family passes are not credentials.
  function checksum(s){
    let h=2166136261;
    for(const ch of s)h=Math.imul(h^ch.charCodeAt(0),16777619);
    return (h>>>0).toString(36)
  }
  function encode(data){
    const credits=earnings(data);
    if(!credits.size)return '';
    const rows=Array.from(credits,([k,v])=>k+v.toString(36)).sort();
    const body='dgs1-'+rows.join('.')+'-'+data.owned.slice().sort().join('.');
    return (body+'-'+checksum(body)).toUpperCase()
  }
  function merge(data,input){
    const bad={error:'Check the pass and paste the whole code again.'};
    if(typeof input!=='string'||input.length>4096)return bad;
    const text=input.trim().toLowerCase();
    const [version,rows,items,check,...extra]=text.split('-');
    if(version!=='dgs1'||!rows||!check||extra.length||check!==checksum(text.slice(0,text.lastIndexOf('-'))))return bad;
    const keys=items?items.split('.'):[];
    if(keys.some(k=>!Wardrobe.items.some(item=>item.key===k)))return bad;
    const incoming=rows.split('.').map(s=>[s.slice(0,10),parseInt(s.slice(10),36)]);
    if(!/^[a-z0-9.]+$/.test(rows)||!incoming.every(validCredit))return bad;
    const credits=earnings(data);
    for(const [k,v] of incoming)credits.set(k,Math.max(credits.get(k)||0,v));
    // Leave a slot for local earnings if this browser has none yet.
    if(credits.size+(credits.has(data.source)?0:1)>128)return {error:'This tin already has too many different saves.'};
    const owned=[...new Set([...data.owned,...keys])];
    const balance=total(credits)-spent(owned);
    if(!Number.isSafeInteger(total(credits)))return bad;
    if(balance<0)return {error:'Those tins spent the same biscuits. Earn '+(-balance)+' more here and try again.'};
    credits.delete(data.source);
    return {balance,owned,imports:[...credits]}
  }
  return {validSource,validCredit,newSource,encode,merge}
})();
;
// scores.js
/* Each name gets one personal best per mode. Keep an in-memory fallback for
   browsers that don't allow offline files to use persistent storage. */
function createScores({storage=()=>localStorage,key='dgs-endless-v1',source='',onChange}={}){
  const clean=s=>String(s??'').trim().replace(/\s+/g,' ').slice(0,12).trim();
  const id=s=>clean(s).normalize('NFC').toLowerCase();
  const valid=p=>p&&typeof p.name==='string'&&p.name===clean(p.name)&&p.name&&Number.isInteger(p.player)&&p.player>=0&&p.player<Wardrobe.count;
  const validScore=p=>valid(p)&&[p.score,p.cookies,p.metres].every(n=>Number.isSafeInteger(n)&&n>=0)&&p.score===p.metres+p.cookies*10&&Number.isFinite(p.time)&&p.time>=0;
  const fresh=()=>({recent:[],classic:[],kids:[],balance:0,owned:[],medals:[],source,imports:[],look:null});
  let data=fresh(),saved=true,stored=null;
  const rows=kids=>data[kids?'kids':'classic'];
  const best=(kids,name)=>rows(kids).find(p=>id(p.name)===id(name));
  const rank=(kids,score)=>1+rows(kids).filter(p=>p.score>score).length;
  function restore(){
    if(!saved)return;
    try{
      const s=storage().getItem(key);
      // Check for writes from other tabs before reusing the validated tables.
      if(s===stored)return;
      stored=s;
      if(!s){data=fresh();return}
      const obj=JSON.parse(s);
      data=fresh();
      if(Array.isArray(obj?.recent))data.recent=obj.recent.filter(valid).slice(0,3);
      data.medals=Array.isArray(obj?.medals)?obj.medals.filter(p=>typeof p?.name==='string'&&p.stats&&typeof p.stats==='object'&&!Array.isArray(p.stats)):[];
      for(const k of ['classic','kids'])if(Array.isArray(obj?.[k]))data[k]=obj[k].filter(validScore).sort((a,b)=>b.score-a.score);
      // The earlier version stored the best runs only. Credit their
      // biscuits once when upgrading this browser to the shop.
      data.balance=Number.isSafeInteger(obj?.balance)&&obj.balance>=0?obj.balance:
        [...data.kids,...data.classic].reduce((sum,r)=>sum+r.cookies,0);
      data.owned=Wardrobe.items.filter(item=>Array.isArray(obj?.owned)&&obj.owned.includes(item.key)).map(item=>item.key);
      if(Number.isInteger(obj?.look)&&available(obj.look))data.look=obj.look;
      if(StarPass.validSource(obj?.source))data.source=obj.source;
      if(Array.isArray(obj?.imports)&&obj.imports.every(StarPass.validCredit))data.imports=obj.imports
    }catch{saved=false}
  }
  function assignSource(){
    if(data.source||(!data.balance&&!data.owned.length))return false;
    data.source=StarPass.newSource();
    return true
  }
  const equipped=()=>data.look??data.recent[0]?.player;
  const pack=()=>({pass:StarPass.encode(data),look:equipped()??null});
  function save(notify=false){
    if(notify&&onChange)assignSource();
    if(saved)try{
      stored=JSON.stringify(data);
      storage().setItem(key,stored)
    }catch{saved=false}
    if(notify&&onChange)onChange(pack())
  }
  function snapshot(){
    restore();
    if(assignSource())save();
    return pack()
  }
  const starPass=()=>snapshot().pass;
  const importStars=pass=>applySnapshot({pass},false);
  function applySnapshot(value,withLook=true){
    const bad={error:'Choose a valid Star pass file.'};
    if(typeof value?.pass!=='string')return bad;
    restore();
    const {pass,look}=value;
    const next=withLook&&pass===''?{}:StarPass.merge(data,pass);
    if(next.error)return next;
    if(withLook&&look!=null){
      if(!Number.isInteger(look)||!available(look,next.owned))return bad;
      next.look=look
    }
    const changed=next.look!=null&&next.look!==data.look||
      next.balance!=null&&(next.balance!==data.balance||next.owned.length!==data.owned.length);
    if(changed){Object.assign(data,next);save(true)}
    return {changed}
  }
  function remember(name,player){
    restore();
    data.look=player;
    data.recent=[{name:clean(name),player},...data.recent.filter(p=>id(p.name)!==id(name))].slice(0,3);
    save(true);
  }
  // Older saves contain one best per mode. Import only that evidence for
  // this name, before replacing a record, and never credit an old run twice.
  function progress(name){
    const profile=data.medals.find(p=>id(p.name)===id(name));
    if(profile)return Medals.upgrade(profile.stats);
    const stats={};
    for(const mode of [true,false]){
      const old=best(mode,name);
      if(old)Medals.add(stats,mode,old)
    }
    return stats.runs?Medals.upgrade(stats):stats
  }
  // A player leaving a chase keeps a medal already awarded. Do not bank
  // the unfinished score, biscuits or a second copy of any running total.
  function keepMedals(name,won){
    if(!won?.length)return;
    restore();
    const stats=Medals.upgrade(progress(name));
    const pins=won.filter(m=>!Medals.earned(stats,m)).map(m=>m.id);
    if(!pins.length)return;
    stats.pins=[...(stats.pins||[]),...pins];
    const who=data.recent.find(p=>id(p.name)===id(name));
    data.medals=[{name:clean(name),stats,player:who?.player??0},...data.medals.filter(p=>id(p.name)!==id(name))];
    save()
  }
  function submit(kids,name,r,feats){
    restore();
    const entries=rows(kids),old=best(kids,name);
    const stats=Medals.upgrade(progress(name));
    const before=new Set(Medals.list(stats));
    Medals.add(stats,kids,r,feats,!!old&&r.score>old.score);
    const earned=Medals.list(stats).filter(m=>!before.has(m)).map(m=>m.id);
    data.medals=[{name:clean(name),stats,player:r.player},...data.medals.filter(p=>id(p.name)!==id(name))];
    data.balance+=r.cookies;
    if(!old||old.score<r.score){
      if(old)entries.splice(entries.indexOf(old),1);
      entries.push({...r,name:clean(name)});
      entries.sort((a,b)=>b.score-a.score);
    }
    save(true);
    const record=best(kids,name);
    return {best:record.score,rank:rank(kids,record.score),improved:!old||r.score>old.score,earned};
  }
  const owns=key=>data.owned.includes(key);
  function unlocked(part,value,owned=data.owned){
    const item=Wardrobe.stock[part]?.find(x=>x.style===value);
    return !item||owned.includes(item.key)
  }
  function available(player,owned){
    const look=Wardrobe.look(player);
    return !!look&&unlocked('hat',look.hat,owned)&&unlocked('face',look.face,owned)&&unlocked('coat',look.coat,owned)
  }
  // Deal each owned piece once per category before refilling. The next
  // shuffle features the last purchase, even when it's already being worn.
  const bags={},featured={};
  function shuffle(player,random){
    restore();
    const next={...Wardrobe.look(player)};
    for(const [part,styles] of Object.entries({hat:Wardrobe.hats,face:Wardrobe.faces,coat:Wardrobe.coats,colour:Wardrobe.colours})){
      const possible=styles.map((_,i)=>i).filter(i=>unlocked(part,i));
      const key=possible.join(',');
      let bag=bags[part];
      const fresh=bag?.key!==key;
      if(fresh||!bag.left.length)bag=bags[part]={key,left:possible};
      const specials=fresh?Wardrobe.stock[part]?.filter(x=>owns(x.key)).map(x=>x.style):null;
      const others=bag.left.filter(n=>n!==next[part]);
      const draw=specials?.length?specials:others.length?others:bag.left;
      const choice=bag.left.includes(featured[part])?featured[part]:draw[random()%draw.length];
      delete featured[part];
      bag.left.splice(bag.left.indexOf(choice),1);
      next[part]=choice
    }
    if(Wardrobe.index(next)===player)next.colour=(next.colour+1)%Wardrobe.colours.length;
    return Wardrobe.index(next)
  }
  function buy(key){
    restore();
    const item=Wardrobe.items.find(x=>x.key===key);
    if(!item||owns(key)||data.balance<item.price)return false;
    data.balance-=item.price;
    data.owned.push(key);
    featured[item.part]=item.style;
    save(true);return true
  }
  function clearBoards(){
    restore();
    // Some old saves still derive medals from their best runs. Keep that
    // evidence with the player before removing the two score tables.
    const profiles=new Map(data.medals.map(p=>[id(p.name),p]));
    for(const row of [...data.kids,...data.classic]){
      const who=id(row.name);
      if(!profiles.has(who))profiles.set(who,{name:row.name,stats:progress(row.name)});
      profiles.get(who).player??=row.player
    }
    data.medals=[...profiles.values()];
    data.kids=[];data.classic=[];save();
    return saved
  }
  function clearGame(){
    data=fresh();stored=null;
    for(const cache of [bags,featured])for(const key of Object.keys(cache))delete cache[key];
    try{storage().removeItem(key);saved=true}catch{saved=false}
    return saved
  }
  restore();
  return {clean,id,rows,rank,best,remember,submit,restore,buy,owns,available,unlocked,shuffle,progress,keepMedals,clearBoards,clearGame,starPass,importStars,snapshot,applySnapshot,
    get look(){return equipped()},
    get profiles(){return data.medals.map(({name,player})=>({name,player:valid({name,player})?player:0}))},
    get balance(){return data.balance},get recent(){return data.recent},get saved(){return saved}};
}
;
// actors.js
/* Inked actors. The limbs, fan, scarf, jaw, eyes and toque have independent motion. */
const ink='#321827', night='#101936', paper='#fff6dd', gold='#ffcb35';
let c;
const PI=Math.PI, TAU=2*PI, sin=Math.sin,cos=Math.cos;
const shapes=new Map();
function path(s){if(!shapes.has(s))shapes.set(s,new Path2D(s));return shapes.get(s)}
function put(p,f,s,w) { if(f){c.fillStyle=f;c.fill(p)} if(s&&w){c.lineWidth=w;c.strokeStyle=s;c.stroke(p)} }
function art(d,f,s=ink,w=3.3){put(path(d),f,s,w)}
function line(d,s=ink,w=3.3){put(path(d),null,s,w)}
function oval(x,y,a,b,f,s,w=3.2,r=0){c.beginPath();c.ellipse(x,y,a,b,r,0,TAU);paint(f,s,w)}
function paint(f,s,w){if(f){c.fillStyle=f;c.fill()}if(s&&w){c.strokeStyle=s;c.lineWidth=w;c.stroke()}}
function box(x,y,w,h,r,f,s,l=3) {c.beginPath();c.roundRect(x,y,w,h,r);paint(f,s,l)}
function group(x=0,y=0,a=0,sx=1,sy=sx){c.save();c.translate(x,y);if(a)c.rotate(a);if(sx!==1||sy!==1)c.scale(sx,sy)}
function end(){c.restore()}
function grad(y1,y2,...stops){let g=c.createLinearGradient(0,y1,0,y2);stops.forEach((s,i)=>g.addColorStop(i/(stops.length-1),s));return g}
function textAt(t,x,y,size,col=paper,stroke=night,w=6,align='center',face='Lilita'){
  c.font=(face==='Lilita'?'400 ':'900 ')+size+'px '+face+',sans-serif';
  c.textAlign=align;c.textBaseline='middle';c.lineWidth=w;c.strokeStyle=stroke;
  if(w)c.strokeText(t,x,y);c.fillStyle=col;c.fillText(t,x,y);
}
// Light, body, shade, cheek, wing, tail, feather tip, band and quill.
const plumes=[
 ['#ee8741','#a44722','#71311f','#e08943','#c2602d','#97401e','#ffdc99','#4e211d','#db6e2e'],
 ['#ffffff','#e1ecfe','#8297c5','#ffffff','#cddcfa','#a1b5e0','#ffffff','#4e699e','#ebf9ff'],
 ['#5fefcb','#13857e','#15506e','#74e9c7','#2485ba','#087479','#9efbd4','#263372','#47c1b3'],
 ['#eda1e9','#a4488f','#572864','#ffd0ee','#c455a3','#682b82','#ffe5b4','#36184e','#e98acf'],
 ['#ffe285','#ee9536','#a83816','#ffcc74','#e87527','#d94b1c','#fff6aa','#89231c','#ffae27'],
 ['#fffaf0','#ff6570','#af1132','#fffafa','#eb2043','#ea1234','#fff7dd','#fff7dd','#f5384a'],
 ['#bafbe6','#5587dd','#412489','#c7f9ff','#945add','#372680','#17f2c2','#a6ffc9','#aa49eb'],
 ['#576398','#222844','#100e27','#fff0c4','#22244e','#1d2453','#ffcb4c','#fffbd3','#39347b'],
 ['#ffad84','#fa415b','#be103a','#ffd2a1','#fa3e4b','#ff4457','#17b760','#bef275','#fa233a'],
 ['#ffff98','#ffb50b','#904607','#fff595','#ffda24','#ffd517','#ffcf24','#291b22','#ffbb03'],
 ['#ffe9bd','#e99864','#924529','#fff0ce','#ff96d4','#ee9f64','#fff3e1','#ffd7a3','#bc673c'],
 ['#ffdf41','#ff4f0b','#9c102e','#ffdf6e','#ed1d0e','#de1724','#ff760b','#f33814','#ff4011'],
 ['#56e8ff','#5436bb','#21145f','#edbafc','#8941c1','#291d78','#342978','#ff79fa','#1593ed'],
 ['#fffddd','#ffbd21','#b46003','#fff29e','#ffba05','#ee9112','#ffcc21','#fff5a5','#ffdf3a']
];
function hollySprig(x,y,s=1){
  group(x,y,-.12,s);
  for(const sign of [1,-1]){
    group(0,0,0,sign,1);
    art('M1 0 Q1 -9 6 -14 L9 -10 L19 -16 L16 -8 L21 -5 Q12 1 1 0Z','#0dad61',ink,2.6);
    line('M3 -2 L12 -8','#9eff93',1.8);end()
  }
  oval(5,0,5,5,'#ff3341',ink,2);oval(-4,-2,5.5,5.5,'#eb1437',ink,2);
  oval(-5,-4,1.6,1.4,paper);end()
}
function headwear(look,ph) {
  const [,cap,fold,glint,scarf]=Wardrobe.colours[look.colour];
  switch(look.hat){
    case 0:
      art('M-25 6 Q-41 -26 -66 -14 Q-53 -37 -22 -34 Q6 -38 24 -13 L23 1Z',cap);
      art('M-25 0 Q-27 -18 -44 -24 Q-19 -23 18 -10 L18 -2Z',fold,null);
      line('M-44 -29 Q-22 -37 0 -27',glint,3.8);
      oval(-63,-13+sin(ph)*4,11,11,paper,ink,3);
      art('M-27 -6 Q-22 -13 -12 -13 Q-6 -17 2 -16 Q21 -17 26 -10 Q33 3 23 4 Q15 1 3 3 Q-8 3 -22 12 Q-32 15 -27 -6Z',paper);
      line('M-22 5 Q-16 1 -7 0 M8 -3 L21 -4','#eed8cc',3);
      break;
    case 1:
      for(const sign of [1,-1]){
        group(-2,-6,sign*.045*sin(ph),sign,1);
        const horn='M12 0 Q12 -17 27 -25 Q43 -35 40 -50 M29 -26 Q21 -32 23 -44 M38 -35 Q48 -33 54 -42';
        line(horn,ink,11);line(horn,'#e58437',6);line('M27 -27 Q38 -34 38 -45','#ffd18a',2);
        end()
      }
      line('M-26 6 Q-9 -24 23 -6',ink,13);line('M-26 6 Q-9 -24 23 -6',cap,7);
      oval(-24,10,12,15,grad(-4,22,glint,cap,fold),ink);
      oval(-26,8,5,8,paper);
      hollySprig(0,-8,.87);
      break;
    case 2:
      group(-7,-3,-.12);
      art('M-22 0 L-31 -46 Q-4 -55 25 -48 L23 1Z',grad(-49,0,'#4e5779','#1a2451','#0c1031'));
      line('M-22 -40 L-18 -25','#7681a7',4);
      art('M-24 -18 Q-3 -23 24 -18 L25 -3 L-23 1Z',cap,ink,2.5);
      art('M-38 3 Q-30 -8 30 -7 Q45 -6 35 1 Q-6 -2 -32 11 Q-41 12 -38 3Z','#29345e');
      hollySprig(-22,-10,.82);end();break;
    case 3:
      group(-3,-2,-.08);
      art('M-30 8 Q-34 -27 -10 -34 Q21 -42 31 -9 L33 -2 Q-5 -3 -30 8Z',grad(-35,4,'#ba5a2d','#743221','#49221d'));
      for(const [x,y] of [[-21,-4],[-9,-12],[7,-9],[21,-9]])oval(x,y,3,2,'#ffb95f',ink,1.4);
      art('M-30 -9 C-21 -52 23 -41 29 -13 Q23 -19 18 -18 Q17 -9 10 -14 Q7 -22 0 -21 C-10 -22 -6 -1 -16 -10 Q-21 -17 -30 -9Z',paper,ink,2.7);
      hollySprig(0,-34,1.02);end();break;
    case 4:
      group(-3,-3,-.13);
      art('M-26 6 L-35 -32 L-15 -20 L-5 -46 L9 -24 L29 -39 L25 0Z',grad(-43,6,'#fff6a8','#ffca16','#ed8314'));
      for(const [x,y] of [[-35,-33],[-5,-46],[29,-39]])oval(x,y,4,4,'#ffdf5f',ink,2.2);
      art('M-27 -5 Q-9 -12 26 -9 L26 0 Q-4 -1 -26 7Z','#fff076',ink,2.6);
      art('M-10 -15 L-3 -25 L5 -15 L-3 -7Z',cap,ink,2.3);
      oval(-4,-18,2,2,paper);end();break;
    case 5:
      group(-3,0,-.12);
      oval(-10,-42+2*sin(ph),11,11,paper,ink);
      art('M-28 -5 Q-30 -35 -11 -37 Q11 -42 25 -11 L23 -2Z',grad(-35,-4,glint,cap,fold));
      line('M-26 -15 L-20 -23 L-12 -17 L-4 -26 L4 -20 L10 -27 L18 -19',paper,3);
      art('M-29 -9 Q-16 -16 24 -12 Q31 -11 29 0 Q0 -2 -26 8 Q-32 8 -29 -9Z',scarf);
      for(let i=0;i<6;i++)lineRib(i*8-22,Math.abs(i-4)*1.2-8);
      end();break;
    case 6:
      group(-4,-2,-.18);
      art('M-22 6 L-26 -18 C-53 -27 -42 -54 -21 -45 Q-6 -70 12 -48 C35 -60 52 -28 25 -20 L23 3 Z',grad(-55,0,'#fffdf5','#f7faff','#91acd9'),ink,3.7);
      line('M-28 -20 Q-22 -16 -18 -23 M-20 -44 Q-22 -32 -13 -29 M10 -48 Q18 -42 13 -32 M25 -23 Q19 -20 17 -26','#889bcd',2.6);
      art('M-25 -8 Q-5 -16 26 -10 L26 1 Q-3 -4 -24 7Z',paper);
      line('M-19 -3 Q-3 -9 21 -6',cap,3);end();break;
    case 7:
      group(-4,-2,-.08);
      art('M-24 4 Q-35 -43 -66 -37 Q-20 -66 23 -6 L19 0Z',grad(-45,7,'#49eb93','#049259','#025546'));
      art('M-51 -41 Q-31 -41 -22 -26 L-14 -37 Q-31 -50 -51 -41Z M-21 -20 L-11 -34 L-3 -28 L-11 -17Z',cap,ink,1.7);
      art('M-30 -12 L-21 -17 L-11 -10 L0 -20 L8 -11 L18 -19 L27 -8 L27 1 Q-5 -3 -26 8Z',cap,ink,3.1);
      line('M-22 -3 Q0 -11 22 -6',glint,2.8);
      group(-64,-34,sin(ph)*.2);
      oval(0,4,10,10,gold,ink,2.7);
      line('M-6 9 L6 7 M1 8 L1 3',ink,2.2);oval(-3,0,2.7,2.5,paper);end();end();break;
    case 8:
      group(-4,0,-.12);
      art('M-31 5 L-19 -15 L-27 -13 L-14 -31 L-19 -30 L-3 -54 L14 -33 L9 -33 L24 -19 L15 -19 L33 -3 Q4 3 -31 5Z',grad(-52,4,'#94ec54','#00ac67','#045749'),ink,3.3);
      line('M-17 -32 Q-12 -25 11 -33 M-20 -13 Q-3 -8 17 -20','#fff4a1',2.6);
      for(const [x,y] of [[-12,-22],[6,-29],[14,-10],[-20,-5],[0,-10]]){
        oval(x,y,4.2,4.2,x===0?cap:x>0?gold:'#ff333e',ink,1.6);
        oval(x-1,y-1,1.3,1.3,paper)
      }
      group(-3,-52,0,.62);art(starLens,gold,ink,3.4);end();end();break;
    default:extraHat(look.hat,cap,ph);
  }
}
const starLens='M0 -17 L5 -7 L17 -6 L9 3 L11 15 L0 9 L-11 15 L-9 3 L-17 -6 L-5 -7Z';
function lineRib(x,y){group(x,y);line('M0 0 L1 5',paper,2.2);end()}
function eyewear(style){
  if(style>=7)return extraGlasses(style);
  if(style===5){
    line('M-26 -4 L-4 -12 L21 -22',ink,5);
    art('M-14 -12 Q-3 -21 12 -14 L12 -1 Q7 13 -4 9 Q-16 6 -14 -12Z','#28254c',night,3.5);
    line('M-7 -8 L5 3 M4 -9 L-6 3',paper,2.5);
    oval(-24,12,6,8,null,ink,5);oval(-24,12,6,8,null,gold,2.8);
    return
  }
  if(!style||style===3)return;
  line('M-24 -6 L-11 -8 M11 -6 L14 -7',night,4);
  for(const side of [0,1]){
    group(side?22:0,side?-8:-5,-.12,side?.86:1,1);
    if(style===1){
      art('M-14 -8 Q0 -12 14 -8 Q13 12 1 12 Q-13 13 -14 -8Z',grad(-8,11,'#494579','#16223c','#050e20'),night,3);
      line('M-9 2 L-2 -6 M-4 6 L6 -5','#87eafa',2.5);
    }else if(style===4){
      art('M0 13 C-33 -7 -11 -24 0 -11 C10 -26 30 -8 0 13Z',grad(-12,11,'#ff93b1','#fd2155','#b91149'),ink,2.5);
      line('M-10 -6 Q-9 -11 -5 -10',paper,2.8);
    }else if(style===6){
      group(0,0,.12,.89);
      art(starLens,gold,night,3);
      group(0,0,0,.63);art(starLens,'#6d1b80',ink,2);
      line('M-5 1 L1 -6',paper,3);end();end()
    }else{
      oval(0,0,13,13,'#62eeff21',night,5.7);
      oval(0,0,13,13,null,'#ffbd32',2.7);
      line('M-9 -3 Q-7 -9 -3 -9','#95e8ff',2.6)
    }
    end()
  }
}
function feather(size,p,coat){
  group(0,0,0,size);
  art('M-5 4 Q-12 -20 -14 -46 C-18 -80 8 -90 14 -65 Q20 -42 4 4Z',p[5]);
  art('M-14 -55 C-15 -81 8 -90 14 -65 L15 -58 Q3 -50 -14 -55',p[6],null);
  art('M-13 -50 Q1 -46 15 -53 L14 -43 Q0 -37 -13 -40',p[7],null);
  art('M-10 -37 Q1 -32 13 -38 Q6 -9 0 0Z',p[8],null);
  if(coat>=8)extraTail(coat);
  else if(coat===5){
    art('M-14 -48 L14 -61 L15 -52 L-13 -39Z M-11 -27 L13 -38 L11 -30 L-9 -20Z',paper,null);
  }else if(coat===6||coat===7){
    group(0,-61,.06,.48);
    art(starLens,coat===6?'#6926d6':'#201248',null);end();
    twinkle(1,-32,6,coat===6?'#86fff8':gold)
  }else if(coat===2){
    oval(0,-61,10,14,'#ffbc29',ink,1.9);oval(0,-62,7,10,'#16a9cd');oval(0,-63,4.5,6,night);
  }
  line('M-11 -60 Q-8 -74 0 -74','#fff3c0',3);
  end()
}
// All seven feathers turn together. Cache that layer per coat and pose
// while keeping the legs, body, wing, face and scarf independently animated.
const fans=new Map();
function drawFan(coat,slide){
  const key=2*coat+Number(slide);
  if(!fans.has(key)){
    fans.set(key,sprite(148,98,()=>{
      c.translate(74,91);
      for(let i=-3;i<=3;i++){
        group(0,0,i*(slide?.125:.308));
        feather((slide?.84:1.04)-Math.abs(i)*.06,plumes[coat],coat);end()
      }
    }))
  }
  c.drawImage(fans.get(key),-74,-91,148,98)
}
// These layers have fixed paint and moving pivots. Eye direction and
// blinking use three tiny shared drawings, independent of the outfit.
const birdParts={};
function paintFoot(col){
  art('M-3 -4 C-1 -10 7 -6 15 -8 C21 -9 22 -3 19 -2 Q30 0 24 6 L0 6 Q-10 5 -3 -4Z',col,ink,3);
  line('M8 -2 Q13 -2 19 -2','#c46212',2.2);
}
function paintEyes(look){
  for(const side of [1,0]) {
    const ex=side?21:1, ey=side?-8:-4;
    group(ex,ey,side?-.2:.11);
    if(look){
      oval(0,0,side?11.6:13,side?15:16,'#fffdf1',ink,2.8);
      oval(look,1,4.2,6.5,night);oval(look+1,-2,1.6,2.1,paper);
    }else line('M-7 -6 L6 1 L-7 7',night,4);
    end();
  }
}
function paintJaw(){
  art('M0 0 L20 -2 Q9 8 17 19 Q5 23 -2 7Z','#4e1022',ink,2.6);
  art('M3 10 Q13 8 18 22 Q17 29 9 21Z','#ff6885',ink,2);
  art('M-2 6 Q6 19 15 20 Q8 25 1 20Z','#ff9e18',ink,2.1);
}
function paintBeak(){
  art('M-4 -1 C2 -15 23 -15 31 3 C21 -2 11 0 1 7Z','#ffc226',ink,3.2);
  line('M4 -6 Q14 -12 22 -5','#fff39c',2.3);
  oval(7,-5,2.4,1.5,'#8f451b');
}
function paintWattle(){
  art('M-4 -5 Q5 -8 4 6 Q0 12 4 18 Q8 29 -2 31 Q-13 31 -10 21 L-6 6Z','#ee2232',ink,2.5);
  line('M-3 1 Q-5 9 -6 14','#ff8281',2.1);
}
function leg(ph,air,sliding,bg){
  const dx=sliding?46:(air?35:32)*sin(ph);
  const dy=sliding?-5:(air?-10-6*cos(ph):-3-11*Math.max(0,cos(ph)));
  const col=bg?'#e6831a':'#ffbd25';
  const kx=dx*.38-8,ky=sliding?14:10;
  group(bg?-7:4,-29);
  c.beginPath();c.moveTo(1,0);c.lineTo(kx,ky);c.lineTo(dx,dy+23);paint(null,ink,11);paint(null,col,6);
  group(dx,dy+23,sliding?-.85:-.78*sin(ph));
  (birdParts[bg?'backFoot':'foot']??=paintedPart(-10,-13,42,24,()=>paintFoot(col)))();
  end();end();
}
function paintBody(look){
  const p=plumes[look.coat];
  art('M-48 -11 C-39 -39 -13 -44 14 -36 Q38 -35 46 -9 C56 24 19 45 -18 34 Q-54 24 -48 -11Z',grad(-32,34,p[0],p[1],p[2]));
  art('M-6 16 Q18 26 43 -5 Q43 24 14 31 Q-4 36 -23 27Z',p[4],null);
  line('M16 15 q5 6 10 -1 M28 7 q4 4 8 -2 M12 25 q5 3 8 -1',p[2],2.2);
}
function paintWing(look){
  const p=plumes[look.coat];
  art('M14 5 Q8 -23 -25 -17 Q-51 -14 -59 0 Q-60 6 -46 5 Q-60 17 -45 18 L-34 16 Q-40 24 -30 24 Q-6 25 14 5Z',grad(-20,21,p[0],p[4],p[2]));
  line('M-47 5 L-29 0 M-35 16 L-22 11 M-37 -9 Q-18 -19 -6 -11',p[2],2.5);
  line('M-34 -11 Q-22 -16 -14 -15',p[3],2.6);
  if(look.coat===5)art('M-48 -9 Q-41 4 -38 16 L-29 15 Q-31 0 -40 -13Z M-23 -16 L-13 -16 Q-5 -7 -3 13 L-13 19 Q-12 3 -23 -16Z',paper,null);
  wingPattern(look.coat);
}
function paintScarf(look){
  const scarf=Wardrobe.colours[look.colour][4];
  art('M3 -10 Q-16 -20 -33 -11 T-77 -15 L-76 5 Q-55 17 -36 7 T4 9Z',scarf,ink,3);
  art('M-66 -10 L-67 8 L-56 10 L-55 -7Z M-40 -8 L-39 8 L-30 4 L-31 -11Z M-17 -13 L-16 3 L-7 6 L-7 -11Z','#fff1b6',null);
  line('M-77 -10 l-7 -3 M-77 -4 l-7 -2 M-77 1 l-8 1',ink,2.4);
}
function paintHead(look,slide){
  const p=plumes[look.coat];
  if(!slide){
    art('M-21 19 Q-1 30 18 23 Q25 30 18 42 Q-1 48 -25 35 Q-28 25 -21 19Z',Wardrobe.colours[look.colour][4]);
    art('M-14 24 L-15 37 L-7 40 L-5 27Z M5 28 L4 42 L12 41 L13 27Z','#fff0b6',null);
  }
  art('M-25 5 C-32 -20 -18 -33 4 -29 Q28 -28 28 1 Q21 29 0 25 L-6 28 L-11 23 Q-16 26 -19 23 L-20 18 Q-30 18 -25 5Z',p[1]);
  art('M-19 2 Q-22 -26 -4 -25 Q21 -21 19 7 Q9 25 -11 16Z',p[3],null);
}
let runningLook;
function turkey(x,y,scale,player,ph,time,pose='run',hurt=0,vy=0) {
  const slide=pose==='slide',air=pose==='jump',idle=pose==='idle',win=pose==='win',ouch=hurt>.35||pose==='sad';
  const wave=sin(ph), bounce=slide?0:air?0:idle||win?sin(time*4)*2:Math.abs(wave)*6;
  const look=runningLook?.player===player?runningLook.look:Wardrobe.look(player),p=plumes[look.coat];
  const racing=!idle||screen==='count';
  if(racing&&runningLook?.look!==look)runningLook={player,look};
  group(x,y,0,scale);
  const stride=slide?0:air?1.3:idle||win?.19:ph;
  leg(stride+PI,air,slide,true);leg(stride,air,slide,false);
  group(0,(slide?-30:-65)-bounce,ouch?-.21:air?-vy*.00014:0);
  // Wide fan of barred feathers, folded back for sliding.
  group(-18,3,(slide?-1.44:-1.04)+.05*sin(ph*2));
  drawFan(look.coat,slide);
  end();
  group(0,0,0,1,slide?.60:1);
  if(racing)(runningLook.body??=paintedPart(-57,-47,115,94,()=>paintBody(look)))();
  else paintBody(look);
  end();
  // Neck and streamer
  const hx=slide?52:28+(air?5:0),hy=slide?-4:ouch?-40:-51+2*sin(ph*2);
  group(hx,hy,slide?.14:ouch?-.24:air?-.05:idle?-.09:.035*wave);
  if(!slide)art('M-15 5 Q-13 30 -32 38 Q-15 60 14 48 L15 3',p[1],ink,3);
  group(-11,slide?9:32,slide?.08:.05+.07*sin(time*13));
  if(racing)(runningLook.scarf??=paintedPart(-91,-23,104,44,()=>paintScarf(look)))();
  else paintScarf(look);
  end();
  // The scarf band and head move together. Keep the hat, eyes and jaw live.
  if(racing&&!slide)(runningLook.head??=paintedPart(-35,-35,70,84,()=>paintHead(look,false)))();
  else paintHead(look,slide);
  group(-4,-18,slide?-.20:sin(ph*2)*.055,1,slide?.57:1);
  if(racing)(runningLook.hat??=paintedPart(-90,-104,172,142,()=>headwear(look,0)))();
  else headwear(look,ph);
  end();
  const blink=(time%3.8>3.68&&!air)||ouch;
  const gaze=blink?0:Math.floor(time*.86)%4===2&&!air&&!slide?-5:5;
  (birdParts[gaze]??=paintedPart(-18,-28,57,45,()=>paintEyes(gaze)))();
  if(look.face){
    if(racing)(runningLook.glasses??=paintedPart(-50,-44,122,84,()=>eyewear(look.face)))();
    else eyewear(look.face)
  }
  // The lower jaw opens on the back beat.
  group(16,9,slide?-.18:0);
  if(!slide&&!ouch){
    group(0,0,0,1,idle?.33:win?.9:.77+.13*wave);
    (birdParts.jaw??=paintedPart(-6,-6,32,37,paintJaw))();
    end()
  }
  (birdParts.beak??=paintedPart(-8,-17,44,28,paintBeak))();
  group(-2,1,slide?1.24:.29+.13*wave,1,slide?.63:1);
  (birdParts.wattle??=paintedPart(-16,-10,26,46,paintWattle))();
  end();
  if(look.face===3){
    group(3,4,-.09);
    art('M2 3 Q-8 -5 -16 2 Q-25 7 -28 -5 Q-35 11 -19 13 Q-4 15 2 8 Q12 16 25 11 Q35 6 30 -4 Q25 5 17 1 Q8 -6 2 3Z','#432237',night,2.4);
    line('M-14 4 L-6 3 M9 3 L16 4','#966055',2);end()
  }
  if(look.face===9){
    oval(12,-1,13,12,grad(-14,10,'#ff6974','#fa173f','#a5002b'),ink,2.9);
    oval(8,-6,4.5,3.2,paper)
  }
  end();end();
  // Front wing
  group(-7,0,(slide?.18:win?1.72:air?.61+.52*sin(time*26):.13+.48*wave),1,slide?.64:1);
  if(racing)(runningLook.wing??=paintedPart(-65,-24,86,55,()=>paintWing(look)))();
  else paintWing(look);
  if(look.coat>=12)wingStars(look.coat,reduced?0:time);
  end();end();end();
}
function mitten(x,y,angle) {
  group(x,y,angle);
  art('M-18 -12 C-1 -27 24 -24 27 -8 Q31 7 16 12 L-7 17 Q-20 16 -18 -12Z','#e52137');
  art('M-5 -13 Q2 -27 11 -26 Q19 -25 13 -14 L10 -8','#f03645',ink,3);
  line('M19 -9 Q26 -3 20 3','#ff8666',3.2);
  box(-24,-14,12,32,4,'#ad1732',ink,3);end()
}
function carrot(x,y,angle){
  group(x,y,angle);
  for(let i=-1;i<=1;i++){
    group(0,-57,i*.62);
    art('M-2 3 C-10 -10 -21 -17 -13 -22 C-17 -34 -3 -44 3 -35 Q14 -36 11 -23 C21 -17 8 -9 2 4Z',i?'#55b536':'#9ed63b',night,3.2);
    line('M0 -1 L-3 -23','#227347',2.8);end()
  }
  art('M-21 -48 C-23 -68 22 -66 21 -47 Q17 -7 5 32 Q0 44 -5 33 Q-18 -13 -21 -48Z',grad(-59,32,'#ffb323','#ff7412','#ed5312'),ink,3.8);
  line('M-13 -45 Q-15 -53 -6 -55 M-12 -38 L-8 -19','#ffe16d',4.3);
  line('M19 -45 L6 -43 M-19 -33 L-8 -31 M15 -24 L6 -23 M-6 20 L1 21','#ce480b',2.7);
  end()
}
// Cache just the painted pieces. Their pivots and joint angles stay live.
// The chef uses a fixed set. The runner holds one outfit at a time.
function paintedPart(x,y,w,h,paintPart){
  const img=sprite(w,h,()=>{c.translate(-x,-y);paintPart()});
  return ()=>c.drawImage(img,x,y,w,h)
}
const chefParts={};
function chef(x,y,ph,t,catching=false,kids=false) {
  const swing=sin(ph), b=Math.abs(swing)*8;
  group(x,y);
  for(const sign of [-1,1]){
    group(0,-46,-sign*.98*swing);
    (chefParts.boot??=paintedPart(-20,-9,56,56,()=>{
      box(-12,-4,26,45,12,'#244066',night,4);
      art('M-11 28 L11 26 Q29 26 29 41 L-11 41 Q-16 39 -11 28Z','#522b2b',night,3.5);
      line('M-10 37 L26 37','#dd9851',3.6);
    }))();
    end()
  }
  group(0,-88-b,catching?.23:.12);
  group(28,-24,-.41-.32*swing);
  (chefParts.sleeve??=paintedPart(-14,-16,80,38,()=>box(-10,-12,71,30,15,paper,night,4)))();
  if(kids){
    group(81,-2,.77+.28*swing);
    (chefParts.snack??=paintedPart(-48,-105,96,151,()=>carrot(0,0,0)))();end()
  }
  (chefParts.mitt??=paintedPart(40,-36,72,70,()=>{
    mitten(75,2,.14);
  }))();
  end();
  (chefParts.coat??=paintedPart(-100,-54,170,112,()=>{
    art('M-46 -9 Q-73 -2 -92 -14 Q-86 2 -71 3 L-85 12 Q-61 14 -46 6Z',paper,night,3);
    art('M-39 -40 Q-56 -22 -51 29 Q-50 47 6 49 C56 52 63 18 48 -10 Q36 -42 18 -46Z',grad(-48,48,'#fffefa','#fff7df','#b6cee5'),night,4);
    line('M25 -20 Q43 0 30 41','#6b7092',2);
    for(let i=0;i<3;i++)oval(21+i*2,-4+i*16,3.5,3.5,gold,ink,2);
  }))();
  group(9,-67,.05*sin(ph*2));
  (chefParts[kids?'happy':'hungry']??=paintedPart(-82,-108,158,166,()=>{
    art('M-38 -10 Q-42 -38 -9 -37 Q24 -41 38 -22 L40 2 Q55 26 34 38 Q2 51 -34 26Z','#ffae75',ink,4);
    art('M-41 -15 Q-48 17 -25 14 L-16 -25Z',ink);
    oval(-32,6,9,11,'#ea8357',ink,2.7);
    // Flour-dusted toque
    group(-4,-21,-.19);
    art('M-30 4 L-35 -18 C-72 -23 -59 -64 -29 -55 C-21 -76 7 -76 17 -59 C49 -69 68 -30 41 -21 L32 1Z',grad(-65,1,'#fffdf2','#fff9ec','#9cb8e0'),night,4);
    line('M-36 -19 Q-28 -18 -24 -26 M-31 -54 Q-23 -42 -14 -43 M17 -58 Q18 -49 12 -44 M39 -22 Q28 -20 26 -27','#8fa8cd',2.8);
    art('M-36 -9 Q-6 -18 35 -11 L35 3 Q3 -5 -34 6Z','#fff6dd',night,3);end();
    // Eyes, moustache, nose
    oval(32,-6,9,12,paper,ink,2.5);oval(12,-5,12,13,paper,ink,2.5);
    oval(36,-5,3.8,4.5,night);oval(17,-4,4.5,5,night);
    line(kids?'M1 -19 Q9 -27 19 -21 M29 -21 Q34 -25 41 -18':'M-2 -20 Q8 -20 22 -12 M31 -12 L42 -22',ink,6);
    if(kids)art('M1 22 Q18 27 36 20 Q21 48 1 22Z',ink,ink,2);
    else oval(18,27,15,7,ink);
    oval(19,30,9,3,'#e74c65');
    art('M26 7 Q41 -2 48 9 Q59 15 62 4 Q67 15 54 19 Q41 22 26 13 Q9 24 -9 17 Q-19 11 -13 3 Q-10 15 2 8 Q11 2 26 7Z','#281723',night,2);
    oval(28,4,14,9.5,'#f56755',ink,3);
    oval(31,.5,5,2.4,'#ffb488');
  }))();
  end();
  (chefParts.tie??=paintedPart(-25,-45,74,40,()=>art('M-21 -41 Q4 -26 38 -33 L31 -23 L44 -9 Q25 -8 23 -22 Q7 -9 0 -16 L13 -25 Q-13 -26 -21 -41Z','#ee1d2f',ink,3)))();
  group(-30,-17,.1+.86*swing-(catching?.45:0));
  (chefParts.arm??=paintedPart(-33,-41,110,79,()=>{
    art('M6 -16 Q-14 -17 -21 -4 Q-26 20 7 21 L30 16 L27 -11Z','#fff6e2',night,4);
    mitten(40,2,-.3);
  }))();
  end();end();end()
}
;
// extras.js
// The top two shelves. All pieces use the same joints as the base costume.
function extraHat(style,colour,ph){
  group(-5,-2,-.09);
  switch(style){
    case 9: // fried egg, slithering over its brim
      art('M-45 1 C-60 -10 -38 -22 -28 -21 C-22 -42 -6 -34 9 -30 Q24 -36 29 -20 C57 -8 42 6 28 2 Q14 -5 7 5 Q-3 14 -11 6 Q-24 -1 -28 9 Q-39 28 -45 1Z',grad(-31,13,'#fffef1','#fff7cb','#efa455'));
      line('M-40 -9 Q-36 -16 -28 -15 M22 -14 Q33 -13 35 -7','#fff',4);
      group(-5,-22+sin(ph)*1.7);
      oval(0,0,20,17,grad(-20,15,'#fff75d','#ffb10c','#eb570d'),'#7a341c',3);
      oval(-7,-7,6.5,4.2,'#fffac7',null,0,-.46);oval(4,-10,2,2,paper);end();
      break;
    case 10: // wizard
      art('M-28 -2 Q-21 -17 -29 -33 L-51 -30 Q-28 -71 -9 -55 Q15 -44 27 -3Z',grad(-53,0,'#af74ff','#503dbc','#291066'));
      art('M-22 -18 L15 -24 L21 -11 L-23 -5Z',colour,ink,2.4);
      box(-9,-21,16,13,2,gold,ink,2);
      art('M-43 6 Q-28 -8 13 -12 Q42 -15 45 -6 Q49 0 20 0 Q7 -1 -36 12 Q-50 13 -43 6Z','#35257e');
      group(-50,-31,.13*sin(ph),.58);art(starLens,gold,ink,4);end();
      twinkle(-11,-39,7,paper);twinkle(0,-30,4,gold);twinkle(-26,-48,4,gold);
      break;
    case 11: // shark with a curved dorsal fin and a mouthful of little teeth
      art('M-20 -25 Q-22 -49 -40 -56 Q-14 -59 -1 -34Z',grad(-54,-25,'#7acedf','#1651a8'));
      art('M-35 8 Q-47 -33 3 -43 C30 -52 57 -21 45 -10 Q15 -12 -9 0 L-25 14Z',grad(-44,6,'#93f1ff','#2389cc','#174387'));
      art('M-32 11 Q-3 -21 48 -16 L43 -8 L38 -1 L32 -10 L26 0 L21 -7 L14 3 L9 -5 L4 5 L-4 0 L-8 10 L-17 6 L-20 17Z',paper,ink,2.6);
      oval(20,-29,8,8,paper,ink,2);oval(22,-28,4,6,ink);oval(23,-30,1.4,1.4,paper);
      line('M-20 -24 L-16 -13 M-13 -28 L-9 -17 M-6 -30 L-3 -20 M39 -23 L41 -22','#123258',2.8);
      break;
    case 12: // flying saucer
      line('M-26 -1 L-24 -16 M18 -1 L18 -14',night,6);
      oval(0,-9,31,14,'#45308b',ink,3);
      group(-4,-21,0,1,1+.035*sin(ph));
      oval(0,-5,28,28,grad(-35,17,'#c1ffff','#44dcea','#1c648c'),ink,3.7);
      line('M-19 -15 Q-13 -29 2 -26',paper,3.8);
      line('M7 -14 Q12 -22 18 -21',ink,3);oval(18,-21,4,4,'#a2ff50',ink,2);
      oval(0,-3,16,14,'#8ef738',ink,2.6);
      for(const side of [-1,1]){oval(side*7,-4,3,6,night,null,0,side*.53);oval(side*6,-6,1,1,paper)}
      end();
      oval(-3,-13,46,11,grad(-23,-2,'#fffaff','#b3b6fa','#6653cd'),ink,3.2);
      for(let k=-2;k<=2;k++)oval(16*k-3,-10-1.1*k*k,4,3.2,(k+Math.floor(ph*2))%2?gold:'#42ffae',ink,1.7);
      break;
    case 13: // dragon
      for(const side of [1,-1]){
        group(0,0,0,side,1);
        art('M19 -21 Q48 -25 52 -46 L48 -5 L36 -11 L33 0 L17 -8Z','#ec3650');
        line('M23 -16 L44 -31 L37 -17','#ffad34',3);
        art('M11 -31 Q26 -36 32 -58 Q38 -43 23 -22Z',grad(-54,-24,paper,gold,'#f16916'));
        end()
      }
      art('M-35 4 Q-32 -36 -10 -41 Q14 -50 31 -21 Q59 -11 42 -3 L13 -3 L-19 9Z',grad(-42,2,'#ff9363','#ec3940','#ab1134'));
      art('M-11 -39 L-9 -54 L0 -41 L8 -53 L13 -37Z',gold);
      oval(1,-23,10,11,'#fff491',ink,2.7);oval(4,-23,2.6,9,night);
      line('M-11 -37 L12 -28 M31 -13 L34 -12',ink,4);
      art('M15 -4 L20 5 L25 -4 M33 -4 L37 3 L40 -4',paper,ink,2.2);
      break;
    case 14: // mirrored disco ball
      oval(0,-24,33,33,grad(-55,4,'#fef1ff','#ff77de','#724cfc','#1adcec'),night,3.8);
      line('M-22 -47 Q-33 -26 -22 -3 M-8 -55 Q-16 -26 -8 6 M8 -55 Q16 -26 8 6 M22 -47 Q33 -26 22 -3 M-27 -41 Q0 -30 27 -41 M-32 -28 Q0 -18 32 -28 M-31 -16 Q0 -6 31 -16','#4a317a',1.8);
      art('M-8 -53 L8 -53 L10 -38 L-10 -38Z M-26 -39 L-14 -36 L-14 -25 L-28 -28Z M13 -22 L26 -23 L24 -16 L13 -13Z','#c9faff',null);
      art('M-10 -35 L11 -35 L10 -24 L-10 -24Z M-30 -25 L-16 -23 L-15 -14 L-28 -18Z','#f9ea78',null);
      art('M-38 3 Q-19 -12 35 -9 L38 1 Q14 -4 -35 12Z',grad(-10,10,'#ffc1ff','#dd2696','#60055d'));
      twinkle(24,-42,11+3*sin(ph),paper);twinkle(-23,-18,8-3*sin(ph),paper);twinkle(0,-33,6,paper);
      break;
  }
  end()
}
function extraGlasses(style){
  group(8,-5,-.095);
  switch(style){
    case 7:
      line('M-24 -2 Q-36 16 -22 26 Q-10 34 -12 15',night,4.8);
      line('M-24 -2 Q-36 16 -22 26 Q-10 34 -12 15',gold,2.4);
      oval(-8,0,16,17,'#63d6f555',night,7.4);
      oval(-8,0,16,17,null,gold,3.8);
      line('M-18 -4 Q-16 -11 -9 -11',paper,3.1);
      oval(-24,4,4,4,gold,ink,2.25);break;
    case 8:
      line('M-37 -5 L-20 -2',night,10);line('M-37 -5 L-20 -2',paper,5);
      box(-26,-15,58,29,5,paper,night,3.6);
      box(-22,-11,22,21,3,'#ff1b41',night,1.8);
      box(6,-11,22,21,3,'#0d9bea',night,1.8);
      line('M-17 1 L-10 -7 M12 1 L19 -7',paper,2.5);break;
    case 9:
      for(const x of [-7,16]){
        group(x,0);
        art('M-8 -8 L-1 -24 L6 -8 Q-1 -13 -8 -8Z M-6 9 L0 21 L6 8Z','#03e4fa',night,1.8);end()
      }
      oval(-24,13,7,7,'#ff4761',ink,2);break;
    case 10:
      line('M-18 21 Q-36 26 -36 10 L-39 -24 L-46 -41',night,11);
      line('M-18 21 Q-36 26 -36 10 L-39 -24 L-46 -41',gold,6);
      box(-55,-47,18,11,3,'#fc3d45',ink,3);
      line('M-36 -2 L-21 -2',night,7);
      const frame='M-23 -15 Q1 -22 28 -17 Q39 -15 32 3 Q29 17 15 11 L5 7 Q-10 21 -23 12 Q-32 5 -23 -15Z';
      art(frame,'#2aacf493',night,9);line(frame,'#35ffc6',4.2);
      line('M-20 -3 L-14 -10 M12 -5 L17 -11',paper,3.1);
      break;
    case 11:
      line('M-37 -5 L-21 -5',night,10);
      art('M-27 -15 Q5 -19 35 -14 L30 6 L12 14 L5 6 L-8 14 L-26 8Z',grad(-14,13,'#13395e','#332559','#8818a3'),night,4);
      line('M-23 -4 L31 -5','#ff3c94',8);
      line('M-22 -5 L31 -6','#feede8',2.2);line('M-18 -11 L-4 -12 M17 -11 L23 -11','#55f4ff',2);
      box(-32,-11,8,19,2,'#35fcff',ink,2.3);break;
    case 12:
      for(const s of [-1,1]){
        group(4,-2,0,s,1);
        art('M-2 4 Q2 -21 39 -25 Q39 -6 30 -2 Q44 12 26 19 L1 7Z',grad(-26,18,'#751fa9','#ff42c8','#632cd3'),night,3.1);
        art('M4 -1 Q17 -12 26 -5 Q20 9 4 3Z','#91fffa',night,2.3);
        line('M9 -11 Q19 -18 31 -19 L26 -12 M20 11 L27 13',gold,2.7);
        oval(30,-9,2.3,2.3,paper);
        end()
      }
      group(4,-8,0,.55);art(starLens,gold,night,3);end();break;
  }
  end()
}
function sprinkleIcing(){
  line('M-6 -63 L-2 -67 M4 -58 L8 -60','#ff328d',3.2);
  line('M2 -71 L6 -68 M-6 -56 L-3 -54','#28c0ff',3.4);
  line('M0 -62 L3 -65 M8 -53 L9 -49','#ffce22',3.2)
}
function extraTail(coat){
  switch(coat){
    case 8:
      art('M-14 -57 Q-1 -48 15 -58 L15 -51 Q0 -41 -14 -50Z','#e5ff98',null);
      for(const x of [-7,1,8])oval(x,x===1?-29:-40,2.25,4.25,ink);break;
    case 9:
      art('M-11 -35 Q1 -29 12 -35 L10 -24 Q1 -19 -11 -23Z','#2d1c21',null);
      line('M-7 -62 L7 -64','#ffea94',2.5);break;
    case 10:
      art('M-14 -56 Q-10 -54 -9 -51 Q-6 -41 -3 -50 Q1 -56 3 -44 Q7 -35 8 -46 L15 -53 L15 -59Z','#fff3e1',null);
      sprinkleIcing();break;
    case 11:
      art('M0 -15 Q-18 -43 -8 -60 L-4 -51 Q-4 -67 5 -72 Q2 -58 10 -57 Q17 -38 0 -15Z','#ffdd29',null);
      art('M0 -23 Q-7 -38 3 -52 L6 -43 L10 -49 Q9 -34 0 -23Z','#fff4ae',null);break;
    case 12:
      art('M6 -73 C-12 -68 -1 -51 10 -59 C-1 -47 -16 -62 -7 -71 Q-1 -76 6 -73Z','#fff5bf',null);
      twinkle(-5,-45,5,'#bffdff');twinkle(5,-31,4,'#ff98df');break;
    case 13:
      art('M-12 -55 L4 -77 L12 -68 L-8 -35Z','#fffaaf',null);
      art('M0 -69 L10 -57 L0 -42 L-9 -56Z','#04afab','#823315',2);
      art('M-5 -56 L0 -66 L5 -58 L0 -53Z','#b4fff8',null);twinkle(-1,-34,6,paper);break;
  }
}
function wingPattern(coat){
  if(coat===8)for(const x of [-39,-23,-7])oval(x,-2,2.5,5,ink,null,0,.4);
  if(coat===9)art('M-50 -8 Q-36 2 -40 16 L-31 16 Q-26 4 -38 -14Z M-24 -16 Q-13 -7 -18 17 L-7 14 Q-1 0 -12 -14Z','#332436',null);
  if(coat===10||coat===12){
    line('M-42 -3 L-38 -6 M-13 0 L-16 -4','#7cfcff',3.7);
    line('M-35 5 L-31 9 M-26 -9 L-22 -6','#ffea52',3.5);
    line('M-23 5 L-20 8 M-11 -2 L-6 -4','#fa2878',3.2)
  }
  if(coat===11)art('M-49 8 L-32 -8 L-34 -1 L-9 -6 L-35 11 L-32 4Z','#ffec71',null);
  if(coat===6||coat===7)wingStars(coat,0)
}
function wingStars(coat,t){
  c.beginPath();
  for(const [x,y] of wingPoints)starPath(x,y,coat>=12?5+2*sin(5*t+x):4);
  c.fillStyle=coat===7?gold:coat===6?'#a7ffed':paper;
  c.fill()
}
const wingPoints=[[-35,1],[-10,-4],[-21,11]];
;
// scenery.js
const W=1440,F=Chase.FLOOR, X=Chase.X;
const sceneryRandom=Chase.rng(926);
const flecks=Array.from({length:76},()=>[sceneryRandom()*1440,sceneryRandom(),sceneryRandom(),sceneryRandom()*TAU]);
const clamp=(n,l,h)=>Math.max(l,Math.min(h,n));
const mod=(n,m)=>((n%m)+m)%m;
// Draw at the requested position directly. The sky can share one fill
// across all its stars without a transform stack for every sparkle.
function starPath(x,y,size){
  const k=size/10,h=13*k;
  c.moveTo(x,y-h);
  c.quadraticCurveTo(x+k,y-2*k,x+size,y);
  c.quadraticCurveTo(x+k,y+k,x,y+h);
  c.quadraticCurveTo(x-k,y+2*k,x-size,y);
  c.quadraticCurveTo(x-k,y-k,x,y-h)
}
function twinkle(x,y,size,color='#fffdcf'){
  c.beginPath();starPath(x,y,size);c.fillStyle=color;c.fill()
}
// Group only the falling flakes. The snow on the ground and the stars in
// the sky keep their original order and positions.
const flurries=[14,18,26,66].reduce((sets,count)=>{
  const bands=Array.from({length:6},()=>[]);
  for(const flake of flecks.slice(0,count))bands[Math.floor(flake[2]*6)].push(flake);
  sets[count]=bands;
  return sets
},{});
function snowfall(t,height,scroll=0,title=false) {
  if(reduced)t=scroll=0;
  const bands=flurries[title?66:lighterPaint?14:phoneZoom>1?18:26];
  c.fillStyle='#f8fbff';
  for(let i=0;i<bands.length;i++){
    if(!bands[i].length)continue;
    const opacity=(i+.5)/bands.length;
    c.globalAlpha=title?.36+opacity*.45:.25+opacity*.35;
    c.beginPath();
    for(const [x,y,r,a] of bands[i]){
      const fx=mod(x-18*t+sin(t+a)*r*22-scroll*(r*.14+.04),W+20)-10;
      const fy=mod(y*(height+24)+t*(18+r*47),height+24)-12;
      const size=.88+r*r*3.3;
      c.moveTo(fx+size,fy);c.arc(fx,fy,size,0,TAU)
    }
    c.fill()
  }
  c.globalAlpha=1
}
// Draw the same soft falloff at each footprint size. In particular, a
// jumping turkey only changes the opacity, never the gradient itself.
const shadeArt=lazySprite(224,24,()=>{
  c.translate(112,12);c.scale(1,12/112);
  const g=c.createRadialGradient(0,0,0,0,0,112);
  g.addColorStop(0,'#112565');g.addColorStop(.62,'#22377cc2');g.addColorStop(1,'#20368000');
  oval(0,0,112,112,g)
},1);
function shadow(x,y,w,h=10,alpha=.26) {
  const opacity=c.globalAlpha;
  c.globalAlpha=opacity*alpha;
  c.drawImage(shadeArt(),x-w,y-h,2*w,2*h);
  c.globalAlpha=opacity
}
function fence(x,y,scale) {
  group(x,y,0,scale);
  box(-6,-42,174,12,4,'#514773','#292a57',2);
  box(-5,-47,170,8,4,'#b4d5ff');
  box(-6,-18,174,10,3,'#534679','#282655',2);
  box(-8,-65,16,73,3,'#735877','#2e2d57',2);
  box(-6,-61,5,58,1,'#9b7690');
  box(-11,-68,22,10,5,'#d9edff');
  line('M0 -54 Q81 -14 164 -54','#262950',2.5);
  for(let i=0;i<6;i++){
    const fx=i*27.33,fy=-50+20*(1-((fx-82)/82)**2);
    const glow=c.createRadialGradient(fx,fy,0,fx,fy,12);
    glow.addColorStop(0,'#ffe08fd4');glow.addColorStop(1,'#ffcd5600');
    oval(fx,fy,12,12,glow);oval(fx,fy,2.6,3.6,'#fff4ae');
  }
  end()
}
// Bake the repeated detail once, including the 54 tiny pools of light that
// used to require a separate gradient on every frame.
function sprite(w,h,draw,scale=2){
  const cv=document.createElement('canvas'),target=c;
  cv.width=Math.ceil(w*scale);cv.height=Math.ceil(h*scale);
  c=cv.getContext('2d');
  c.scale(cv.width/w,cv.height/h);c.lineJoin=c.lineCap='round';
  try{draw()}finally{c=target}
  return cv
}
// A title visit should not allocate a full race. Each fixed illustration
// is painted at most once and reused across rounds at its original scale.
function lazySprite(w,h,draw,scale){
  let image;
  return ()=>image??=sprite(w,h,draw,scale)
}
// Keep the artwork for each layer. Stacks and swinging clothes still have
// their own transforms, with no need to repaint the ribbons or embroidery.
const giftArt=Array.from({length:6},(_,i)=>lazySprite(104,112,()=>{
  c.translate(52,108);giftBox(i%3,i>=3)
}));
const clothesArt=[0,1].map(i=>lazySprite(110,104,()=>{
  c.translate(55,20);longJohns(i)
},1.5));
const fenceArt=lazySprite(164*5+28,92,()=>{
  for(let i=0;i<5;i++)fence(14+i*164,76,1)
},1.5);
const starArt=[false,true].map(iced=>lazySprite(88,88,()=>{c.translate(44,44);bakeBiscuit(iced)}));
const powerArt={
  magnet:lazySprite(110,110,()=>bakePower(true),1.5),
  shield:lazySprite(110,110,()=>bakePower(false),1.5)
};
const bridgeArt=lazySprite(256,172,bakeBridge,1.5);
let landscape;
// Hold the moon and mountains still. Only the landmarks, fence and snow
// need to scroll, so the sky needs just one screen of cached artwork.
function prepareLandscape(top,bottom,scale){
  const bh=820+Math.min(-top,360),bw=bh*2.5;
  const visible=W/scale,low=550;
  function strip(w,y,h,paintIt,res=scale*density){
    const layer=document.createElement('canvas'),prev=c;
    layer.width=Math.ceil(w*res);layer.height=Math.ceil(h*res);
    c=layer.getContext('2d');c.scale(layer.width/w,layer.height/h);c.translate(0,-y);
    try{paintIt()}finally{c=prev}
    return layer
  }
  const sky=strip(visible,top,low-top,()=>{
    // The moon is two thirds of the way across the original landscape.
    // Keep it between the timer and the score when the aspect ratio varies.
    const inset=clamp(.67*bw-.64*visible,0,bw-visible);
    c.fillStyle='#092654';c.fillRect(0,top,visible,low-top);
    c.drawImage(village,-inset,820-bh,bw,bh);
    if(top< -360){
      c.fillStyle=grad(-360,-220,'#092654','#09265400');c.fillRect(0,-360,visible,141)
    }
    c.fillStyle=grad(310,550,'#132a5400','#263e8294');c.fillRect(0,310,visible,240)
  });
  // The broad snow gradient has no lettering or fine edges. Keep the
  // extra samples for the characters, obstacles and HUD.
  const snow=strip(1490,516,bottom-515,()=>{
    c.beginPath();c.moveTo(-2,531);
    for(let i=0;i<=1490;i+=5)c.lineTo(i,532+6*sin(3*TAU*i/1490)+3*sin(7*TAU*i/1490));
    c.lineTo(1490,bottom+2);c.lineTo(0,bottom+2);c.closePath();
    paint(grad(527,638,'#dcecff','#adcfff','#8eb7f0','#c6e1fc'));
    c.fillStyle=grad(574,Math.max(804,bottom),'#ffffff00','#ecf8ff','#b0d5ff','#75a6ee');c.fillRect(0,574,1490,bottom-572);
    for(let i=0;i<76;i++){
      const [x,y,r,a]=flecks[i];
      const sy=539+y*(bottom-524),sx=x+25;
      if(i%8===0)twinkle(sx,sy,2+r*5,'#f3fbff');
      else oval(sx,sy,3+r*r*24,.5+r*1.9,i%2?'#ffffff6b':'#628bd836',null,0,-.04)
    }
  },Math.min(.8,scale*density));
  // Leave the immutable sky behind the transparent action canvas. The
  // browser can composite the same pixels without us copying them per tick.
  sky.style.height=100*(low-top)/(bottom-top)+'%';
  sky.style.top='0';
  const horizon=$('horizon');
  horizon.replaceChildren(sky);
  let fixed=null;
  if(steady){
    // Only the lower part needs refreshing when a bridge changes district.
    const edge=Math.max(top,156);
    fixed=strip(visible,edge,bottom-edge,()=>{});
    fixed.style.height=100*(bottom-edge)/(bottom-top)+'%';
    fixed.style.bottom='0';
    horizon.append(fixed)
  }
  return {sky,snow,top,bottom,scale,fixed}
}
function backdrop(scroll,t){
  const scale=phoneZoom>1?1.45:1;
  const top=F-(F+padY)/scale,bottom=F+(height-padY-F)/scale,visible=W/scale;
  if(!village.complete||!village.naturalWidth){
    c.fillStyle='#092654';c.fillRect(0,-padY,W,height);return
  }
  if(!landscape||top!==landscape.top||bottom!==landscape.bottom||scale!==landscape.scale||Boolean(landscape.fixed)!==steady){
    landscape=prepareLandscape(top,bottom,scale)
  }
  c.clearRect(-1,-padY-1,W+2,height+2);
  if(steady){
    const route=run&&!run.practice?run.route:-1;
    if(landscape.route===route&&landscape.pan===scroll)return;
    const previous=c;
    c=landscape.fixed.getContext('2d');
    try{
      c.clearRect(-1,top-1,visible+2,bottom-top+2);
      drawHills(scroll,visible,bottom);
      landscape.route=route;landscape.pan=scroll
    }finally{c=previous}
    return
  }
  group(0,F,0,scale);c.translate(0,-F);
  c.beginPath();
  for(let i=0;i<(lighterPaint?4:8);i++){
    const [x,y,,a]=flecks[i];
    starPath(mod(x,visible),top+(F-top)*y*.42,3+(reduced?0:1.6*sin(t*1.5+a)))
  }
  c.fillStyle='#fff3cc';c.fill();
  drawHills(scroll,visible,bottom);
  end()
}
function drawHills(scroll,visible,bottom){
  const snow=landscape.snow;
  RouteArt.district(scroll,visible);
  for(let x=-mod(scroll*.24,820);x<visible+12;x+=820)c.drawImage(fenceArt(),x-14,464,848,92);
  if(lighterPaint&&!steady)c.imageSmoothingEnabled=false;
  for(let x=-mod(scroll*.56,1490);x<visible;x+=1490)c.drawImage(snow,x,516,1491,bottom-515);
}
function starCookie(x,y,t=0,sc=1,iced=false) {
  if(reduced)t=0;
  const tilt=reduced||steady?0:sin(t*5+x*.006);
  group(x,y,.105*tilt,sc*(iced?1.12:1));
  c.drawImage(starArt[iced?1:0](),-44,-44,88,88);
  if(!steady)twinkle(16,-13,5+3*tilt,'#fffef6');
  if(iced)twinkle(-22,13,5-3*tilt,'#edffff');
  end()
}
function bakeBiscuit(iced){
  const glow=c.createRadialGradient(0,0,11,0,0,43);
  glow.addColorStop(0,iced?'#ffffff':'#ffeb8c');glow.addColorStop(.6,iced?'#46ffffac':'#ffb51a77');
  glow.addColorStop(1,iced?'#1eeaff00':'#ffac1600');
  oval(0,0,43,43,glow);
  const star='M-5 -21 Q0 -30 5 -21 L10 -11 L22 -9 Q31 -8 24 0 L15 8 L17 19 Q18 27 11 23 L0 17 L-11 23 Q-19 27 -17 18 L-15 8 L-24 0 Q-31 -8 -22 -9 L-10 -11Z';
  const edge=iced?'#162d65':'#5e241a';
  group(0,3);art(star,iced?'#175bba':'#bd5414',edge,4.3);end();
  art(star,iced?grad(-25,23,'#fffffe','#7df9ff','#2bbbe7'):grad(-25,23,'#fff595','#ffca2d','#ff9228'),edge,2.9);
  group(0,0,0,.78);line(star,iced?'#fff':'#fff4bd',3.3);end();
  for(const side of [-1,1]){
    oval(5.7*side,0,2.2,3.7,edge);
    oval(10*side,4,2.7,1.8,iced?'#527de1':'#ff7040')
  }
  line('M-3 5 Q0 10 3 5',edge,2.1);
  if(iced){
    group(0,-11);line('M0 -5 V5 M-4 -2.5 L4 2.5 M-4 2.5 L4 -2.5','#2176be',2.2);end()
  }
}
function bakePower(magnet){
  c.translate(55,55);
  const glow=c.createRadialGradient(0,0,33,0,0,55);
  glow.addColorStop(0,'#ffffcb');glow.addColorStop(1,magnet?'#ffb22a00':'#5deeff00');
  oval(0,0,55,55,glow);
  oval(0,1,39,39,magnet?'#f39417':'#2697cf',night,3.8);
  oval(0,-2,36,36,magnet?grad(-35,31,'#ffde50','#ffe7ac','#ffae39'):grad(-35,31,'#69f4ff','#efffff','#61c6fb'),'#fffbd7',3.6);
  if(magnet){
    group(0,-2,.38);
    art('M-24 -21 H-9 V2 A9 9 0 0 0 9 2 V-21 H24 V2 A24 24 0 0 1 -24 2Z',grad(-21,26,'#ff6e53','#ec1e40','#ae1530'),ink,3.6);
    for(const i of [-1,1])box(i*16.5-8,-23,16,12,2,'#fffdf3',ink,2.8);
    line('M-19 -6 V0 Q-19 10 -12 15','#ffac80',3.7);
    end()
  }else{
    const outline='M0 -29 Q11 -20 25 -20 Q26 15 0 29 Q-26 15 -25 -20 Q-11 -20 0 -29Z';
    art(outline,grad(-26,24,'#1cadd2','#2561c6','#233982'),night,3.6);
    group(0,0,0,.83);line(outline,'#92edff',2.8);end();
    line('M0 -13 V13 M-11 -6.5 L11 6.5 M11 -6.5 L-11 6.5','#fffef6',4.5)
  }
  twinkle(25,-28,10,'white')
}
function powerBadge(kind,x,y,size){
  c.drawImage(powerArt[kind](),x-size/2,y-size/2,size,size)
}
// Draw the snow cap and lights once. Tile the same length of timber
// between the two world positions, even after a phone rotates.
function bakeBridge(){
  const wood='#5a3145';
  oval(128,157,52,9,'#5884c463');
  art('M41 25 L64 25 L128 79 L192 25 H215 L128 96Z','#8f504b',wood,4);
  box(113,24,30,132,5,'#91504d',wood,4);
  line('M120 45 V143','#bc7155',4);
  box(107,130,42,23,3,'#346084','#213360',3);
  art('M93 154 Q95 141 110 145 Q120 127 134 140 Q152 132 164 154Z','#e2efff','#789fd0',2);
  c.fillStyle=wood;c.fillRect(0,8,256,26);
  box(1,10,254,19,3,grad(9,29,'#ff8c48','#c23937','#90213d'),wood,2);
  for(const x of [15,241])oval(x,22,3,3,'#ffe1a3',wood,1.6);
  line('M-4 23 Q64 56 128 23 Q192 56 260 23','#255045',5);
  for(let i=0;i<8;i++){
    const x=i*32+16,y=i%4===0||i%4===3?34:42;
    const g=c.createRadialGradient(x,y,0,x,y,17);
    g.addColorStop(.16,'#fffa93');g.addColorStop(1,'#ffc21900');
    oval(x,y,17,17,g);oval(x,y,4,5,'#fffcac','#e8901b',1.5)
  }
  art('M-3 2 Q30 -3 57 2 T116 1 Q137 -3 175 1 Q213 4 259 1 V13 H230 Q226 19 216 14 H187 Q178 27 169 13 H109 Q95 19 86 14 H68 Q62 29 53 13 H-3Z','#b0dfff','#214b7b',3);
  line('M-2 6 Q30 1 57 6 T116 5 Q137 1 175 5 Q213 8 259 5','#fbffff',9)
}
function snowBridge(r,dist){
  const b=r.fork||r.bridge;
  if(!b)return;
  const start=trackX(b.startX-dist),stop=trackX(b.endX-dist),top=F-Chase.DECK;
  if(start>W+30||stop< -34)return;
  c.save();c.beginPath();c.rect(start,top-6,stop-start,178);c.clip();
  for(let x=start+Math.max(0,Math.floor(-start/256))*256;x<stop&&x<W;x+=256){
    c.drawImage(bridgeArt(),x,top-1,256.5,172)
  }
  end();
  for(let i=0;i<2;i++){
    group(i?stop:start,top,0,i?-1:1,1);
    art('M14 4 Q-7 -1 -19 17 L-4 32 H12','#b73435','#55243e',3);
    art('M15 1 Q-13 -4 -25 13 Q-38 28 -22 24 L3 13 L15 13','#fff','#638bc0',2.6);
    end()
  }
  if(b.taken)return;
  const x=trackX(b.pickupX-dist);
  if(x>W+75)return;
  const bob=reduced?0:4*sin(r.time*6);
  if(r.bridge&&!b.up)c.globalAlpha=.38;
  powerBadge(b.topPower,x,top-64+bob,115);
  c.globalAlpha=r.bridge&&b.up?.38:1;
  powerBadge(b.bottomPower,x,F-49+bob,111);
  c.globalAlpha=1
}
function gift(x,y,style=0,layers=Chase.gifts[1]){
  shadow(x+2,y,76*layers[0].sx,12);
  layers.forEach(({sx,sy,bottom},i)=>{
    group(x,y-bottom,0,sx,sy);
    const index=(style+i)%3+(i===layers.length-1?3:0);
    c.drawImage(giftArt[index](),-52,-108,104,112);
    end()
  })
}
function giftBox(style,bow) {
  const [lite,base,shade,rib,bright]=[['#fb5341','#ed1f36','#bc1340','#ffa410','#fff17b'],['#b977ff','#7e32d6','#4f21a0','#ffa711','#fff182'],['#41dfb0','#00a179','#006e66','#ff1c41','#ff8d71']][style];
  box(-43,-65,86,64,5,grad(-64,0,shade,base,base,shade),night,4);
  for(let i=0;i<6;i++){twinkle((i<3?-1:1)*(19+(i%2)*13),-11-(i%3)*15,5,'#ffffff9a')}
  box(-47,-77,94,20,5,grad(-78,-57,lite,base),night,4);
  box(-11,-77,22,75,2,grad(-70,0,bright,rib,bright,rib),ink,3.4);
  line('M-40 -71 L-17 -71 M16 -71 L39 -71','#fff9d6b0',3.5);
  if(!bow)return;
  for(const side of [-1,1]){
    group(0,-79,0,side,1);
    art('M0 0 Q10 -26 26 -19 C40 -10 25 5 0 0Z',rib,ink,3.5);
    art('M9 -3 Q22 -17 24 -11 Q25 -5 9 -3Z',shade,ink,2.2);
    line('M7 -10 Q19 -24 27 -16',bright,3.4);end()
  }
  box(-8,-88,16,14,5,bright,ink,3)
}
function washing(x,y,t=0,{pairs,post}=Chase.lines[0],sz=1,posts=true) {
  group(x,y,0,sz);
  if(posts)for(const sign of [-1,1]){
    shadow(sign*post,-6,24,7);
    box(sign*post-5,-216,10,207,4,'#836279','#413059',2.5);
    box(sign*post-4,-210,3,197,2,'#c49689');
    oval(sign*post,-215,9,8,'#e0edff','#372755',2);
    oval(sign*post,-9,15,6,'#ebf8ff');
  }
  group(0,0,0,post/101,1);
  line('M-102 -203 Q0 -146 102 -203',night,5);
  line('M-102 -204 Q0 -147 102 -204','#f8d398',2);
  end();
  const sag=dx=>-175-28*(dx/post)**2;
  for(const sign of [-1,1]){
    const dx=sign*(post-32);
    group(dx,sag(dx),.13*sign+.06*sin(5*t),sign,1);
    art('M-15 2 L15 -6 L15 37 Q33 47 27 58 Q23 71 4 62 L-11 54 Q-16 51 -15 38Z','#059259',night,3.5);
    art('M-14 22 L14 15 L14 23 L-14 30Z M-14 36 L13 30 L13 38 L-14 44Z M15 40 Q32 48 25 58 L14 60 Q20 53 15 40Z','#efffbf',null);
    box(-19,-4,37,14,4,paper,night,3);box(-6,-10,7,16,2,'#ffbc51',ink,2);end();
  }
  for(let i=0;i<pairs;i++){
    const dx=(2*i-pairs+1)*57;
    group(dx,sag(dx),-.09*dx/post+.045*sin(6*t+i));
    c.drawImage(clothesArt[i%2](),-55,-20,110,104);
    end()
  }
  end()
}
function longJohns(green){
  // Long festive pants. The bottom edge leaves a low tunnel.
  const cloth=green?grad(0,76,'#41dfb0','#009576','#006254'):grad(0,76,'#ff5947','#ed1735','#c31844');
  art('M-46 0 Q0 8 46 0 L48 70 Q25 79 9 74 L0 43 L-8 74 Q-30 78 -47 70Z',cloth,night,4);
  line('M-21 17 L-25 41 M22 17 L25 41',green?'#005a55':'#b61136',2.8);
  art('M-49 -7 Q0 1 49 -7 L49 8 Q0 16 -49 8Z',paper,night,3.3);
  for(const sign of [-1,1]){
    group(0,0,0,sign,1);
    box(5,64,46,15,4,paper,night,3.1);
    box(31,-16,8,21,2,'#ffa837',ink,2);
    group(28,38,0,.84);
    for(let a=0;a<6;a++){group(0,0,TAU*a/6);line('M0 0 L0 -16 M-4 -11 L0 -7 L4 -11',paper,2.2);end()}
    end();end()
  }
}
function heartCarrot(x,y,t=0,radius=91) {
  group(x,y+3*sin(t*7));
  const glow=c.createRadialGradient(0,0,15,0,0,radius);
  glow.addColorStop(0,'#fffdd8');glow.addColorStop(.38,'#ffed8fe6');glow.addColorStop(1,'#ffc42e00');
  oval(0,0,radius,radius,glow);
  for(let i=0;i<5;i++){
    const a=TAU*i/5+.26;
    twinkle(66*cos(a),61*sin(a),7+3*sin(t*9+i*2))
  }
  carrot(-17,16,.78+.05*sin(6*t));
  group(24,21);
  oval(0,1,25,24,night);
  heart(0,2,true,1.13);
  end();end()
}
function cue(x,y,down,t){
  group(x,y+4*sin(t*6));
  oval(0,2,26,26,'#1b2550',night,3);
  oval(0,-1,25,25,down?'#1e86ce':'#26975e',paper,3);
  group(0,-1,down?PI:0);
  art('M-6 14 L-6 0 L-15 0 L0 -16 L15 0 L6 0 L6 14Z',paper,night,2.2);end();end();
}
const heartArt=[false,true].map(live=>lazySprite(46,42,()=>{
  c.translate(23,21);
  const d='M0 16 C-6 11 -23 0 -17 -11 Q-11 -22 0 -11 Q12 -22 17 -11 C23 0 5 13 0 16Z';
  art(d,live?grad(-14,14,'#ff5a57','#ee1c3a','#c30c3c'):'#304577',live?'#fff3d9':'#6c85a9',2.8);
  if(live)line('M-12 -6 Q-11 -11 -6 -10','#ffdbbc',3.5)
}));
function heart(x,y,live,s=1){
  c.drawImage(heartArt[live?1:0](),x-23*s,y-21*s,46*s,42*s)
}
;
// routes.js
// The foreground props have bright ink and snow shadows. The distant
// landmarks use the village's blue shadows and pass behind the fence.
const RouteArt=(()=>{
  // Match the maximum chase buffer scale.
  const prop=(w,h,draw)=>lazySprite(w,h,draw,1.4);
  const blue='#202851',mint='#29b580',red='#e3233d',cream='#fff5dc';
  function ribbon(x,y,scale=1){
    group(x,y,0,scale);
    for(const sign of [-1,1]){
      group(0,0,0,sign,1);
      art('M0 1L18 28L20 18L33 16L8 -1Z','#b70b31',ink,2.7);
      art('M0 1Q-32 -25 -32 -5Q-33 16 0 4Z',red,ink,2.8);
      line('M-25 -6Q-19 -10 -8 -2','#ff9673',3);
      end()
    }
    box(-7,-7,14,15,5,'#ff3a39',ink,3);end()
  }
  const pudding=prop(110,112,()=>{
    c.translate(55,56);
    oval(0,0,45,45,grad(-45,45,'#f39a46','#a34429','#592236'),ink,4);
    for(const [x,y] of [[-31,4],[-17,24],[1,13],[21,27],[30,4],[-5,35]]){
      oval(x,y,5,6,'#502039');oval(x-1.4,y-2,2,2,'#ffba5d')
    }
    art('M-45 -6Q-42 -46 -3 -46Q35 -50 45 -12Q49 9 36 6C25 6 33 -8 22 -7C11 -7 18 14 5 15C-8 17 -2 -3 -15 -4C-21 -4 -21 9 -34 9Q-46 8 -45 -6Z',grad(-28,12,'#fffdf0','#ffe7af'),ink,3.4);
    line('M-34 -12Q-29 -29 -11 -31','#fff',6);hollySprig(0,-28,1.23)
  });
  const train=prop(194,120,()=>{
    c.translate(97,116);
    box(-88,-40,176,23,8,'#d71e34',ink,4);
    box(-75,-73,85,42,10,grad(-73,-37,'#51ecc8','#08947d','#105d65'),ink,4);
    box(-78,-76,17,50,8,gold,ink,3);
    box(-49,-91,19,21,4,red,ink,3);
    box(-56,-103,34,13,4,gold,ink,3);
    box(3,-91,72,60,5,red,ink,4);
    box(14,-78,48,30,5,'#8eeaf8',ink,3);
    line('M22 -57L34 -72M42 -59L51 -70',paper,4);
    box(-6,-102,91,15,7,'#038265',ink,4);
    art('M-7 -99Q-8 -111 15 -110L71 -110Q86 -111 86 -100Q74 -96 64 -100Q55 -90 38 -101L8 -98Z',paper,ink,2.3);
    oval(-83,-54,9,11,'#ffed8a',ink,3);hollySprig(39,-33,.86)
  });
  const wheel=prop(40,40,()=>{
    c.translate(20,20);
    oval(0,0,17,17,blue,ink,3);oval(0,0,12,12,red,cream,2);
    line('M-10 0H10M0 -10V10',cream,2.4);oval(0,0,4,4,gold,ink,2)
  });
  const bell=prop(84,101,()=>{
    c.translate(42,12);
    oval(0,72,10,11,'#e07522',ink,3);
    art('M-31 59Q-22 54 -23 29Q-22 4 0 4Q22 4 23 29Q23 51 31 59L37 68Q0 78 -37 68Z',grad(3,71,'#fff588','#ffb615','#f48113'),ink,4);
    line('M-14 33Q-13 20 -6 17','#fffcdc',6);
    line('M-31 58Q0 65 31 58 M-25 51Q0 56 25 51','#974019',3);
    ribbon(0,0,.83)
  });
  const bells=prop(338,248,()=>{
    c.translate(169,243);
    for(const sign of [-1,1]){
      const x=sign*154;
      box(x-6,-220,12,216,5,'#1b7568',ink,3);
      oval(x,-5,16,6,paper);oval(x,-221,10,10,gold,ink,3)
    }
    line('M-154 -213 Q0 -154 154 -213',ink,15);
    line('M-154 -213 Q0 -154 154 -213',mint,9);
    for(let i=-4;i<=4;i++){
      const y=-183-i*i*1.72;
      oval(i*36,y+4,5,6,i%2?red:gold,ink,2)
    }
  });
  // Use the actual posts from the course. Paint stripes and bows once
  // per size, with a different silhouette for each slide length.
  function hangingArt(type,top,height,paint){
    return Chase.routes.find(area=>area.type===type).spans.map(shape=>{
      const width=2*shape.post+54;
      const art=prop(width,height,()=>{
        c.translate(width/2,-top);
        paint(shape)
      });
      return ()=>c.drawImage(art(),-width/2,top,width,height)
    })
  }
  function peppermint(x,y){
    group(x,y);
    oval(0,0,19,19,cream,ink,3);
    for(let i=0;i<6;i++){
      group(0,0,i*TAU/6);
      art('M0 0 Q-4 -10 0 -17 Q6 -17 9 -14 Q1 -11 0 0Z',red,null);end()
    }
    oval(-6,-8,5,2,'#fff9dfaf',null,0,-.5);end()
  }
  const arches=hangingArt('arch',-239,245,({count,post})=>{
    const width=2*post/count;
    for(let i=0;i<count;i++){
      const w=width/2,y=count===3&&i===1?-178:-165;
      group(-post+w+i*width,0);
      const d='M'+(-w)+' -12 V'+(y+38)+' q0 -38 38 -38 H'+(w-38)+' q38 0 38 38 V-12';
      line(d,ink,34);line(d,paper,26);
      c.setLineDash([18,21]);c.lineCap='butt';
      line(d,(i+count)%2?red:'#09996b',26);
      c.setLineDash([]);c.lineCap='round';
      if(count===2){
        hollySprig(0,y-16,1.12);peppermint(0,y+33)
      }else{
        ribbon(0,y-18,count===1?1.24:.89);
        group(0,y+36,0,count===1?1.12:.93);
        art(starLens,gold,ink,3);end()
      }
      end()
    }
    for(let i=0;i<=count;i++){
      const x=-post+i*width;
      box(x-19,-22,38,20,6,mint,ink,3.5);
      oval(x,-4,23,5,'#e3efff');
      if(i&&i<count)peppermint(x,-141);
      else hollySprig(x+(i?-10:10),-148,.82)
    }
  });
  // Icing, ribbons, snow caps and reflections are baked once at startup.
  // Only the whole biscuit and the suspended ornaments move during play.
  const gingerbread=prop(148,158,()=>{
    c.translate(74,151);
    const dough='M-24 -85 C-56 -117 -20 -146 1 -142 C35 -144 53 -109 25 -85 L46 -93 C67 -98 75 -71 56 -62 L32 -52 L48 -27 C64 -4 35 10 21 -5 L0 -27 L-21 -6 C-39 11 -62 -10 -50 -27 L-32 -52 L-54 -62 C-74 -70 -67 -98 -46 -93Z';
    group(0,3);art(dough,'#964620',ink,5);end();
    art(dough,grad(-142,0,'#ffbe60','#dc7627','#ed9638'),ink,4);
    const icing='#fff8e7';
    line('M-30 -110 Q-22 -140 8 -136 Q28 -132 32 -114 M-43 -88 Q-39 -79 -50 -79 L-47 -68 M43 -88 Q39 -79 50 -79 L47 -68 M-41 -29 Q-32 -32 -34 -23 Q-24 -28 -25 -16 M41 -29 Q32 -32 34 -23 Q24 -28 25 -16',icing,4.6);
    for(const sign of [-1,1]){
      oval(sign*13,-112,4,6,ink);oval(sign*13-1,-114,1.3,1.8,icing);
      oval(sign*22,-103,6,3.2,'#ec6440')
    }
    line('M-11 -102 Q1 -87 12 -102',icing,4.1);
    group(0,-79,-.1,.72);art('M0 0 Q-38 -27 -30 0 Q-37 28 0 0 Q36 28 31 0 Q36 -29 0 0Z','#00b078',ink,4);
    oval(0,0,9,9,'#67df9e',ink,3);end();
    for(const y of [-60,-43]){
      oval(0,y,6,6,red,ink,2);oval(-2,y-2,2.2,1.8,cream)
    }
  });
  const sleigh=prop(246,144,()=>{
    c.translate(123,139);
    const rails='M-48 -39L-62 -6 M44 -39L53 -6 M-89 -30C-122 -43 -123 -4 -82 -5H89L108 -13';
    line(rails,ink,13);line(rails,gold,7);
    group(36,-54,.13,.76);giftBox(2,true);end();
    group(-27,-53,-.24,.65);giftBox(1,true);end();
    group(70,-102,.37,.93);
    line('M0 13V-10 C0 -34 29 -26 24 -9',ink,15);line('M0 13V-10 C0 -34 29 -26 24 -9',paper,10);
    line('M-4 -1L4 -7 M2 -14L-3 -20 M11 -26L12 -19 M20 -14L29 -15',red,4);end();
    art('M-94 -81Q-76 -75 -68 -57H55Q78 -60 71 -87Q103 -88 98 -65L88 -29Q81 -18 54 -18H-57Q-87 -19 -94 -81Z',grad(-80,-15,'#ff6348','#df1b33','#8e1033'),ink,4);
    const trim='M-87 -70C-114 -61 -108 -98 -85 -83Q-76 -78 -68 -59H54Q73 -61 73 -84Q97 -98 99 -76';
    line(trim,ink,13);line(trim,gold,7);
    line('M-65 -31H62','#ff9147',4);hollySprig(0,-44,1.3)
  });
  function ornament(fill,shade){
    return prop(90,116,()=>{
      c.translate(45,65);
      oval(0,-46,8,11,null,ink,6);oval(0,-46,8,11,null,gold,2.8);
      box(-12,-45,24,15,4,gold,ink,3);
      oval(0,0,39,41,grad(-40,41,fill,shade,'#611c57'),ink,4);
      line('M-37 -6Q0 12 37 -6 M-35 10Q0 28 35 10',gold,4);
      line('M-28 -13Q-26 -25 -14 -28','#ffffffce',6);
      for(let i=-1;i<=1;i++)twinkle(i*22,10-i*i*3,5,'#fff');
      hollySprig(0,-39,.78)
    })
  }
  const baubleArt=[ornament('#ff9270','#e81a4f'),ornament('#b48cff','#5e37bd'),ornament('#6df8db','#198481'),ornament('#fff386','#f88912')];
  // All four garlands and the sign share the same pair of poles.
  // Store just the painted strip across the top of each opening.
  const stripedPole=prop(52,252,()=>{
    c.translate(26,246);
    line('M0 -8 V-220',ink,22);line('M0 -8 V-220',paper,15);
    for(let y=-22;y>-216;y-=27){
      group(0,y);line('M-4 4 L4 -4',red,7.3);end()
    }
    oval(0,-224,14,14,gold,ink,3);
    oval(-4,-229,5,4,'#fff6b0');
    oval(0,-5,23,6,'#e9faff')
  });
  function poles(x){
    c.drawImage(stripedPole(),-x-26,-246,52,252);
    c.drawImage(stripedPole(),x-26,-246,52,252)
  }
  const garlands=hangingArt('baubles',-246,74,({post,count})=>{
    const d='M'+(-post)+' -218Q0 -186 '+post+' -218';
    line(d,ink,23);line(d,'#096047',16);line(d,'#3caf71',6);
    const pieces=count+2;
    for(let j=-pieces;j<=pieces;j++){
      const x=j*(post-20)/pieces,y=-202-16*(x/post)**2;
      if(j%2)hollySprig(x,y,1);else oval(x,y,6,7,'#fff5ae',ink,2)
    }
  });
  const post=lazySprite(314,176,()=>{
    c.translate(157,257);
    box(-142,-213,284,105,13,'#77312a',ink,5);
    box(-138,-207,276,88,10,grad(-210,-115,'#179879','#05645e','#154759'),gold,4);
    art('M-144 -211Q-151 -236 -113 -228Q-87 -239 -55 -225Q-24 -239 4 -226Q35 -232 55 -223Q81 -237 108 -226Q151 -232 145 -211Q114 -195 90 -208L1 -206Q-11 -194 -32 -208L-105 -206Q-127 -191 -144 -211Z','#f6feff',ink,3);
    // The route announcement names the North Pole. A large slide symbol
    // stays legible as the sign rushes past.
    for(const side of [-1,1]){
      twinkle(side*86,-162,17,gold);
      twinkle(side*112,-177,7,cream)
    }
    const slide='M-38 -189L0 -173L38 -189M-38 -160L0 -144L38 -160';
    line(slide,'#093d48',21);line(slide,cream,13);
    hollySprig(0,-212,1.47);ribbon(0,-113,.82)
  });
  function draw(o,x,t,dist,scale){
    group(x,F,0,scale);
    const turn=reduced?0:-dist/175;
    if(o.type==='pudding'||o.type==='gingerbread'){
      const {count,gap,scale:unit}=o.shape;
      for(let i=0;i<count;i++){
        group((i-(count-1)/2)*gap,0,0,unit);
        if(o.type==='pudding'){
          shadow(0,-1,55);
          const roll=turn-i*.65;
          group(0,-48+1.5*sin(roll*2),roll);c.drawImage(pudding(),-55,-56,110,112);end()
        }else{
          shadow(0,-1,65);
          group(0,0,reduced?0:.053*sin(t*6+i*2));c.drawImage(gingerbread(),-74,-151,148,158);end()
        }
        end()
      }
    }else if(o.type==='train'){
      shadow(0,-1,103);
      c.drawImage(train(),-97,-116,194,120);
      for(let j=-1;j<=1;j++){
        group(j*54,-18,turn*2.3);
        c.drawImage(wheel(),-20,-20,40,40);end()
      }
    }else if(o.type==='bells'){
      c.drawImage(bells(),-169,-243,338,248);
      for(let i=-1;i<=1;i++){
        group(96*i,-177-i*i*13,reduced?0:.15*sin(t*6+i));
        c.drawImage(bell(),-42,-12,84,101);end()
      }
    }else if(o.type==='sleigh'){
      shadow(0,-1,117);c.drawImage(sleigh(),-123,-139,246,144)
    }else if(o.type==='baubles'){
      const {count,post}=o.shape;
      poles(post);garlands[count-1]();
      const gap=count===1?0:2*(post-69)/(count-1);
      for(let i=0;i<count;i++){
        const dx=(i-(count-1)/2)*gap;
        const size=count===1?1.13:count===4?.93:1;
        const sway=reduced||steady?0:.095*sin(t*4.3+i);
        group(dx,-201-16*(dx/post)**2,sway,size);
        c.drawImage(baubleArt[(i+count+1)%4](),-45,-13,90,116);end()
      }
    }else if(o.type==='post'){poles(133);c.drawImage(post(),-157,-257,314,176)}
    else if(o.type==='arch')arches[o.shape.count-1]();
    end()
  }
  function pine(x,s){
    group(x,0,0,s);
    box(-10,-75,20,78,3,'#483053');
    for(let i=0;i<3;i++){
      group(0,-30-53*i,0,1-i*.19);
      art('M0 -139 Q-41 -49 -89 -6Q-58 3 -34 -9Q-7 11 23 -3Q50 12 89 -6Q31 -48 0 -139Z',grad(-125,7,'#166675','#0c365a'),blue,4);
      art('M0 -139Q-31 -71 -69 -32Q-51 -23 -31 -43Q-11 -26 0 -57Q25 -18 43 -37L64 -32Q24 -99 0 -139Z',grad(-120,-29,'#fff2ed','#81b5ec'),blue,2.5);
      for(let j=-2;j<=2;j++)oval(j*23,-19+5*sin(j+i),4.8,5.2,j%2?'#ffe8a3':'#ff7679');
      end()
    }
    end()
  }
  function lamp(x){
    group(x,0);
    box(-6,-191,12,190,3,'#2b3560',blue,3);
    const g=c.createRadialGradient(0,-196,6,0,-196,76);
    g.addColorStop(0,'#fff6a5b0');g.addColorStop(1,'#ffc25200');
    oval(0,-196,76,76,g);
    art('M-24 -218L24 -218L15 -166L-15 -166Z',grad(-212,-168,'#fffacc','#ffbb41'),blue,5);
    line('M0 -219V-166',blue,3);
    art('M-35 -217Q0 -279 35 -217Z','#d8edff',blue,4);
    ribbon(0,-146,.8);end()
  }
  function house(x,s){
    group(x,-9,0,s);
    box(36,-205,29,75,4,'#865167',blue,3);
    box(-75,-135,150,132,5,'#a34f42',blue,4);
    art('M-96 -122L0 -216L96 -122Z','#874668',blue,4);
    line('M-97 -124L0 -215L97 -124','#f2f5ff',18);
    for(let i=-3;i<=3;i++)oval(i*24,-127,6,10,i%2?'#ff8d88':'#ffeb9a',blue,2);
    for(let i=-1;i<=1;i++)box(i*44-13,-95,26,38,5,'#ffda84',blue,4);
    group(0,-160,0,.9);art(starLens,gold,blue,3);end();end()
  }
  function sweet(x,h,colour,lean){
    group(x,-6,lean);line('M0 0V-156','#accce9',12);group(0,-h,0,1.08);
    oval(0,0,52,52,'#fff5ed',blue,4);
    for(let i=0;i<6;i++){
      group(0,0,i*TAU/6);
      art('M0 0Q7 -42 32 -38Q45 -26 48 -12Q19 -29 0 0Z',colour,null);end()
    }
    line('M-38 -18Q-29 -38 -10 -40','#fff',4);
    end();end()
  }
  function bakery(x,s){
    group(x,0,0,s);
    box(-72,-141,144,144,6,'#a55234',blue,4);
    art('M-97 -130L0 -239L97 -130Z','#bf6c41',blue,4);
    line('M-96 -132L0 -235L95 -132','#fff3e8',19);
    line('M-74 -132 Q-56 -99 -38 -132 Q-19 -99 0 -132 Q19 -99 38 -132 Q56 -99 74 -132','#fff7e2',7);
    for(let i=0;i<6;i++){
      group(0,-165,i*PI/3);line('M0 0V-17',cream,5);end()
    }
    box(-23,-83,46,90,18,'#245665',cream,6);
    for(const side of [-1,1]){
      box(side*49-13,-87,26,43,8,'#ffc95e',cream,5);
      for(let i=0;i<3;i++)oval(side*(21+i*27),-184+i*29,9,9,[red,'#4bd49b',gold][i],blue,2)
    }
    end()
  }
  function mail(x,s){
    group(x,0,0,s);
    box(-13,-133,26,140,4,'#be273d',blue,3);
    for(let j=0;j<4;j++){group(0,-15-j*30);line('M-7 4 L7 -5',cream,9);end()}
    box(-53,-170,112,76,18,'#a72d44',blue,4);
    box(-59,-171,56,78,16,'#e44646',blue,3);
    box(-50,-145,38,8,4,blue);
    line('M29 -134V-207',blue,8);box(27,-212,40,23,3,gold,blue,3);
    line('M-50 -168 Q-32 -180 -6 -168 T47 -168','#fff7ee',13);
    box(8,-145,36,27,3,cream,blue,2);
    line('M10 -141L26 -129L43 -141',blue,2.8);end()
  }
  function skis(x){
    group(x,-19,.17);
    for(const side of [-1,1]){
      group(0,0,side*.31);
      line('M0 0V-183Q0 -209 17 -208',blue,26);
      line('M0 0V-183Q0 -209 17 -208',side===1?'#dc414e':'#338eac',17);
      line('M-6 -143H6M-6 -158H6',cream,6);end()
    }
    ribbon(0,-72,1.28);end()
  }
  // These distant decorations never exceed 82% of their design size.
  const landmark=(w,h,draw)=>lazySprite(w,h,draw,1);
  const scenery=[
    landmark(370,275,()=>{c.translate(186,273);pine(-108,.69);pine(92,.8);pine(-24,1.06)}),
    landmark(382,275,()=>{
      c.translate(191,271);lamp(-115);lamp(115);
      line('M-115 -157Q0 -73 115 -157',blue,5);
      for(let i=-3;i<=3;i++)oval(29*i,-111-i*i*2.6,6,9,i%2?'#ffac65':'#fff3ba',blue,2);
      oval(-7,-46,42,45,'#b3daff',blue,3);oval(-6,-109,32,31,'#e5f3ff',blue,3);
      box(-36,-150,60,16,7,'#204566',blue,3);box(-28,-177,44,33,6,'#204566',blue,3);
      oval(0,-114,3,4,blue);oval(16,-114,3,4,blue);art('M5 -105L41 -102L4 -96Z','#ff9034',blue,2);
      box(-39,-89,69,15,6,'#f35b58',blue,3)
    }),
    landmark(380,254,()=>{c.translate(190,252);house(96,.82);house(-69,1.02)}),
    landmark(370,281,()=>{c.translate(185,278);sweet(-81,145,'#ce4062',-.15);sweet(72,151,'#18a48c',.21);sweet(-7,202,'#d32c50',.08)}),
    landmark(401,269,()=>{c.translate(200,265);bakery(-98,.76);bakery(64,1);sweet(-34,96,'#f05780',-.12)}),
    landmark(382,284,()=>{
      // Tree decorations keep the playable bauble row easy to pick out.
      c.translate(191,278);pine(-119,.79);pine(103,.88);pine(-5,1.1);
      group(-5,-244,0,1.12);art(starLens,gold,blue,3);end();
      for(const [x,y,k] of [[-21,-173,0],[24,-128,3],[-48,-97,1],[51,-80,2],[-109,-124,3],[111,-136,0]]){
        group(x,y,0,.41);c.drawImage(baubleArt[k](),-45,-13,90,116);end()
      }
    }),
    landmark(390,268,()=>{c.translate(195,264);house(96,.89);pine(-102,1.03);skis(-27)}),
    landmark(375,284,()=>{c.translate(187,280);pine(-89,.99);mail(53,1.13);mail(-44,.73)})

  ];
  // Alternate groups with quieter gaps and smaller landmarks further back.
  const depths=[1,.68,.86,.72,1.05,.65],spacing=[0,-33,85,0,35,-55];
  function district(scroll,width){
    if(!run||run.practice)return;
    const step=558,pan=scroll*.165,phase=mod(pan,step);
    const age=run.time-run.entered;
    const fade=steady?1:run.fork?run.fork.time-run.time:run.entered?age:1;
    let index=Math.floor(pan/step);
    for(let x=90-phase;x<width+233;x+=step,index++){
      const j=index%depths.length,depth=depths[j];
      const art=scenery[j===1||j===5?0:run.route]();
      const w=art.width*.78*depth,h=art.height*.78*depth;
      c.globalAlpha=(.48+.38*depth)*clamp(fade/.66,0,1);
      c.drawImage(art,x+spacing[j]-w/2,529-h,w,h)
    }
    c.globalAlpha=1
  }
  return {draw,district}
})();
;
// sound.js
/* A small original bell-and-bass score, made locally after the first gesture. */
const AudioGame=(()=>{
  let ctx,master,background,duck,effects,step=0,next=0;
  const defaults={music:35,effects:55},mix={...defaults},last={...defaults};
  let restore={...defaults};
  const silent=()=>!mix.music&&!mix.effects;
  const valid=n=>Number.isInteger(n)&&n>=0&&n<=100;
  try{
    const saved=JSON.parse(localStorage.getItem('dgs-mix-v1'));
    if(saved){
      for(const k of Object.keys(mix)){
        if(valid(saved.mix?.[k]))mix[k]=saved.mix[k];
        if(valid(saved.last?.[k])&&saved.last[k])last[k]=saved.last[k];
        if(valid(saved.restore?.[k]))restore[k]=saved.restore[k]
      }
    }else if(localStorage.getItem('dgs-mute')==='1')mix.music=mix.effects=0
  }catch{}
  let finish;
  function hushChef(){
    if(finish){finish.disconnect();finish=null}
  }
  // A soft oven bell and a pair of warm notes matching the speech bubble.
  function supper(){
    hushChef();
    finish=ctx.createGain();finish.gain.value=.62;finish.connect(effects);
    for(const [n,delay,vol] of [[76,0,.18],[64,.15,.21],[67,.92,.24],[72,1.32,.21]]){
      tone(freq(n),freq(n),delay,.92,vol,'sine',finish,.045);
      tone(freq(n+12),freq(n+12),delay,.65,vol*.17,'sine',finish,.046)
    }
  }
  function wake(){
    if(silent())return;
    try {
      if(!ctx) {
        const AC=window.AudioContext||window.webkitAudioContext;
        if(!AC)return;
        ctx=new AC();
        master=ctx.createGain();master.gain.value=.42;master.connect(ctx.destination);
        effects=ctx.createGain();effects.gain.value=mix.effects/100;effects.connect(master);
        duck=ctx.createGain();duck.gain.value=1;duck.connect(master);
        background=ctx.createGain();background.gain.value=mix.music/100;background.connect(duck)
      }
      if(ctx.state==='suspended'||ctx.state==='interrupted')ctx.resume().catch(()=>{});
    } catch{}
  }
  function apply(persist=true){
    wake();
    if(!mix.effects)hushChef();
    if(master){
      const now=ctx.currentTime;
      effects.gain.setTargetAtTime(mix.effects/100,now,.009);
      background.gain.setTargetAtTime(mix.music/100,now,.018)
    }
    if(persist)try{localStorage.setItem('dgs-mix-v1',JSON.stringify({mix,last,restore}))}catch{}
  }
  function restoreDefaults(){
    for(const target of [mix,last,restore])Object.assign(target,defaults);
    apply(false);
    try{
      localStorage.removeItem('dgs-mix-v1');localStorage.removeItem('dgs-mute');
      return true
    }catch{return false}
  }
  function volume(part,value){
    if(!Object.hasOwn(mix,part)||!valid(value))return;
    if(value)last[part]=value;
    mix[part]=value;
    if(silent())restore={...last};
    apply()
  }
  function toggle(part){volume(part,mix[part]?0:last[part])}
  function mute(){
    if(silent())Object.assign(mix,restore);
    else {restore={...mix};mix.music=mix.effects=0}
    apply()
  }
  function tone(f,hz,delay,duration,amplitude,type='sine',bus=effects,attack=.009){
    if(!master||silent())return;
    const now=ctx.currentTime+delay, osc=ctx.createOscillator(),g=ctx.createGain();
    osc.type=type;osc.frequency.setValueAtTime(f,now);
    if(hz!==f)osc.frequency.exponentialRampToValueAtTime(hz,now+duration);
    g.gain.setValueAtTime(.0001,now);g.gain.linearRampToValueAtTime(amplitude,now+attack);
    g.gain.exponentialRampToValueAtTime(.0001,now+duration);
    osc.connect(g);g.connect(bus);osc.start(now);osc.stop(now+duration+.005);
  }
  const freq=n=>440*Math.pow(2,(n-69)/12);
  function bell(n,d=0,v=.25,dur=.33){
    const f=freq(n);tone(f,f,d,dur,v);tone(f*2.01,f*2,d,dur*.6,v*.31);
    tone(f*3.99,f*3.99,d,dur*.25,v*.1);
  }
  function gobble(){
    [360,295,429,335,292,218].forEach((f,i)=>{
      tone(f,f*.51,i*.067,.106,.29,'triangle');tone(f*2.1,f*.92,i*.067,.08,.12,'sine')
    })
  }
  function sfx(what,arg=0) {
    if(!mix.effects||!master)return;
    // Give the action a little space in the melody without interrupting
    // the beat. Consecutive pickups extend the same smooth dip.
    if(mix.music&&['jump','slide','cookie','hit','gobble','heal','carrot','go'].includes(what)){
      const t=ctx.currentTime;
      duck.gain.cancelScheduledValues(t);
      duck.gain.setTargetAtTime(what==='cookie'?.68:.5,t,.018);
      duck.gain.setTargetAtTime(1,t+.16,.1)
    }
    switch(what){
      case 'click':tone(425,630,0,.105,.17,'triangle');break;
      case 'contact':tone(214,92,0,.066,.21,'sine',effects,.002);break;
      case 'jump':tone(240,840,0,.24,.27,'triangle');tone(440,1170,.045,.16,.09);break;
      case 'slide':tone(430,80,0,.23,.19,'triangle');tone(780,158,.014,.17,.055);break;
      case 'land':tone(137,51,0,.095,.14);break;
      case 'cookie':bell([76,79,81,84,88,91][arg%6],0,.17,.22);break;
      case 'power':bell(79,0,.18,.38);bell(86,.09,.2,.43);break;
      case 'block':tone(710,391,0,.2,.18);bell(79,.1,.16,.32);break;
      case 'carrot':bell(76,0,.32,.4);bell(88,.085,.32,.5);break;
      case 'heal':[79,84,91].forEach((n,i)=>tone(freq(n),freq(n),i*.065,.44,.36));break;
      case 'hit':tone(120,31,0,.38,.38,'triangle');gobble();break;
      case 'gobble':gobble();break;
      case 'tick':bell(67,0,.34,.26);break;
      case 'go':[72,76,79].forEach((n,i)=>bell(n,i*.065,.26));break;
      case 'ding':bell(88);break;
      case 'caught':[62,61,60,53].forEach((n,i)=>tone(freq(n),freq(n-1),.18+i*.135,i===3?.66:.22,.26,'triangle'));break;
      case 'snack':[72,76,79,84,79,84,88].forEach((n,i)=>bell(n,i*.104,.3,.51));break;
      case 'oven':supper();break;
      case 'bought':[76,79,84].forEach((n,i)=>bell(n,.065*i,.19,.43));break;
    }
  }
  const melody=[76,0,76,79,81,79,76,72,74,0,74,76,77,76,74,71,72,0,79,0,81,79,76,74,72,0,71,69,67,0,0,72,76,0,76,79,84,83,81,79,77,0,81,77,74,77,81,84,83,79,76,74,72,76,79,76,74,69,71,74,72,0,0,0];
  const bass=[48,43,50,43,48,45,41,43,48,45,41,50,43,45,43,48];
  function musicNote(n,d){
    const f=freq(n);
    tone(f,f,d,.32,.108,'sine',background,.023);
    tone(f*2,f*2,d,.17,.016,'sine',background,.02)
  }
  function preview(part){
    if(!master||!mix[part])return;
    if(part==='music'){musicNote(76,0);musicNote(79,.16);musicNote(81,.32)}
    else sfx('cookie')
  }
  function music(pace){
    if(!master||!mix.music)return;
    if(ctx.currentTime+.04<next)return;
    if(next<ctx.currentTime)next=ctx.currentTime;
    const d=next-ctx.currentTime;
    const m=melody[step%64], b=bass[(step>>2)%16];
    if(m)musicNote(m,d);
    if(step%2===0)tone(freq(b),freq(b),d,.195,.17,'triangle',background,.018);
    if(step%4===2)tone(102,57,d,.115,.1,'sine',background);
    const eighth=.097+.058/pace;
    next+=eighth+(step%2===0?.013:-.013);step++;
  }
  return {wake,mute,volume,toggle,preview,restoreDefaults,level:k=>mix[k],hushChef,sfx,music,reset(){step=0;next=0},get muted(){return silent()}}
})();
;
// motion.js
// A late frame should not teleport a present. Keep isolated jumps below
// two 60 Hz frames and pay back short stalls gradually. Sustained 20–30 Hz
// devices need a larger step to approach real time. Physics stays at 120 Hz.
function createFramePacer(){
  let debt=0,wasSlow=false;
  return elapsed=>{
    const raw=Math.max(0,elapsed);
    const slow=raw>1/30+.0001;
    const cap=slow&&wasSlow?1/18:1/30;
    const pending=debt+Math.min(.2,raw);
    const dt=Math.min(pending,cap,raw*1.14);
    debt=Math.min(.18,pending-dt);
    wasSlow=slow;
    return dt
  }
}

// Sample both layers at the same instant. Only distant scenery is smoothed.
// Reuse one frame per run, including repeat draws while paused.
function createCamera(distanceAt){
  const frame={dist:0,pan:0};
  let previous,target,step=0;
  return (run,extra,steady)=>{
    const time=run.time+extra;
    frame.dist=extra?distanceAt(time):run.dist;
    if(time<=previous)return frame;
    const next=.30*frame.dist+220*time;
    if(steady)step=0;
    else if(previous===undefined||time-previous>.25){frame.pan=next;step=0}
    else{
      step+=.17*(next-target-step);
      frame.pan+=step
    }
    previous=time;target=next;
    return frame
  }
}
if(typeof module!=='undefined')module.exports={createCamera,createFramePacer};
;
// hud.js
function createHud(layer){
  // Bound both measurements to their last value. The font can change
  // when the browser finishes loading it or the device rotates.
  function labelWidth(){
    let text,font,width;
    document.fonts.addEventListener('loadingdone',()=>{font=null});
    return value=>{
      if(text!==value||font!==c.font){
        text=value;font=c.font;width=c.measureText(value).width
      }
      return width
    }
  }
  const nameWidth=labelWidth(),totalWidth=labelWidth();
  function drawName(str,x,y,size,max,align='left'){
    c.font='400 '+size+'px Lilita,sans-serif';
    const scaled=Math.min(size,size*max/(nameWidth(str)+1));
    textAt(str,x,y,scaled,paper,night,5,align);
  }
  function meter(r){
    const sinceHeal=r.time-r.healedAt;
    for(let i=0;i<Chase.HP;i++){
      const pulse=i===r.hp-1&&!reduced&&sinceHeal<.62?.46*sin(sinceHeal*PI/.62):0;
      heart(21+i*47,73,i<r.hp,1.02+pulse);
    }
    if(sinceHeal<1.65){
      c.globalAlpha=clamp((1.65-sinceHeal)*3,0,1);
      textAt('+1 HEART!',159,74,35,'#92ffcf',night,6,'left');
      c.globalAlpha=1
    }else{
      if(r.shield)powerBadge('shield',184,73,56);
      const left=Math.ceil((r.magnetEndTick-r.ticks)*Chase.STEP);
      if(left>0){
        const x=r.shield?242:184;
        powerBadge('magnet',x,73,56);
        textAt(left+'s',x+28,73,29,paper,night,5,'left')
      }
    }
  }
  function phoneHud(r,top,keepPlayer){
    group(0,topInset+36);
    if(!keepPlayer){
      group(56,0,0,1.95);
      drawName(nickname,0,22,42,413);meter(r);end();
    }
    textAt(r.metres+' m',55,top,112,paper,night,11,'left');
    textAt(r.score+' pts',1385,top,96,gold,night,10,'right');
    const pace=(Math.floor(r.pace*10)/10).toFixed(1)+'×';
    textAt(pace+'  ·  '+timeLabel(r.time),56,top+99,56,r.pace>=2?'#ffe479':'#89f6d0',night,8,'left','Nunito');
    const total='× '+r.cookies;
    textAt(total,1383,top+99,56,paper,night,8,'right','Nunito');
    starCookie(1320-totalWidth(total),top+96,clock,1.35);
    if(bestToBeat)textAt(r.score>bestToBeat?'New record!':'Best  '+bestToBeat+' pts',720,top+190,47,paper,night,8,'center','Nunito');
    end()
  }
  // The numbers change far less often than the scenery. Give them one
  // transparent strip and let the compositor reuse it between changes.
  const hudContext=layer.getContext('2d');
  let hudDirty=true;
  function invalidate(){hudDirty=true}
  document.fonts.addEventListener('loadingdone',invalidate);
  let playerName,points,hp,shield,magnet,second,pace,healing;
  function draw(r){
    const seconds=Math.floor(r.time),speed=Math.floor(r.pace*10);
    const left=Math.max(0,Math.ceil((r.magnetEndTick-r.ticks)*Chase.STEP));
    const pulse=r.time-r.healedAt<1.65;
    const samePlayer=!hudDirty&&!healing&&!pulse&&playerName===nickname&&
      hp===r.hp&&shield===r.shield&&left===magnet;
    if(samePlayer&&points===r.score&&second===seconds&&pace===speed)return;
    const tallPhone=phoneZoom>1&&height>2300;
    if(hudDirty){
      const size=phoneZoom>1?topInset+(tallPhone?610:540):height>=1200?340:176;
      const rows=Math.ceil(size*scene.height/height);
      if(layer.width!==scene.width)layer.width=scene.width;
      if(layer.height!==rows)layer.height=rows;
      layer.style.height=100*rows/scene.height+'%';
      hudContext.setTransform(scene.width/W,0,0,scene.height/height,0,0);
      hudContext.lineCap=hudContext.lineJoin='round';
      hudDirty=false
    }
    playerName=nickname;points=r.score;hp=r.hp;shield=r.shield;magnet=left;
    second=seconds;pace=speed;healing=pulse;
    // Only tall phones leave a gap at y=270 between the hearts and the score.
    const keepPlayer=tallPhone&&samePlayer;
    const prev=c;
    c=hudContext;
    try{
      c.clearRect(0,keepPlayer?topInset+270:0,W+1,height);
      if(phoneZoom>1)phoneHud(r,tallPhone?339:269,keepPlayer);
      else wideHud(r)
    }finally{c=prev}
  }
  function wideHud(r) {
    const tall=height>=1200, sy=tall?Math.min(138,padY*.23+12):0;
    group(0,sy);
    group(phoneWide?nameEdge:34,phoneWide?22:32,0,tall?1.22:1);
    drawName(nickname,0,19,41,300);
    meter(r);
    end();
    group(720,tall?77:60,0,tall?1.26:1);
    textAt(r.metres+' m',0,0,61,paper,night,8);
    const shade=r.pace>=2?'#ffc64a':'#89f6d0';
    group(-114,63);
    line('M-11 -9 L-3 0 L-11 9 M2 -9 L10 0 L2 9',night,10);
    line('M-11 -9 L-3 0 L-11 9 M2 -9 L10 0 L2 9',shade,5.5);
    end();
    textAt((Math.floor(r.pace*10)/10).toFixed(1)+'×',-49,63,32,shade,night,5);
    oval(13,63,3,3,paper);
    textAt(timeLabel(r.time),79,63,29,paper,night,5,'center','Nunito');
    end();
    const right=phoneWide?scoreEdge:1174;
    group(right,49,0,tall?1.18:1);
    textAt(r.score+' pts',0,0,40,gold,night,5,'right');
    const total='× '+r.cookies;
    textAt(total,0,55,28,paper,night,4,'right','Nunito');
    starCookie(-28-totalWidth(total),53,clock,.7);
    end();
    if(bestToBeat){
      const goal=r.score>bestToBeat?'New record!':'Record  '+bestToBeat+' pts';
      textAt(goal,right,145,24,paper,night,5,'right','Nunito');
    }
    end();
  }
  function show(visible){
    layer.hidden=!visible;
    invalidate()
  }
  return {draw,show,invalidate}
}
;
// play.js
let Scores=createScores();
const $=id=>document.getElementById(id),stage=$('stage'),scene=$('scene'),village=$('village');
const main=scene.getContext('2d',{alpha:true});
const hud=createHud($('hudLayer'));
const reduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
let height=810,padY=0,density=1,screen='home',run=null,record=null,bestToBeat=0,lastSeed=null;
let phoneZoom=1,phoneWide=false,topInset=0,nameEdge=66,scoreEdge=1174,resultTop=.52;
let lighterPaint=false,steady=reduced;
let camera,paceFrame;
const mobileX=466;
// Lay out the whole course at a constant speed in screen space, even on
// the close-up phone camera. Neither an obstacle nor its shadow grows.
function trackX(dx){
  return X+dx/phoneZoom
}
// Let the chef start just inside the camera cutout. Keep the final
// approach and the turkey's position identical on every device.
function cookX(){
  if(phoneZoom>1)return X-(X-chefX)*.73;
  if(!phoneWide||nameEdge<=chefPositions[3])return chefX;
  const room=chefPositions[1]-chefPositions[3];
  const shift=Math.min(.6,(nameEdge-chefPositions[3])/room);
  return chefX+shift*Math.max(0,chefPositions[1]-chefX)
}
let nickname=Scores.recent[0]?.name||'Gobbles',hat=Scores.look??0,clock=0,endClock=0,count=0,acc=0,lastCookie=-3,streak=0;
let bits=[],words=[],chefX=73,lastDust=0,streakPoints=0;
const crumbLabel={msg:'',x:X-55,y:316,col:gold,ttl:0},chefPositions=[0,186,136,73];
// A fresh launch always opens in Kids mode. Replays keep the current choice.
let kids=true,lesson=null,practised=false;
try {
  const preference=localStorage.getItem('dgs-steady');
  if(preference!==null)steady=preference==='1';
  practised=localStorage.getItem('dgs-practised')==='1';
}catch{}
const caughtText=[
 'All that cardio. Straight to my thighs.',
 'I’ll have the legs. You’re done with them.',
 'A lovely finish. Notes of sage and blind panic.',
 'Bloody delicious. Shame about the hat.',
 'I’ve opened a rather nice red in your honour.',
 'I do like a bird that makes me work for it.',
 'So much for a quiet dinner for two.',
 'You’ll be even better in a sandwich tomorrow.'
];
let lastRoast=-1;
function dinnerJoke(){
  if(kids)return snackText[seed()%snackText.length];
  lastRoast=lastRoast===-1?seed()%caughtText.length:(lastRoast+1+seed()%(caughtText.length-1))%caughtText.length;
  return caughtText[lastRoast]
}
const snackText=[
 'The chef just wanted to share his snack!',
 'All that running for one enormous carrot.',
 'A crunchy prize for a speedy turkey!',
 'The fastest snack delivery in town.'
];
function timeLabel(time){
  const secs=Math.floor(time);
  return Math.floor(secs/60)+':'+String(secs%60).padStart(2,'0');
}
function placeScores(){
  if(!phoneWide||!['count','play'].includes(screen))return;
  const bounds=stage.getBoundingClientRect();
  const controls=$('options').getBoundingClientRect();
  scoreEdge=Math.min(1280,(controls.left-bounds.left-16)*W/bounds.width);
}
function fit() {
  const w=stage.clientWidth,h=stage.clientHeight;
  if(!w||!h)return;
  phoneZoom=w<=600&&h>w?1.66:1;
  phoneWide=h<=520&&w>h;
  placeScores();
  const insets=getComputedStyle(stage);
  const bottomInset=parseFloat(insets.getPropertyValue('--inset-bottom'))||0;
  topInset=(parseFloat(insets.getPropertyValue('--inset-top'))||0)*W/w;
  nameEdge=Math.max(66,((parseFloat(insets.getPropertyValue('--inset-left'))||0)+8)*W/w);
  height=W*h/w;
  padY=phoneZoom>1?height*.625-F:phoneWide?height*.728-F:(height-810)*(height>1450?.54:.62);
  // Share the home-bar inset between the end scene and its results.
  // Allow for a two-line joke, the medal ribbon and the board's lower rim.
  resultTop=.52-Math.min(.03,bottomInset/(2*h));
  stage.style.setProperty('--result-top',resultTop*100+'%');
  stage.style.setProperty('--score-zoom',Math.min(2.18,(h*(1-resultTop)-bottomInset-10)/(.438*w)));
  if(screen==='final')fitResult();
  resizeBuffer(w);
  hud.invalidate()
}
function resizeBuffer(w){
  // Keep the menus and results sharp. In Performance mode, limit only
  // the chase canvas and leave the controls at the display resolution.
  const performanceRun=steady&&['play','count','end','pause','practice'].includes(screen);
  // Fit two samples per CSS pixel on phones and native 1080p on desktop.
  // The slow-frame fallback and Performance mode keep their old budgets.
  const pixels=performanceRun?680000:lighterPaint?780000:phoneZoom>1||phoneWide?1500000:2080000;
  density=Math.min(1.4,Math.sqrt(pixels/(W*height)),w/W*Math.min(devicePixelRatio||1,2));
  const sw=Math.round(W*density),sh=Math.round(height*density);
  if(sw===scene.width&&sh===scene.height)return;
  scene.width=sw;scene.height=sh;hud.invalidate();
  // A smaller render buffer can keep sampling the same scenery strips.
  // backdrop() invalidates them when the visible world bounds change.
  main.setTransform(scene.width/W,0,0,scene.height/height,0,0);
  main.lineJoin='round';main.lineCap='round';
}
const particlePool=[],tints={
  star:['#fff6ac','#ffaf12','#ffed58'],confetti:['#ffce20','#1ed1b4','#fb3d4c','#fff4b7'],
  hit:['#f68031','#fff2bc','#db4327'],snow:['#fff','#c2dfff','#e3f3ff']
};
function burst(x,y,kind,num) {
  if(reduced||steady&&kind==='snow')return;
  const cols=tints[kind];
  if(steady)num=Math.min(num,3);else if(lighterPaint&&num>3)num=Math.ceil(num*.6);
  for(let i=0;i<num;i++){
    const a=Math.random()*TAU,sp=Math.random()*(kind==='snow'?92:265)+52;
    const ttl=(.35+Math.random()*.48)*(kind==='snow'?.55:kind==='confetti'?2.7:1);
    const p=particlePool.pop()||{};
    p.kind=kind;p.x=x;p.y=y;p.vx=cos(a)*sp-(kind==='snow'?250:69);p.vy=sin(a)*sp-96;
    p.ttl=p.life=ttl;p.size=3+Math.random()*8;p.col=cols[i%cols.length];p.angle=a;
    bits.push(p)
  }
}
function pop(msg,x,y,col=gold){
  words.push({msg,x,y,col,ttl:.75});
}
function effects(dt){
  // Compact in place in paint order and recycle the short-lived snow,
  // confetti and crumbs. Do not allocate a new pair of arrays per frame.
  let kept=0;
  for(let i=0;i<bits.length;i++){
    const p=bits[i];
    p.ttl-=dt;
    if(p.ttl<=0){if(particlePool.length<96)particlePool.push(p);continue}
    p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=dt*(p.kind==='star'?205:569);p.angle+=dt*6;
    bits[kept++]=p
  }
  bits.length=kept;kept=0;
  for(let i=0;i<words.length;i++){
    const w=words[i];w.ttl-=dt;
    if(w.ttl<=0)continue;
    if(!reduced)w.y-=dt*77;
    words[kept++]=w
  }
  words.length=kept
}
function drawFX(){
  for(const p of bits){
    c.globalAlpha=clamp(p.ttl/p.life*1.55,0,1);
    if(p.kind==='star')twinkle(p.x,p.y,p.size,p.col);
    else if(p.kind==='confetti'){
      group(p.x,p.y,p.angle);box(0,0,9,p.size*1.8,1,p.col);end()
    }else oval(p.x,p.y,p.size,p.size*.65,p.col,undefined,0,p.angle)
  }
  for(const w of words){
    c.globalAlpha=clamp(w.ttl*4,0,1);
    textAt(w.msg,w.x,phoneWide?Math.max(140-padY,w.y):w.y,36,w.col,night,7);
  }c.globalAlpha=1;
}
function signal(kind,o) {
  if(kind==='cookie') {
    const x=trackX(o.x-run.dist);
    burst(x,F-o.pickedY,'star',o.value>1?5:3);
    if(run.time-lastCookie>.41)streak=streakPoints=0;
    AudioGame.sfx('cookie',streak++);
    streakPoints+=10*o.value;
    lastCookie=run.time;
    if(!words.includes(crumbLabel))words.push(crumbLabel);
    crumbLabel.msg='+'+streakPoints;crumbLabel.col=o.value>1?'#9cffff':gold;
    crumbLabel.y=Math.min(316,F-run.y-219);crumbLabel.ttl=.52;
  } else if(kind==='power'){
    burst(X,F-run.y-60,'star',12);AudioGame.sfx('power');
    $('announce').textContent=o==='shield'?'Shield blocks one hit.':'Biscuit magnet for eight seconds.';
  } else if(kind==='block'){
    burst(X,F-run.y-73,'snow',8);AudioGame.sfx('block');
    pop('SAVED!',X,F-run.y-215,'#aaf9ff');
    $('announce').textContent='Shield used. All your hearts are safe.';
  } else if(kind==='route'){
    $('announce').textContent=Chase.routes[o].name;
  } else if(kind==='carrot'){
    AudioGame.sfx('carrot');
    $('announce').textContent=timeLabel(run.time)+'. Jump for the carrot to win back a heart!';
  } else if(kind==='heal'){
    burst(trackX(o.x-X),F-o.y,'star',6);
    AudioGame.sfx('heal');
    $('announce').textContent='One heart restored. You have '+run.hp+' hearts.';
  } else if(kind==='clear'){
    if(!phoneWide&&!run.practice&&run.safe===1&&run.hp===3)pop('NICE!',X-118,F-418,paper);
  } else if(kind==='hit'){
    AudioGame.sfx(kids?'gobble':'hit');burst(X+20,F-59,'hit',7);
    if(run.hp)$('announce').textContent=(run.hp===1?'Last heart!':'Two hearts left.')+' Safe for one second.';
  } else if(kind==='caught'){
    if(!family?.playing)bankResult();
    screen='end';stage.dataset.screen=screen;endClock=0;
    $('pause').hidden=$('touch').hidden=true;
    AudioGame.sfx(kids?'snack':'caught');
    words=[];
    if(kids)burst(X,F-246,'confetti',16);
  } else {
    if(kind==='land')burst(X,F-run.floor-1,'snow',6);
    AudioGame.sfx(kind);
  }
}
function drawTrack(r,dist,extra) {
  snowBridge(r,dist);
  const factor=phoneZoom>1?.94:1;
  const origin=phoneZoom>1?mobileX:X;
  // Leave room for the widest garland even at the phone's close zoom.
  const margin=250*phoneZoom;
  for(const o of r.track){
    const dx=o.x-dist;
    if(dx>W-origin+margin)break;
    if(o.type==='cookie'||dx< -origin-margin)continue;
    const age=o.hit?r.time+extra-o.hitAt:0;
    if(o.hit&&(reduced||age>=.14))continue;
    const x=trackX(dx);
    const down=o.type==='line';
    if(o.hit)c.globalAlpha=Math.max(0,1-age/.14);
    if(down)washing(x,F,reduced?0:r.time+extra,o.shape,factor);
    else if(o.type==='gift'){group(x,F,0,factor);gift(0,0,o.style,o.shape);end()}
    else RouteArt.draw(o,x,r.time+extra,dist,factor);
    if(o.hit)c.globalAlpha=1;
    const arrowX=down?x-(o.shape.post-101)*.7:x;
    if(r.practice&&!o.done&&arrowX>X+60) {
      c.globalAlpha=Math.min(1,(arrowX-X-60)/150);
      cue(arrowX,F-(down?282:357),down,reduced?0:r.time);
      c.globalAlpha=1
    }
  }
  const size=phoneZoom>1?.95:1.08,magnet=r.magnetEndTick>r.ticks;
  const target=r.y+(Chase.isSliding(r)?35:72);
  for(const o of r.track){
    if(o.done||o.type!=='cookie')continue;
    const dx=o.x-dist;
    if(dx>W-origin+60*phoneZoom)break;
    if(dx< -origin-60*phoneZoom)continue;
    const bottom=o.low&&r.bridge&&!r.bridge.up;
    const pull=magnet&&dx<325?clamp((325-dx)/279,0,1)**2:0;
    const x=trackX(dx)-(pull&&!reduced?sin(PI*pull)*27:0);
    const y=bottom?o.low:o.y;
    const bob=reduced?0:sin((r.time+extra)*6+o.t)*3;
    starCookie(x,F-y-(target-y)*pull+bob,r.time,size,o.iced&&!bottom);
    if(o.low){
      // Keep the unchosen trail in place as the turkey passes.
      if(r.bridge)c.globalAlpha=.38;
      starCookie(trackX(dx),F-(bottom?o.y:o.low)+bob,r.time,size,bottom&&o.iced);
      c.globalAlpha=1
    }
  }
  if(r.carrot){
    const {y}=r.carrot,x=r.carrot.x-930*extra/r.flightTime,t=reduced?0:r.time;
    c.globalAlpha=clamp((x-X+215)/115,0,1);
    heartCarrot(trackX(x-X),F-y,t);
    c.globalAlpha=1
  }
}
const snackLines=['Snack time!','Carrot delivery!','Wait for me!','Crunch, crunch!','Fancy a nibble?'];
const dinnerLines=['Oi! My dinner!','I made gravy!','The spuds are done!','I’ll get the mint!','My sprouts are cold!'];
function grumble(r) {
  const lines=kids?snackLines:dinnerLines;
  const beat=Math.floor((r.time+9)/12.5);
  const quote=r.time+9-beat*12.5<1.95?lines[(beat-1)%lines.length]:null;
  if(!quote||r.flash>0||screen!=='play')return;
  const width=quote.length>15?272:226;
  if(phoneZoom>1&&r.y>16)return;
  const x=phoneZoom>1?269:clamp(chefX+22,24+width/2,296-width/2);
  group(x,phoneZoom>1?318:283,-.045);
  box(-width/2,-31,width,61,25,paper,night,4);
  group(clamp(cookX()-x,-56,56),28);
  art('M-18 -3 L-10 24 L11 -3',paper,night,4);end();
  textAt(quote,0,0,27,ink,ink,0);
  end();
}
const lastHeartShade=main.createLinearGradient(0,0,300,0);
lastHeartShade.addColorStop(0,'#d9163040');lastHeartShade.addColorStop(1,'#e3382100');
function drawGame(){
  const r=run,ending=screen==='end',standing=(screen==='count'&&!r.time)||(r.practice&&lesson.waiting);
  // Draw the fraction of a tick already elapsed on this display. Physics,
  // pickups and scores still advance only in the fixed steps in update().
  // On the last heart let the scene coast to a stop. This partial second
  // is purely visual and can never change the final score or contact time.
  const coast=ending&&!reduced?.36*(1-(1-Math.min(1,endClock/1.08))**3):0;
  const extra=(screen==='play'||screen==='practice')&&!standing?acc:coast;
  const time=r.time+extra;
  const {dist,pan}=camera(r,extra,steady);
  const rise=ending?r.y:Math.max(r.floor,r.y+r.vy*extra);
  const phase=r.stepPhase+r.stepRate*extra;
  group(0,padY);
  backdrop(pan,steady?0:time);
  if(!kids&&r.hp===1&&!ending){
    c.fillStyle=lastHeartShade;c.fillRect(-8,-padY,310,height)
  }
  if(phoneZoom>1){
    group(mobileX,F,0,phoneZoom);c.translate(-X,-F)
  }
  drawTrack(r,dist,extra);
  const cx=cookX(),tx=X;
  const pose=ending?(kids?'win':'sad'):standing?'idle':r.y>r.floor?'jump':Chase.isSliding(r)?'slide':'run';
  shadow(cx,F,108);
  group(cx,F,0,phoneZoom>1?.81:1);
  chef(0,0,phase*.74,clock,ending,kids);end();
  grumble(r);
  const air=rise-r.floor;
  shadow(tx,F-r.floor+1,105-air*.18,10-air*.019,.34-air*.00085);
  const recovery=(r.recoveryEndTick-r.ticks)/Chase.RECOVERY_TICKS;
  if(recovery>0||r.shield){
    const h=pose==='slide'?58:107;
    group(tx-6,F-rise-h+4);
    if(recovery>0){
      const angle=TAU*(reduced?1:recovery)-PI/2;
      c.beginPath();c.ellipse(0,0,122,h,0,-PI/2,angle);
      paint(null,'#923d11',9);paint(null,gold,5);
      twinkle(122*cos(angle),h*sin(angle),12,paper)
    }else{
      oval(0,0,122,h,'#42e3ff28','#2886c2b3',7);
      oval(0,0,121,h-1,null,'#b1ffffde',3.5);
      twinkle(99,-h*.57,8+(reduced?0:3*sin(r.time*5)),'#fff')
    }
    end()
  }
  if(r.flash>0&&!reduced&&!ending)c.globalAlpha=1-.10*sin(PI*r.flash/.51);
  turkey(tx,F-rise,phoneWide?1.14:1.04,r.player,standing?0:phase,clock,pose,kids&&ending?0:r.flash,r.vy);
  c.globalAlpha=1;
  drawFX();
  if(phoneZoom>1)end();
  end();
  if(!steady)snowfall(time,height,pan);
  if(!r.practice)hud.draw(r);
  if(screen==='count'){
    const n=Math.max(1,Math.ceil(count/.67));
    const s=reduced?1:1+.16*((count/.67)%1);
    const y=phoneWide?Math.max(274,F+padY-210):F+padY-294*phoneZoom;
    textAt(r.time?'Ready?':nickname+'’s turn',720,y-(phoneWide?88:114*phoneZoom),phoneWide?40:46*phoneZoom,paper,night,8);
    textAt(''+n,720,y,(phoneWide?111:138*phoneZoom)*s,gold,night,13);
  }
  if(screen==='play'&&r.time<.63){
    const cue=phoneZoom>1?Math.max(topInset+654,F+padY-478*phoneZoom):phoneWide?Math.max(242,F+padY-245):F+padY-308;
    textAt('GO!',720,cue,112*phoneZoom,gold,night,11)
  }
  if(ending){
    const yy=phoneWide?Math.max(232,F+padY-257):F+padY-322*phoneZoom;
    textAt(kids?'SNACK TIME!':'STUFFED!',720,yy,(phoneWide?79:96)*phoneZoom,kids?gold:'#ff886e',night,13);
  }
}
function chefBubble(x,y,sz,age){
  // Two beats in time with the quiet oven chime.
  if(!reduced&&age<.24)return;
  const hum=!reduced&&age<.95;
  const since=age-(hum?.24:.95);
  const appear=reduced?1:1-Math.exp(-since*22)*.38;
  const accent=reduced?0:Math.max(0,1-Math.abs(age-1.32)*6)*.07;
  const d='M-74 1 C-82 -42 -52 -73 -4 -71 C50 -75 78 -45 76 2 Q75 65 -7 65 Q-32 87 -69 89 Q-44 72 -43 56 Q-72 42 -74 1Z';
  group(x,y,-.11,sz*appear*(1+accent));
  group(0,6);art(d,'#7e3226',night,5);end();
  art(d,grad(-60,60,'#fffef2','#ffebbd'),night,5);
  if(hum)textAt('Mmm…',0,-3,36,'#a41d2e',ink,0);
  else{
    textAt('YUM',0,-26,48,'#c41f2e',ink,0);
    textAt('YUM!',0,21,49,'#a21022',ink,0)
  }
  end()
}
// Borrow the colours at the top of the painting for the glow behind the
// buttons. A tiny cached strip softens the transition without blurring
// the characters or filtering the entire canvas every frame.
const endGlows=new WeakMap();
function blendEndSky(img,y,w,h,bg){
  let strip=endGlows.get(img);
  if(!strip){
    strip=document.createElement('canvas');strip.width=8;strip.height=1;
    const ctx=strip.getContext('2d');
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(img,0,0,img.naturalWidth,img.naturalHeight*.045,0,0,8,1);
    const light=document.createElement('canvas');light.width=180;light.height=192;
    const paint=light.getContext('2d');
    paint.drawImage(strip,0,0,180,192);
    const haze=paint.createLinearGradient(0,0,0,192);
    haze.addColorStop(0,bg);haze.addColorStop(.14,bg+'fd');haze.addColorStop(.5,bg+'c6');haze.addColorStop(.85,bg+'83');
    paint.fillStyle=haze;paint.fillRect(0,0,180,192);
    paint.globalCompositeOperation='destination-in';
    const mask=paint.createLinearGradient(0,97,0,191);
    mask.addColorStop(0,'#fff');mask.addColorStop(.16,'#ffffffca');mask.addColorStop(.55,'#ffffff23');mask.addColorStop(1,'#ffffff00');
    paint.fillStyle=mask;paint.fillRect(0,0,180,192);
    strip=light;endGlows.set(img,light)
  }
  const radius=Math.min(h*.14,194,y*1.55);
  c.drawImage(strip,0,y-radius,w,radius*2)
}
// On phones the controls keep their natural size. Fit the art to the space
// above them once on entry or resize, never in the animation loop.
function fitResult(){
  if(phoneZoom>1)resultTop=board.offsetTop/stage.clientHeight
}
function drawEnding(){
  // Keep the oven or carrot clear of the scores, even on a portrait tablet.
  const img=$(kids?'carrot':'roast'),portrait=height>=W;
  const h=portrait?Math.min(W*.91,Math.max(W*9/16,height*(resultTop+.035))):Math.min(984,height);
  const w=portrait?h*16/9:W;
  const y=portrait?Math.max(0,height*(resultTop-.01)-h):(height-h)/2;
  const bg=kids?'#0e2455':'#101d42';
  c.fillStyle=bg;c.fillRect(0,0,W,height);
  if(!img.complete||!img.naturalWidth)return;
  c.drawImage(img,0,y,w,h);
  if(y>0)blendEndSky(img,y,w,h,bg);
  if(!kids)chefBubble(w*.515,y+h*.177,w/1440,clock-record.servedAt);
  if(!reduced){
    if(kids){snowfall(clock,h+y)}
    const places=kids?[[.31,.224],[.196,.632],[.47,.36],[.505,.715]]:[[.131,.594],[.27,.754],[.442,.376],[.143,.82]];
    places.forEach(([a,b],i)=>{
      const power=Math.max(0,sin(clock*2.85+i*1.75))**5;
      if(power)twinkle(a*w,y+b*h,power*14,'#fffacd')
    });
    if(!kids) {
      group(0,y,0,w/1440,h/810);
      for(let i=0;i<3;i++){
        const f=mod(clock*.44+i/3,1);
        group(265+32*i+11*sin(f*TAU),458-f*167,-.1);
        c.globalAlpha=.32*sin(PI*f);
        line('M0 0 C-32 -24 26 -33 1 -60','#fff2d4',5);end()
      }
      end()
    }
  }
  if(portrait||y>0){
    c.fillStyle=grad(y+h-65,y+h,bg+'00',bg);c.fillRect(0,y+h-65,W,66);
  }
}
function drawHome(){
  const tall=height>=1440;
  const artH=tall?864:Math.min(height,921.6);
  const y0=tall?height*.47-.78*artH:(height-artH)/2;
  if(!reduced){
    for(const [x,y,d] of [[.474,.055,2],[.524,.16,1.4],[.080,.14,1],[.268,.38,5],[.408,.28,0],[.93,.28,4],[.588,.065,3],[.118,.063,3.6]]){
      const a=Math.max(0,sin(clock*2.7+d))**4;
      if(a>0)twinkle(x*W,y0+artH*y,12*a,'#fffadc')
    }
  }
  snowfall(clock,height,0,true);
}
function drawFrame() {
  c=main;
  if(screen==='home'||screen==='help'){c.clearRect(0,0,W,height);drawHome();return}
  if(screen==='final'){drawEnding();return}
  if(run&&['play','count','pause','end','practice'].includes(screen))drawGame();
  else {
    group(0,padY);backdrop(run?run.dist:0,clock);end();snowfall(clock,height);
  }
}
function update(dt) {
  if(screen==='pause')return;
  clock+=dt;
  if(screen==='count'){
    const n=Math.ceil(count/.67);
    count=family?.playing?family.remaining()*.67:count-dt;
    if(count<=0) {
      screen='play';stage.dataset.screen=screen;
      AudioGame.sfx('go');acc=0;
    } else if(Math.ceil(count/.67)!==n)AudioGame.sfx('tick');
    return;
  }
  if(screen==='play'||screen==='practice') {
    if(run.practice&&lesson.waiting)return;
    acc+=dt;
    while(acc>=Chase.STEP&&!run.ended) {
      Chase.tick(run,signal);acc-=Chase.STEP;
      if(run.practice&&run.time+1e-6>=(lesson.step===0?1.80:2.95)){
        acc=0;promptLesson(lesson.step+1);break;
      }
    }
    if(!run.ended&&!run.practice){
      updateNotices(run);
      AudioGame.music(run.pace)
    }
    if(!steady&&run.time-lastDust>.108){
      lastDust=run.time;
      if(run.y===run.floor)burst(X-42,F-run.floor-3,'snow',Chase.isSliding(run)?2:1);
      burst(cookX()-20,F-4,'snow',1);
    }
  }else if(screen==='end'){
    endClock+=dt;
    if(endClock>=1.08){finishRun();return}
  } else return;
  const aim=run.hp?chefPositions[run.hp]:X-(kids?196:99);
  chefX+=(aim-chefX)*(1-Math.exp(-dt*(run.hp?4:9)));
  effects(dt);
}
;
// travel.js
// Only the window the player explicitly opens can receive this pass.
// No wallet data goes in a URL, a race socket or the public scoreboard.
const Travel=(()=>{
  function lobby(text){
    const match=/^(?:http:\/\/)?((?:\d{1,3}\.){3}\d{1,3})(?::([1-9]\d{0,4}))?\/?$/i.exec(text.trim());
    if(!match)return;
    const [,ip,port='4321']=match;
    const parts=ip.split('.').map(Number);
    if(parts.some(n=>n>255)||parts.join('.')!==ip||Number(port)>65535)return;
    const [a,b]=parts;
    if(ip==='127.0.0.1'||a===10||a===192&&b===168||a===172&&b>=16&&b<32)
      return new URL('http://'+ip+':'+port+'/')
  }

  // The home game assigns each destination its own earnings entry. The
  // destination never needs to read or write its ordinary local wallet.
  const key='dgs-lobbies';
  function recent(){
    try{
      return JSON.parse(localStorage.getItem(key)).filter(row=>
        typeof row?.host==='string'&&lobby(row.host)&&StarPass.validSource(row.source)).slice(0,8)
    }catch{return []}
  }
  function remember(host){
    const saved=recent();
    const entry=saved.find(p=>p.host===host)||{host,source:StarPass.newSource()};
    const list=[entry,...saved.filter(p=>p.host!==host)].slice(0,8);
    try{localStorage.setItem(key,JSON.stringify(list))}catch{}
    return entry.source
  }
  let trip;
  function stop(){
    if(!trip)return;
    clearTimeout(trip.timer);
    trip.port?.close();
    trip=null
  }
  function clear(){
    stop();
    try{localStorage.removeItem(key);return true}catch{return false}
  }
  function open(address,report,refresh){
    const url=lobby(address);
    if(!url)return report('Enter the Wi-Fi address shown on the lobby screen.');
    if(url.origin===location.origin)return report('You’re already here. Close Star pass to play.');
    if(trip&&!trip.tab.closed){
      trip.tab.focus();
      return report('Close the other lobby tab before opening a new one.')
    }
    stop();
    const ticket=StarPass.newSource()+StarPass.newSource();
    const tab=window.open(url.href+'#visit='+ticket,'_blank');
    if(!tab)return report('Allow pop-ups for this game or use a pass file.');
    trip={tab,ticket,url,report,refresh};
    report('Keep this tab open while you race.');
    trip.timer=setTimeout(()=>{
      if(trip&&!trip.port)report('No reply yet. Check the Wi-Fi and lobby address or use a pass file.')
    },7500)
  }
  window.addEventListener('message',event=>{
    const active=trip;
    if(!active||event.source!==active.tab||event.origin!==active.url.origin||event.data!==active.ticket)return;
    clearTimeout(active.timer);
    active.port?.close();
    const {port1,port2}=new MessageChannel();
    active.port=port1;
    port1.onmessage=({data})=>{
      if(trip!==active||active.port!==port1)return;
      const result=Scores.applySnapshot(data);
      const error=result.error||(!Scores.saved?'Saved for this session only. Keep a pass file.':'');
      port1.postMessage(error);
      if(result.changed)active.refresh(data.look);
      active.report(error||'Linked! New biscuits and outfits come back here automatically.')
    };
    active.source??=remember(active.url.host);
    active.tab.postMessage({...Scores.snapshot(),source:active.source},active.url.origin,[port2])
  });
  return {open,lobby,clear,recent}
})();
;
// pass-ui.js
// The same tin is shared by both modes and every local player.
function starButton(){
  return '<button class="passLink" id="starLink" aria-haspopup="dialog">'+icon('biscuit')+'Star pass</button>'
}
// Refresh the active picker even when the original dialog has been closed.
function refreshWallet(look){
  if(look!=null&&['setup','shop','home'].includes(screen))hat=look;
  for(const counter of document.querySelectorAll('#shop .coins,#openShop .coins'))
    counter.innerHTML=icon('biscuit')+Scores.balance;
  $('starLink')?.dispatchEvent(new CustomEvent('packed',{detail:look}));
  $('passBalance')?.dispatchEvent(new Event('refresh'))
}
function showPass(address=''){
  const linked=!!family?.passStatus;
  openPocket('Star pass',
    '<p class="passTotal">'+icon('biscuit')+'<span id="passBalance"></span></p>'+
    (linked?'':'<div class="passTabs" role="group" aria-label="Star pass actions"><button id="visitTab">Join lobby</button><button id="copyTab">Copy &amp; save</button></div>')+
    '<section id="visitPanel" class="passPanel">'+
      '<label for="lobbyAddress">Match the address on the lobby screen</label>'+
      '<form class="passLine" id="visitForm"><input id="lobbyAddress" inputmode="url" autocomplete="off" autocapitalize="off" spellcheck="false" placeholder="192.168.0.12:4321" maxlength="50" required>'+
      action('visitLobby','Join','flag')+'</form></section>'+
    '<section id="copyPanel" class="passPanel">'+
      '<div class="passLine fileActions">'+action('savePass','Save file','','small')+action('loadPass','Load file','','small')+
      '<input hidden id="passFile" type="file" accept=".json,.txt,application/json,text/plain" aria-label="Star pass file"></div>'+
      '<div class="passLine"><input id="outPass" readonly aria-label="Your Star pass" spellcheck="false">'+
      action('copyPass','Copy pass','','small')+'</div>'+
      '<form class="passLine" id="bringPass"><input id="inPass" maxlength="4096" placeholder="Paste a pass" aria-label="Paste a Star pass" autocomplete="off" autocorrect="off" spellcheck="false">'+
      action('usePass','Import','', 'big')+'</form></section>'+
    '<p role="status" id="passStatus"></p>');
  const out=$('outPass'),input=$('inPass'),status=$('passStatus'),copy=$('copyPass');
  const use=$('usePass'),balance=$('passBalance'),file=$('passFile');
  function message(text){
    status.textContent=text+(Scores.saved?'':' Saved for this session only.')
  }
  function refresh(){
    out.value=Scores.starPass();
    out.placeholder='No biscuits yet';
    copy.disabled=!out.value;
    balance.textContent=Scores.balance+' biscuit'+(Scores.balance===1?'':'s');
    use.disabled=!input.value.trim()
  }
  function select(visit){
    if(!linked){
      $('visitTab').setAttribute('aria-pressed',visit);
      $('copyTab').setAttribute('aria-pressed',!visit)
    }
    $('visitPanel').hidden=!visit;
    $('copyPanel').hidden=visit;
    message(linked?family.passStatus:visit?
      'Join a trusted lobby and keep this tab open. Your biscuits and outfits come back automatically.':
      'Only biscuits and outfits travel. A file also remembers what you’re wearing.')
  }
  balance.addEventListener('refresh',refresh);
  refresh();select(!linked);
  if(!linked){
    $('visitTab').onclick=()=>select(true);
    $('copyTab').onclick=()=>select(false);
    const field=$('lobbyAddress');
    const recent=Travel.recent();
    field.value=address||recent[0]?.host||'';
    field.onfocus=()=>field.select();
    if(recent.length){
      const list=document.createElement('datalist');
      list.id='pastLobbies';
      for(const {host} of recent)list.append(new Option(host,host));
      field.after(list);field.setAttribute('list',list.id)
    }
    $('visitForm').onsubmit=e=>{
      e.preventDefault();field.blur();
      Travel.open(field.value,message,refreshWallet)
    }
  }
  out.onclick=()=>out.select();
  copy.onclick=async()=>{
    refresh();
    if(!out.value)return;
    out.focus();out.select();
    let copied=false;
    try{copied=document.execCommand('copy')}catch{}
    if(!copied)try{await navigator.clipboard.writeText(out.value);copied=true}catch{}
    message(copied?'Copied! Paste it in Star pass at your next lobby.':'Select the top code and choose Copy.')
  };
  function imported(result,look){
    if(result.error){message(result.error);return}
    input.value='';input.blur();
    refreshWallet(look);
    message(result.changed?'Biscuits and outfits packed!':'Your tin already includes this pass.')
  }
  input.oninput=()=>{use.disabled=!input.value.trim()};
  $('bringPass').onsubmit=e=>{
    e.preventDefault();
    imported(Scores.importStars(input.value))
  };
  $('savePass').onclick=()=>{
    const data=Scores.snapshot();
    const url=URL.createObjectURL(new Blob([JSON.stringify(data)],{type:'application/json'}));
    const link=document.createElement('a');
    link.href=url;link.download='Star-pass.json';link.click();
    setTimeout(()=>URL.revokeObjectURL(url),30000);
    message('Choose Load file in the other game to bring your tin across.')
  };
  $('loadPass').onclick=()=>file.click();
  file.onchange=async()=>{
    const selected=file.files[0];
    if(!selected)return;
    file.value='';
    try{
      if(selected.size>8192)throw Error();
      const text=(await selected.text()).trim();
      if(!file.isConnected||!pocket.open)return;
      const value=/^dgs1-/i.test(text)?{pass:text}:JSON.parse(text);
      imported(Scores.applySnapshot(value),value.look)
    }catch{message('Choose the Star-pass.json file saved by the game.')}
  }
}
;
// shop.js
function shopButton(){
  return '<button id="openShop" class="small shopLink" title="Biscuit Shop">'+icon('store')+'Shop <span class="coins">'+icon('biscuit')+Scores.balance+'</span></button>'
}
function showShop(){
  Scores.restore();
  const from=screen;
  const draft=from==='setup'?{name:$('name').value,editing:!$('outfit').hidden,player:Number(board.querySelector('[data-bird]').dataset.bird)}:null;
  let dressed=draft?draft.player:hat;
  const firstUnowned=category=>Math.max(0,Wardrobe.stock[category].findIndex(x=>!Scores.owns(x.key)));
  let part='hat',pick=firstUnowned(part);
  const shelfStart=()=>pick-pick%3;
  const cats=[['hat','Hats'],['face','Faces'],['coat','Feathers']];
  const tabs=cats.map(([id,label])=>'<button class="mode" id="tab-'+id+'">'+label+'</button>').join('');
  const offers=[0,1,2].map(i=>'<button class="offer" id="offer'+i+'">'+portrait(dressed)+'<b></b><span></span></button>').join('');
  const label=from==='home'?'Play':from==='final'?'Back to score':'Done';
  show('shop','<h1>Biscuit Shop</h1>'+closeBtn+
    '<div class="tin">'+icon('biscuit')+'<b id="purse"></b></div>'+
    '<div id="saving" class="sub">'+starButton()+'<span></span></div>'+
    '<div class="modes" role="group" aria-label="Shop categories">'+tabs+'</div>'+
    '<div class="wares" role="group" aria-label="Try on a costume">'+offers+'</div>'+
    '<div class="browse"><button id="prevShelf" class="circle" aria-label="Previous shelf">'+icon('left')+'</button>'+
    '<div role="status"><b id="shelfCount"></b><p id="quip"></p></div>'+
    '<button id="nextShelf" class="circle" aria-label="Next shelf">'+icon('right')+'</button></div>'+
    '<div class="actions">'+action('buy','Buy &amp; wear','')+action('shopDone',label,from==='home'?'play':'','small')+'</div>',
    'Biscuit Shop. Finish a run to bank your biscuits and unlock outfits.');
  function leave(){
    if(draft)showSetup(false,{...draft,player:dressed});
    else if(from==='final')showResult();
    else home()
  }
  $('back').setAttribute('aria-label',from==='home'?'Back to title':from==='final'?'Back to score':'Back to turkey');
  $('back').onclick=leave;
  $('shopDone').onclick=from==='home'?()=>showSetup():leave;
  const preview=item=>Wardrobe.index({...Wardrobe.look(dressed),[part]:item.style});
  function refresh(message=''){
    const list=Wardrobe.stock[part],item=list[pick],wearing=preview(item)===dressed;
    const owned=Scores.owns(item.key),missing=item.price-Scores.balance;
    $('purse').textContent=Scores.balance+' biscuit'+(Scores.balance===1?'':'s');
    $('saving').lastElementChild.textContent=Scores.saved?'':' · Session only';
    for(const [id] of cats)$('tab-'+id).setAttribute('aria-pressed',String(id===part));
    const start=shelfStart();
    $('shelfCount').textContent='Shelf '+(start/3+1)+' of '+(list.length/3);
    for(const [i,offer] of list.slice(start,start+3).entries()){
      const button=$('offer'+i),worn=preview(offer)===dressed;
      button.setAttribute('aria-pressed',String(i+start===pick));
      button.querySelector('canvas').dataset.bird=preview(offer);
      button.querySelector('b').textContent=offer.name;
      const price=button.querySelector('span');
      price.className=Scores.owns(offer.key)?'owned':'coins';
      price.innerHTML=worn?icon('tick')+'Wearing':Scores.owns(offer.key)?'Owned':icon('biscuit')+offer.price;
      button.setAttribute('aria-label',offer.name+', '+price.textContent+(Scores.owns(offer.key)?'':' biscuits'))
    }
    $('quip').textContent=message||item.line;
    const btn=$('buy');
    btn.disabled=wearing||(!owned&&missing>0);
    btn.classList.toggle('equipped',wearing);
    btn.innerHTML=wearing?icon('tick')+'Wearing':owned?'Wear it':missing>0?
      'Need '+missing+' more': 'Buy &amp; wear '+icon('biscuit')+item.price;
    paintPreview()
  }
  $('starLink').onclick=()=>showPass();
  $('starLink').addEventListener('packed',({detail})=>{
    if(detail!=null)dressed=detail;
    refresh()
  });
  for(const [category] of cats)$('tab-'+category).onclick=()=>{
    if(part===category)return;
    part=category;pick=firstUnowned(part);refresh()
  };
  for(let i=0;i<3;i++)$('offer'+i).onclick=()=>{pick=shelfStart()+i;refresh()};
  function turn(step){
    pick=mod(shelfStart()+step*3,Wardrobe.stock[part].length);
    refresh()
  }
  $('prevShelf').onclick=()=>turn(-1);
  $('nextShelf').onclick=()=>turn(1);
  const wares=board.querySelector('.wares');
  let start;
  wares.onpointerdown=e=>{
    if(e.isPrimary&&e.pointerType!=='mouse')start=[e.clientX,e.clientY]
  };
  wares.onpointercancel=()=>{start=null};
  wares.onpointerup=e=>{
    if(!start||!e.isPrimary)return;
    const dx=e.clientX-start[0],dy=e.clientY-start[1];start=null;
    if(Math.abs(dx)<38||Math.abs(dx)<Math.abs(dy)*1.3)return;
    // Suppress only the synthetic tap from this swipe.
    const stop=e=>e.stopPropagation();
    wares.addEventListener('click',stop,{capture:true,once:true});
    setTimeout(()=>wares.removeEventListener('click',stop,true),90);
    turn(dx>0?-1:1)
  };
  $('buy').onclick=()=>{
    const item=Wardrobe.stock[part][pick];
    if(!Scores.owns(item.key)){
      if(!Scores.buy(item.key)){refresh();return}
      AudioGame.sfx('bought');
    }
    dressed=preview(item);
    if(!draft){hat=dressed;Scores.remember(nickname,hat)}
    refresh(item.name+' is on. Ready to run!');
  };
  refresh()
}
;
// album.js
// The results ribbon opens on the medals earned this run. Reading the
// collection and switching players never submits another result.
function awardButton(record){
  const won=record.earned;
  const lead=Medals.catalogue.find(m=>m.id===won[0]);
  const msg=won.length?(won.length===1?'New medal!':won.length+' new medals!'):'Achievements';
  const detail=lead?lead.title:Medals.list(Scores.progress(nickname)).length+' of '+Medals.catalogue.length;
  return '<button id="runMedals" class="'+(lead?'justWon':'')+'">'+icon('rosette')+
    '<b>'+msg+'</b><span>'+detail+'</span>'+icon('right')+'</button>'
}
function showAwards(){
  const fromScore=screen==='final';
  Scores.restore();
  const people=[],seen=new Set();
  for(const p of [{name:nickname,player:hat},...Scores.recent,...Scores.rows(true),...Scores.rows(false),...Scores.profiles]){
    const key=Scores.id(p.name);
    if(!seen.has(key)){people.push(p);seen.add(key)}
  }
  const playerOpts=people.map((p,i)=>'<option value="'+i+'">'+safe(p.name)+'</option>').join('');
  const categories=['Chase','Obstacles','Biscuits','Close calls','Outfits','Records','Routes'].map((name,i)=>'<option value="'+i+'">'+name+'</option>').join('');
  const player=people.length>1?
    '<label class="pickPlayer"><select aria-label="Whose achievements" id="awardPlayer">'+playerOpts+'</select>'+icon('right')+'</label>':
    '<b class="singleName">'+safe(nickname)+'</b>';
  show('awards','<h1>Achievements</h1>'+closeBtn+
    '<div class="bookTop"><div class="bookPlayer">'+portrait(hat)+player+'</div>'+
    '<div class="bookCount">'+icon('rosette')+'<div><b id="medalTotal"></b><div class="progressTrack"><i id="medalBar"></i></div></div></div></div>'+
    '<div class="bookTools"><label class="pickGroup"><select aria-label="Achievement category" id="awardGroup"><option value="">All groups</option>'+categories+'</select>'+icon('right')+'</label>'+
    '<div class="bookFilters" role="group" aria-label="Show achievements">'+
      '<button id="every" aria-pressed="true">All</button><button id="todo" aria-pressed="false">To earn</button><button id="won" aria-pressed="false">Earned</button></div></div>'+
    '<div id="album" role="region" tabindex="0" aria-label="Medal collection"></div>'+
    '<div class="albumFoot"><p id="bookInfo"></p>'+action('awardsDone',fromScore?'Back to score':'Play',fromScore?'left':'play',fromScore?'small':'big')+'</div>',
    'Achievements for '+nickname);
  const leave=fromScore?showResult:home;
  $('back').onclick=leave;
  $('back').setAttribute('aria-label',fromScore?'Back to score':'Back to title');
  let person=0,filter='every';
  $('awardsDone').onclick=fromScore?leave:()=>showSetup(false,people[person]);
  function refresh(){
    const p=people[person],stats=Scores.progress(p.name);
    const eligible=Medals.catalogue,won=Medals.list(stats);
    const fresh=fromScore&&person===0?record.earned:[];
    const group=$('awardGroup').value;
    const selected=eligible.filter(m=>(group===''||Medals.groups[Number(group)]===m.group)&&
      (filter==='every'||Medals.earned(stats,m)===(filter==='won')));
    const sections=new Map();
    if(fresh.length)sections.set('Just earned',[]);
    for(const m of selected){
      const name=fresh.includes(m.id)?'Just earned':m.group;
      if(!sections.has(name))sections.set(name,[]);
      sections.get(name).push(m)
    }
    board.querySelector('[data-bird]').dataset.bird=p.player;
    paintPreview();
    $('medalTotal').textContent=won.length+' / '+eligible.length+' medals';
    $('medalBar').style.width=100*won.length/eligible.length+'%';
    for(const key of ['every','todo','won'])$(key).setAttribute('aria-pressed',String(filter===key));
    function row(m){
      const done=Medals.earned(stats,m),n=Math.min(m.goal,Medals.number(stats[m.stat]));
      const progress=done?'<span class="gotIt">'+icon('tick')+'Earned</span>':
        '<div class="medalProgress"><span class="progressTrack"><i style="width:'+100*n/m.goal+'%"></i></span><span>'+n.toLocaleString('en-GB')+' / '+m.goal.toLocaleString('en-GB')+'</span></div>';
      return '<li class="medalRow '+(done?'unlocked':'locked')+'" data-medal="'+m.id+'">'+
        '<div class="medallion">'+icon(m.icon)+'</div><div class="medalText"><h3>'+m.title+'</h3>'+
        '<p>'+m.description+'</p>'+progress+'</div></li>'
    }
    let html='';
    for(const [name,items] of sections){
      if(!items.length)continue;
      html+='<section><h2>'+name+'</h2><ul>'+items.map(row).join('')+'</ul></section>'
    }
    if(!html)html='<div class="bookEmpty">'+icon('rosette')+
      (filter==='won'?'<h3>Nothing on the mantelpiece yet.</h3><p>Choose To earn to find your next challenge.</p>':
        '<h3>Take a bow!</h3><p>You’ve earned every medal in this selection.</p>')+'</div>';
    $('album').innerHTML=html;$('album').scrollTop=0;
    $('bookInfo').textContent=Scores.saved?'Saved by player name':'Saved for this session only';
    $('announce').textContent=p.name+' has earned '+won.length+' of '+eligible.length+' medals. '+selected.length+' shown.'
  }
  if($('awardPlayer'))$('awardPlayer').onchange=e=>{person=Number(e.target.value);refresh()};
  $('awardGroup').onchange=refresh;
  for(const key of ['every','todo','won'])$(key).onclick=()=>{filter=key;refresh()};
  refresh()
}

// Between the two action pads in landscape and just above them in portrait.
// Only change the DOM on a new notice. Route choices take priority and the
// queue uses chase time so pauses never eat a medal or skip a fork.
const trailNews=$('trailNews');
let notices=null;
function startNotices(r){
  trailNews.hidden=true;trailNews.replaceChildren();
  notices=r.practice?null:{
    watch:Medals.watch(Scores.progress(nickname),Scores.best(r.kids,nickname)?.score),
    next:0,until:0,kind:'',displayedAt:-1,powerAt:r.powerAt
  }
}
function savePins(){
  if(run&&!run.practice&&!record)Scores.keepMedals(nickname,notices?.watch.won)
}
function updateNotices(r){
  const n=notices;
  if(!n)return;
  n.watch.check(r);
  if(r.fork&&r.fork.time-r.time<=2.18){
    if(n.kind==='fork')return;
    if(n.kind==='prize'&&r.time-n.displayedAt<.9)n.next--;
    n.kind='fork';n.until=r.fork.time;
    const high=Chase.routes[r.fork.high].name,low=Chase.routes[r.fork.low].name;
    trailNews.innerHTML='<div class="routeFork"><span>'+icon('up')+high+icon(r.fork.topPower)+'</span>'+
      '<span>'+icon('down')+low+icon(r.fork.bottomPower)+'</span></div>';
    $('announce').textContent='Jump for '+high+' and a '+r.fork.topPower+', or stay low for '+low+' and a '+r.fork.bottomPower+'.';
    trailNews.hidden=false;
    return
  }
  if(n.kind==='fork'){
    n.kind='arrival';n.until=r.time+1.24;
    trailNews.innerHTML='<div class="arrival">'+icon('flag')+Chase.routes[r.route].name+'</div>';
    return
  }
  if(n.powerAt!==r.powerAt){
    n.powerAt=r.powerAt;n.kind='power';n.until=r.time+1.5;
    trailNews.innerHTML='<div class="arrival">'+icon(r.power)+(r.power==='shield'?'Shield · 1 hit':'Magnet · 8s')+'</div>';
    trailNews.hidden=false;
    return
  }
  if(r.time<n.until)return;
  if(n.next<n.watch.won.length){
    const medal=n.watch.won[n.next++];
    n.kind='prize';n.until=r.time+2.05;n.displayedAt=r.time;
    trailNews.innerHTML='<div class="medalFlash">'+icon('rosette')+
      '<div><small>New medal!</small><strong>'+medal.title+'</strong></div></div>';
    trailNews.hidden=false
  }else if(n.kind){
    n.kind='';trailNews.hidden=true;trailNews.replaceChildren()
  }
}
;
// feedback.js
// Haptics are local to the hand on this device. Keyboard actions, remote
// runners and input replays never call into this module.
const TouchFeedback=(()=>{
  const setting=$('haptics'),key='dgs-haptics';
  const vibrates=typeof navigator.vibrate==='function';
  const nativeSwitch=!vibrates&&'switch' in document.createElement('input');
  const touch=navigator.maxTouchPoints>0||matchMedia('(any-pointer:coarse)').matches;
  const controls=[];
  $('touchOption').hidden=!touch||!vibrates&&!nativeSwitch;
  if(nativeSwitch)$('touchHint').textContent='Tap for a tick. Holds light up.';
  // On iPhone a direct tap can carry on sliding after the native tick.
  const hold=$('tapHold'),holdKey='dgs-tap-hold';
  $('holdOption').hidden=!touch||!nativeSwitch;
  try{hold.checked=localStorage.getItem(holdKey)==='1'}catch{}
  hold.onchange=()=>{
    if(!hold.checked)clearPress();
    try{localStorage.setItem(holdKey,hold.checked?'1':'0')}catch{}
  };
  try{setting.checked=localStorage.getItem(key)!=='0'}catch{}
  function sync(){
    for(const input of controls)input.hidden=!setting.checked
  }
  function pulse(move){
    if(!setting.checked)return;
    if(vibrates){
      try{navigator.vibrate(move==='slide'?16:10)}catch{}
    }else if(nativeSwitch&&move==='slide'){
      // A native switch ticks on a tap, which a long press may never
      // become. Give immediate feedback even with a finger still down.
      AudioGame.sfx('contact')
    }
  }
  setting.onchange=()=>{
    sync();
    try{localStorage.setItem(key,setting.checked?'1':'0')}catch{}
    pulse('jump')
  };
  function reset(){
    setting.checked=true;hold.checked=false;sync();
    try{localStorage.removeItem(key);localStorage.removeItem(holdKey);return true}catch{return false}
  }
  function pad(button){
    if(!touch||!nativeSwitch)return button;
    // iPhone provides a system tick on a direct tap of a native switch.
    // Keep the labelled button for keyboard and assistive input. Both
    // surfaces share one pointer handler and exactly the same hit area.
    const wrapper=document.createElement('div'),input=document.createElement('input');
    wrapper.className='pad touchPad';wrapper.id=button.id;
    button.removeAttribute('id');button.className='padKey';
    input.type='checkbox';input.setAttribute('switch','');input.className='tapSwitch';
    input.tabIndex=-1;input.setAttribute('aria-hidden','true');
    input.onchange=()=>input.blur();
    button.before(wrapper);wrapper.append(button,input);
    controls.push(input);sync();
    // WebKit sizes this native control intrinsically, regardless of CSS width.
    const size=new ResizeObserver(()=>{
      if(input.offsetWidth&&input.offsetHeight)
        input.style.transform='scale('+wrapper.clientWidth/input.offsetWidth+','+wrapper.clientHeight/input.offsetHeight+')'
    });
    size.observe(wrapper);size.observe(input);
    return wrapper
  }
  return {pulse,pad,reset,get tapHold(){return nativeSwitch&&hold.checked}}
})();
;
// controls.js
let slideLocked=false;
function press(key){
  if(screen==='practice'){teachMove(key);return}
  if(screen!=='play')return;
  if(key==='jump'&&slideLocked){
    slideLocked=false;$('slide').classList.remove('held')
  }
  if(key==='slide'&&!Chase.isSliding(run))AudioGame.sfx('slide');
  Chase.press(run,key);
  family?.input(key);
  $(key).classList.add('held')
}
// Keyboard and touch share one set of held actions. A manual pause
// preserves a held slide, while losing focus releases all physical input.
const clearPress=(()=>{
  const heldKeys=new Set(),pointerIds=new Map(),gestures=new Map();
  const bindings={ArrowUp:'jump',Space:'jump',KeyW:'jump',ArrowDown:'slide',KeyS:'slide'};
  function clearPress(preserveSlide=false){
    const held=preserveSlide&&run?.held;
    for(const g of gestures.values())clearTimeout(g.hold);
    gestures.clear();
    for(const key of heldKeys)if(!held||bindings[key]!=='slide')heldKeys.delete(key);
    for(const [id,key] of pointerIds)if(!held||key!=='slide')pointerIds.delete(id);
    $('jump').classList.remove('held');
    if(!held){
      slideLocked=false;
      $('slide').classList.remove('held');
      if(run?.held)family?.input('up');
      Chase.release(run,'slide')
    }
  }
  function release(key){
    if(key==='slide'&&slideLocked)return;
    for(const code of heldKeys)if(bindings[code]===key)return;
    for(const action of pointerIds.values())if(action===key)return;
    $(key).classList.remove('held');
    if(key==='slide'&&run?.held)family?.input('up');
    Chase.release(run,key);
  }
  // The two buttons act on contact. In the rest of the chase, wait to tell
  // a tap from a swipe so a downward swipe on the right never jumps first.
  function thumbMove(id,key){
    const g=gestures.get(id);
    if(!g)return;
    clearTimeout(g.hold);gestures.delete(id);
    pointerIds.set(id,key);TouchFeedback.pulse(key);press(key)
  }
  stage.addEventListener('pointerdown',e=>{
    if(audioPanel.open||e.pointerType==='mouse'||!['play','practice'].includes(screen)||e.target.closest('button,input,.pad')||$('touch').hidden)return;
    const rect=stage.getBoundingClientRect();
    const id=e.pointerId,g={x:e.clientX,y:e.clientY,left:e.clientX<rect.left+rect.width/2};
    e.preventDefault();
    AudioGame.wake();
    stage.setPointerCapture(id);
    gestures.set(id,g);
    if(g.left)g.hold=setTimeout(()=>thumbMove(id,'slide'),125)
  });
  function swipe(e){
    const g=gestures.get(e.pointerId);
    if(!g)return;
    const dx=Math.abs(e.clientX-g.x),dy=e.clientY-g.y;
    if(dx>7||Math.abs(dy)>7){clearTimeout(g.hold);g.moved=true}
    if(Math.abs(dy)>=17&&Math.abs(dy)>dx*1.12)thumbMove(e.pointerId,dy<0?'jump':'slide');
  }
  stage.addEventListener('pointermove',swipe);
  function liftThumb(e){
    if(e.type==='pointerup')swipe(e);
    const g=gestures.get(e.pointerId);
    if(g){
      if(e.type==='pointerup'&&!g.moved)thumbMove(e.pointerId,g.left?'slide':'jump');
      else {clearTimeout(g.hold);gestures.delete(e.pointerId)}
    }
    const key=pointerIds.get(e.pointerId);
    if(key){pointerIds.delete(e.pointerId);release(key)}
  }
  for(const event of ['pointerup','pointercancel','lostpointercapture'])stage.addEventListener(event,liftThumb);
  for(const name of ['jump','slide']){
    const button=TouchFeedback.pad($(name));
    button.addEventListener('pointerdown',e=>{
      if(e.button!==0||!['practice','play'].includes(screen))return;
      if(e.target.tagName!=='INPUT'){
        e.preventDefault();
        button.setPointerCapture(e.pointerId)
      }
      AudioGame.wake();
      if(name==='slide'&&screen==='play'&&e.pointerType==='touch'&&TouchFeedback.tapHold){
        slideLocked=!slideLocked;
        if(!slideLocked){release(name);return}
      }
      pointerIds.set(e.pointerId,name);
      if(e.pointerType==='touch')TouchFeedback.pulse(name);
      press(name)
    });
    function up(e){
      if(e.type==='pointercancel'&&name==='slide')slideLocked=false;
      pointerIds.delete(e.pointerId);release(name)
    }
    button.addEventListener('pointerup',up);button.addEventListener('lostpointercapture',up);button.addEventListener('pointercancel',up);
    button.addEventListener('click',e=>{if(e.detail===0&&e.target.tagName!=='INPUT'){press(name);release(name)}});
    button.oncontextmenu=e=>e.preventDefault();
  }
  document.addEventListener('keydown',e=>{
    const code=e.code;
    if(e.metaKey||e.ctrlKey||e.altKey)return;
    if(pocket.open)return;
    if(classicGate.open){
      if(e.key==='Backspace'||/^[0-9]$/.test(e.key)){
        e.preventDefault();
        if(!e.repeat)typeDigit(e.key==='Backspace'?'erase':e.key)
      }
      return
    }
    if(audioPanel.open){
      if(code==='KeyM'&&!e.repeat&&$('dataSection').hidden)$('muteAll').click();
      return
    }
    if(e.target.tagName==='SELECT'||(e.target.id==='album'&&code==='Space'))return;
    if(e.target.id==='steady'){
      if(code==='Escape'||code==='KeyP'||code==='Enter'){e.preventDefault();countdown()}
      return
    }
    if(e.target.tagName==='INPUT'&&screen==='lobby')return;
    if(e.target.tagName==='INPUT'){
      if(code==='Enter'||code==='NumpadEnter'){e.preventDefault();e.target.blur();$('start').focus()}
      else if(code==='Escape')e.target.blur();
      return
    }
    if(code==='Escape'||code==='KeyP'){
      if(e.repeat)return;
      if(screen==='practice'&&code==='Escape'){leaveLesson();return}
      if(screen==='pause')countdown();
      else if(screen==='play'||screen==='count')pause();
      else if(code==='Escape'&&['help','setup','shop','final','scores','awards'].includes(screen))$('back').click();
      return;
    }
    if(code==='KeyM'&&!e.repeat){$('muteAll').click();return}
    if(screen==='practice'&&(code==='Enter'||code==='NumpadEnter'||(code==='Space'&&lesson.step===2))){
      if(e.target.tagName==='BUTTON'&&!e.target.classList.contains('pad'))return;
      e.preventDefault();if(!e.repeat)leaveLesson();return;
    }
    const live=['count','play','practice'].includes(screen);
    if(live&&bindings[code]){
      e.preventDefault();
      if(screen==='count'){
        if(run.time>0&&bindings[code]==='slide'&&!heldKeys.has(code)){
          heldKeys.add(code);Chase.press(run,'slide')
        }
        return
      }
      if(e.repeat)return;
      AudioGame.wake();heldKeys.add(code);press(bindings[code]);return
    }
    if(!live&&(code==='Enter'||code==='NumpadEnter'||code==='Space')){
      if(e.target.tagName==='A')return;
      if(e.repeat||performance.now()<lockedUntil){e.preventDefault();return}
      if(e.target.tagName==='BUTTON')return;
      const id=actionTarget();if(id){e.preventDefault();$(id)?.click()}
    }
  });
  document.addEventListener('keyup',e=>{
    if(bindings[e.code]){
      heldKeys.delete(e.code);release(bindings[e.code]);
    }
  });
  return clearPress
})();
;
// app.js
const board=$('board'),title=$('homeScreen');
const helpButton=$('help'),soundButton=$('sound'),fullButton=$('fullscreen');
const audioPanel=$('audioPanel'),pocket=$('pocket');
const safe=s=>String(s).replace(/[<>&"']/g,c=>({'<':'&lt;','>':'&gt;','&':'&amp;','"':'&quot;',"'":'&#39;'}[c]));
const icon=name=>'<svg aria-hidden="true"><use href="#i-'+name+'"/></svg>';
const key=n=>'<kbd>'+icon(n)+'</kbd>';
const closeBtn='<button class="circle close" aria-label="Back to title" id="back">'+icon('close')+'</button>';
const action=(id,text,symbol='play',cls='big')=>'<button id="'+id+'" class="'+cls+'">'+(symbol?icon(symbol):'')+text+'</button>';
const portrait=(index,pose='idle')=>'<canvas data-bird="'+index+'" data-pose="'+pose+'" width="432" height="378" aria-hidden="true"></canvas>';
const keys='<div class="keys"><span>'+key('up')+' Jump presents</span><span>'+key('down')+' Slide under washing</span></div>';
let sleeping=false,lastFrame=0,paintTime=0,lockedUntil=0,courseDraft='';
let previews=[];
// Only the LAN distribution installs a race client.
let family=null;
const root=document.documentElement;
const requestFull=(document.fullscreenEnabled&&root.requestFullscreen)||(document.webkitFullscreenEnabled&&root.webkitRequestFullscreen);
const installed=navigator.standalone||matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches;
const appleMobile=/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1;
const phoneHelp=location.protocol!=='file:'&&(appleMobile||navigator.maxTouchPoints>0);
if(!requestFull&&phoneHelp)option(fullButton,'full','How to play full screen');
const actionTarget=()=>({home:'play',setup:$('outfitDone')?.hidden===false?'outfitDone':'start',shop:'shopDone',help:'got',scores:'boardAction',awards:'awardsDone',final:'again',pause:'resume'})[screen];
function seed(){
  return window.crypto?.getRandomValues?crypto.getRandomValues(new Uint32Array(1))[0]:(Math.random()*2**32)>>>0
}
// The static site fetches a scene once, shortly before it is needed.
// The standalone file uses the same path with embedded, offline URLs.
function loadArt(img){
  const retry=img.hasAttribute('src');
  if(retry&&(!img.complete||img.naturalWidth))return;
  // A still results screen gets no animation frame after an async decode.
  const ready=()=>{
    if(img===village?screen!=='final':screen==='final')redrawStill()
  };
  if(!img.decode)img.onload=ready;
  const src=img.dataset.src;
  // WebKit can reuse a failed response for the same URL on replay.
  img.src=retry&&!src.startsWith('data:')?src+'?retry='+Date.now():src;
  if(img.decode)img.decode().then(ready,()=>{})
}
function show(which,content='',message='') {
  if(pocket.open)pocket.close();
  if(screen==='final'&&which!=='final')AudioGame.hushChef();
  const isTitle=which==='home', bg=isTitle||which==='help', playing=which==='count'||which==='play';
  clearPress(which==='pause'||which==='count');
  screen=which;stage.dataset.screen=which;
  hud.show(run&&!run.practice&&['count','play','pause','end'].includes(which));
  wake();
  if(steady)resizeBuffer(stage.clientWidth);
  soundIcon();
  title.hidden=!isTitle;$('cover').hidden=!bg;
  $('shop').hidden=!isTitle;
  $('medals').hidden=!isTitle;
  if(isTitle){
    Scores.restore();
    $('shop').innerHTML=icon('store')+'Shop <span class="coins">'+icon('biscuit')+Scores.balance+'</span>'
  }
  $('sheet').hidden=!content;board.innerHTML=content;$('sheet').scrollTop=0;
  const training=which==='practice',result=which==='final';
  if(!bg&&!result)loadArt(village);
  if(playing||result)loadArt($(kids?'carrot':'roast'));
  $('lesson').hidden=!training;
  $('pause').hidden=!playing||!!family?.playing;$('touch').hidden=!(playing||training);
  $('scene').setAttribute('aria-label',result?(kids?'The smiling chef hands the turkey a giant carrot.':'The chef pulls the Christmas turkey out of the oven.'):'Snowy Christmas chase');
  fullButton.hidden=playing||training||installed||!requestFull&&!phoneHelp;$('options').hidden=false;
  if(playing)placeScores();
  $('announce').textContent=message;
  const back=$('back');if(back)back.onclick=home;
  if(content) {
    previews=[...board.querySelectorAll('canvas')];
    for(const cv of previews) {
      const cc=cv.getContext('2d');cc.lineCap=cc.lineJoin='round';
      if(cv.dataset.prop)cc.scale(2,2);
      else cc.scale(1.82,1.82);
    }
    paintPreview()
  } else previews=[];
  if(document.activeElement instanceof HTMLElement&&document.activeElement!==document.body)document.activeElement.blur();
  if(result)fitResult();
  drawFrame()
}
function paintPreview(){
  for(const cv of previews){
    if(cv.closest('[hidden]'))continue;
    c=cv.getContext('2d');c.clearRect(0,0,cv.width,cv.height);
    const t=reduced?.3:clock;
    if(cv.dataset.prop==='gift'){
      group(90,120,0,.76);gift(0,0,0,Chase.gifts[3]);end()
    }
    else if(cv.dataset.prop==='line')washing(90,181,t,Chase.lines[0],.83,false);
    else if(cv.dataset.prop==='cookie'){
      starCookie(50,73,t,1.36);starCookie(126,55,t,1.29,true)
    }
    else if(cv.dataset.prop==='power'){
      powerBadge('magnet',49,74,103);powerBadge('shield',127,56,102)
    }
    else if(cv.dataset.prop==='carrot'){
      group(90,64,0,.91);heartCarrot(0,0,t,66);end()
    }
    else {
      shadow(119,191,110,11);
      const p=Number(cv.dataset.bird);
      turkey(126,190,.905,p,.65*sin(t*3+p%4),t+p%4*.9,cv.dataset.pose);
    }
  }
  c=main
}
function home(){
  if(screen==='pause')savePins();
  classicPlayer=null;kids=true;courseDraft='';
  run=null;lesson=null;record=null;bits=[];words=[];
  show('home','','Don’t Get Stuffed! How far can you run?');
}
function showHelp(){
  const touch=matchMedia('(pointer:coarse)').matches;
  const row=(prop,h,p)=>'<div class="rule"><canvas width="360" height="256" data-prop="'+prop+'" aria-hidden="true"></canvas><div><b>'+h+'</b><p>'+p+'</p></div></div>';
  show('help','<h1>How to play</h1>'+closeBtn+
    row('gift','Jump over anything on the snow',(touch?'Swipe up or tap right.':'Press ↑, W or Space.')+' Watch for runaway sleighs!')+
    row('line','Slide under anything hanging',(touch?'Swipe down or tap left.':'Press ↓ or S.')+' Hold for long lines. Chevrons mean slide.')+
    row('cookie','Collect star biscuits','Gold counts as one, icy blue as three. Get 10 points per biscuit and 1 per metre.')+
    row('power','Jump onto a bridge or zip underneath','Pick a shield to block one hit or a magnet to pull in biscuits for 8 seconds.')+
    row('carrot','Win back a heart','Lose a heart? The gold ring protects you for one second. Jump for a carrot every minute.')+
    '<div class="actions">'+action('try','Try tutorial','book')+action('got','Got it!','','small')+'</div>','How to play');
  $('got').onclick=home;
  $('try').onclick=()=>practice(hat,home);
}
// A local family latch, reset at the title, on a player change or when
// selecting Kids. Scores can be viewed without launching Classic.
const classicGate=$('classicGate'),familyCode='2512';
let classicPlayer=null,entry='',afterCode=null,resetKind='',gateMessage='';
$('gatePad').innerHTML=[1,2,3,4,5,6,7,8,9].map(n=>action('digit'+n,n,'','small')).join('')+
  action('gateCancel','Cancel','','small')+action('digit0',0,'','small')+
  '<button class="small" id="eraseDigit" aria-label="Delete digit">'+icon('erase')+'</button>';
function paintEntry(message=gateMessage){
  $('gateMessage').textContent=message;
  for(let i=0;i<4;i++)$('gateDots').children[i].classList.toggle('filled',i<entry.length)
}
function askForCode(done,reset=''){
  if(classicPlayer&&!reset){done();return}
  resetKind=reset;
  $('gateTitle').textContent=reset==='all'?'Clear all?':reset==='boards'?'Clear scores?':'Classic mode';
  gateMessage=reset==='all'?'Enter the family code to erase all game data here. This can’t be undone.':
    reset==='boards'?'Enter the family code to erase both leaderboards. This can’t be undone.':
    'Grown-ups, enter the four-digit code.';
  clearPress();entry='';afterCode=done;paintEntry();
  classicGate.showModal()
}
function typeDigit(key){
  if(!classicGate.open)return;
  entry=key==='erase'?entry.slice(0,-1):entry+key;
  if(entry.length<4){paintEntry();return}
  if(entry!==familyCode){
    entry='';paintEntry('Oops! That code didn’t match. Try again.');return
  }
  const done=afterCode;
  // A replay may keep the code, a different player may not.
  classicPlayer=resetKind?null:Scores.id($('name')?.value)||Scores.id(nickname);
  entry='';afterCode=null;classicGate.close();
  done()
}
for(let i=0;i<=9;i++)$('digit'+i).onclick=()=>typeDigit(String(i));
$('eraseDigit').onclick=()=>typeDigit('erase');
$('gateCancel').onclick=()=>classicGate.close();
classicGate.onclose=()=>{if(!classicGate.open){entry='';afterCode=null;paintEntry()}};
function modes(active,ranking=false){
  return '<div class="modes" role="group" aria-label="Game mode">'+
    '<button class="mode" id="kids" aria-pressed="'+active+'">'+icon('carrot')+'Kids mode</button>'+
    '<button class="mode" id="classic" aria-pressed="'+!active+'">'+icon(ranking||classicPlayer?'chef':'lock')+'Classic</button></div>';
}
function selectMode(k){
  if(!k&&!classicPlayer){askForCode(()=>selectMode(false));return}
  if(k)classicPlayer=null;
  kids=k;
  $('classic').innerHTML=icon(k?'lock':'chef')+'Classic';
  $('classic').setAttribute('aria-label',k?'Classic, enter code':'Classic');
  $('classic').setAttribute('aria-pressed',String(!k));
  $('kids').setAttribute('aria-pressed',String(k));
  $('kids').title='The chef has a carrot for you.';
  $('classic').title='Lose your last heart and you’re dinner.';
}
const turkeyNames=(()=>{
  const first=['Sir','Lady','Dr','Dame','Lord','King','Miss','Tiny','Big','Lil','Hot','Fast','Wild','Cool','Boss','Mad','Disco','DJ','Turbo','Coco','Mini','Spicy','Lucky','Jolly','Posh'];
  const last=['Baste','Giblet','Wings','Beak','Gravy','Sprout','Spuds','Cluck','Wattle','Stuffin','Pudding','Pepper','Nog','Tinsel','Roast','Fluff','Crisp','Thyme','Beans','Goose','Peck','Flap','Dash','Legs'];
  const pool=['Leg It Liz','Brine Brian','Gravy Dave','Wing Crosby','Wattle Lot','Noel Nibbles','Thigh Spy','Baste Case','Sprout Scout','Sage Advice','Yule Bolt','Birdie Brie','Sir Loin','Cluck Luck','Egg Noggin','Peckish Pete','Cran Barry','Dinner Date','Mint Sauce','Cold Turkey','Runny Honey','Jingle Belle','Spud Muffin','Flap Jack','Trotter Tot','Parsnip Pat','Giblet Jim','Mince Pie','Paxo Max','Cluck Star'];
  for(const a of first)for(const b of last)if(a.length+b.length<12)pool.push(a+' '+b);
  const used=new Set();
  return current=>{
    const taken=new Set([current,...[...Scores.recent,...Scores.rows(true),...Scores.rows(false)].map(p=>p.name)].map(Scores.id));
    let options=pool.filter(x=>!taken.has(Scores.id(x))&&!used.has(x));
    if(!options.length){used.clear();options=pool.filter(x=>!taken.has(Scores.id(x)))}
    if(!options.length)options=pool.filter(x=>Scores.id(x)!==Scores.id(current));
    const name=options[seed()%options.length];
    used.add(name);
    return name
  }
})();
const adjustments=[
  ['hat','Hat','Hat',Wardrobe.hats],['face','Face','Face',Wardrobe.faces],['coat','Feathers','Coat',Wardrobe.coats]
];
function dressingRoom(id){
  const rolls=adjustments.map(([part,label,key])=>
    '<div class="fitting"><span>'+label+'</span><div class="roller">'+
    '<button id="prev'+key+'" class="circle" aria-label="Previous '+label.toLowerCase()+'">'+icon('left')+'</button>'+
    '<b id="choice-'+part+'"></b>'+
    '<button id="next'+key+'" class="circle" aria-label="Next '+label.toLowerCase()+'">'+icon('right')+'</button></div></div>').join('');
  const colours=Wardrobe.colours.map(([name,cap,,,scarf],i)=>
    '<button id="tone'+i+'" class="swatch" aria-label="'+name+' outfit" title="'+name+'" style="--cap:'+cap+';--scarf:'+scarf+'">'+icon('tick')+'</button>').join('');
  return '<div class="model">'+portrait(id)+action('dressUp','Dress up','hanger','small')+action('shuffleLook','Shuffle look','mix','small')+
    '</div><div class="choices" id="outfit" hidden>'+rolls+'<div class="fitting"><span>Colours</span><div class="tones" role="group" aria-label="Hat and scarf colours">'+colours+'</div></div>'+
    '<div class="launch">'+shopButton()+action('outfitDone','Done','tick')+'</div></div>';
}
function showSetup(change=false,draft=null){
  if(change){kids=true;classicPlayer=null}
  Scores.restore();
  const other=Scores.recent.find(p=>Scores.id(p.name)!==Scores.id(nickname));
  const initial=draft||(change?other||{name:turkeyNames(nickname),player:(hat+1)%720}:{name:nickname,player:hat});
  let selected=initial.player;
  const recent=Scores.recent.length>1?'<label class="recent" title="Recent players">'+icon('right')+
    '<select id="recentPlayer" aria-label="Recent players"><option value="" disabled selected>Recent players</option>'+
    Scores.recent.map((p,i)=>'<option value="'+i+'">'+safe(p.name)+'</option>').join('')+'</select></label>':'';
  show('setup','<h1>Pick your turkey</h1>'+closeBtn+'<div id="picker">'+dressingRoom(selected)+
    '<div id="playerSetup"><div class="nameRow"><div class="nameField"><input id="name" type="text" aria-label="Your leaderboard name" spellcheck="false" autocomplete="off" enterkeyhint="done" maxlength="12" placeholder="Your name" value="'+safe(initial.name)+'">'+recent+'</div>'+
    '<button class="small" id="rollName" aria-label="Roll a new name" title="Roll a new name">'+icon('dice')+'</button></div>'+
    modes(kids)+'<div id="explain"><label for="courseCode">Course code</label>'+
    '<div class="codeBox"><input id="courseCode" type="text" autocomplete="off" autocapitalize="characters" spellcheck="false" enterkeyhint="done" placeholder="Random" value="'+safe(courseDraft)+'" aria-describedby="codeHint">'+
    '<button type="button" id="randomCourse" aria-label="Clear code for a random course" title="Random course">'+icon('close')+'</button></div>'+
    '<span class="sr" id="codeHint">Use up to eight letters or numbers to share a course. Leave blank for a random chase.</span></div>'+
    action('start',practised?'Start chase':'Let’s play')+'</div></div>','Pick a name and start the chase. Choose Dress up to change your look.');
  // Both views use the same turkey and form, including an unfinished code.
  function editLook(on,focus=true){
    $('picker').classList.toggle('editing',on);
    $('playerSetup').hidden=$('dressUp').hidden=on;
    $('outfit').hidden=$('shuffleLook').hidden=!on;
    const inLobby=family?.editing;
    board.querySelector('h1').textContent=on?'Dress up':inLobby?'Edit your turkey':'Pick your turkey';
    $('back').setAttribute('aria-label',on?'Back to picker':inLobby?'Cancel and return to lobby':'Back to title');
    $('back').onclick=on?()=>editLook(false):inLobby?family.cancelEdit:home;
    if(focus)$(on?'shuffleLook':'dressUp').focus({preventScroll:true})
  }
  editLook(Boolean(draft?.editing),false);
  $('dressUp').onclick=()=>editLook(true);
  $('outfitDone').onclick=()=>editLook(false);
  $('openShop').onclick=showShop;
  const field=$('courseCode');
  field.onfocus=()=>field.select();
  field.oninput=()=>{courseDraft=field.value;field.setCustomValidity('')};
  $('randomCourse').onclick=()=>{
    field.value=courseDraft='';field.setCustomValidity('');
    $('announce').textContent='A new random course each time.'
  };
  selectMode(kids);
  $('kids').onclick=()=>selectMode(true);$('classic').onclick=()=>selectMode(false);
  const input=$('name');
  family?.picker(chooseLook);
  const bird=board.querySelector('[data-bird]');
  function chooseLook(id,speak=true){
    selected=id;
    const look=Wardrobe.look(id);
    bird.dataset.bird=id;
    for(const [part,,,values] of adjustments)$('choice-'+part).textContent=values[look[part]];
    Wardrobe.colours.forEach((_,i)=>$('tone'+i).setAttribute('aria-pressed',String(look.colour===i)));
    if(speak)$('announce').textContent=[input.value, Wardrobe.hats[look.hat], Wardrobe.faces[look.face], Wardrobe.coats[look.coat]+' feathers',Wardrobe.colours[look.colour][0]+' outfit'].join(', ');
    paintPreview()
  }
  function changePart(part,value){
    chooseLook(Wardrobe.index({...Wardrobe.look(selected),[part]:value}))
  }
  chooseLook(selected,false);
  for(const [part,,key,values] of adjustments){
    function cycle(step){
      let n=Wardrobe.look(selected)[part];
      do{n=mod(n+step,values.length)}while(!Scores.unlocked(part,n));
      changePart(part,n)
    }
    $('prev'+key).onclick=()=>cycle(-1);
    $('next'+key).onclick=()=>cycle(1)
  }
  Wardrobe.colours.forEach((_,i)=>$('tone'+i).onclick=()=>changePart('colour',i));
  $('shuffleLook').onclick=()=>chooseLook(Scores.shuffle(selected,seed));
  function checkPlayer(){
    const name=Scores.clean(input.value)||initial.name||nickname;
    if(!kids&&Scores.id(name)!==classicPlayer)selectMode(true);
    return name
  }
  input.oninput=checkPlayer;
  $('rollName').onclick=()=>{
    // A roll gives this player a fresh nickname. Typing or selecting a
    // different player still needs the family code for Classic.
    input.value=turkeyNames(input.value);
    if(!kids&&classicPlayer)classicPlayer=Scores.id(input.value);
    $('announce').textContent='Your name is '+input.value;
  };
  if(recent)$('recentPlayer').onchange=e=>{
    const p=Scores.recent[Number(e.target.value)];
    e.target.selectedIndex=0;
    input.value=p.name;checkPlayer();chooseLook(p.player)
  };
  input.onfocus=()=>input.select();
  $('start').onclick=()=>{
    const raw=field.value.trim();
    if(raw&&!Chase.course(raw)){
      field.setCustomValidity('Use 1 to 8 letters or numbers, or leave blank for a random chase.');
      field.reportValidity();return
    }
    courseDraft=raw;
    nickname=checkPlayer();hat=selected;
    if(family){family.join();return}
    Scores.remember(nickname,hat);
    if(!practised)practice(hat,beginRun);else beginRun()
  };
}
function resetTrack(player,recipe,training){
  record=null;
  run=Chase.newRun(recipe,player,training);
  camera=createCamera(Chase.distance);
  paceFrame=createFramePacer();
  startNotices(run);
  bits=[];words=[];chefX=chefPositions[3];lastCookie=-3;lastDust=0;streak=0;
  endClock=0;acc=0;lastFrame=performance.now();AudioGame.reset();
}
function practice(player,after){
  lesson={step:0,after,waiting:true};
  resetTrack(player,Chase.course(55,kids),true);
  show('practice');
  promptLesson(0)
}
function promptLesson(step){
  lesson.step=step;lesson.waiting=true;
  clearPress();bits=[];words=[];
  const done=step===2;
  const target=done?'':step?'slide':'jump';
  stage.dataset.move=target;
  $('touch').hidden=done;$('ready').hidden=!done;$('skip').hidden=done;
  $('ready').innerHTML=icon(lesson.after===home?'home':'play')+(lesson.after===home?'Back to title':'Start chase');
  $('lessonHeading').textContent=done?'You’ve got it!':step?'Slide under the washing':'Jump the present';
  const touch=matchMedia('(pointer:coarse)').matches;
  $('lessonHint').textContent=done?'Lose all three hearts and the chef catches you. Jump for a carrot each minute to win one back!':touch?
    (step?'Swipe down or tap left. Hold for longer lines.':'Swipe up or tap right to jump. Grab biscuits for the shop!'):
    (step?'Tap Slide or press ↓. Hold for longer lines.':'Tap Jump or press ↑. Each star biscuit is worth 10 points.');
  $('announce').textContent=done?'Practice complete.':'Practice move '+(step+1)+' of 2.';
  if(done)AudioGame.sfx('go');
}
function teachMove(key){
  const required=stage.dataset.move;
  if(!lesson.waiting||!required)return;
  if(key!==required){
    $('lessonHint').textContent=required==='jump'?'Try swiping up or tap Jump.':'Try swiping down or tap Slide.';
    return;
  }
  lesson.waiting=false;stage.dataset.move='';
  $('lessonHeading').textContent=key==='jump'?'Nice jump!':'Smooth slide!';
  $('lessonHint').textContent=key==='jump'?'Follow the biscuits to line up your jumps.':'That’s both moves sorted!';
  if(key==='slide')AudioGame.sfx('slide');
  Chase.press(run,key);
  $(key).classList.add('held')
}
function leaveLesson(){
  if(screen!=='practice')return;
  const after=lesson.after;
  lesson=null;practised=true;stage.dataset.move='';
  try{localStorage.setItem('dgs-practised','1')}catch{}
  after();
}
$('skip').onclick=leaveLesson;$('ready').onclick=leaveLesson;
function beginRun(){
  if(!kids&&classicPlayer!==Scores.id(nickname)){
    classicPlayer=null;
    askForCode(beginRun);return
  }
  let recipe=courseDraft?Chase.course(courseDraft,kids):null;
  if(!recipe){
    const next=seed();
    recipe=Chase.course(next===lastSeed?(next+1)>>>0:next,kids)
  }
  lastSeed=recipe.seed;
  Scores.restore();
  bestToBeat=Scores.rows(kids)[0]?.score||0;
  resetTrack(hat,recipe,false);
  countdown()
}
function countdown(){
  count=2.01;acc=0;lastFrame=performance.now();
  show('count','',nickname+' is ready. Use Up to jump and Down to slide.');
  AudioGame.sfx('tick')
}
// The result belongs to the last simulation tick. Only the score sheet
// waits for the chef animation, so closing the page cannot lose the run.
function bankResult(r=Chase.result(run),feats=run.feats){
  if(record)return;
  const placement=Scores.submit(kids,nickname,r,feats);
  placement.earned=[...new Set([...notices.watch.won.map(m=>m.id),...placement.earned])];
  record={...r,...placement,joke:dinnerJoke()};
}
function finishRun(){
  if(family?.playing){family.finish();return}
  record.servedAt=clock;
  clearPress();lockedUntil=performance.now()+380;
  if(!kids)AudioGame.sfx('oven');
  showResult()
}
function showResult(){
  const r=record,mode=kids?'Kids':'Classic';
  const hearts=r.heartsWon?'<span class="restored" title="Hearts restored"><b>'+icon('heart')+' +'+r.heartsWon+'</b><span class="sr"> hearts restored</span><span class="statLabel" aria-hidden="true">Restored</span></span>':'';
  const mark=r.improved?'New personal best!':'Personal best · '+r.best+' pts';
  show('final','<h1>'+(kids?'Snack time!':'Stuffed!')+'</h1>'+closeBtn+
    '<p class="joke">'+r.joke+'</p>'+
    '<div class="scoreRow">'+portrait(r.player,kids?'win':'idle')+
    '<div class="numbers"><h2>'+safe(nickname)+'</h2><strong>'+r.score+' <span>pts</span></strong></div></div>'+
    '<p class="detail"><span><b>'+r.metres+'</b> metres</span><span><b>'+r.cookies+'</b> biscuit'+(r.cookies===1?'':'s')+'</span>'+
    '<span><b>'+timeLabel(r.time)+'</b><span class="statLabel">Time</span></span>'+hearts+'</p>'+
    '<div class="best">'+icon('trophy')+'<div>'+mark+'<p class="sub">#'+r.rank+' on the '+mode+' leaderboard</p></div>'+
    '<button id="sameCourse" aria-label="Replay course '+r.code+'"><span>'+icon('rematch')+' Replay</span><b>'+r.code+'</b></button></div>'+
    awardButton(r)+
    '<div class="launch">'+action('again','New run','play')+shopButton()+'</div>'+
    '<div class="actions">'+action('swap','Change player','','small')+action('rank','Leaderboard','','small')+'</div>',
    nickname+' scored '+r.score+' points. '+mark+'. '+r.earned.length+' new medals.');
  $('runMedals').onclick=showAwards;
  $('again').onclick=()=>{courseDraft='';beginRun()};
  $('sameCourse').onclick=()=>{courseDraft=r.code;beginRun()};
  $('openShop').onclick=showShop;
  $('swap').onclick=()=>{courseDraft=r.code;showSetup(true)};
  $('rank').onclick=()=>showScores(kids,true)
}
function showScores(category=kids,returnToRun=false){
  Scores.restore();
  const list=Scores.rows(category);
  const top=list.slice(0,10);
  const entries=top.map((r,i)=>{
    const pos=Scores.rank(category,r.score);
    const me=Scores.id(r.name)===Scores.id(nickname);
    const code=typeof r.code==='string'?Chase.course(r.code)?.code:null;
    const replay=code?'<button class="boardCourse" data-course="'+code+'" aria-label="Try '+safe(r.name)+'’s course '+code+'">'+icon('rematch')+code+'</button>':'';
    return '<li '+(i>4?'hidden ':'')+'class="entry'+(me?' current':'')+'"><span class="position" aria-label="Rank '+pos+'">'+(pos===1?icon('trophy'):pos)+'</span>'+
      portrait(r.player)+'<div><b>'+safe(r.name)+'</b>'+replay+'</div><span class="metres">'+r.metres+' m</span><strong>'+r.score+' pts</strong></li>';
  }).join('');
  const content=top.length?'<ol class="ranking" aria-label="Best scores">'+entries+'</ol>':
    '<div class="empty">'+icon('trophy')+'<p>Be the first turkey on the board!</p></div>';
  const description='Top 10 · Best run per name · '+(Scores.saved?'Saved in this browser':'This session only');
  const more=top.length>5?'<button id="page" class="small" aria-label="More scores">More '+icon('right')+'</button>':'';
  const back=returnToRun?showResult:home;
  const locked=!category&&!classicPlayer;
  show('scores','<h1>Leaderboard</h1>'+closeBtn+modes(category,true)+content+
    '<p class="sub">'+description+'</p><div class="pages">'+action('boardAction',returnToRun?'Back to score':'Play',returnToRun?'left':locked?'lock':'play')+more+'</div>',(category?'Kids':'Classic')+' leaderboard.');
  if(more){
    let second=false;
    $('page').onclick=()=>{
      second=!second;
      board.querySelectorAll('.entry').forEach((row,i)=>row.hidden=(i>4)!==second);
      $('page').innerHTML=second?icon('left')+'First 5':'More '+icon('right');
      $('page').setAttribute('aria-label',second?'First five scores':'More scores');
      $('announce').textContent=second?'Scores 6 to '+top.length:'Scores 1 to 5';
      paintPreview()
    }
  }
  $('classic').onclick=()=>showScores(false,returnToRun);$('kids').onclick=()=>showScores(true,returnToRun);
  $('back').onclick=back;
  $('back').setAttribute('aria-label',returnToRun?'Back to score':'Back to title');
  const launch=code=>{
    const startCourse=()=>{courseDraft=code;kids=category;showSetup()};
    if(locked)askForCode(startCourse);else startCourse()
  };
  for(const replay of board.querySelectorAll('[data-course]'))replay.onclick=()=>launch(replay.dataset.course);
  $('boardAction').onclick=returnToRun?back:()=>launch('');
}
function pause(){
  if(family?.playing)return;
  if(!['play','count'].includes(screen))return;
  const reminder=matchMedia('(pointer:coarse)').matches?'<div class="keys"><span>Swipe down to slide</span><span>Swipe up to jump</span></div>':keys;
  show('pause','<h1>Time out!</h1>'+reminder+
    '<label class="steadyOption"><span><b>Performance mode</b><small id="steadyHint">Still scenery and fewer effects</small></span>'+
    '<input id="steady" type="checkbox" role="switch" aria-label="Performance mode" aria-describedby="steadyHint"></label>'+
    '<div class="actions">'+action('quit','End run','home','small')+action('resume','Resume')+'</div>','Paused.');
  $('steady').checked=steady;
  $('steady').onchange=()=>{
    steady=$('steady').checked;
    try{localStorage.setItem('dgs-steady',steady?'1':'0')}catch{}
    resizeBuffer(stage.clientWidth);
    drawFrame()
  };
  $('resume').onclick=countdown;
  $('quit').onclick=home;
}
function option(btn,symbol,label){
  btn.setAttribute('aria-label',label);btn.title=label;
  btn.querySelector('use').setAttribute('href','#i-'+symbol);
}
function soundIcon(){
  if(screen==='home')option(soundButton,'settings','Settings, sound and saved data');
  else option(soundButton,AudioGame.muted?'quiet':'sound',family?.playing?(AudioGame.muted?'Unmute':'Mute'):'Sound settings'+(AudioGame.muted?' (muted)':''))
}
function updateSound(){
  soundIcon();
  $('muteAll').textContent=AudioGame.muted?'Unmute':'Mute all';
  for(const part of ['music','effects']){
    const value=AudioGame.level(part),toggle=$(part+'Toggle'),range=$(part+'Volume');
    range.value=value;
    range.style.setProperty('--level',value+'%');
    range.setAttribute('aria-valuetext',value+'%');
    $(part+'Value').textContent=value+'%';
    toggle.setAttribute('aria-checked',String(value>0));
    toggle.querySelector('use').setAttribute('href',value?'#i-sound':'#i-quiet');
  }
}
for(const part of ['music','effects']){
  const control=$(part+'Volume');
  control.oninput=()=>{AudioGame.volume(part,Number(control.value));updateSound()};
  control.onchange=()=>AudioGame.preview(part);
  $(part+'Toggle').onclick=()=>{AudioGame.toggle(part);updateSound();AudioGame.preview(part)}
}
$('muteAll').onclick=()=>{AudioGame.mute();updateSound()};
$('soundDone').onclick=()=>audioPanel.close();
function settings(data=false){
  $('audioHeading').textContent=data?'Clear data':screen==='home'||!$('touchOption').hidden?'Settings':'Sound check';
  $('manageData').hidden=screen!=='home';
  $('mixSection').hidden=data;$('dataSection').hidden=!data;
  if(data)$('resetStatus').textContent='For everyone playing in this browser. Both options need the family code.';
  if(audioPanel.open)$(data?'backToMix':'manageData').focus()
}
$('manageData').onclick=()=>settings(true);
$('backToMix').onclick=()=>settings();
function resetSavedData(all){
  if(screen!=='home')return;
  askForCode(()=>{
    let saved;
    if(all){
      saved=Scores.clearGame();
      if(!Travel.clear())saved=false;
      if(!AudioGame.restoreDefaults())saved=false;
      if(!TouchFeedback.reset())saved=false;
      steady=reduced;resizeBuffer(stage.clientWidth);
      try{localStorage.removeItem('dgs-practised');localStorage.removeItem('dgs-steady')}catch{saved=false}
      nickname='Gobbles';hat=0;practised=false;lastSeed=null;notices=null;
      updateSound();home()
    }else saved=Scores.clearBoards();
    $('resetStatus').textContent=saved?(all?'Game data cleared. Ready for a fresh start!':'Both leaderboards cleared. Your medals and outfits are safe.'):
      'Cleared for this session. The browser blocked changes to saved data.';
    $('backToMix').focus()
  },all?'all':'boards')
}
$('clearBoards').onclick=()=>resetSavedData(false);
$('clearGame').onclick=()=>resetSavedData(true);
audioPanel.onclose=()=>{
  lastFrame=performance.now();
  if(!family?.playing&&(screen==='play'||screen==='count'))countdown()
};
function openPocket(title,content){
  $('pocketTitle').textContent=title;
  $('pocketBody').innerHTML=content;
  $('pocketBody').scrollTop=0;
  if(!pocket.open)pocket.showModal()
}
$('pocketDone').onclick=()=>pocket.close();
pocket.onclose=()=>{if(!pocket.open)$('pocketBody').replaceChildren()};
function fullActive(){return document.fullscreenElement||document.webkitFullscreenElement}
function fullChange(){option(fullButton,fullActive()?'small':'full',fullActive()?'Exit full screen':'Enter full screen');fit()}
function fullGuide(){
  const steps=appleMobile
    ? 'Open this page in <b>Safari</b>. Tap <b>Share</b>, then <b>Add to Home Screen</b>. Turn on <b>Open as Web App</b> if shown and tap <b>Add</b>.'
    : 'Open the browser menu and choose <b>Install app</b> or <b>Add to Home Screen</b> if available.';
  openPocket('Full screen',
    '<p class="fullHelp">This tab can’t hide the browser controls. Launch the game from your Home Screen instead.</p>'+
    '<p class="fullHelp">'+steps+'</p>'+
    '<p class="fullHelp">Save your <b>Star pass</b> in the shop first. Then open the star icon to play.</p>')
}
fullButton.onclick=async()=>{
  if(!requestFull)return fullGuide();
  try {
    if(fullActive())await(document.exitFullscreen||document.webkitExitFullscreen).call(document);
    else await requestFull.call(root,{navigationUI:'hide'});
  }catch{if(phoneHelp)fullGuide();else fullButton.hidden=true}
};
document.addEventListener('fullscreenchange',fullChange);
document.addEventListener('webkitfullscreenchange',fullChange);
soundButton.onclick=()=>{
  if(family?.playing){$('muteAll').click();return}
  clearPress(true);settings();
  $('soundDone').textContent=['play','count'].includes(screen)?'Resume':'Done';
  audioPanel.showModal()
};
$('play').onclick=()=>showSetup();$('scores').onclick=()=>showScores();helpButton.onclick=showHelp;$('shop').onclick=showShop;
$('pause').onclick=pause;
$('medals').onclick=showAwards;
document.addEventListener('click',e=>{
  const btn=e.target.closest('button');
  if(!btn||btn===soundButton||btn.closest('.pad')||audioPanel.contains(btn))return;
  AudioGame.wake();
  AudioGame.sfx(btn===$('play')?'gobble':'click');
},true);
window.addEventListener('blur',()=>{pause();clearPress()});
window.addEventListener('pagehide',savePins);
document.addEventListener('visibilitychange',()=>{
  if(document.hidden){pause();savePins()}
  else wake();
  lastFrame=performance.now()
});
document.addEventListener('close',wake,true);
window.addEventListener('pageshow',wake);
window.addEventListener('resize',fit);
window.addEventListener('orientationchange',pause);
// On a still screen only an actual change needs a repaint.
function stillScreen(){
  return screen==='pause'||screen==='lobby'||screen==='scores'||screen==='awards'||
    reduced&&!['play','practice','count','end'].includes(screen)
}
// Animate the outfit previews without repainting the full village behind them.
const previewOnly=()=>screen==='setup'||screen==='shop';
function redrawStill(){
  if(stillScreen()||previewOnly())drawFrame()
}
document.fonts.addEventListener('loadingdone',redrawStill);
new ResizeObserver(()=>{fit();redrawStill()}).observe(stage);
// A single late frame can be a window resize or another app. Only lower
// the paint budget after sustained missed frames, once per page load.
let slowFrames=0;
function watchFrames(now){
  const ms=now-lastFrame;
  if((screen!=='play'&&screen!=='count')||ms>140){slowFrames=0;return}
  slowFrames=Math.max(0,slowFrames+(ms>19.5?1:-1));
  if(slowFrames>=16&&!run.flash){
    // Prefer adapting during the countdown. Never resize during a hit.
    // The cached scenery survives the change in drawing resolution.
    lighterPaint=true;
    fit()
  }
}
function wake(){
  if(!sleeping||document.hidden||stillScreen())return;
  sleeping=false;lastFrame=performance.now();requestAnimationFrame(animate)
}
function animate(now){
  // A hidden game or an open dialog needs no polling, including the home
  // tab while the player is racing in another window.
  if(stillScreen()||document.hidden||audioPanel.open||classicGate.open||pocket.open){sleeping=true;return}
  if(!lighterPaint&&!steady)watchFrames(now);
  const elapsed=Math.max(0,(now-lastFrame)/1000);
  lastFrame=now;
  if(family?.playing&&screen==='play')update(family.delta());
  else update(screen==='play'||screen==='practice'?paceFrame(elapsed):Math.min(.067,elapsed));
  if(screen==='play'||screen==='count'||screen==='end'||screen==='practice'||now-paintTime>32){
    if(!previewOnly())drawFrame();
    if(previews.length&&!reduced&&!stillScreen())paintPreview();
    paintTime=now
  }
  requestAnimationFrame(animate);
}
fit();updateSound();home();
// A family QR can route via the player's usual copy of the game.
const invite=Travel.lobby(new URLSearchParams(location.hash.slice(1)).get('join')||'');
if(invite)showPass(invite.host);
requestAnimationFrame(animate);
