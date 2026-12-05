import * as THREE from "./vendor/three.module.js";

function clamp(v,a,b){return Math.min(b,Math.max(a,v));}
function smoothstep(a,b,x){const t=clamp((x-a)/(b-a),0,1);return t*t*(3-2*t);}

export function buildTown(opts){
  const scene=opts.scene;
  const hAt=opts.hAt;
  const OX=12; /* the town sits east of the hillside */
  const root=new THREE.Group();
  root.position.x=OX;
  scene.add(root);

  function shade(color,extra){return new THREE.MeshLambertMaterial(Object.assign({color:color,flatShading:true},extra||{}));}
  function box(parent,w,h,d,color,x,y,z,extra){
    const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),shade(color,extra));
    m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;
  }
  function cyl(parent,rt,rb,h,color,x,y,z,seg){
    const m=new THREE.Mesh(new THREE.CylinderGeometry(rt,rb,h,seg||10),shade(color));
    m.position.set(x,y,z);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;
  }
  function groupAt(x,z,rot){
    const g=new THREE.Group();
    g.position.set(x,hAt(x+OX,z),z);
    g.rotation.y=rot||0;
    root.add(g);return g;
  }

  /* ---------- words on things ---------- */
  function sign(text,w,h,o){
    o=o||{};
    const c=document.createElement("canvas");
    c.width=o.cw||1024;
    c.height=Math.max(96,Math.round(c.width*h/w));
    const x=c.getContext("2d");
    if(o.bg){x.fillStyle=o.bg;x.fillRect(0,0,c.width,c.height);}
    if(o.border){x.strokeStyle=o.border;x.lineWidth=10;x.strokeRect(8,8,c.width-16,c.height-16);}
    const fg=o.fg||"#2a231b";
    if(o.glow){x.shadowColor=fg;x.shadowBlur=26;}
    x.fillStyle=fg;
    x.textAlign="center";x.textBaseline="middle";
    let fs=Math.min(c.height*0.54,c.width*0.86/Math.max(3,text.length*0.6));
    x.font=(o.weight||"600")+" "+fs+"px "+(o.font||"ui-monospace, Menlo, Consolas, monospace");
    x.fillText(text,c.width/2,c.height/2+fs*0.03);
    const t=new THREE.CanvasTexture(c);
    t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=4;
    const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshBasicMaterial({map:t,transparent:true,side:THREE.FrontSide,depthWrite:false}));
    m.userData.texture=t;
    return m;
  }
  function placeSign(parent,text,w,h,x,y,z,o){
    const m=sign(text,w,h,o);m.position.set(x,y,z);parent.add(m);return m;
  }
  function art(kind){
    const c=document.createElement("canvas");c.width=256;c.height=192;
    const x=c.getContext("2d");
    if(kind==="haggis"){
      x.fillStyle="#e8dcc2";x.fillRect(0,0,256,192);
      x.fillStyle="#b98545";x.beginPath();x.arc(128,108,58,0,6.3);x.fill();
      x.fillStyle="#7b5732";x.beginPath();x.arc(100,72,14,0,6.3);x.arc(156,72,14,0,6.3);x.fill();
      x.fillStyle="#f6efe1";x.beginPath();x.arc(108,100,13,0,6.3);x.arc(148,100,13,0,6.3);x.fill();
      x.fillStyle="#241a12";x.beginPath();x.arc(108,100,6,0,6.3);x.arc(148,100,6,0,6.3);x.fill();
      x.fillStyle="#3a2618";x.beginPath();x.arc(128,118,7,0,6.3);x.fill();
      x.strokeStyle="#3a2618";x.lineWidth=3;x.beginPath();x.arc(128,124,13,0.2,2.9);x.stroke();
    }else if(kind==="hills"){
      x.fillStyle="#dfe7df";x.fillRect(0,0,256,192);
      x.fillStyle="#a9c2a8";x.beginPath();x.moveTo(0,120);x.quadraticCurveTo(70,70,150,125);x.quadraticCurveTo(205,160,256,118);x.lineTo(256,192);x.lineTo(0,192);x.fill();
      x.fillStyle="#6f9a92";x.beginPath();x.ellipse(175,150,48,18,0,0,6.3);x.fill();
      x.fillStyle="#35513a";x.beginPath();x.arc(55,105,22,0,6.3);x.fill();
      x.strokeStyle="#35513a";x.lineWidth=6;x.beginPath();x.moveTo(55,125);x.lineTo(55,160);x.stroke();
    }else{
      x.fillStyle="#e9e0cf";x.fillRect(0,0,256,192);
      x.fillStyle="#c46b4e";x.fillRect(26,30,82,82);
      x.fillStyle="#4f7c86";x.fillRect(120,52,100,64);
      x.fillStyle="#d9b45a";x.beginPath();x.arc(80,145,32,0,6.3);x.fill();
      x.fillStyle="#2c3a35";x.fillRect(140,128,66,12);
    }
    const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;
    return new THREE.MeshBasicMaterial({map:t});
  }

  /* ---------- the ground of the town ---------- */
  const ROAD=0xb7ae9f, WALK=0xcec5b4, PAVE=0xc1b7a4;
  box(root,33,0.08,4.6,ROAD,29,0.22,0);
  box(root,33,0.16,1.1,WALK,29,0.25,-3.05);
  box(root,33,0.16,1.1,WALK,29,0.25,3.05);
  // crossing
  for(let i=0;i<5;i++)box(root,0.55,0.03,3.6,0xe7dfce,24.7+i*0.9,0.27,0);
  // square
  const plaza=new THREE.Mesh(new THREE.CylinderGeometry(6.8,6.8,0.14,44),shade(PAVE));
  plaza.position.set(28,0.26,2);plaza.receiveShadow=true;root.add(plaza);
  const plazaLine=new THREE.Mesh(new THREE.TorusGeometry(5.2,0.05,4,44),shade(0x9d9280));
  plazaLine.rotation.x=-Math.PI/2;plazaLine.position.set(28,0.34,2);root.add(plazaLine);
  // lane from the hillside
  for(let i=0;i<28;i++){
    const x=-6+i*1.0;
    const z=2.2+Math.sin(i*0.55)*0.45;
    const p=box(root,1.05,0.07,0.85,0xc7bba3,x,hAt(x+OX,z)+0.04,z);
    p.rotation.y=Math.sin(i*0.5)*0.16;
  }

  /* ---------- lamps, trees, benches, signs ---------- */
  const bulbMat=new THREE.MeshLambertMaterial({color:0xfff0cc,emissive:0xffb45e,emissiveIntensity:0.15});
  const bulbs=[];
  function lamp(x,z){
    const g=groupAt(x,z,0);
    cyl(g,0.06,0.11,2.7,0x33302b,0,1.35,0,6);
    const globe=new THREE.Mesh(new THREE.SphereGeometry(0.24,10,8),bulbMat);
    globe.position.y=2.82;g.add(globe);bulbs.push(globe);
    cyl(g,0.16,0.12,0.16,0x33302b,0,2.98,0,6);
  }
  [16,22,28,34,40].forEach(function(x){lamp(x,-3.35);lamp(x,3.35);});

  function townTree(x,z,s){
    const g=groupAt(x,z,0);
    box(g,1.5,0.4,1.5,0x9d9280,0,0.2,0);
    cyl(g,0.1,0.16,1.8,0x6b4c31,0,1.1,0,6);
    const c1=new THREE.Mesh(new THREE.IcosahedronGeometry(0.95*(s||1),0),shade(0x4f7552));
    c1.position.y=2.1;g.add(c1);
    const c2=new THREE.Mesh(new THREE.IcosahedronGeometry(0.66*(s||1),0),shade(0x5d8560));
    c2.position.set(0.45,2.6,0.2);g.add(c2);
    g.traverse(function(n){if(n.isMesh)n.castShadow=true;});
  }
  [[17,-3.2],[23,4.9],[33,4.9],[41,4.9],[41,-4.2],[17,4.9]].forEach(function(t){townTree(t[0],t[1],1);});

  function bench(x,z,rot){
    const g=groupAt(x,z,rot||0);
    box(g,2.1,0.1,0.55,0x8a6240,0,0.55,0);
    box(g,2.1,0.5,0.1,0x8a6240,0,0.86,-0.28);
    box(g,0.12,0.55,0.5,0x4a4238,-0.85,0.28,0);
    box(g,0.12,0.55,0.5,0x4a4238,0.85,0.28,0);
  }
  bench(24.2,2,0);bench(31.8,2,Math.PI);bench(28,5.6,Math.PI);

  // the town sign at the end of the lane
  const sg=groupAt(13.6,4.6,0.2);
  cyl(sg,0.07,0.09,2.3,0x6b4c31,0,1.15,0,6);
  const board=box(sg,2.5,0.8,0.1,0xd9c7a4,0,2.1,0);
  board.castShadow=true;
  placeSign(sg,"the town",2.25,0.55,0,2.12,0.07,{bg:"#eadcc0",fg:"#3a2a1a",cw:512});

  /* ---------- fountain ---------- */
  const fg=groupAt(28,2,0);
  cyl(fg,2.45,2.6,0.5,0xb3a894,0,0.3,0,32);
  const water=new THREE.Mesh(new THREE.CylinderGeometry(2.15,2.15,0.12,32),new THREE.MeshLambertMaterial({color:0x7fbac4,transparent:true,opacity:0.85}));
  water.position.y=0.52;fg.add(water);
  cyl(fg,0.45,0.6,1.0,0xb3a894,0,0.95,0,12);
  cyl(fg,1.25,1.05,0.18,0xb3a894,0,1.45,0,16);
  cyl(fg,0.28,0.34,0.9,0xb3a894,0,1.9,0,10);
  cyl(fg,0.85,0.65,0.14,0xb3a894,0,2.3,0,14);
  // a small bronze haggis on top
  const bronze=shade(0x6f8f7d);
  const body=new THREE.Mesh(new THREE.IcosahedronGeometry(0.44,1),bronze);body.position.y=2.75;fg.add(body);
  [-1,1].forEach(function(s){
    const ear=new THREE.Mesh(new THREE.ConeGeometry(0.1,0.26,4),bronze);ear.position.set(s*0.22,3.14,0);ear.rotation.z=-s*0.3;fg.add(ear);
  });
  const jetMat=new THREE.MeshBasicMaterial({color:0xcfeaf0,transparent:true,opacity:0.5});
  [[-0.6,0],[0.6,0],[0,0.6],[0,-0.6]].forEach(function(j){
    const jet=new THREE.Mesh(new THREE.CylinderGeometry(0.035,0.02,1.0,5),jetMat);
    jet.position.set(j[0],2.85,j[1]);fg.add(jet);
  });
  fg.traverse(function(n){if(n.isMesh)n.castShadow=true;});

  /* ---------- market stalls ---------- */
  function stall(x,z,label,goods){
    const g=groupAt(x,z,Math.PI);
    box(g,3.0,0.85,1.3,0x8a6240,0,0.62,0);
    box(g,0.12,2.4,0.12,0x6b4c31,-1.35,1.2,-0.5);
    box(g,0.12,2.4,0.12,0x6b4c31,1.35,1.2,-0.5);
    box(g,3.3,0.1,1.8,0xd9c7a4,0,2.35,-0.2);
    for(let i=0;i<7;i++){
      box(g,0.46,0.08,1.8,i%2?0xc46b4e:0xe7d9bd,-1.38+i*0.46,2.28,-0.2);
    }
    placeSign(g,label,2.5,0.45,0,2.0,0.47,{bg:"#eadcc0",fg:"#3a2a1a",cw:512});
    for(let i=0;i<8;i++){
      const s=new THREE.Mesh(new THREE.IcosahedronGeometry(0.16,0),shade(goods[i%goods.length]));
      s.position.set(-1.1+(i%4)*0.7,1.18,0.2+(i>3?0.35:0));g.add(s);
    }
    return g;
  }
  stall(21,5.0,"market",[0xd08a4a,0x8fae5a,0xc46b4e]);
  stall(35,5.0,"flowers",[0xe0a3b0,0xe7d06a,0xb98bc4]);

  /* ---------- buildings ---------- */
  const buildings=[];
  function register(name,g,roof,cx,cz,w,d,rot,height){
    buildings.push({name:name,group:g,roof:roof,cx:cx,cz:cz,w:w,d:d,rot:rot||0,height:height||5});
  }

  /* the museum */
  {
    const g=groupAt(23,-8,0);
    box(g,12.4,0.34,8.6,0xcfc6b4,0,0.17,0);
    box(g,11.9,0.16,8.1,0xb9ac93,0,0.4,0);
    box(g,12,5.0,0.35,0xe3d7c0,0,3.0,-3.8);
    box(g,0.35,5.0,8,0xe3d7c0,-5.85,3.0,0);
    box(g,0.35,5.0,8,0xe3d7c0,5.85,3.0,0);
    [-4.8,-1.6,1.6,4.8].forEach(function(x){
      cyl(g,0.3,0.34,4.8,0xe8dfcc,x,2.55,3.7,12);
      box(g,0.8,0.22,0.8,0xd4c7ad,x,4.98,3.7);
      box(g,0.8,0.22,0.8,0xd4c7ad,x,0.22,3.7);
    });
    box(g,12.4,0.55,0.65,0xe8dfcc,0,5.2,3.7);
    const shape=new THREE.Shape();
    shape.moveTo(-6.3,0);shape.lineTo(6.3,0);shape.lineTo(0,1.7);shape.closePath();
    const ped=new THREE.Mesh(new THREE.ExtrudeGeometry(shape,{depth:0.5,bevelEnabled:false}),shade(0xe8dfcc));
    ped.position.set(0,5.45,3.45);g.add(ped);
    placeSign(g,"museum of small things",7.4,0.9,0,4.55,4.04,{bg:"#e9dfc9",fg:"#3a2a1a",cw:1200});
    // steps
    box(g,13.2,0.12,0.7,0xc7bfae,0,0.06,4.35);
    box(g,12.8,0.12,0.5,0xc7bfae,0,0.18,4.0);
    const roof=new THREE.Group();g.add(roof);
    box(roof,12.5,0.35,8.4,0x8a6a52,0,5.55,-0.2);
    box(roof,4.2,0.5,3.0,0xbcd8dd,0,5.85,-0.6,{transparent:true,opacity:0.55});
    // inside
    box(g,11.5,0.1,7.6,0x9c9282,0,0.48,0);
    const artKinds=["haggis","hills","abstract"];
    [-3.7,0,3.7].forEach(function(x,i){
      box(g,1.95,1.5,0.09,0xc9a35a,x,2.75,-3.55);
      const pic=new THREE.Mesh(new THREE.PlaneGeometry(1.65,1.2),art(artKinds[i]));
      pic.position.set(x,2.75,-3.49);g.add(pic);
    });
    const plinths=[[-3.4,"meteorite"],[-0.0,"a bone"],[3.4,"a small vase"]];
    plinths.forEach(function(p){
      box(g,0.75,0.85,0.75,0xd6c9b0,p[0],0.9,0.4);
      placeSign(g,p[1],1.1,0.26,p[0],0.72,0.8,{bg:"#f2ead8",fg:"#3a2a1a",cw:512});
    });
    const met=new THREE.Mesh(new THREE.IcosahedronGeometry(0.4,0),shade(0x4b4a4a));met.position.set(-3.4,1.55,0.4);g.add(met);
    const bone=cyl(g,0.09,0.09,1.3,0xe4dcc4,0,1.55,0.4,6);bone.rotation.z=1.25;
    const vase=cyl(g,0.22,0.3,0.55,0xb56b4e,3.4,1.6,0.4,10);
    const glass=new THREE.Mesh(new THREE.BoxGeometry(1.55,1.1,0.9),new THREE.MeshLambertMaterial({color:0xbcd8dd,transparent:true,opacity:0.3}));
    glass.position.set(1.9,1.1,-1.7);g.add(glass);
    const turnip=new THREE.Mesh(new THREE.IcosahedronGeometry(0.3,1),shade(0xd9b45a));turnip.position.set(1.9,1.15,-1.7);g.add(turnip);
    box(g,2.3,0.12,0.55,0x8a6240,0,0.72,1.5);
    box(g,0.12,0.55,0.5,0x4a4238,-0.9,0.45,1.5);
    box(g,0.12,0.55,0.5,0x4a4238,0.9,0.45,1.5);
    const l=new THREE.PointLight(0xffd9a5,1.1,14,2);l.position.set(0,3.6,0);g.add(l);
    g.traverse(function(n){if(n.isMesh)n.castShadow=true;});
    register("museum",g,roof,23,-8,12,8,0,7.0);
  }

  /* the internet cafe */
  {
    const g=groupAt(33,-5.5,0);
    box(g,8.3,0.3,6.8,0x5b5f63,0,0.15,0);
    box(g,7.9,0.12,6.4,0x6b6f70,0,0.37,0);
    box(g,8,3.9,0.3,0x3a3f45,0,2.25,-3.1);
    box(g,0.3,3.9,6.5,0x3a3f45,-3.85,2.25,0);
    box(g,0.3,3.9,6.5,0x3a3f45,3.85,2.25,0);
    box(g,8,0.55,0.35,0x2d3237,0,3.85,3.15);
    const roof=new THREE.Group();g.add(roof);
    box(roof,8.4,0.3,6.9,0x2d3237,0,4.15,0);
    placeSign(g,"internet cafe",5.4,0.85,0,3.35,3.22,{bg:"#151018",fg:"#ff8fd0",glow:true,cw:1200});
    placeSign(g,"coffee · screens · quiet",3.6,0.3,0,2.85,3.24,{bg:"#151018",fg:"#8fe3ff",cw:900,weight:"400"});
    // counter at the back
    box(g,5.4,1.0,0.65,0x7a5a3d,0,0.95,-2.55);
    box(g,0.85,0.55,0.5,0xb9bcc0,1.5,1.65,-2.55);
    box(g,0.5,0.4,0.4,0xe7dfce,-1.4,1.6,-2.55);
    // desks and screens
    [-2.1,0,2.1].forEach(function(x){
      box(g,1.7,0.08,0.75,0x9a7a58,x,1.02,0.5);
      box(g,0.09,1.0,0.7,0x6b4c31,x-0.75,0.52,0.5);
      box(g,0.09,1.0,0.7,0x6b4c31,x+0.75,0.52,0.5);
      box(g,0.06,0.5,0.06,0x2d3237,x,1.3,0.15);
      box(g,0.62,0.4,0.06,0x24282c,x,1.5,0.15);
      const scr=new THREE.Mesh(new THREE.PlaneGeometry(0.52,0.3),new THREE.MeshBasicMaterial({color:0x8fe3ff}));
      scr.position.set(x,1.5,0.19);g.add(scr);
      box(g,0.55,0.025,0.18,0x2d3237,x,1.06,0.62);
      cyl(g,0.09,0.1,0.22,0xe7dfce,x+0.55,1.1,0.55,6);
    });
    // stools
    [-2.1,0,2.1].forEach(function(x){
      cyl(g,0.28,0.28,0.1,0x8a6240,x,0.75,1.35,10);
      cyl(g,0.06,0.08,0.55,0x4a4238,x,0.4,1.35,6);
    });
    // shelf and posters
    box(g,3.2,0.1,0.35,0x7a5a3d,-2.2,2.4,-2.9);
    for(let i=0;i<6;i++){
      box(g,0.16,0.5,0.28,i%3===0?0xc46b4e:0x6f9a92,-3.4+i*0.45,2.7,-2.9);
    }
    [-3.78,3.78].forEach(function(x){
      const p=new THREE.Mesh(new THREE.PlaneGeometry(1.1,1.5),art("abstract"));
      p.position.set(x,2.2,0);p.rotation.y=x<0?Math.PI/2:-Math.PI/2;g.add(p);
    });
    const l=new THREE.PointLight(0x9fd7ff,1.0,13,2);l.position.set(0,3.2,0);g.add(l);
    g.traverse(function(n){if(n.isMesh)n.castShadow=true;});
    register("cafe",g,roof,33,-5.5,8,6.8,0,4.5);
  }

  /* the shops */
  {
    const g=groupAt(22,8.8,Math.PI);
    box(g,11.2,0.28,5.2,0xbfb5a3,0,0.14,0);
    box(g,10.9,0.12,5.0,0xd8cdb8,0,0.35,0);
    box(g,11,3.8,0.3,0xe0d2b8,0,2.1,-2.45);
    box(g,0.3,3.8,5.0,0xe0d2b8,-5.4,2.1,0);
    box(g,0.3,3.8,5.0,0xe0d2b8,5.4,2.1,0);
    box(g,11,0.4,0.35,0xd4c5a8,0,3.7,2.4);
    const roof=new THREE.Group();g.add(roof);
    box(roof,11.4,0.3,5.3,0x7d5a45,0,3.95,0);
    // awning
    for(let i=0;i<14;i++){
      box(g,0.77,0.08,1.5,i%2?0xc46b4e:0xe9dcc4,-5.0+i*0.77,3.1,3.2);
    }
    for(let i=0;i<14;i++){
      box(g,0.77,0.28,0.06,i%2?0xc46b4e:0xe9dcc4,-5.0+i*0.77,2.95,3.95);
    }
    placeSign(g,"the corner shop",4.2,0.62,-2.7,3.55,3.95,{bg:"#eadcc0",fg:"#3a2a1a",cw:900});
    placeSign(g,"books & prints",3.7,0.62,2.7,3.55,3.95,{bg:"#eadcc0",fg:"#3a2a1a",cw:900});
    // partition
    box(g,0.2,3.0,4.6,0xd4c5a8,0,1.8,0.1);
    // shop shelves
    box(g,4.6,0.1,0.5,0x8a6240,-2.7,1.0,-2.05);
    box(g,4.6,0.1,0.5,0x8a6240,-2.7,1.6,-2.05);
    box(g,4.6,0.1,0.5,0x8a6240,-2.7,2.2,-2.05);
    for(let i=0;i<9;i++){
      cyl(g,0.1,0.12,0.3,i%3===0?0xb56b4e:i%3===1?0x8fae5a:0xd9b45a,-4.6+i*0.48,1.2,-2.0,7);
      cyl(g,0.09,0.11,0.26,i%3===0?0xd9b45a:0xc46b4e,-4.6+i*0.48,1.8,-2.0,7);
    }
    box(g,2.8,0.85,0.7,0x7a5a3d,-2.7,0.85,1.6);
    box(g,0.42,0.3,0.35,0x2d3237,-2.0,1.45,1.6);
    // books
    box(g,4.4,0.1,0.55,0x8a6240,2.7,1.0,-2.05);
    box(g,4.4,0.1,0.55,0x8a6240,2.7,1.7,-2.05);
    box(g,4.4,0.1,0.55,0x8a6240,2.7,2.4,-2.05);
    const bookCols=[0x8fae5a,0xc46b4e,0x4f7c86,0xd9b45a,0x8a6a9c];
    for(let r=0;r<3;r++)for(let i=0;i<10;i++){
      box(g,0.1,0.42,0.36,bookCols[(i+r)%5],1.0+i*0.33,1.24+r*0.65,-1.98);
    }
    box(g,3.0,0.75,0.7,0x7a5a3d,2.7,1.0,1.5);
    for(let i=0;i<5;i++)box(g,0.5,0.06,0.35,bookCols[i],1.7+i*0.5,1.42,1.5);
    // the back of the shops, facing the hillside
    [-3.4,0,3.4].forEach(function(x,i){
      box(g,1.35,1.5,0.08,0xd4c5a8,x,2.25,-2.62);
      const pane=new THREE.Mesh(new THREE.PlaneGeometry(1.15,1.1),bulbMat);
      pane.position.set(x,2.25,-2.68);pane.rotation.y=Math.PI;g.add(pane);
      box(g,0.08,1.15,0.1,0x8a6240,x,2.25,-2.66);
      box(g,1.3,0.1,0.22,0x8a6240,x,1.45,-2.7);
      if(i!==1){
        box(g,1.2,0.3,0.3,0x8a6240,x,1.25,-2.8);
        for(let k=0;k<4;k++){
          const fl=new THREE.Mesh(new THREE.IcosahedronGeometry(0.12,0),shade([0xe0a3b0,0xf2d6a0,0xb98bc4][k%3]));
          fl.position.set(x-0.45+k*0.3,1.48,-2.82);g.add(fl);
        }
      }
    });
    box(g,1.0,2.1,0.1,0x6b4c31,-4.7,1.2,-2.64);
    for(let i=0;i<7;i++){
      const ivy=new THREE.Mesh(new THREE.IcosahedronGeometry(0.22,0),shade(0x5d8560));
      ivy.position.set(-5.1+Math.sin(i*1.7)*0.3,1.0+i*0.42,-2.6);g.add(ivy);
    }
    const l1=new THREE.PointLight(0xffd9a5,0.8,12,2);l1.position.set(-2.7,2.9,0);g.add(l1);
    const l2=new THREE.PointLight(0xffd9a5,0.8,12,2);l2.position.set(2.7,2.9,0);g.add(l2);
    g.traverse(function(n){if(n.isMesh)n.castShadow=true;});
    register("shops",g,roof,22,8.8,11,5,Math.PI,4.2);
  }

  /* the studio spaces */
  {
    const g=groupAt(35,9,Math.PI);
    box(g,14.3,0.3,6.8,0x9a958c,0,0.15,0);
    box(g,14,0.14,6.5,0x807b72,0,0.37,0);
    box(g,14,4.5,0.3,0x8e8a80,0,2.55,-3.2);
    box(g,0.3,4.5,6.5,0x8e8a80,-7.0,2.55,0);
    box(g,0.3,4.5,6.5,0x8e8a80,7,2.55,0);
    box(g,14,0.5,0.35,0x6f6a61,0,4.6,3.2);
    const roof=new THREE.Group();g.add(roof);
    box(roof,14.4,0.35,6.9,0x5f5b54,0,4.85,0);
    for(let i=0;i<3;i++)box(roof,2.2,0.12,2.6,0xbcd8dd,-4.7+i*4.7,5.02,0,{transparent:true,opacity:0.55});
    placeSign(g,"studio spaces",5.2,0.72,0,3.95,3.4,{bg:"#2d2a26",fg:"#f0e6d2",cw:1000});
    // bay dividers
    box(g,0.15,2.6,4.4,0xb5b0a6,-2.35,1.7,0.2);
    box(g,0.15,2.6,4.4,0xb5b0a6,2.35,1.7,0.2);
    // art bay
    const easel=new THREE.Group();easel.position.set(-4.7,0,0.4);g.add(easel);
    box(easel,0.08,1.7,0.08,0x8a6240,-0.4,0.85,0);
    box(easel,0.08,1.7,0.08,0x8a6240,0.4,0.85,0);
    box(easel,0.08,1.7,0.08,0x8a6240,0,0.85,-0.35);
    box(easel,1.0,0.9,0.06,0xe9e0cf,0,1.25,0.05);
    const paint=new THREE.Mesh(new THREE.PlaneGeometry(0.9,0.8),art("abstract"));paint.position.set(0,1.25,0.09);easel.add(paint);
    for(let i=0;i<5;i++)cyl(g,0.08,0.1,0.22,[0xc46b4e,0x4f7c86,0xd9b45a,0x6f9a92,0x8a6a9c][i],-6.2+i*0.32,0.55,1.6,7);
    // music bay
    box(g,2.1,0.5,0.7,0x2d3237,0,0.85,0.3);
    box(g,1.9,0.08,0.4,0xe7dfce,0,1.12,0.25);
    for(let i=0;i<10;i++)box(g,0.16,0.03,0.3,i%2?0x24282c:0xe7dfce,-0.8+i*0.18,1.17,0.25);
    cyl(g,0.55,0.6,0.5,0xc46b4e,-2.1,0.65,-1.6,12);
    cyl(g,0.6,0.6,0.06,0xe7dfce,-2.1,0.95,-1.6,12);
    box(g,0.7,0.8,0.6,0x2d3237,2.1,0.8,-1.8);
    cyl(g,0.04,0.04,1.2,0x8a6240,2.5,1.8,-1.8,5);
    // dance bay
    box(g,2.8,2.2,0.08,0x6f6a61,4.7,1.7,-3.0);
    const mirror=new THREE.Mesh(new THREE.PlaneGeometry(2.5,1.9),new THREE.MeshLambertMaterial({color:0xbcd8dd,transparent:true,opacity:0.5}));
    mirror.position.set(4.7,1.7,-2.94);g.add(mirror);
    box(g,3.0,0.08,0.08,0x8a6240,4.7,1.5,-1.9);
    box(g,0.08,0.08,0.08,0x8a6240,3.3,1.5,-1.9);
    // the long back wall, with ribs and high windows
    for(let i=0;i<16;i++){
      box(g,0.1,4.25,0.1,0x77736a,-6.9+i*0.92,2.5,-3.38);
    }
    for(let i=0;i<3;i++){
      box(g,2.8,1.3,0.1,0x77736a,-4.1+i*4.1,3.35,-3.34);
      const pane=new THREE.Mesh(new THREE.PlaneGeometry(2.4,0.95),bulbMat);
      pane.position.set(-4.1+i*4.1,3.35,-3.4);pane.rotation.y=Math.PI;g.add(pane);
    }
    box(g,1.2,2.2,0.1,0x5f5b54,5.6,1.25,-3.4);
    const mural=new THREE.Mesh(new THREE.PlaneGeometry(3.0,1.9),art("abstract"));
    mural.position.set(0.7,1.8,-3.38);mural.rotation.y=Math.PI;g.add(mural);
    for(let i=0;i<3;i++)box(g,0.8,0.35,0.35,0x77736a,-5.8+i*5.6,4.1,-3.2);
    const l=new THREE.PointLight(0xffe0b0,0.9,13,2);l.position.set(-2,3.6,0);g.add(l);
    const l2=new THREE.PointLight(0xbfe3ef,0.8,13,2);l2.position.set(4,3.4,0);g.add(l2);
    g.traverse(function(n){if(n.isMesh)n.castShadow=true;});
    register("studio",g,roof,35,9,14,6.8,Math.PI,5.1);
  }

  /* ---------- clock tower ---------- */
  const clock={hour:null,minute:null};
  {
    const g=groupAt(40,-10.5,0);
    box(g,3.8,0.4,3.8,0xa89e8c,0,0.2,0);
    box(g,3.1,9.0,3.1,0xd8cdb8,0,4.9,0);
    box(g,3.5,0.35,3.5,0xbfb5a3,0,9.5,0);
    box(g,2.7,1.9,2.7,0xe3d7c0,0,10.6,0);
    const roof=new THREE.Mesh(new THREE.ConeGeometry(2.5,2.2,4),shade(0x7d5a45));
    roof.position.y=12.6;roof.rotation.y=Math.PI/4;g.add(roof);
    // clock faces
    const c=document.createElement("canvas");c.width=c.height=256;
    const x=c.getContext("2d");
    x.fillStyle="#f3ead6";x.beginPath();x.arc(128,128,120,0,6.3);x.fill();
    x.strokeStyle="#3a332b";x.lineWidth=10;x.beginPath();x.arc(128,128,116,0,6.3);x.stroke();
    x.fillStyle="#3a332b";x.textAlign="center";x.textBaseline="middle";x.font="600 34px ui-monospace, monospace";
    x.fillText("12",128,55);x.fillText("3",201,131);x.fillText("6",128,207);x.fillText("9",55,131);
    for(let i=0;i<12;i++){const a=i/12*6.283;x.fillRect(128+Math.sin(a)*96-3,128-Math.cos(a)*96-3,6,18);}
    const tex=new THREE.CanvasTexture(c);tex.colorSpace=THREE.SRGBColorSpace;
    const fm=new THREE.MeshBasicMaterial({map:tex});
    const face=new THREE.Mesh(new THREE.CircleGeometry(1.15,32),fm);
    face.position.set(0,8.4,1.56);g.add(face);
    const face2=face.clone();face2.rotation.y=Math.PI/2;face2.position.set(1.56,8.4,0);g.add(face2);
    const hg=new THREE.Group();hg.position.set(0,8.4,1.62);g.add(hg);
    const hm=new THREE.Mesh(new THREE.BoxGeometry(0.09,0.75,0.04),shade(0x2a231b));hm.position.y=0.34;hg.add(hm);
    const mg=new THREE.Group();mg.position.set(0,8.4,1.64);g.add(mg);
    const mm=new THREE.Mesh(new THREE.BoxGeometry(0.06,1.05,0.04),shade(0x2a231b));mm.position.y=0.48;mg.add(mm);
    clock.hour=hg;clock.minute=mg;
    const cap=new THREE.Mesh(new THREE.SphereGeometry(0.12,8,6),shade(0x2a231b));cap.position.set(0,8.4,1.66);g.add(cap);
    g.traverse(function(n){if(n.isMesh)n.castShadow=true;});
  }

  /* ---------- bunting and details ---------- */
  const flagCols=[0xc46b4e,0xd9b45a,0x6f9a92,0xe0a3b0,0x8a6a9c];
  function bunting(x){
    const rope=new THREE.Mesh(new THREE.BoxGeometry(0.04,0.04,6.6),shade(0x5a4a3a));
    rope.position.set(x,4.2,0);root.add(rope);
    for(let i=0;i<8;i++){
      const s=new THREE.Shape();s.moveTo(-0.18,0);s.lineTo(0.18,0);s.lineTo(0,-0.42);s.closePath();
      const f=new THREE.Mesh(new THREE.ShapeGeometry(s),new THREE.MeshBasicMaterial({color:flagCols[i%5],side:THREE.DoubleSide}));
      f.position.set(x,4.18,-2.8+i*0.8);root.add(f);
    }
  }
  bunting(25.2);bunting(36.2);

  // bins and a noticeboard
  [[18.6,-3.3],[37.5,3.3]].forEach(function(p){
    const g=groupAt(p[0],p[1],0);
    cyl(g,0.3,0.26,0.8,0x4f5b52,0,0.4,0,10);
    cyl(g,0.33,0.33,0.08,0x3a423c,0,0.82,0,10);
  });
  {
    const g=groupAt(30.5,-3.3,0);
    box(g,0.1,2.1,0.1,0x6b4c31,-0.7,1.05,0);
    box(g,0.1,2.1,0.1,0x6b4c31,0.7,1.05,0);
    box(g,2.0,1.3,0.12,0x8a6240,0,1.7,0);
    placeSign(g,"what is on",1.7,0.3,0,1.85,0.07,{bg:"#eadcc0",fg:"#3a2a1a",cw:512});
    placeSign(g,"museum · cafe · studios",1.7,0.24,0,1.55,0.07,{bg:"#eadcc0",fg:"#3a2a1a",cw:700,weight:"400"});
  }

  /* lights in the square */
  const lights=[];
  function townLight(x,z,color,intensity,dist){
    const l=new THREE.PointLight(color,0,dist||16,2);l.position.set(x,3.4,z);root.add(l);lights.push({light:l,base:intensity});
  }
  townLight(28,2,0xffd2a0,1.1,18);
  townLight(33,-1.6,0x9fd7ff,0.7,12);

  const spots={
    museum:{x:23+OX,z:-8,label:"the museum"},
    cafe:{x:33+OX,z:-5.5,label:"the internet cafe"},
    shops:{x:22+OX,z:8.8,label:"the shops"},
    studio:{x:35+OX,z:9,label:"the studios"},
    plaza:{x:28+OX,z:5.4,label:"the square"}
  };

  function inside(x,z){
    for(let i=0;i<buildings.length;i++){
      const b=buildings[i];
      if(Math.abs(x-(b.cx+OX))<b.w/2-0.2&&Math.abs(z-b.cz)<b.d/2-0.2)return b;
    }
    return null;
  }

  function hitBox(o,d,min,max){
    let tmin=0,tmax=1;
    const ax=["x","y","z"];
    for(let i=0;i<3;i++){
      const a=ax[i];
      if(Math.abs(d[a])<1e-7){
        if(o[a]<min[a]||o[a]>max[a])return null;
      }else{
        let t1=(min[a]-o[a])/d[a],t2=(max[a]-o[a])/d[a];
        if(t1>t2){const tt=t1;t1=t2;t2=tt;}
        tmin=Math.max(tmin,t1);tmax=Math.min(tmax,t2);
        if(tmin>tmax)return null;
      }
    }
    return tmin;
  }

  function occlude(target,pos){
    const d=pos.clone().sub(target);
    let best=1;
    for(let i=0;i<buildings.length;i++){
      const b=buildings[i];
      if(inside(target.x,target.z)===b)continue;
      const gy=hAt(b.cx+OX,b.cz);
      const min={x:b.cx+OX-b.w/2-0.12,y:gy+0.15,z:b.cz-b.d/2-0.12};
      const max={x:b.cx+OX+b.w/2+0.12,y:gy+b.height,z:b.cz+b.d/2+0.12};
      const t=hitBox(target,d,min,max);
      if(t!==null&&t>0.04&&t<best)best=t;
    }
    if(best<1){
      return target.clone().add(d.multiplyScalar(Math.max(0.08,best*0.88)));
    }
    return pos;
  }

  function update(dt,light,gameMinutes,px,pz,camAt){
    bulbs.forEach(function(b){b.material.emissiveIntensity=0.12+(1-light)*2.3;});
    lights.forEach(function(o){o.light.intensity=o.base*(0.15+(1-light)*1.5);});
    if(clock.hour){
      clock.hour.rotation.z=-(gameMinutes%720)/720*Math.PI*2;
      clock.minute.rotation.z=-(gameMinutes%60)/60*Math.PI*2;
    }
    const now=inside(px,pz);
    buildings.forEach(function(b){
      const near=Math.hypot(px-(b.cx+OX),pz-b.cz)<9.5;
      const camNear=camAt&&Math.hypot(camAt.x-(b.cx+OX),camAt.z-b.cz)<11;
      b.roof.visible=(b!==now&&!near&&!camNear);
    });
  }

  return {buildings:buildings,spots:spots,update:update,inside:inside,occlude:occlude,ox:OX};
}
