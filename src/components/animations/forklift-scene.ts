import * as THREE from "three";

type Spot = "L" | "B" | "T"; // L = rack izquierdo, B = rack del fondo, T = en el montacargas
type Stop = { x:number; z:number; h:number; lift:number; box:Spot };
const PI = Math.PI, HP = PI/2;

const boot = (root: HTMLElement) => {
  if(root.dataset.booted) return;
  root.dataset.booted="1";
  const canvas=root.querySelector<HTMLCanvasElement>("canvas");
  if(!canvas) return;

  /* ───────── Renderer, cámara ortográfica isométrica y luces ───────── */
  const renderer=new THREE.WebGLRenderer({canvas,antialias:true,alpha:true});
  renderer.setClearColor(0x000000,0);
  renderer.setPixelRatio(Math.min(window.devicePixelRatio,2));
  renderer.shadowMap.enabled=true;
  renderer.shadowMap.type=THREE.PCFSoftShadowMap;
  renderer.outputColorSpace=THREE.SRGBColorSpace;
  renderer.toneMapping=THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure=1.05;

  const scene=new THREE.Scene();
  const camera=new THREE.OrthographicCamera(-1,1,1,-1,.1,200);
  camera.position.set(24,20,24);
  camera.lookAt(0,1.6,0);

  scene.add(new THREE.HemisphereLight(0xffffff,0xb8bfd0,1.5));
  const sun=new THREE.DirectionalLight(0xfff0dc,2.6);
  sun.position.set(12,22,8);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);
  Object.assign(sun.shadow.camera,{left:-16,right:16,top:16,bottom:-16,near:1,far:60});
  sun.shadow.bias=-.0004;sun.shadow.normalBias=.03;
  scene.add(sun);

  /* ───────── Utilidades ───────── */
  let seed=7;
  const rnd=()=>{seed|=0;seed=seed+0x6D2B79F5|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296;};
  const unit=new THREE.BoxGeometry(1,1,1);
  const cache=new Map<string,THREE.MeshStandardMaterial>();
  const M=(hex:string,r=.82,m=0)=>{
    const k=`${hex}|${r}|${m}`;let v=cache.get(k);
    if(!v){v=new THREE.MeshStandardMaterial({color:hex,roughness:r,metalness:m});cache.set(k,v);}
    return v;
  };
  const mk=(p:THREE.Object3D,hex:string,w:number,h:number,d:number,x:number,y:number,z:number,r=.82,m=0)=>{
    const o=new THREE.Mesh(unit,M(hex,r,m));
    o.scale.set(w,h,d);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;p.add(o);return o;
  };
  const batch=new Map<string,{mat:THREE.Material;list:THREE.Matrix4[]}>();
  let base=new THREE.Matrix4();
  const tv=new THREE.Vector3(),tq=new THREE.Quaternion(),ts=new THREE.Vector3(),te=new THREE.Euler(),tm=new THREE.Matrix4();
  const B=(hex:string,w:number,h:number,d:number,x:number,y:number,z:number,rot:number|THREE.Quaternion=0,r=.82,m=0)=>{
    if(typeof rot==="number")tq.setFromEuler(te.set(0,rot,0));else tq.copy(rot);
    tm.compose(tv.set(x,y,z),tq,ts.set(w,h,d)).premultiply(base);
    const k=`${hex}|${r}|${m}`;let b=batch.get(k);
    if(!b){b={mat:M(hex,r,m),list:[]};batch.set(k,b);}
    b.list.push(tm.clone());
  };
  const place=(x:number,z:number,ry:number,fn:()=>void)=>{
    base=new THREE.Matrix4().compose(new THREE.Vector3(x,0,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(0,ry,0)),new THREE.Vector3(1,1,1));
    fn();base=new THREE.Matrix4();
  };
  const tex=(w:number,h:number,draw:(g:CanvasRenderingContext2D)=>void)=>{
    const c=document.createElement("canvas");c.width=w;c.height=h;draw(c.getContext("2d")!);
    const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=8;return t;
  };

  /* ───────── Base, piso y muros ───────── */
  mk(scene,"#001F6B",21,.5,16,0,-.25,0,.55);
  mk(scene,"#FF6800",21.1,.08,16.1,0,-.3,0,.55);
  const floorTex=tex(1024,768,g=>{
    g.fillStyle="#cdd0d7";g.fillRect(0,0,1024,768);
    for(let i=0;i<4;i++)for(let j=0;j<3;j++){
      g.fillStyle=rnd()<.5?`rgba(255,255,255,${.03+rnd()*.06})`:`rgba(0,0,0,${.02+rnd()*.04})`;
      g.fillRect(i*256,j*256,256,256);
    }
    for(let i=0;i<5000;i++){g.fillStyle=rnd()<.5?"rgba(0,0,0,.05)":"rgba(255,255,255,.07)";g.fillRect(rnd()*1024,rnd()*768,1+rnd()*3,1+rnd()*2);}
    g.strokeStyle="#9aa0ad";g.lineWidth=3;
    for(let i=1;i<4;i++){g.beginPath();g.moveTo(i*256,0);g.lineTo(i*256,768);g.stroke();}
    for(let j=1;j<3;j++){g.beginPath();g.moveTo(0,j*256);g.lineTo(1024,j*256);g.stroke();}
  });
  const floor=new THREE.Mesh(new THREE.PlaneGeometry(21,16),new THREE.MeshStandardMaterial({map:floorTex,roughness:.9}));
  floor.rotation.x=-PI/2;floor.position.y=.003;floor.receiveShadow=true;scene.add(floor);

  const ground=new THREE.Mesh(new THREE.PlaneGeometry(90,90),new THREE.ShadowMaterial({opacity:.14}));
  ground.rotation.x=-PI/2;ground.position.y=-.51;ground.receiveShadow=true;scene.add(ground);

  const wallTex=(rx:number,ry:number)=>{
    const t=tex(512,256,g=>{
      g.fillStyle="#d9dbe0";g.fillRect(0,0,512,256);
      for(let i=0;i<2500;i++){g.fillStyle=rnd()<.5?"rgba(0,0,0,.045)":"rgba(255,255,255,.07)";g.fillRect(rnd()*512,rnd()*256,2+rnd()*10,1+rnd()*3);}
      g.strokeStyle="#B3B3B3";g.lineWidth=3;g.strokeRect(0,0,512,256);
      g.fillStyle="#8790AD";
      for(const [x,y] of [[128,64],[384,64],[128,192],[384,192]]){g.beginPath();g.arc(x,y,5,0,7);g.fill();}
    });
    t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(rx,ry);return t;
  };
  const wall=(w:number,h:number,d:number,x:number,y:number,z:number,t:THREE.Texture)=>{
    const o=new THREE.Mesh(unit,new THREE.MeshStandardMaterial({map:t,roughness:.95}));
    o.scale.set(w,h,d);o.position.set(x,y,z);o.castShadow=o.receiveShadow=true;scene.add(o);
  };
  wall(21,6,.5,0,3,-7.75,wallTex(21/4.8,2.5));
  wall(.5,6,15.5,-10.25,3,.25,wallTex(15.5/4.8,2.5));

  /* ───────── Mercancía ───────── */
  const CART=["#c99a62","#d8b078","#b98750","#cfa56e"];
  const carton=()=>CART[Math.floor(rnd()*CART.length)];
  const pallet=(x:number,y:number,z:number)=>{
    B("#a5764a",1.2,.04,1,x,y+.14,z,0,.9);
    for(const dz of [-.4,0,.4])B("#85592f",1.1,.1,.12,x,y+.07,z+dz,0,.9);
  };
  const load=(x:number,y:number,z:number,w=1.12,d=.92,maxLayers=2,hMin=.3,hVar=.12)=>{
    let yy=y+.16;const layers=1+Math.floor(rnd()*maxLayers);
    for(let l=0;l<layers;l++){
      const h=hMin+rnd()*hVar,n=rnd()<.5?1:2;
      for(let i=0;i<n;i++){
        const bw=n===1?w:w/2-.02;
        B(carton(),bw*.98,h,d*.98,x+(n===1?0:(i?1:-1)*w/4),yy+h/2,z);
      }
      yy+=h;
    }
    return yy;
  };

  /* ───────── Racks ───────── */
  // skip: [bahía, nivel, lado(-1|1)] — sin lado se dejan libres ambos huecos.
  const BW=2.7,LV=[.25,1.45,2.65,3.85],ORANGE="#FF6800",STEEL="#0f1d3d";
  const rack=(cx:number,cz:number,ry:number,bays:number,skip?:[number,number,number?])=>place(cx,cz,ry,()=>{
    const L=bays*BW;
    const diag=(x:number,y0:number,y1:number,flip:boolean)=>{
      const a=new THREE.Vector3(x,y0,flip?.55:-.55),b=new THREE.Vector3(x,y1,flip?-.55:.55);
      const dir=b.clone().sub(a),len=dir.length();
      const q=new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0,0,1),dir.normalize());
      const mid=a.clone().add(b).multiplyScalar(.5);
      B(STEEL,.045,.045,len,mid.x,mid.y,mid.z,q,.5,.5);
    };
    for(let k=0;k<=bays;k++){
      const x=-L/2+k*BW;
      for(const z of [-.55,.55])B(STEEL,.11,5.1,.11,x,2.55,z,0,.5,.5);
      for(const y of [.9,2.3,3.7,4.9])B(STEEL,.05,.05,1.1,x,y,0,0,.5,.5);
      diag(x,.9,2.3,false);diag(x,2.3,3.7,true);diag(x,3.7,4.9,false);
    }
    for(const y of [...LV,4.95])for(const z of [-.55,.55])B(ORANGE,L,.14,.07,0,y,z,0,.5,.2);
    for(let b=0;b<bays;b++)for(let l=0;l<LV.length;l++){
      for(const s of [-1,1]){
        if(skip&&skip[0]===b&&skip[1]===l&&(skip[2]===undefined||skip[2]===s))continue;
        if(rnd()<.12)continue;
        const x=-L/2+BW*(b+.5)+s*.68,y=LV[l]+.07;
        pallet(x,y,0);load(x,y,0);
      }
    }
  });
  rack(-.1,-6.9,0,6,[4,2]);     // fondo: hueco A-03
  rack(-9.4,-1,HP,4,[1,1,1]);   // izquierdo: hueco a media altura, al centro

  /* ───────── Objetos en el piso ───────── */
  place(-2.4,-4.2,.15,()=>{
    pallet(0,0,0);const top=load(0,0,0,1.2,1,3,.4,.14);
    B(carton(),.6,.45,.5,-.22,top+.22,0,.3);B(carton(),.55,.4,.5,.3,top+.2,.1,-.2);
  });
  let wrapH=0;
  place(1.1,-3.9,-.1,()=>{pallet(0,0,0);wrapH=load(0,0,0,1.2,1,3,.38,.12);});
  const wrap=new THREE.Mesh(unit,new THREE.MeshStandardMaterial({color:"#ffffff",transparent:true,opacity:.22,roughness:.2,depthWrite:false}));
  wrap.scale.set(1.28,wrapH-.1,1.08);wrap.position.set(1.1,(wrapH+.1)/2,-3.9);wrap.rotation.y=-.1;scene.add(wrap);
  place(-8,5.6,.12,()=>{
    pallet(0,0,0);
    for(let l=0;l<5;l++)for(const [dx,dz] of [[-.3,-.2],[.3,-.2],[-.3,.22],[.3,.22]])
      B(l<2?"#8790AD":"#FFC107",.56,.14,.4,dx,.18+l*.15,dz,(rnd()-.5)*.2,.95);
  });
  place(-5.6,5.6,0,()=>pallet(0,0,0));
  const barrelG=new THREE.CylinderGeometry(.29,.29,.88,24);
  for(const [x,y,z,c] of [[-.3,.6,-.25,"#001F6B"],[.3,.6,-.25,"#001F6B"],[0,.6,.3,"#001F6B"],[0,1.48,0,"#8DA0D2"]] as [number,number,number,string][]){
    const o=new THREE.Mesh(barrelG,M(c,.45,.3));o.position.set(-5.6+x,y,5.6+z);o.castShadow=o.receiveShadow=true;scene.add(o);
  }
  const gridTex=tex(32,32,g=>{g.fillStyle="#fff";g.fillRect(0,0,32,3);g.fillRect(0,0,3,32);});
  const panel=(w:number,h:number,x:number,y:number,z:number,ry=0,rx=0)=>{
    const t=gridTex.clone();t.needsUpdate=true;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(w/.13,h/.13);
    const o=new THREE.Mesh(new THREE.PlaneGeometry(w,h),new THREE.MeshStandardMaterial({map:t,color:"#1b2a4d",roughness:.5,metalness:.6,transparent:true,alphaTest:.4,side:THREE.DoubleSide}));
    o.position.set(x,y,z);o.rotation.set(rx,ry,0);scene.add(o);
  };
  place(-1.8,5.7,0,()=>{
    B("#0f1d3d",3.3,.16,1.6,0,.13,0,0,.5,.4);
    for(const x of [-1.6,1.6])for(const z of [-.75,.75])B("#0f1d3d",.07,1.55,.07,x,.97,z,0,.5,.5);
    for(const z of [-.75,.75])B("#0f1d3d",3.3,.06,.06,0,1.72,z,0,.5,.5);
    for(const x of [-1.6,1.6])B("#0f1d3d",.06,.06,1.5,x,1.72,0,0,.5,.5);
    for(const x of [-1,0,1])for(const y of [.52,1.14])B(carton(),.9,.6,1.2,x,y,0);
    for(const x of [-.8,.8]){pallet(x,1.75,0);load(x,1.75,0,1.0,.9,1,.55,.1);}
  });
  panel(3.2,1.5,-1.8,.97,6.45);panel(3.2,1.5,-1.8,.97,4.95);
  panel(1.5,1.5,-3.4,.97,5.7,HP);panel(1.5,1.5,-.2,.97,5.7,HP);
  panel(3.2,1.5,-1.8,1.72,5.7,0,-HP);
  // Patín hidráulico (movido a la esquina para liberar los pasillos).
  place(9.6,-5.6,.3,()=>{
    const Yh="#FFC107";
    for(const x of [-.26,.26]){B(Yh,.17,.07,1.1,x,.1,.55,0,.5,.2);B("#0b1430",.14,.14,.14,x,.08,1.0);}
    B(Yh,.62,.4,.5,0,.35,-.15,0,.5,.2);B("#0b1430",.5,.08,.4,0,.58,-.15);
    B(Yh,.1,.9,.1,0,.8,-.5);B("#0b1430",.5,.06,.06,0,1.27,-.5);
  });

  /* ───────── Ruta: la misma caja va y viene entre los dos racks ───────── */
  const FORK=1.68*1.15;                 // distancia del centro del montacargas a la carga
  const REST={
    L:{x:-9.4,y:LV[1]+.07,z:-.33,r:-HP},  // rack izquierdo, nivel medio
    B:{x:3.95,y:LV[2]+.07,z:-6.9,r:PI},   // rack del fondo, A-03
  };
  const xL=REST.L.x+FORK, zB=REST.B.z+FORK;
  const path:Stop[]=[];
  let cur:Stop={x:-3.2,z:-.33,h:-HP,lift:0,box:"L"};
  const go=(p:Partial<Stop>)=>{cur={...cur,...p};path.push({...cur});};
  path.push({...cur});
  // 1. Tomar la caja del rack izquierdo
  go({x:-6});go({lift:1.22});go({x:xL});go({lift:1.38,box:"T"});go({x:-5.6});go({lift:.25});
  // 2. Recorrido por el almacén hasta el rack del fondo
  go({h:HP});go({x:.8});go({h:0});go({z:2.6});go({h:HP});go({x:8});go({h:PI});go({z:-1.8});
  go({h:-HP});go({x:3.95});go({h:PI});go({z:-3.4});
  // 3. Dejarla en A-03
  go({lift:2.58});go({z:zB});go({lift:2.45,box:"B"});go({z:-3.4});go({lift:0});
  // 4. Vuelta vacía por el lado derecho
  go({h:0});go({z:1.2});go({h:HP});go({x:8.2});go({h:0});go({z:5.8});go({h:-HP});go({x:3.95});go({h:PI});go({z:-3.4});
  // 5. Recoger de nuevo la caja en A-03
  go({lift:2.45});go({z:zB});go({lift:2.58,box:"T"});go({z:-3.4});go({lift:.25});
  // 6. Llevarla de regreso al rack izquierdo
  go({h:0});go({z:2.6});go({h:-HP});go({x:-3.2});go({h:PI});go({z:-.33});go({h:-HP});
  go({lift:1.38});go({x:xL});go({lift:1.22,box:"L"});go({x:-5.6});go({lift:0});
  // 7. Vuelta vacía por el frente y regreso al inicio
  go({h:PI});go({z:-2.3});go({h:HP});go({x:6.5});go({h:0});go({z:5.5});go({h:-HP});go({x:2.6});
  go({h:PI});go({z:2});go({h:-HP});go({x:-3.2});go({h:PI});go({z:-.33});

  const routeLine=new THREE.Line(
    new THREE.BufferGeometry().setFromPoints(path.map(p=>new THREE.Vector3(p.x,.02,p.z))),
    new THREE.LineDashedMaterial({color:"#FF6800",dashSize:.35,gapSize:.25,transparent:true,opacity:.5})
  );
  routeLine.computeLineDistances();scene.add(routeLine);

  batch.forEach(({mat,list})=>{
    const im=new THREE.InstancedMesh(unit,mat,list.length);
    list.forEach((m,i)=>im.setMatrixAt(i,m));
    im.castShadow=im.receiveShadow=true;im.frustumCulled=false;im.instanceMatrix.needsUpdate=true;scene.add(im);
  });

  /* ───────── Caja (siempre visible) y montacargas ───────── */
  const cargo=new THREE.Group();scene.add(cargo);
  mk(cargo,"#a5764a",1.2,.04,1,0,.14,0,.9);
  for(const dz of [-.4,0,.4])mk(cargo,"#85592f",1.1,.1,.12,0,.07,dz,.9);
  mk(cargo,"#d8b078",1.1,.42,.9,0,.37,0);mk(cargo,"#c99a62",1.1,.38,.9,0,.77,0);

  const truck=new THREE.Group();truck.scale.setScalar(1.15);scene.add(truck);
  const Y="#FFC107",K="#0b1430",G="#7d858c";
  mk(truck,Y,1.3,.5,1.95,0,.62,-.2,.45,.1);
  mk(truck,Y,1.3,.85,.6,0,.95,-1,.45,.1);
  mk(truck,Y,1.1,.32,.8,0,.98,.3,.45,.1);
  mk(truck,K,.5,.14,.5,0,1.22,-.4);mk(truck,K,.5,.55,.1,0,1.5,-.68);
  for(const x of [-.58,.58])for(const z of [-.75,.5])mk(truck,K,.07,1.2,.07,x,1.67,z);
  for(const x of [-.5,-.25,0,.25,.5])mk(truck,K,.05,.05,1.35,x,2.27,-.12);
  for(const z of [-.7,-.3,.1,.5])mk(truck,K,1.2,.05,.05,0,2.27,z);
  mk(truck,"#FF6800",.14,.12,.14,0,2.36,-.7);
  mk(truck,K,.06,.5,.06,0,1.2,.38).rotation.x=.5;
  const sw=new THREE.Mesh(new THREE.TorusGeometry(.17,.025,8,24),M(K));sw.position.set(0,1.45,.5);sw.rotation.x=HP-.55;truck.add(sw);
  const wheels:THREE.Object3D[]=[];
  for(const [x,z,r] of [[-.72,.62,.34],[.72,.62,.34],[-.72,-1,.28],[.72,-1,.28]]){
    const piv=new THREE.Group();piv.position.set(x,r,z);truck.add(piv);
    const t=new THREE.Mesh(new THREE.CylinderGeometry(r,r,.24,24),M(K,.9));t.rotation.z=HP;t.castShadow=true;piv.add(t);
    const hub=new THREE.Mesh(new THREE.CylinderGeometry(r*.5,r*.5,.26,16),M("#9aa2a9",.4,.6));hub.rotation.z=HP;piv.add(hub);
    const lug=new THREE.Mesh(unit,M("#9aa2a9",.4,.6));lug.scale.set(.27,r*.2,r*.2);lug.position.y=r*.35;piv.add(lug);
    wheels.push(piv);
  }
  const mast=new THREE.Group();mast.position.set(0,0,.95);truck.add(mast);
  for(const x of [-.45,.45])mk(mast,K,.1,2.2,.12,x,1.1,0);
  mk(mast,K,1,.1,.12,0,2.2,0);mk(mast,K,1,.1,.12,0,.3,0);mk(mast,G,.05,1.8,.05,0,1.1,.08,.7,.5);
  const carriage=new THREE.Group();carriage.position.set(0,.12,.15);mast.add(carriage);
  mk(carriage,"#2a2f35",1,.5,.06,0,.3,0);
  for(const x of [-.32,.32]){mk(carriage,G,.12,.06,1.15,x,.03,.575,.4,.6);mk(carriage,G,.12,.5,.06,x,.28,.04,.4,.6);}
  const forkMark=new THREE.Object3D();forkMark.position.set(0,.06,.58);carriage.add(forkMark);

  /* ───────── Animación ───────── */
  const reduced=window.matchMedia("(prefers-reduced-motion: reduce)");
  const speed=Math.max(.25,Number(root.dataset.speed)||1);
  let segment=0,progress=0,last=0,raf=0,visible=true;
  truck.position.set(path[0].x,0,path[0].z);
  const wp=new THREE.Vector3();
  const angDiff=(a:number,b:number)=>(((b-a+PI)%(2*PI))+2*PI)%(2*PI)-PI;
  const duration=(i:number)=>{
    const a=path[i],b=path[(i+1)%path.length];
    return Math.max(Math.hypot(b.x-a.x,b.z-a.z)/(2.4*speed),Math.abs(b.lift-a.lift)/(.9*speed),Math.abs(angDiff(a.h,b.h))/(1.5*speed),.35);
  };
  const ease=(v:number)=>v*v*(3-2*v);
  const render=()=>{
    const a=path[segment],b=path[(segment+1)%path.length],u=ease(progress);
    const x=a.x+(b.x-a.x)*u,z=a.z+(b.z-a.z)*u,h=a.h+angDiff(a.h,b.h)*u,lift=a.lift+(b.lift-a.lift)*u;
    const dx=x-truck.position.x,dz=z-truck.position.z,d=Math.hypot(dx,dz);
    const dir=Math.sign(dx*Math.sin(h)+dz*Math.cos(h))||1;
    truck.position.set(x,0,z);truck.rotation.y=h;
    carriage.position.y=.12+lift/1.15;
    wheels.forEach(w=>{w.rotation.x+=dir*d/.32;});

    if(a.box==="T"||b.box==="T"){
      truck.updateMatrixWorld(true);forkMark.getWorldPosition(wp);
      const rest=a.box!=="T"?REST[a.box]:b.box!=="T"?REST[b.box]:null;
      cargo.position.set(wp.x,rest?Math.max(wp.y,rest.y):wp.y,wp.z);
      cargo.rotation.y=h;
    }else{
      const r=REST[a.box];cargo.position.set(r.x,r.y,r.z);cargo.rotation.y=r.r;
    }
  };
  const resize=()=>{
    const w=root.clientWidth,h=root.clientHeight;
    if(!w||!h)return;
    renderer.setSize(w,h,false);
    const asp=w/h,vh=Math.max(21,29/asp);
    camera.left=-vh*asp/2;camera.right=vh*asp/2;camera.top=vh/2;camera.bottom=-vh/2;
    camera.updateProjectionMatrix();
  };
  const ro=new ResizeObserver(resize);ro.observe(root);resize();
  const observer=new IntersectionObserver(([e])=>{visible=e.isIntersecting;if(visible&&!raf){last=0;raf=requestAnimationFrame(frame);}});
  observer.observe(root);
  const frame=(now:number)=>{
    if(!root.isConnected){cancelAnimationFrame(raf);ro.disconnect();observer.disconnect();renderer.dispose();return;}
    if(!last)last=now;
    const dt=Math.min((now-last)/1000,.05);last=now;
    if(!reduced.matches&&visible&&!document.hidden){
      progress+=dt/duration(segment);
      while(progress>=1){progress-=1;segment=(segment+1)%path.length;}
      render();
    }
    renderer.render(scene,camera);
    raf=requestAnimationFrame(frame);
  };
  render();
  if(reduced.matches)renderer.render(scene,camera);
  else raf=requestAnimationFrame(frame);
  document.addEventListener("visibilitychange",()=>{if(!document.hidden&&!raf){last=0;raf=requestAnimationFrame(frame);}});
  reduced.addEventListener("change",()=>{if(reduced.matches){cancelAnimationFrame(raf);raf=0;render();renderer.render(scene,camera);}else{last=0;raf=requestAnimationFrame(frame);}});
  root.classList.add("ready");
};
document.querySelectorAll<HTMLElement>("[data-warehouse-demo]").forEach(boot);
document.addEventListener("astro:page-load",()=>document.querySelectorAll<HTMLElement>("[data-warehouse-demo]").forEach(boot));
