(function(){
  'use strict';
  var T=window.THREE;
  var els={
    experience:document.getElementById('experience'),gate:document.getElementById('ageGate'),enter:document.getElementById('ageEnter'),leave:document.getElementById('ageLeave'),ageNote:document.getElementById('ageNote'),ageLoad:document.getElementById('ageLoad'),viewport:document.getElementById('gameViewport'),canvas:document.getElementById('scene'),loading:document.getElementById('loading'),loadingFill:document.getElementById('loadingFill'),proximity:document.getElementById('proximity'),lookPrompt:document.getElementById('lookPrompt'),hotspotLayer:document.getElementById('hotspotLayer'),scrim:document.getElementById('scrim'),lineup:document.getElementById('lineupPanel'),brand:document.getElementById('brandPanel'),poster:document.getElementById('posterPanel'),joystick:document.getElementById('joystick'),stick:document.getElementById('stick'),phoneLaunch:document.getElementById('phoneLaunch'),phoneOverlay:document.getElementById('phoneOverlay'),phoneClose:document.getElementById('phoneClose'),phoneVibe:document.getElementById('phoneVibe'),vibeStatus:document.getElementById('vibeStatus'),layoutTag:document.getElementById('layoutTag'),bagLaunch:document.getElementById('bagLaunch'),bagCount:document.getElementById('bagCount'),bagPanel:document.getElementById('bagPanel'),bagContents:document.getElementById('bagContents'),checkoutPanel:document.getElementById('checkoutPanel'),checkoutTitle:document.getElementById('checkoutTitle'),checkoutTag:document.getElementById('checkoutTag'),checkoutLede:document.getElementById('checkoutLede'),checkoutContents:document.getElementById('checkoutContents'),receiptCount:document.getElementById('receiptCount'),demoCheckout:document.getElementById('demoCheckout'),checkoutConfirmation:document.getElementById('checkoutConfirmation'),feedbackForm:document.getElementById('feedbackForm'),feedbackStatus:document.getElementById('feedbackStatus'),feedbackThanks:document.getElementById('feedbackThanks')
  };
  els.experience.inert=true;
  var enteredAge=false,ready=false,lastTrigger=null,activePanel=null,activeHotspot=null,coarse=matchMedia('(pointer:coarse)').matches,motionReduced=matchMedia('(prefers-reduced-motion: reduce)').matches;
  var keys={},joy={x:0,y:0,pointer:null},vibeOn=false,dirtyFrames=12,bag={},bagTotal=0,checkoutComplete=false,feedbackRating=0,feedbackSubmitted=false,touchLook={pointer:null,x:0,y:0,moved:false};
  var stats={steps:0,collisions:0,triggers:{lineup:0,poster:0,brand:0,checkout:0,feedback:0},loaded:0,total:11};

  function fail(message){els.ageLoad.textContent=message;els.loading.innerHTML='<div class="loading-box">'+message+'</div>';els.loading.classList.remove('ready');}
  if(!T||!T.GLTFLoader){fail('STORE VIEWER COULD NOT LOAD');return;}

  var renderer=new T.WebGLRenderer({canvas:els.canvas,antialias:true,alpha:false,powerPreference:'high-performance',precision:'highp'});
  renderer.setPixelRatio(Math.min(devicePixelRatio||1,coarse?1:1.25));renderer.setSize(innerWidth,innerHeight,false);renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;renderer.outputEncoding=T.sRGBEncoding;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;
  var softwareRenderer=/HeadlessChrome/i.test(navigator.userAgent)||location.hostname==='artifact-capture.invalid';try{var gl=renderer.getContext(),debugGpu=gl.getExtension('WEBGL_debug_renderer_info'),gpuName=debugGpu?gl.getParameter(debugGpu.UNMASKED_RENDERER_WEBGL):'';softwareRenderer=softwareRenderer||/swiftshader|software|llvmpipe/i.test(gpuName||'');}catch(ignore){}if(softwareRenderer){renderer.setPixelRatio(.62);renderer.setSize(innerWidth,innerHeight,false);}
  var scene=new T.Scene();scene.background=new T.Color(0xa8d8f0);scene.fog=new T.Fog(0xcfe6f2,14,34);
  var camera=new T.PerspectiveCamera(62,innerWidth/innerHeight,.055,48);
  var clock=new T.Clock();
  var hemi=new T.HemisphereLight(0xfff2cc,0xf5e7c7,.75);scene.add(hemi);
  var ambient=new T.AmbientLight(0xfff2cc,.5);scene.add(ambient);
  var sun=new T.DirectionalLight(0xfff2cc,1.2);sun.position.set(-4.5,8.5,-7);sun.target.position.set(0,0,2.2);sun.castShadow=true;sun.shadow.mapSize.set(512,512);sun.shadow.camera.near=.5;sun.shadow.camera.far=25;sun.shadow.camera.left=-9;sun.shadow.camera.right=9;sun.shadow.camera.top=9;sun.shadow.camera.bottom=-9;sun.shadow.bias=-.0008;sun.shadow.normalBias=.025;sun.shadow.radius=4;scene.add(sun,sun.target);
  var windowBounce=new T.PointLight(0x5798a0,.26,14,1.45);windowBounce.position.set(0,2.35,-4.7);scene.add(windowBounce);
  var mintFill=new T.PointLight(0x62a69a,.28,11,1.45);mintFill.position.set(-5.8,2.2,2.8);scene.add(mintFill);
  var pinkFill=new T.PointLight(0xe07780,.32,10,1.45);pinkFill.position.set(5.4,1.9,2.6);scene.add(pinkFill);

  var modelRoot=new T.Group();scene.add(modelRoot);
  var fxRoot=new T.Group();scene.add(fxRoot);
  var peopleRoot=new T.Group();peopleRoot.name='store-people';scene.add(peopleRoot);
  var moodLights=[],lavaBlobs=[],people=[],swayers=[],lastMoodTick=0;
  var PLAYER_EYE_HEIGHT=1.63;
  var player={x:0,y:0,z:-3.15,r:.31,speed:3.15,velocityY:0,grounded:true,yaw:0,targetYaw:0};
  var jump={gravity:15.5,velocity:5.3,maxY:1.05};
  var cameraState={yaw:0,targetYaw:0,pitch:0,targetPitch:0};
  var cameraDir=new T.Vector3(),cameraLook=new T.Vector3(),markerVector=new T.Vector3(),hotVector=new T.Vector3();
  var renderSize=new T.Vector2();renderer.getDrawingBufferSize(renderSize);
  var sceneTarget=new T.WebGLRenderTarget(Math.max(1,renderSize.x),Math.max(1,renderSize.y),{minFilter:T.LinearFilter,magFilter:T.LinearFilter,format:T.RGBAFormat,depthBuffer:true});
  var gradeMaterial=new T.ShaderMaterial({
    uniforms:{tScene:{value:sceneTarget.texture},uTexel:{value:new T.Vector2(1/renderSize.x,1/renderSize.y)}},
    vertexShader:'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.0,1.0);}',
    fragmentShader:'precision highp float; varying vec2 vUv; uniform sampler2D tScene; uniform vec2 uTexel; float luma(vec3 c){return dot(c,vec3(.2126,.7152,.0722));} void main(){vec4 src=texture2D(tScene,vUv);float lr=abs(luma(texture2D(tScene,vUv+vec2(uTexel.x*1.6,0.0)).rgb)-luma(texture2D(tScene,vUv-vec2(uTexel.x*1.6,0.0)).rgb));float ud=abs(luma(texture2D(tScene,vUv+vec2(0.0,uTexel.y*1.2)).rgb)-luma(texture2D(tScene,vUv-vec2(0.0,uTexel.y*1.2)).rgb));float edge=smoothstep(.045,.25,lr+ud*.5);vec3 c=src.rgb;c.r=mix(c.r,texture2D(tScene,vUv+vec2(uTexel.x*1.15,0.0)).r,edge*.48);c.b=mix(c.b,texture2D(tScene,vUv-vec2(uTexel.x*1.15,0.0)).b,edge*.42);float y=luma(c);float shadow=1.0-smoothstep(.06,.58,y);float highlight=smoothstep(.28,.88,y);c*=mix(vec3(1.0),vec3(.9,.97,1.035),shadow*.18);c*=mix(vec3(1.0),vec3(1.1,1.02,.86),highlight*.14);gl_FragColor=vec4(c,src.a);}',
    depthTest:false,depthWrite:false,toneMapped:false
  });
  var gradeScene=new T.Scene(),gradeCamera=new T.OrthographicCamera(-1,1,1,-1,0,1),gradeQuad=new T.Mesh(new T.PlaneGeometry(2,2),gradeMaterial);gradeScene.add(gradeQuad);
  function renderScene(){if(coarse){renderer.setRenderTarget(null);renderer.render(scene,camera);return;}renderer.setRenderTarget(sceneTarget);renderer.render(scene,camera);renderer.setRenderTarget(null);renderer.render(gradeScene,gradeCamera);}

  var collisions=[
    {name:'back shelf left',x:-4.5,z:5.48,w:3.35,d:.55,r:0},{name:'back shelf right',x:4.5,z:5.48,w:3.35,d:.55,r:0},
    {name:'left shelf',x:-7.52,z:1.55,w:.55,d:3.35,r:0},{name:'display case left',x:-2.2,z:.25,w:2.55,d:.85,r:0},
    {name:'display case right',x:2.2,z:.25,w:2.55,d:.85,r:0},{name:'checkout',x:5.55,z:3.45,w:1.12,d:3.35,r:0},
    {name:'bench',x:0,z:2.3,w:2.0,d:.75,r:0},{name:'plant left',x:-6.9,z:-4.8,w:1.05,d:1.05,r:0},
    {name:'plant right',x:6.85,z:-4.8,w:1.05,d:1.05,r:0},
    {name:'front wall left',x:-5.075,z:-5.1,w:6.15,d:.3,r:0},
    {name:'front wall right',x:5.075,z:-5.1,w:6.15,d:.3,r:0}
  ];
  var hotspots=[
    {id:'shelf-left',label:'PRODUCT SHELF',action:'lineup',x:-4.5,y:1.7,z:4.65,r:1.3},
    {id:'shelf-right',label:'PRODUCT SHELF',action:'lineup',x:4.5,y:1.7,z:4.65,r:1.3},
    {id:'shelf-side',label:'PRODUCT SHELF',action:'lineup',x:-6.65,y:1.7,z:1.55,r:1.2},
    {id:'case-left',label:'DISPLAY CASE',action:'lineup',x:-2.2,y:1.25,z:-.65,r:1.25},
    {id:'case-right',label:'DISPLAY CASE',action:'lineup',x:2.2,y:1.25,z:-.65,r:1.25},
    {id:'menu',label:'STRAIN MENU',action:'lineup',x:7.0,y:2.45,z:0,r:1.15},
    {id:'poster',label:'POSTERS',action:'poster',x:-7.0,y:2.45,z:-1.8,r:1.15},
    {id:'poster-mindbodysoul',label:'MIND · BODY · SOUL',action:'poster',x:-6.95,y:2.35,z:3.75,r:1.15},
    {id:'poster-goodvibes',label:'GOOD VIBES',action:'poster',x:6.95,y:2.35,z:-2.7,r:1.15},
    {id:'poster-est2026',label:'FLWRPWR EST. 2026',action:'poster',x:-6.55,y:2.35,z:5.05,r:1.15},
    {id:'checkout',label:'CHECKOUT',action:'checkout',x:4.55,y:1.45,z:3.45,r:1.3},
    {id:'feedback',label:'FEEDBACK',action:'feedback',x:-4.85,y:1.35,z:-4.55,r:1.25},
    {id:'shelf-wall',label:'PRODUCT SHELF',action:'lineup',x:6.7,y:1.75,z:2.95,r:1.35},
    {id:'soon-wall',label:'COMING SOON',action:'poster',x:6.85,y:2.3,z:-4.65,r:1.15},
    {id:'exit',label:'STEP OUTSIDE',action:'exit',x:0,y:1.6,z:-4.9,r:1.5}
  ];
  var hotState={};
  hotspots.forEach(function(h){var e=document.createElement('div');e.className='hotspot-marker';e.textContent=h.label;e.dataset.hotspotId=h.id;els.hotspotLayer.appendChild(e);h.el=e;hotState[h.id]=false;});

  function material(color,rough,metal){return new T.MeshStandardMaterial({color:color,roughness:rough==null?.72:rough,metalness:metal||0});}
  function mesh(geo,mat,cast,receive){var m=new T.Mesh(geo,mat);m.castShadow=cast!==false;m.receiveShadow=receive!==false;return m;}
  function createCharacter(){
    var root=new T.Group(),skin=material(0xc98c69,.76),hair=material(0x281d24,.82),pink=material(0xe84288,.64),pinkDark=material(0x982055,.7),teal=material(0x4fa7a0,.7),shoe=material(0x282128,.86),cream=material(0xfff2cc,.65),gold=material(0xe7b858,.6);
    var shadow=mesh(new T.CircleGeometry(.48,28),new T.MeshBasicMaterial({color:0x132219,transparent:true,opacity:.3,depthWrite:false}),false,false);shadow.rotation.x=-Math.PI/2;shadow.position.y=.012;root.add(shadow);
    var torso=mesh(new T.CylinderGeometry(.31,.39,.82,20),pink);torso.position.y=1.05;torso.scale.z=.75;root.add(torso);
    var collar=mesh(new T.TorusGeometry(.17,.035,10,24,Math.PI),cream);collar.rotation.x=Math.PI/2;collar.rotation.z=Math.PI;collar.position.set(0,1.44,.23);root.add(collar);
    var flowerCenter=mesh(new T.CircleGeometry(.07,16),gold,false,false);flowerCenter.position.set(0,1.12,.325);root.add(flowerCenter);
    for(var i=0;i<6;i++){var p=mesh(new T.CircleGeometry(.052,12),cream,false,false);var a=i*Math.PI/3;p.position.set(Math.cos(a)*.105,1.12+Math.sin(a)*.105,.327);root.add(p);}
    var head=mesh(new T.SphereGeometry(.32,24,16),skin);head.scale.set(.9,1.08,.9);head.position.y=1.75;root.add(head);
    var hairCap=mesh(new T.SphereGeometry(.335,24,12,0,Math.PI*2,0,Math.PI*.55),hair);hairCap.scale.set(.95,.85,.97);hairCap.position.y=1.86;root.add(hairCap);
    [-1,1].forEach(function(side){var bun=mesh(new T.SphereGeometry(.16,18,12),hair);bun.position.set(side*.27,1.94,-.02);root.add(bun);});
    [-1,1].forEach(function(side){var eye=mesh(new T.SphereGeometry(.027,12,8),hair,false,false);eye.position.set(side*.105,1.78,.282);root.add(eye);});
    var mouth=mesh(new T.BoxGeometry(.10,.018,.018),pinkDark,false,false);mouth.position.set(0,1.66,.304);root.add(mouth);
    root.userData.arms=[];root.userData.legs=[];
    [-1,1].forEach(function(side){var armPivot=new T.Group();armPivot.position.set(side*.38,1.36,0);var arm=mesh(new T.CylinderGeometry(.075,.085,.64,14),skin);arm.position.y=-.28;armPivot.add(arm);root.add(armPivot);root.userData.arms.push(armPivot);var legPivot=new T.Group();legPivot.position.set(side*.18,.7,0);var leg=mesh(new T.CylinderGeometry(.105,.12,.62,14),teal);leg.position.y=-.25;legPivot.add(leg);var foot=mesh(new T.BoxGeometry(.24,.14,.37),shoe);foot.position.set(0,-.55,.08);foot.rotation.x=-.08;legPivot.add(foot);root.add(legPivot);root.userData.legs.push(legPivot);});
    root.scale.setScalar(.93);root.traverse(function(o){if(o.isMesh){o.castShadow=true;o.receiveShadow=true;}});return root;
  }

  /* tote bag on the right arm (arm pivot [1]), with the pendulum swing physics
     driven by updatePeople — shared by the procedural person and the GLB person.
     For a rigged (v3) person, pass the forearm bone + a hand-relative offset
     so the bag hangs from the hand instead of the shoulder pivot. */
  function attachTote(root,options,parent,pos){
    var tote=new T.Group();
    if(pos)tote.position.set(pos[0],pos[1],pos[2]);else tote.position.set(0,-.57,.015);
    var toteBodyPivot=new T.Group();toteBodyPivot.position.y=-.06;tote.add(toteBodyPivot);
    var toteBody=mesh(new T.BoxGeometry(.34,.38,.13),material(options.tote,.66));toteBody.position.y=-.19;toteBodyPivot.add(toteBody);
    var toteBand=mesh(new T.BoxGeometry(.345,.08,.135),material(options.accent,.6),false,false);toteBand.position.y=-.055;toteBodyPivot.add(toteBand);
    [-1,1].forEach(function(hs){var handle=mesh(new T.TorusGeometry(.078,.013,6,14,Math.PI),material(0x8a6b46,.82),false,false);handle.position.set(0,-.055,hs*.052);tote.add(handle);});
    (parent||root.userData.arms[1]).add(tote);root.userData.tote=tote;root.userData.toteBody=toteBodyPivot;
    root.userData.swing={x:0,z:0,vx:0,vz:0,bx:0,bz:0,bvx:0,bvz:0};
  }

  /* Clone a skinned GLB template and rebind its skinned meshes to the cloned
     bones. Plain .clone(true) leaves a clone's SkinnedMeshes bound to the
     ORIGINAL skeleton (this three.js build has no SkeletonUtils), so the
     bones would drive the wrong mesh. Mirrors SkeletonUtils.clone. */
  function cloneSkinned(template){
    var clone=template.clone(true);
    clone.updateMatrixWorld(true);
    var srcBones=[],dstBones=[];
    template.traverse(function(o){if(o.isBone)srcBones.push(o);});
    clone.traverse(function(o){if(o.isBone)dstBones.push(o);});
    var srcMeshes=[],dstMeshes=[];
    template.traverse(function(o){if(o.isSkinnedMesh)srcMeshes.push(o);});
    clone.traverse(function(o){if(o.isSkinnedMesh)dstMeshes.push(o);});
    dstMeshes.forEach(function(mesh,i){
      var srcMesh=srcMeshes[i];
      if(!srcMesh)return;
      var bones=srcMesh.skeleton.bones.map(function(b){
        var idx=srcBones.indexOf(b);
        return idx>=0?dstBones[idx]:b;
      });
      mesh.bind(new T.Skeleton(bones));
    });
    return clone;
  }

  /* Pose a bone by rotating it around its LOCAL X hinge, relative to its
     rest orientation. A bone's rest orientation is NOT identity (a downward
     bone rests at ~-180 deg), so direct `bone.rotation.x = a` DESTROYS the
     rest pose and flings the limb. Reset to the stored rest quaternion,
     then rotateX (local X hinge). Verified in Node: negative = forward
     swing, positive = backward; shin positive = knee bends. */
  function boneRotX(bone,angle){
    bone.quaternion.copy(bone.userData.restQuat);
    bone.rotateX(angle);
  }

  /* ---------- v3 GLB shoppers (Blender-built, SKINNED armature) ----------
     Realistic rigged humans: one skinned body mesh + hair, armature with
     hips/spine/neck/head/shoulders/elbows/wrists/knees/ankles. Legs bend at
     the knee, arms at the elbow — the walk drives BONES, not pivots.
     Variants live in ./models/ (same as the room GLBs) with the assets/models/
     fallback. Loading is NON-FATAL: a failed variant just is not used, and a
     walker whose GLB is missing falls back to the procedural createPerson,
     so the room never breaks. The loader promise lives with the model loading
     below (it needs `loader`); the templates are read here. */
  var SHOPPER_VARIANTS=['long','ponytail','bun'];
  var shopperTemplates={};
  var shopperLoadPromise=null;

  /* Build a person from a v3 GLB template. Returns null if the template or any
     required bone is missing, so the caller falls back to createPerson.
     Bones are mapped to match createPerson's convention ([0]=right/-X,
     [1]=left/+X) so the contralateral gait reads right. */
  function makeGlbPerson(options,variant){
    var template=shopperTemplates[variant];
    if(!template)return null;
    var root=new T.Group(),rig=new T.Group();
    var clone=cloneSkinned(template);
    var bones={};
    clone.traverse(function(o){if(o.isBone){bones[o.name]=o;o.userData.restQuat=o.quaternion.clone();}});
    var need=['ThighL','ShinL','FootL','ThighR','ShinR','FootR','UpperArmL','ForearmL','UpperArmR','ForearmR','Spine','Head'];
    for(var i=0;i<need.length;i++)if(!bones[need[i]])return null;
    var tint={OutfitMat:options.top,LegsMat:options.bottom,SkinMat:options.skin,HairMat:options.hair,ShoesMat:(options.shoe||0x251d22),AccentMat:options.accent};
    clone.traverse(function(o){
      if(!o.isMesh)return;
      var mats=Array.isArray(o.material)?o.material:[o.material];
      var nm=mats.map(function(m){
        var c=tint[m.name];
        if(c==null)return m;
        var n2=m.clone();n2.color.setHex(c);return n2;
      });
      o.material=Array.isArray(o.material)?nm:nm[0];
      o.castShadow=false;o.receiveShadow=true;
    });
    rig.add(clone);root.add(rig);
    root.userData.bones=bones;
    root.userData.arms=[bones.UpperArmR,bones.UpperArmL];
    root.userData.legs=[bones.ThighR,bones.ThighL];
    root.userData.rig=rig;
    root.userData.head=bones.Head||clone;
    root.userData.glb=true;
    root.userData.baseY=options.y||0;
    /* v3 is 1.709m; the procedural person is ~2.09 units tall unscaled, so at
       the same options.scale the GLB needs 2.09/1.709 = 1.223x to match the room */
    root.scale.setScalar((options.scale||.92)*1.223);
    if(options.hat){
      var hatMat=material(options.accent||0xf5e7c7,.66);
      var brim=mesh(new T.CylinderGeometry(.20,.20,.03,16),hatMat);brim.position.set(0,1.70,0);rig.add(brim);
      var dome=mesh(new T.CylinderGeometry(.12,.15,.12,14),hatMat);dome.position.set(0,1.76,0);rig.add(dome);
    }
    if(options.tote)attachTote(root,options,bones.ForearmL,[0,.28,-.02]);
    if(options.employee){
      var badge=mesh(new T.BoxGeometry(.24,.11,.025),material(options.accent||0xf5e7c7,.72),false,false);
      badge.position.set(.1,1.44,.14);rig.add(badge);
    }
    return root;
  }
  var walkerVariantIdx=0;

  function createPerson(options){
    options=options||{};
    var root=new T.Group(),rig=new T.Group(),positions=[],normals=[],colors=[];root.add(rig);
    function append(geo,color,pos,scale,rotation){
      var g=geo.index?geo.toNonIndexed():geo.clone(),m=new T.Matrix4(),q=new T.Quaternion().setFromEuler(new T.Euler((rotation&&rotation[0])||0,(rotation&&rotation[1])||0,(rotation&&rotation[2])||0)),sc=new T.Vector3((scale&&scale[0])||1,(scale&&scale[1])||1,(scale&&scale[2])||1),tr=new T.Vector3(pos[0],pos[1],pos[2]);m.compose(tr,q,sc);g.applyMatrix4(m);if(!g.attributes.normal)g.computeVertexNormals();var pa=g.attributes.position.array,na=g.attributes.normal.array,c=new T.Color(color);for(var i=0;i<pa.length;i++)positions.push(pa[i]);for(i=0;i<na.length;i++)normals.push(na[i]);for(i=0;i<pa.length/3;i++)colors.push(c.r,c.g,c.b);g.dispose();
    }
    var skin=options.skin||0xc98c69,hair=options.hair||0x2c2024,top=options.top||0xd95a86,bottom=options.bottom||0x476f68,shoe=options.shoe||0x251d22,accent=options.accent||0xf5e7c7;
    var style=(options.hairStyle!=null)?options.hairStyle:Math.abs((options.top||0)^(options.hair||0))%5;
    var dark=0x241a16,mouthC=0x8e3b4d,blushC=0xf2a0b5,petalC=0xfffdf9,goldC=0xf2b84b;
    append(new T.CylinderGeometry(.085,.10,.14,8),skin,[0,1.52,0]);
    append(new T.CylinderGeometry(.27,.36,.82,9),top,[0,1.14,0],[1,1,.76]);
    append(new T.SphereGeometry(.022,8,6),goldC,[0,1.30,.24]);
    [[0,1.348],[.043,1.314],[-.043,1.314],[.027,1.266],[-.027,1.266]].forEach(function(p){append(new T.SphereGeometry(.02,8,6),petalC,[p[0],p[1],.235],[1,1,.4]);});
    append(new T.SphereGeometry(.29,10,8),skin,[0,1.79,0],[.92,1.05,.92]);
    [-1,1].forEach(function(side){append(new T.SphereGeometry(.045,8,6),dark,[side*.105,1.82,.262]);append(new T.BoxGeometry(.11,.022,.02),hair,[side*.105,1.885,.25]);append(new T.SphereGeometry(.05,8,6),blushC,[side*.165,1.745,.21],[1,.65,.35]);});
    append(new T.SphereGeometry(.03,8,6),skin,[0,1.765,.26]);
    append(new T.BoxGeometry(.12,.022,.02),mouthC,[0,1.695,.245]);
    append(new T.SphereGeometry(.302,10,7,0,Math.PI*2,0,Math.PI*.57),hair,[0,1.89,0],[.94,.9,.96]);
    if(style===0){append(new T.SphereGeometry(.30,10,8),hair,[0,1.60,-.10],[1.02,1.25,.5]);append(new T.BoxGeometry(.09,.52,.07),hair,[-.25,1.52,.12],[1,1,1],[0,0,.10]);append(new T.BoxGeometry(.09,.52,.07),hair,[.25,1.52,.12],[1,1,1],[0,0,-.10]);}
    else if(style===1){append(new T.BoxGeometry(.08,.36,.24),hair,[-.285,1.66,0]);append(new T.BoxGeometry(.08,.36,.24),hair,[.285,1.66,0]);append(new T.BoxGeometry(.52,.32,.12),hair,[0,1.64,-.15]);}
    else if(style===2){append(new T.CylinderGeometry(.06,.10,.55,8),hair,[0,1.98,-.30],[1,1,1],[.55,0,0]);append(new T.SphereGeometry(.085,8,6),hair,[0,1.74,-.40]);}
    else if(style===3){append(new T.SphereGeometry(.15,10,8),hair,[0,2.08,-.04]);}
    else{[[-.28,1.95,0],[.28,1.95,0],[-.20,2.03,.10],[.20,2.03,.10],[0,2.05,-.10],[-.27,1.86,-.16],[.27,1.86,-.16]].forEach(function(p){append(new T.SphereGeometry(.085,8,6),hair,p);});}
    append(new T.CylinderGeometry(.095,.11,.66,8),bottom,[-.15,.43,0]);append(new T.CylinderGeometry(.095,.11,.66,8),bottom,[.15,.43,0]);append(new T.BoxGeometry(.21,.12,.32),shoe,[-.15,.08,.08]);append(new T.BoxGeometry(.21,.12,.32),shoe,[.15,.08,.08]);
    if(options.hat){append(new T.CylinderGeometry(.32,.32,.05,10),accent,[0,2.055,0]);append(new T.CylinderGeometry(.2,.25,.2,9),accent,[0,2.16,0]);}
    var bodyGeo=new T.BufferGeometry();bodyGeo.setAttribute('position',new T.Float32BufferAttribute(positions,3));bodyGeo.setAttribute('normal',new T.Float32BufferAttribute(normals,3));bodyGeo.setAttribute('color',new T.Float32BufferAttribute(colors,3));bodyGeo.computeBoundingSphere();var body=mesh(bodyGeo,new T.MeshStandardMaterial({vertexColors:true,roughness:.76,metalness:0}));rig.add(body);
    root.userData.arms=[];[-1,1].forEach(function(side){var armPivot=new T.Group();armPivot.position.set(side*.31,1.43,0);var arm=mesh(new T.CylinderGeometry(.068,.082,.58,8),material(skin,.78));arm.position.y=-.27;armPivot.add(arm);var hand=mesh(new T.SphereGeometry(.075,8,6),material(skin,.78));hand.position.y=-.60;armPivot.add(hand);rig.add(armPivot);root.userData.arms.push(armPivot);});
    if(options.tote)attachTote(root,options);
    root.userData.legs=[new T.Object3D(),new T.Object3D()];
    if(options.employee){var badge=mesh(new T.BoxGeometry(.24,.11,.025),material(accent,.72),false,false);badge.position.set(.1,1.28,.226);rig.add(badge);}
    root.userData.rig=rig;root.userData.head=body;root.userData.baseY=options.y||0;root.scale.setScalar(options.scale||.92);root.traverse(function(o){if(o.isMesh){o.castShadow=false;o.receiveShadow=true;}});return root;
  }
  function addWalker(config){
    var variant=SHOPPER_VARIANTS[walkerVariantIdx%SHOPPER_VARIANTS.length];walkerVariantIdx++;
    /* v2 GLB first; if its template or pivots are missing, the procedural
       person keeps the room working — the walker still shows up. */
    var person=makeGlbPerson(config,variant)||createPerson(config);
    var start=config.path[0];person.position.set(start.x,config.y||0,start.z);person.rotation.y=start.lookYaw==null?0:start.lookYaw;peopleRoot.add(person);
    people.push({root:person,path:config.path,target:1,speed:config.speed||.52,pause:config.startPause||0,pauseTotal:config.startPause||0,pauseYaw:start.lookYaw,browse:start.browse||0,browseAmt:0,hasBag:!!config.tote,phase:config.phase||0,inside:config.inside!==false,employee:false,walking:false,gaitAmt:0});return person;
  }
  function makePeople(){
    addWalker({top:0xd85884,bottom:0x3e746b,skin:0xb97858,hair:0x24191c,accent:0xf2d278,hat:true,tote:0xf5e7c7,phase:.2,speed:.48,startPause:2.6,path:[{x:-6.78,z:1.0,pause:3.2,lookYaw:-Math.PI*.5,browse:1},{x:-6.78,z:2.35,pause:2.4,lookYaw:-Math.PI*.5,browse:1},{x:-5.15,z:4.72,pause:3.4,lookYaw:0,browse:1},{x:-4.15,z:4.72,pause:2.2,lookYaw:0,browse:1},{x:-3.95,z:-1.35,pause:.05},{x:-2.35,z:-.72,pause:2.8,lookYaw:0,browse:1},{x:-5.9,z:-3.3,pause:.05}]});
    addWalker({top:0x4d8fa0,bottom:0x554765,skin:0xd7a07e,hair:0x513426,accent:0xf5e7c7,tote:0xa5def1,phase:2.1,speed:.55,startPause:1.8,path:[{x:2.45,z:-.72,pause:2.8,lookYaw:0,browse:1},{x:4.6,z:-.95,pause:.05},{x:4.52,z:3.45,pause:3.6,lookYaw:Math.PI*.5,browse:.45},{x:4.35,z:4.72,pause:3.0,lookYaw:0,browse:1},{x:3.5,z:4.72,pause:2.0,lookYaw:0,browse:1},{x:4.8,z:.2,pause:.05},{x:4.35,z:-3.5,pause:.05}]});
    addWalker({top:0xc68c47,bottom:0x3f657c,skin:0x9b654a,hair:0x181a1c,accent:0xbceac8,tote:0xd85884,phase:4.3,speed:.5,startPause:.6,path:[{x:-.45,z:-3.2,pause:.05},{x:-1.55,z:-.72,pause:2.6,lookYaw:0,browse:1},{x:-4.0,z:-1.35,pause:.05},{x:-5.95,z:4.72,pause:3.2,lookYaw:0,browse:1},{x:1.55,z:-.75,pause:2.6,lookYaw:0,browse:1},{x:-.1,z:-1.7,pause:.05}]});
    var employee=createPerson({top:0x356c4d,bottom:0x2d3d45,skin:0xc68664,hair:0x33231f,accent:0xf5e7c7,employee:true,scale:.94});employee.position.set(6.48,0,3.4);employee.rotation.y=-Math.PI/2;peopleRoot.add(employee);people.push({root:employee,employee:true,phase:1.2,inside:true,walking:false});
    addWalker({top:0x9e4869,bottom:0x384f65,skin:0xc98c69,hair:0x37231d,accent:0xe7b858,hat:true,inside:false,y:.06,phase:.8,speed:.65,path:[{x:-8.2,z:-6.45},{x:8.15,z:-6.45,pause:.8,lookYaw:Math.PI/2}]});
    addWalker({top:0x4f7760,bottom:0x4e3e58,skin:0xe1af8f,hair:0x8a5b36,accent:0xa5def1,inside:false,y:.06,phase:3.2,speed:.58,startPause:1.4,path:[{x:8.1,z:-7.05},{x:-8.15,z:-7.05,pause:1.2,lookYaw:-Math.PI/2}]});
    addWalker({top:0xd68a45,bottom:0x315968,skin:0x8e5a42,hair:0x171619,accent:0xf5e7c7,inside:false,y:.06,phase:5.5,speed:.72,startPause:3.1,path:[{x:-8.3,z:-7.62},{x:8.25,z:-7.62,pause:1.6,lookYaw:Math.PI/2}]});
  }
  function updatePeople(dt,now){
    if(!people.length)return;
    var t=now*.001;
    people.forEach(function(p){
      var u=p.root.userData;
      if(p.employee){if(!motionReduced){u.rig.rotation.z=Math.sin(t*.72+p.phase)*.012;u.rig.rotation.x=Math.sin(t*.43+p.phase)*.012;u.rig.rotation.y=Math.sin(t*.31+p.phase)*.03;}return;}
      if(motionReduced)return;
      var target=p.path[p.target],dx=target.x-p.root.position.x,dz=target.z-p.root.position.z,dist=Math.hypot(dx,dz),nearPlayer=p.inside&&Math.hypot(player.x-p.root.position.x,player.z-p.root.position.z)<.9;
      p.walking=false;
      if(p.pause>0||nearPlayer){if(nearPlayer)p.pause=Math.max(p.pause,.18);else{p.pause=Math.max(p.pause-dt,0);if(p.pauseYaw!=null){var scanYaw=p.pauseYaw+(p.browse?.26*Math.sin(t*.55+p.phase)*(p.browseAmt||0):0);p.root.rotation.y+=angleDelta(p.root.rotation.y,scanYaw)*Math.min(1,dt*2.2);}}}
      else if(dist<.07){p.root.position.set(target.x,u.baseY,target.z);p.pause=target.pause||(.6+(p.phase%1));p.pauseTotal=p.pause;p.pauseYaw=target.lookYaw;p.browse=target.browse||0;p.target=(p.target+1)%p.path.length;}
      else{var step=Math.min(dist,p.speed*dt),yaw=Math.atan2(dx,dz);p.root.rotation.y+=angleDelta(p.root.rotation.y,yaw)*Math.min(1,dt*7);p.root.position.x+=dx/dist*step;p.root.position.z+=dz/dist*step;p.walking=true;}
      var browseTarget=(!p.walking&&p.pause>0&&p.browse>0)?p.browse*Math.min(1,Math.max(0,(p.pauseTotal-p.pause)/.45),Math.max(0,p.pause/.45)):0;
      p.browseAmt=lerp(p.browseAmt||0,browseTarget,Math.min(1,dt*5));
      /* gait ramps in/out so starts and stops are smooth, not snappy */
      p.gaitAmt=lerp(p.gaitAmt||0,p.walking?1:0,Math.min(1,dt*6));
      var g=p.gaitAmt*Math.sin(t*7+p.phase);
      var bob=p.gaitAmt*Math.abs(Math.sin(t*7+p.phase))*.035+(1-p.gaitAmt)*Math.sin(t*1.6+p.phase)*.008;
      u.rig.position.y=bob;
      if(u.bones){
        /* v3 rigged walk: thighs swing, knees bend on the forward swing so the
           foot lifts and clears the ground, ankles flex to keep the foot
           near-flat, elbows bend, spine counter-rotates so the torso stays
           facing forward. Posed via boneRotX (rest quaternion + local X
           hinge); negative = forward swing, shin positive = knee bends. */
        var s=Math.sin(t*7+p.phase),ga=p.gaitAmt,b=u.bones;
        var thR=-s*.55*ga,thL=s*.55*ga;
        var knR=.95*Math.pow(Math.max(0,s),1.3)*ga,knL=.95*Math.pow(Math.max(0,-s),1.3)*ga;
        boneRotX(b.ThighR,thR);boneRotX(b.ThighL,thL);
        boneRotX(b.ShinR,knR);boneRotX(b.ShinL,knL);
        boneRotX(b.FootR,-(thR+knR)*.6-.06*ga);
        boneRotX(b.FootL,-(thL+knL)*.6-.06*ga);
        var aR=s*.42*ga,aL=-s*.42*ga*(p.hasBag?.35:1);
        boneRotX(b.UpperArmR,aR);boneRotX(b.UpperArmL,aL);
        boneRotX(b.ForearmR,-(.18+.30*Math.max(0,-aR))*ga);
        boneRotX(b.ForearmL,-(.18+.30*Math.max(0,-aL))*ga);
        b.Spine.quaternion.copy(b.Spine.userData.restQuat);b.Spine.rotateY(-.06*s*ga);
        b.Head.quaternion.copy(b.Head.userData.restQuat);b.Head.rotateY(.05*s*ga);
        if(p.browseAmt>.01){
          var reach=1.58+.34*Math.sin(t*.85+p.phase*2.3);
          boneRotX(b.UpperArmR,lerp(aR,-reach,p.browseAmt));
          boneRotX(b.ForearmR,lerp(-(.18+.30*Math.max(0,-aR))*ga,-.30,p.browseAmt));
        }
      }else{
        u.arms[0].rotation.x=g*.42;u.arms[1].rotation.x=-g*.42*(p.hasBag?.35:1);u.legs[0].rotation.x=-g*.48;u.legs[1].rotation.x=g*.48;
        if(p.browseAmt>.01){var reach=1.58+.34*Math.sin(t*.85+p.phase*2.3);u.arms[0].rotation.x=lerp(u.arms[0].rotation.x,-reach,p.browseAmt);}
      }
      /* torso leans into the walk and sways side to side — it reads as a walk */
      u.rig.rotation.x=.045*p.gaitAmt+.07*p.browseAmt;
      u.rig.rotation.z=Math.sin(t*7+p.phase)*.022*p.gaitAmt;
      if(!p.walking)u.rig.rotation.y=Math.sin(t*.7+p.phase)*.018;else u.rig.rotation.y=0;
      if(u.tote&&u.swing){
        var sw=u.swing,pos=p.root.position;
        if(p._px==null){p._px=pos.x;p._pz=pos.z;p._svx=0;p._svz=0;p._sax=0;p._saz=0;p._pvx=0;p._pvz=0;}
        var idt=Math.max(dt,.008),ivx=(pos.x-p._px)/idt,ivz=(pos.z-p._pz)/idt;p._px=pos.x;p._pz=pos.z;
        var vsm=1-Math.exp(-idt*9);p._svx+=(ivx-p._svx)*vsm;p._svz+=(ivz-p._svz)*vsm;
        var rax=(p._svx-p._pvx)/idt,raz=(p._svz-p._pvz)/idt;p._pvx=p._svx;p._pvz=p._svz;
        rax=Math.max(-7,Math.min(7,rax));raz=Math.max(-7,Math.min(7,raz));
        var asm=1-Math.exp(-idt*11);p._sax+=(rax-p._sax)*asm;p._saz+=(raz-p._saz)*asm;
        var sy=Math.sin(p.root.rotation.y),cy=Math.cos(p.root.rotation.y);
        var aF=p._sax*sy+p._saz*cy,aR=p._sax*cy-p._saz*sy;
        if(!p.walking){aF+=Math.sin(t*1.35+p.phase*2.1)*.14;aR+=Math.sin(t*.92+p.phase*1.3)*.11;}
        sw.vx+=(-(26*sw.x)-2.1*sw.vx+aF*2.1)*idt;sw.vz+=(-(26*sw.z)-2.1*sw.vz-aR*2.1)*idt;
        sw.x+=sw.vx*idt;sw.z+=sw.vz*idt;
        sw.x=Math.max(-.55,Math.min(.55,sw.x));sw.z=Math.max(-.5,Math.min(.5,sw.z));
        sw.bvx+=(-(17*(sw.bx-sw.x*.92))-1.5*sw.bvx+aF*1.15)*idt;sw.bvz+=(-(17*(sw.bz-sw.z*.92))-1.5*sw.bvz-aR*1.15)*idt;
        sw.bx+=sw.bvx*idt;sw.bz+=sw.bvz*idt;
        sw.bx=Math.max(-.7,Math.min(.7,sw.bx));sw.bz=Math.max(-.65,Math.min(.65,sw.bz));
        u.tote.rotation.x=sw.x;u.tote.rotation.z=sw.z;
        u.toteBody.rotation.x=sw.bx-sw.x;u.toteBody.rotation.z=sw.bz-sw.z;
        p.bagSwing={x:sw.x,z:sw.z,bx:sw.bx,bz:sw.bz};
      }
    });
  }

  function mergeStaticModel(root){
    root.updateMatrixWorld(true);var groups={};root.traverse(function(o){if(o.userData&&o.userData.hideFront)return;if(!o.isMesh||!o.geometry||!o.geometry.attributes.position)return;var mats=Array.isArray(o.material)?o.material:[o.material];if(mats.length!==1)return;var mat=mats[0],g=o.geometry.index?o.geometry.toNonIndexed():o.geometry.clone();g.applyMatrix4(o.matrixWorld);if(!g.attributes.normal)g.computeVertexNormals();var key=mat.uuid,b=groups[key]||(groups[key]={material:mat,positions:[],normals:[],uvs:[],needsUv:false});var pa=g.attributes.position.array,na=g.attributes.normal.array,ua=g.attributes.uv&&g.attributes.uv.array;for(var i=0;i<pa.length;i++)b.positions.push(pa[i]);for(i=0;i<na.length;i++)b.normals.push(na[i]);if(ua){b.needsUv=true;for(i=0;i<ua.length;i++)b.uvs.push(ua[i]);}else{for(i=0;i<pa.length/3*2;i++)b.uvs.push(0);}g.dispose();});
    var merged=new T.Group();Object.keys(groups).forEach(function(key){var b=groups[key],g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(b.positions,3));g.setAttribute('normal',new T.Float32BufferAttribute(b.normals,3));if(b.needsUv)g.setAttribute('uv',new T.Float32BufferAttribute(b.uvs,2));g.computeBoundingSphere();var m=new T.Mesh(g,b.material);m.castShadow=true;m.receiveShadow=true;m.frustumCulled=true;merged.add(m);});return merged;
  }
  function prepareModel(root){root.traverse(function(o){if(o.isMesh){if(o.name==='storefront_wood'||o.name==='storefront_glass'){o.userData.hideFront=true;}o.castShadow=true;o.receiveShadow=true;if(o.material){var mats=Array.isArray(o.material)?o.material:[o.material];mats.forEach(function(m){var n=(m.name||'').toLowerCase();if(m.map){m.map.encoding=T.sRGBEncoding;m.map.anisotropy=Math.min(4,renderer.capabilities.getMaxAnisotropy());}if(typeof m.roughness==='number')m.roughness=Math.max(.26,Math.min(.88,m.roughness));if(typeof m.metalness==='number')m.metalness=Math.max(0,Math.min(.38,m.metalness));if(m.color&&m.color.getHSL){var hsl={h:0,s:0,l:0};m.color.getHSL(hsl);m.color.setHSL(hsl.h,Math.min(1,hsl.s*1.14+.035),Math.max(.075,Math.min(.84,hsl.l*.96)));}
      if(/wood|floor|counter_front|cc_top|bench_seat/.test(n)){m.color.lerp(new T.Color(0xd9b48a),.22);m.roughness=.62;m.metalness=.02;}
      if(/darkwood/.test(n)){m.map=null;m.color.setHex(0xe8d5b5);m.roughness=.6;m.metalness=0;}
      if(/door/.test(n)){m.color.setHex(0xf6cadb);m.roughness=.6;m.metalness=0;}
      if(/cushion|rug/.test(n)){m.roughness=.96;m.metalness=0;m.color.lerp(new T.Color(n.indexOf('rug')>-1?0x713047:0xb87483),.16);}
      if(/glass/.test(n)){m.transparent=true;m.opacity=.3;m.roughness=.12;m.metalness=.06;m.depthWrite=false;m.side=T.DoubleSide;}
      if(/bulb|lightpanel/.test(n)){m.emissive=new T.Color(0xff741d);m.emissiveIntensity=n.indexOf('bulb')>-1?7.2:2.8;m.color.lerp(new T.Color(0xffd296),.72);}
      if(/logo_sign/.test(n)){m.emissive=new T.Color(0xff4e91);m.emissiveIntensity=.55;}
      if(/pos_screen/.test(n)){m.emissive=new T.Color(0xf9b35d);m.emissiveIntensity=.35;}
      m.needsUpdate=true;});}}});return mergeStaticModel(root);}
  function addModel(template,pos,rotation,scale){var o=template.clone(true),s=scale||1;o.position.set(pos[0],pos[1],pos[2]);o.rotation.y=rotation||0;o.scale.set(-s,s,s);modelRoot.add(o);return o;}
  function makeShopDressing(m){
    var INK='#2b2118',CREAM='#fff7ea',CORAL='#e8455a',DAISYC='#ffc93c';
    function ctex(w,h,draw){var c=document.createElement('canvas');c.width=w;c.height=h;var g=c.getContext('2d');draw(g,w,h);var t=new T.CanvasTexture(c);t.encoding=T.sRGBEncoding;t.anisotropy=4;return t;}
    function daisyDraw(g,cx,cy,r,petal,center){g.fillStyle=petal;for(var i=0;i<8;i++){var a=i*Math.PI/4;g.beginPath();g.ellipse(cx+Math.cos(a)*r*.95,cy+Math.sin(a)*r*.95,r*.52,r*.34,a,0,Math.PI*2);g.fill();}g.fillStyle=center;g.beginPath();g.arc(cx,cy,r*.5,0,Math.PI*2);g.fill();}
    var SKUS=[
      {label:'THAI STICK',type:'HYBRID',color:0x3e7c4f},
      {label:'MAUI WOWIE',type:'SATIVA',color:0xe8455a},
      {label:'NORTHERN LIGHTS',type:'INDICA',color:0x4d8fa0},
      {label:'ACAPULCO GOLD',type:'SATIVA',color:0xd9a92c,soon:true},
      {label:'TRAINWRECK',type:'HYBRID',color:0x9f245d,soon:true},
      {label:'AFGHANI',type:'INDICA',color:0x2b4a3e,soon:true}
    ];
    function labelTexture(sku){
      return ctex(256,288,function(g,w,h){
        g.fillStyle=CREAM;g.fillRect(0,0,w,h);
        g.strokeStyle=INK;g.lineWidth=5;g.strokeRect(10,10,w-20,h-20);
        daisyDraw(g,w/2,56,29,DAISYC,CORAL);
        g.fillStyle=INK;g.textAlign='center';
        g.font='700 15px Georgia,serif';g.fillText('F L W R P W R',w/2,126);
        g.font='700 29px Georgia,serif';
        if(sku.label.length>11){var words=sku.label.split(' ');g.fillText(words[0],w/2,166);g.fillText(words.slice(1).join(' '),w/2,200);}
        else g.fillText(sku.label,w/2,182);
        g.font='600 16px Georgia,serif';g.fillText(sku.type,w/2,230);
        g.fillStyle=sku.soon?DAISYC:CORAL;g.fillRect(10,h-52,w-20,42);
        g.fillStyle=sku.soon?INK:CREAM;g.font='700 19px Georgia,serif';g.fillText(sku.soon?'COMING SOON':'4G SMALLS',w/2,h-24);
      });
    }
    var pouchGeo=new T.BoxGeometry(.17,.23,.055),crimpGeo=new T.BoxGeometry(.17,.04,.06),labelGeo=new T.PlaneGeometry(.135,.165);
    var crimpMat=material(0xfff2cc,.7);
    var labelMats=SKUS.map(function(s){return new T.MeshStandardMaterial({map:labelTexture(s),roughness:.85,metalness:0});});
    var bodyMats=SKUS.map(function(s){return material(s.color,.62);});
    function pouch(i,x,y,z,ry,tilt){
      var g=new T.Group();
      g.add(mesh(pouchGeo,bodyMats[i],false,true));
      var cr=mesh(crimpGeo,crimpMat,false,false);cr.position.y=.132;g.add(cr);
      var lb=mesh(labelGeo,labelMats[i],false,false);lb.position.set(0,-.012,.029);g.add(lb);
      g.position.set(x,y,z);g.rotation.y=ry;g.rotation.z=tilt||0;
      modelRoot.add(g);return g;
    }
    var oakMat=material(0x8a5a34,.6),darkMat=material(0x4a3220,.7);
    function shelfBoard(y,zc,len){
      var bd=mesh(new T.BoxGeometry(.3,.05,len),oakMat);bd.position.set(7.7,y,zc);modelRoot.add(bd);
      [-1,1].forEach(function(s){var br=mesh(new T.BoxGeometry(.24,.16,.05),darkMat,false,false);br.position.set(7.72,y-.1,zc+s*(len/2-.25));modelRoot.add(br);});
    }
    shelfBoard(1.98,2.95,3.3);shelfBoard(1.42,2.95,3.3);
    for(var i=0;i<9;i++){
      pouch(i%3,7.7,1.98+.025+.115,1.62+i*.335,-Math.PI/2,(i%3-1)*.02);
      pouch(3+(i%3),7.7,1.42+.025+.115,1.62+i*.335,-Math.PI/2,(1-(i%3))*.02);
    }
    function edgeStrip(y,text){
      var t=ctex(1024,44,function(g,w,h){g.fillStyle=CREAM;g.fillRect(0,0,w,h);g.fillStyle=INK;g.font='700 25px Georgia,serif';g.textAlign='center';g.fillText(text,w/2,31);});
      var p=mesh(new T.PlaneGeometry(3.3,.13),new T.MeshStandardMaterial({map:t,roughness:.85,metalness:0}),false,false);
      p.position.set(7.545,y,2.95);p.rotation.y=-Math.PI/2;modelRoot.add(p);
    }
    edgeStrip(1.87,'THAI STICK · MAUI WOWIE · NORTHERN LIGHTS');
    edgeStrip(1.31,'COMING SOON · ACAPULCO GOLD · TRAINWRECK · AFGHANI');
    for(var j=0;j<5;j++){
      pouch(j%3,-5.9+j*.68,2.4+.115,5.42,Math.PI,(j%2?.015:-.015));
      pouch((j+1)%3,3.15+j*.68,2.4+.115,5.42,Math.PI,(j%2?-.015:.015));
    }
    var stand=new T.Group();
    var sbase=mesh(new T.BoxGeometry(.5,.07,.62),darkMat);sbase.position.y=.035;stand.add(sbase);
    var sstep=mesh(new T.BoxGeometry(.24,.16,.62),oakMat);sstep.position.set(.12,.08,0);stand.add(sstep);
    stand.position.set(5.5,1.2,4.32);modelRoot.add(stand);
    [-0.19,0,0.19].forEach(function(dz,k){
      pouch(k%3,5.38,1.2+.07+.115,4.32+dz,-Math.PI/2,0);
      pouch((k+2)%3,5.62,1.2+.16+.115,4.32+dz,-Math.PI/2,0);
    });
    var pickTex=ctex(512,128,function(g,w,h){g.fillStyle=CREAM;g.fillRect(0,0,w,h);g.strokeStyle=INK;g.lineWidth=5;g.strokeRect(8,8,w-16,h-16);g.fillStyle=INK;g.textAlign='center';g.font='900 44px Georgia,serif';g.fillText('COUNTER PICKS',w/2,80);});
    var pickSign=mesh(new T.PlaneGeometry(.4,.1),new T.MeshStandardMaterial({map:pickTex,roughness:.85,metalness:0,side:T.DoubleSide}),false,false);
    pickSign.position.set(5.22,1.33,4.32);pickSign.rotation.y=-Math.PI/2;pickSign.rotation.x=-.15;modelRoot.add(pickSign);
    function miniPlant(x,y,z){
      var g=new T.Group();
      var pot=mesh(new T.CylinderGeometry(.075,.095,.13,12),material(0xb8574a,.8));pot.position.y=.065;g.add(pot);
      var crown=mesh(new T.DodecahedronGeometry(.12,0),material(0x3e7c4f,.9),false,false);crown.scale.set(.95,1.15,.95);crown.position.y=.24;g.add(crown);
      g.position.set(x,y,z);modelRoot.add(g);
    }
    miniPlant(5.85,1.2,4.82);
    addModel(m.plant_large,[-7.15,0,-3.55],0);addModel(m.plant_large,[7.15,0,5.1],0);
    collisions.push({name:'plant left front',x:-7.15,z:-3.55,w:.8,d:.8,r:0});
    collisions.push({name:'plant right back',x:7.15,z:5.1,w:.8,d:.8,r:0});
    function newsTexture(head,sub,foot){
      return ctex(512,768,function(g,w,h){
        g.fillStyle=CREAM;g.fillRect(0,0,w,h);
        g.strokeStyle=INK;g.lineWidth=6;g.strokeRect(14,14,w-28,h-28);
        g.fillStyle=INK;g.textAlign='center';
        g.font='900 54px Georgia,serif';g.fillText('FLWRPWR',w/2,92);
        g.font='900 38px Georgia,serif';g.fillText('D A I L Y',w/2,138);
        g.fillRect(40,156,w-80,4);g.fillRect(40,168,w-80,2);
        g.font='600 16px Georgia,serif';g.fillText('LOS ANGELES · EST. 2026 · GOOD VIBES ONLY',w/2,198);
        g.fillRect(40,214,w-80,2);
        g.font='900 46px Georgia,serif';
        var lines=head.split('\n');lines.forEach(function(L,i){g.fillText(L,w/2,290+i*55);});
        var y0=290+lines.length*55+14;g.fillRect(120,y0,w-240,3);
        g.font='400 23px Georgia,serif';
        sub.split('\n').forEach(function(L,i){g.fillText(L,w/2,y0+52+i*34);});
        daisyDraw(g,w/2,h-118,34,DAISYC,CORAL);
        g.font='700 19px Georgia,serif';g.fillText(foot,w/2,h-52);
      });
    }
    function bannerTexture(head){
      return ctex(768,384,function(g,w,h){
        g.fillStyle=CREAM;g.fillRect(0,0,w,h);
        g.strokeStyle=INK;g.lineWidth=5;g.strokeRect(12,12,w-24,h-24);
        g.fillStyle=INK;g.textAlign='center';g.font='900 30px Georgia,serif';g.fillText('FLWRPWR DAILY',w/2,64);
        g.fillRect(60,84,w-120,3);
        g.font='900 51px Georgia,serif';g.fillText(head,w/2,196);
        daisyDraw(g,w/2,292,30,DAISYC,CORAL);
      });
    }
    createFramedPoster(newsTexture('GOOD VIBES,\nGREAT FLOWER','The shop doors are open.\nCome say hi, browse the shelves,\nleave with a little sunshine.','FLWRPWR · 4G SMALLS · WOMEN-OWNED'),1.0,1.45,[7.6,2.3,-4.65],-Math.PI/2);
    createFramedPoster(newsTexture('GIVES BACK','Every pouch plants a tree and\nlifts up survivors. Flower with\na purpose, right here in LA.','PLANTED WITH LOVE IN LOS ANGELES'),.95,1.35,[-7.6,2.3,4.85],Math.PI/2);
    createFramedPoster(bannerTexture('FRESH DROPS WEEKLY'),1.6,.85,[-4.5,3.18,5.8],Math.PI);
    createFramedPoster(bannerTexture('WE PLANT TREES'),1.6,.85,[4.5,3.18,5.8],Math.PI);
    function sunArt(x,y,z,ry){
      var g=new T.Group(),goldM=material(0xffc93c,.5),coralM=material(0xe8455a,.55);
      g.add(mesh(new T.CircleGeometry(.3,28),goldM,false,false));
      g.add(mesh(new T.TorusGeometry(.37,.028,8,32),coralM,false,false));
      for(var i=0;i<8;i++){var a=i*Math.PI/4,ray=mesh(new T.BoxGeometry(.06,.22,.02),goldM,false,false);ray.position.set(Math.cos(a)*.52,Math.sin(a)*.52,0);ray.rotation.z=a-Math.PI/2;g.add(ray);}
      g.position.set(x,y,z);g.rotation.y=ry;modelRoot.add(g);
    }
    sunArt(0,3.32,5.84,Math.PI);
    function daisyArt(x,y,z,ry,s){
      var g=new T.Group(),creamM=material(0xfff2cc,.6),goldM=material(0xffc93c,.55),leafM=material(0x3e7c4f,.6);
      for(var i=0;i<8;i++){var a=i*Math.PI/4,p=mesh(new T.CircleGeometry(.11,14),creamM,false,false);p.position.set(Math.cos(a)*.17,Math.sin(a)*.17,0);p.rotation.z=a;g.add(p);}
      var c=mesh(new T.CircleGeometry(.085,16),goldM,false,false);c.position.z=.005;g.add(c);
      var stem=mesh(new T.BoxGeometry(.035,.5,.02),leafM,false,false);stem.position.y=-.42;g.add(stem);
      var leaf=mesh(new T.CircleGeometry(.07,12),leafM,false,false);leaf.position.set(.09,-.36,.002);leaf.scale.set(1.5,.7,1);leaf.rotation.z=.5;g.add(leaf);
      g.position.set(x,y,z);g.rotation.y=ry;g.scale.setScalar(s||1);modelRoot.add(g);
    }
    daisyArt(-7.84,2.8,-4.35,Math.PI/2,1.15);
    daisyArt(7.84,3.15,5.25,-Math.PI/2,.9);
    var sign=new T.Group();sign.position.set(0,4.0,.9);sign.userData.phase=2.4;
    var cordMat=material(0x4a3220,.7);
    [-0.62,0.62].forEach(function(cx){var cord=mesh(new T.CylinderGeometry(.012,.012,.78,6),cordMat,false,false);cord.position.set(cx,-.39,0);sign.add(cord);});
    var signTex=ctex(1024,288,function(g,w,h){
      g.fillStyle='#2b2118';g.fillRect(0,0,w,h);
      g.strokeStyle='#ffc93c';g.lineWidth=6;g.strokeRect(14,14,w-28,h-28);
      g.fillStyle='#fff7ea';g.textAlign='center';g.font='900 92px Georgia,serif';g.fillText('FLWRPWR',w/2,128);
      g.fillStyle='#ffc93c';g.font='700 43px Georgia,serif';g.fillText('4G SMALLS · GOOD VIBES, GREAT FLOWER',w/2,216);
      daisyDraw(g,86,144,44,DAISYC,CORAL);daisyDraw(g,w-86,144,44,DAISYC,CORAL);
    });
    var signBoard=mesh(new T.BoxGeometry(1.9,.55,.05),material(0x2b2118,.6));signBoard.position.y=-1.06;sign.add(signBoard);
    [-1,1].forEach(function(sd){var face=mesh(new T.PlaneGeometry(1.86,.51),new T.MeshStandardMaterial({map:signTex,roughness:.7,metalness:0}),false,false);face.position.set(0,-1.06,sd*.028);if(sd<0)face.rotation.y=Math.PI;sign.add(face);});
    modelRoot.add(sign);swayers.push(sign);
    var rug=new T.Group();
    var r1=mesh(new T.CircleGeometry(1.5,36),material(0xf5e7c7,.95),false,true);r1.rotation.x=-Math.PI/2;r1.position.y=.012;rug.add(r1);
    var r2=mesh(new T.CircleGeometry(1.08,36),material(0xe8455a,.95),false,false);r2.rotation.x=-Math.PI/2;r2.position.y=.014;rug.add(r2);
    var r3=mesh(new T.CircleGeometry(.62,28),material(0xffc93c,.95),false,false);r3.rotation.x=-Math.PI/2;r3.position.y=.016;rug.add(r3);
    rug.position.set(0,0,-.7);modelRoot.add(rug);
    var exitTex=ctex(512,128,function(g,w,h){g.fillStyle='#f6cadb';g.fillRect(0,0,w,h);g.strokeStyle='#2b2118';g.lineWidth=5;g.strokeRect(8,8,w-16,h-16);g.fillStyle='#2b2118';g.textAlign='center';g.font='900 64px Georgia,serif';g.fillText('EXIT',w/2,84);});
    var exitSign=mesh(new T.PlaneGeometry(.9,.22),new T.MeshStandardMaterial({map:exitTex,roughness:.8,metalness:0,side:T.DoubleSide}),false,false);
    exitSign.position.set(0,2.62,-4.9);modelRoot.add(exitSign);
  }
  function makeSunbeams(){
    var beamPositions=[],beamIndices=[];
    [[-4.8,-5.55,-1.6,-.7],[2.3,-5.55,5.2,.05]].forEach(function(b,i){var n=i*4;beamPositions.push(b[0]-.75,3.7,b[1],b[0]+.75,3.7,b[1],b[2]+.92,.02,b[3]+4.25,b[2]-.92,.02,b[3]+4.25);beamIndices.push(n,n+1,n+2,n,n+2,n+3);});
    var beamGeo=new T.BufferGeometry();beamGeo.setAttribute('position',new T.Float32BufferAttribute(beamPositions,3));beamGeo.setIndex(beamIndices);fxRoot.add(new T.Mesh(beamGeo,new T.MeshBasicMaterial({color:0x5b9ba3,transparent:true,opacity:.045,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending})));
    var patch=mesh(new T.PlaneGeometry(6.8,2.8),new T.MeshBasicMaterial({color:0x518f98,transparent:true,opacity:.035,side:T.DoubleSide,depthWrite:false,blending:T.AdditiveBlending}),false,false);patch.rotation.x=-Math.PI/2;patch.rotation.z=-.16;patch.position.set(0,.024,-2.1);fxRoot.add(patch);
    var dustGeo=new T.BufferGeometry(),arr=[];for(var d=0;d<42;d++)arr.push((Math.random()-.5)*14,Math.random()*3.8,(Math.random()-.5)*10);dustGeo.setAttribute('position',new T.Float32BufferAttribute(arr,3));var dust=new T.Points(dustGeo,new T.PointsMaterial({color:0xffc47f,size:.026,transparent:true,opacity:.2,depthWrite:false}));dust.name='dust';fxRoot.add(dust);
  }
  function makeStoreAccents(){
    var greenGlow=new T.MeshBasicMaterial({color:0x75d8a0,transparent:true,opacity:.9,toneMapped:false});
    var pinkGlow=new T.MeshBasicMaterial({color:0xff5b91,transparent:true,opacity:.88,toneMapped:false});
    var amberGlow=new T.MeshBasicMaterial({color:0xffae5c,transparent:true,opacity:.78,toneMapped:false});
    [[-2.2,.83,-.18,greenGlow],[2.2,.83,-.18,pinkGlow]].forEach(function(a,i){var bar=mesh(new T.BoxGeometry(2.3,.045,.045),a[3],false,false);bar.position.set(a[0],a[1],a[2]);fxRoot.add(bar);var warm=new T.PointLight(i?0xff6f52:0xffa348,1.05,4.4,2);warm.position.set(a[0],1.18,a[2]-.05);warm.userData.base=1.05;warm.userData.phase=i+5;warm.userData.vibe=1;scene.add(warm);moodLights.push(warm);});
    [[-4.5,2.65,5.13,greenGlow],[4.5,2.65,5.13,pinkGlow],[-7.15,2.5,1.55,amberGlow]].forEach(function(a,i){var bar=mesh(new T.BoxGeometry(2.35,.04,.04),a[3],false,false);bar.position.set(a[0],a[1],a[2]);if(a[0]<-7)bar.rotation.y=Math.PI/2;fxRoot.add(bar);var warm=new T.PointLight(i===1?0xff7158:0xff9e48,.9,3.8,2);warm.position.set(a[0],2.3,a[2]-(i<2?.38:0));warm.userData.base=.9;warm.userData.phase=i+7;warm.userData.vibe=1;scene.add(warm);moodLights.push(warm);});
  }

  function makeStreetScene(){
    var street=new T.Group();street.name='street-outside';
    function box(w,h,d,color,x,y,z,rough,metal){var o=mesh(new T.BoxGeometry(w,h,d),material(color,rough,metal),false,true);o.position.set(x,y,z);street.add(o);return o;}
    var sidewalk=box(18,.16,2.15,0xe8dcc8,0,-.04,-6.75,.42,.18);sidewalk.receiveShadow=true;
    box(18,.08,.17,0xc8b89a,0,.055,-5.72,.5,.12);
    var road=box(22,.12,4.1,0x8a8f96,0,-.13,-9.85,.2,.48);road.receiveShadow=true;
    [-3.7,3.7].forEach(function(x){box(2.3,.022,.075,0x6e5d31,x,-.055,-9.83,.4,.12);});
    var facadeColors=[0xf6cadb,0xcfe6f2,0xfff2cc];
    [[-5.8,5.3,5.2,facadeColors[0]],[-.35,4.7,4.4,facadeColors[1]],[5.1,5.65,5,facadeColors[2]]].forEach(function(b,bi){
      box(5.1,b[1],1.15,b[3],b[0],b[1]/2-.05,-13.15,.86,0);
      var cols=bi===1?3:2,rows=2;
      for(var r=0;r<rows;r++){for(var c=0;c<cols;c++){var lit=(r+c+bi)%3!==0,wx=b[0]+(c-(cols-1)/2)*1.34,wy=1.15+r*1.65;var win=box(.74,.86,.035,lit?0xffe9a8:0x9db8c8,wx,wy,-12.55,.26,0);win.material.emissive=new T.Color(lit?0xffd76a:0x9db8c8);win.material.emissiveIntensity=lit?.35:.08;}}
    });
    function lamp(x){box(.09,2.85,.09,0x30312d,x,1.36,-7.35,.45,.38);var cap=mesh(new T.ConeGeometry(.31,.25,10),material(0x38352e,.5,.28),false,false);cap.position.set(x,2.86,-7.35);cap.rotation.z=Math.PI;street.add(cap);var bulb=mesh(new T.SphereGeometry(.13,14,10),new T.MeshStandardMaterial({color:0xffd7a0,emissive:0xff8b3e,emissiveIntensity:1.2,roughness:.2,toneMapped:false}),false,false);bulb.position.set(x,2.69,-7.35);street.add(bulb);var light=new T.PointLight(0xff8d3b,.35,4.8,2);light.position.copy(bulb.position);scene.add(light);}
    lamp(-5.2);lamp(5.25);
    [-5.2,5.25].forEach(function(x){var reflection=mesh(new T.PlaneGeometry(.62,3.1),new T.MeshBasicMaterial({color:0xff873b,transparent:true,opacity:.16,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}),false,false);reflection.rotation.x=-Math.PI/2;reflection.position.set(x,-.058,-9.05);street.add(reflection);var coolEdge=mesh(new T.PlaneGeometry(.18,2.3),new T.MeshBasicMaterial({color:0x53a7ae,transparent:true,opacity:.075,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}),false,false);coolEdge.rotation.x=-Math.PI/2;coolEdge.rotation.z=.09;coolEdge.position.set(x+.38,-.057,-9.25);street.add(coolEdge);});
    [-2.7,0,2.8].forEach(function(x,i){var streak=mesh(new T.PlaneGeometry(i===1?.16:.11,2.15+i*.3),new T.MeshBasicMaterial({color:i===1?0xf15b7e:0x4b9ca4,transparent:true,opacity:i===1?.06:.045,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}),false,false);streak.rotation.x=-Math.PI/2;streak.rotation.z=(i-1)*.045;streak.position.set(x,-.056,-10.2);street.add(streak);});
    function planter(x){box(.74,.52,.74,0x7b5641,x,.22,-6.38,.88,0);var crown=mesh(new T.DodecahedronGeometry(.52,0),material(0x477253,.9,0),false,false);crown.scale.set(.9,1.18,.9);crown.position.set(x,.88,-6.38);street.add(crown);}
    planter(-6.65);planter(6.55);
    var car=new T.Group();var body=box(2.85,.54,1.05,0x273946,2.2,.25,-9.05,.38,.28);body.position.y=.22;var cabin=mesh(new T.BoxGeometry(1.55,.48,.86),material(0x334a54,.28,.32),false,false);cabin.position.set(2.18,.68,-9.05);cabin.geometry.translate(0,0,0);street.add(cabin);[-1,1].forEach(function(side){[-.83,.83].forEach(function(dx){var wheel=mesh(new T.CylinderGeometry(.24,.24,.13,16),material(0x17181a,.78,.06),false,false);wheel.rotation.x=Math.PI/2;wheel.position.set(2.2+dx,.05,-9.05+side*.49);street.add(wheel);});});
    var sky=mesh(new T.PlaneGeometry(25,10),new T.MeshBasicMaterial({color:0x9fd4f0,side:T.DoubleSide}),false,false);sky.position.set(0,4.5,-14);street.add(sky);sky.renderOrder=-1;
    scene.add(street);
  }

  /* ---------- sliding glass storefront door (replaces the solid dark-wood
     front panel) ----------
     The room shell's front is one solid dark-wood panel (storefront_wood,
     hd_darkwood) with no opening — it is hidden in prepareModel, and this
     procedural front takes its place: birch side walls + header, and two
     glass panels that slide apart as the player approaches. The door gap
     (x -2 to +2) matches the widened front-wall collision gap, so W walks
     straight through with no click and no E press. */
  var slidingDoor={panels:[],state:0,target:0};
  function makeFrontWall(){
    var birch=material(0xe8d5b5,.6);
    function wallPanel(cx,w,h,cy){
      var p=mesh(new T.BoxGeometry(w,h,.3),birch);
      p.position.set(cx,cy,-5.1);modelRoot.add(p);return p;
    }
    wallPanel(-5.075,6.15,4.08,2.04);
    wallPanel(5.075,6.15,4.08,2.04);
    wallPanel(0,4.0,1.68,3.24);
    var glassMat=new T.MeshStandardMaterial({color:0xd6ecf7,transparent:true,opacity:.28,roughness:.08,metalness:0,depthWrite:false,side:T.DoubleSide});
    var frameMat=material(0xe8d5b5,.6);
    function doorPanel(baseX){
      var g=new T.Group();
      var pane=mesh(new T.PlaneGeometry(1.9,2.3),glassMat,false,false);
      pane.position.y=1.2;g.add(pane);
      var top=mesh(new T.BoxGeometry(1.98,.09,.06),frameMat);top.position.set(0,2.38,0);g.add(top);
      var bottom=mesh(new T.BoxGeometry(1.98,.09,.06),frameMat);bottom.position.set(0,.02,0);g.add(bottom);
      var left=mesh(new T.BoxGeometry(.09,2.3,.06),frameMat);left.position.set(-.95,1.2,0);g.add(left);
      var right=mesh(new T.BoxGeometry(.09,2.3,.06),frameMat);right.position.set(.95,1.2,0);g.add(right);
      g.position.set(baseX,0,-4.9);
      modelRoot.add(g);
      return {group:g,baseX:baseX,openX:baseX<0?-3.0:3.0};
    }
    slidingDoor.panels=[doorPanel(-1.0),doorPanel(1.0)];
  }
  function updateSlidingDoor(dt){
    if(!slidingDoor.panels.length)return;
    var dx=player.x-0,dz=player.z-(-5.1),dist=Math.hypot(dx,dz);
    slidingDoor.target=dist<3.2?1:0;
    var prev=slidingDoor.state;
    slidingDoor.state+=(slidingDoor.target-slidingDoor.state)*Math.min(1,dt*5);
    if(Math.abs(slidingDoor.state-slidingDoor.target)<.002)slidingDoor.state=slidingDoor.target;
    if(Math.abs(slidingDoor.state-prev)>.0005){
      slidingDoor.panels.forEach(function(p){
        p.group.position.x=p.baseX+(p.openX-p.baseX)*slidingDoor.state;
      });
      dirtyFrames=Math.max(dirtyFrames,2);
    }
  }

  function makeCozyLighting(){
    var wireMat=new T.LineBasicMaterial({color:0x1a0b07,transparent:true,opacity:.94});
    var bulbMat=new T.MeshStandardMaterial({color:0xffe3ad,emissive:0xff6817,emissiveIntensity:7.4,roughness:.12,metalness:0,toneMapped:false});
    var haloMat=new T.MeshBasicMaterial({color:0xff8c31,transparent:true,opacity:.23,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false});
    [-3.7,-.25,3.2].forEach(function(z,row){
      var points=[];
      for(var i=0;i<=12;i++){var x=-6.8+i*(13.6/12),y=3.7-.22*Math.sin(Math.PI*i/12);points.push(new T.Vector3(x,y,z));}
      fxRoot.add(new T.Line(new T.BufferGeometry().setFromPoints(points),wireMat));
      for(var b=0;b<=12;b+=2){var bp=points[b],bulb=mesh(new T.SphereGeometry(.078,12,8),bulbMat,false,false),halo=mesh(new T.SphereGeometry(.3,12,8),haloMat,false,false);bulb.position.copy(bp);halo.position.copy(bp);fxRoot.add(bulb,halo);}
      var stringLight=new T.PointLight(0xff7b26,row===1?2.3:1.72,row===1?7.6:6.7,2);stringLight.position.set(0,3.25,z);stringLight.userData.base=stringLight.intensity;stringLight.userData.phase=row*1.7;stringLight.userData.vibe=1;scene.add(stringLight);moodLights.push(stringLight);
    });
    function warmPool(x,z,intensity,distance,color){var spot=new T.SpotLight(color||0xff8b32,intensity,distance,.66,.78,2);spot.position.set(x,3.5,z-.25);spot.target.position.set(x,0,z);spot.userData.base=intensity;spot.userData.phase=x+z;spot.userData.vibe=1;scene.add(spot,spot.target);moodLights.push(spot);}
    warmPool(-4.6,-3.3,1.55,6.2);warmPool(-2.2,.2,1.8,5.7);warmPool(2.2,.2,1.75,5.7,0xff7640);warmPool(4.7,3.0,1.45,5.8);warmPool(-4.45,4.6,1.25,4.8);warmPool(4.45,4.6,1.25,4.8,0xff7540);
    [[-2.2,.76,.1],[2.2,.76,.1]].forEach(function(p,i){
      var glow=mesh(new T.BoxGeometry(2.34,.065,.56),new T.MeshStandardMaterial({color:i?0xff9eae:0xffc47a,emissive:i?0xff3d75:0xff7f24,emissiveIntensity:3.4,transparent:true,opacity:.84,roughness:.18,toneMapped:false}),false,false);glow.position.set(p[0],p[1],p[2]);fxRoot.add(glow);
    });
    var shade=new T.MeshStandardMaterial({color:0x873f55,roughness:.42,metalness:.05,transparent:true,opacity:.82,emissive:0x7e263f,emissiveIntensity:.4});
    var lava=new T.Group();var base=mesh(new T.CylinderGeometry(.18,.23,.14,20),material(0x7a5534,.28,.34));base.position.y=.07;lava.add(base);var glass=mesh(new T.CylinderGeometry(.13,.19,.72,20),shade,false,false);glass.position.y=.5;lava.add(glass);var cap=mesh(new T.ConeGeometry(.14,.2,20),material(0xb9864f,.3,.28));cap.position.y=.95;lava.add(cap);
    [0,.23,.46].forEach(function(y,i){var blob=mesh(new T.SphereGeometry(.085+i*.014,14,10),new T.MeshBasicMaterial({color:i===1?0xffcb69:0xff7d72,transparent:true,opacity:.72}),false,false);blob.position.set((i-1)*.035,.3+y,0);blob.userData.baseY=blob.position.y;blob.userData.phase=i*2.1;lava.add(blob);lavaBlobs.push(blob);});
    lava.position.set(5.15,1.02,2.45);fxRoot.add(lava);var lavaLight=new T.PointLight(0xff713f,1.15,4.8,2);lavaLight.position.set(5.15,1.7,2.45);lavaLight.userData.base=1.15;lavaLight.userData.phase=4.2;lavaLight.userData.vibe=1;scene.add(lavaLight);moodLights.push(lavaLight);
    [[-4.6,.021,-3.55,0xff7926],[-2.2,.022,.15,0xff9638],[0,.021,-.25,0xff852d],[2.2,.022,.15,0xff573d],[4.6,.021,3.05,0xff7926],[5.15,.022,2.45,0xff4f2e]].forEach(function(p){var pool=mesh(new T.CircleGeometry(1.45,32),new T.MeshBasicMaterial({color:p[3],transparent:true,opacity:.13,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}),false,false);pool.rotation.x=-Math.PI/2;pool.position.set(p[0],p[1],p[2]);fxRoot.add(pool);var core=mesh(new T.CircleGeometry(.74,28),new T.MeshBasicMaterial({color:p[3],transparent:true,opacity:.075,depthWrite:false,blending:T.AdditiveBlending,toneMapped:false}),false,false);core.rotation.x=-Math.PI/2;core.position.set(p[0],p[1]+.001,p[2]);fxRoot.add(core);});
  }
  function updateSwayers(now){
    if(!swayers.length)return;var t=now*.001;
    for(var i=0;i<swayers.length;i++){var s=swayers[i];s.rotation.x=Math.sin(t*.72+s.userData.phase)*.038;s.rotation.z=Math.sin(t*.55+s.userData.phase*1.7)*.028;}
  }
  function updateMoodLights(now){
    if(now-lastMoodTick<180)return;lastMoodTick=now;var t=now*.001;
    moodLights.forEach(function(l){l.intensity=l.userData.base*(l.userData.vibe||1)*(1+.025*Math.sin(t*1.7+l.userData.phase)+.012*Math.sin(t*5.1+l.userData.phase));});
    lavaBlobs.forEach(function(b,i){b.position.y=b.userData.baseY+Math.sin(t*(.55+i*.08)+b.userData.phase)*.075;});dirtyFrames=Math.max(dirtyFrames,1);
  }

  function prepTexture(texture,flipY){texture.encoding=T.sRGBEncoding;texture.flipY=flipY;texture.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());texture.needsUpdate=true;return texture;}
  function loadTexture(path,flipY){return new Promise(function(resolve,reject){new T.TextureLoader().load(path,function(texture){resolve(prepTexture(texture,flipY));},undefined,reject);});}
  function applyLogoTexture(template,texture){
    template.traverse(function(o){if(!o.isMesh||!o.material)return;var mats=Array.isArray(o.material)?o.material:[o.material];mats=mats.map(function(mat){if(!/logo_sign/.test((mat.name||'').toLowerCase()))return mat;var replacement=mat.clone();replacement.map=texture;replacement.emissiveMap=texture;replacement.emissive=new T.Color(0xffffff);replacement.emissiveIntensity=.28;replacement.color.setHex(0xffffff);replacement.roughness=.86;replacement.metalness=0;replacement.needsUpdate=true;return replacement;});o.material=Array.isArray(o.material)?mats:mats[0];});
  }
  function createFramedPoster(texture,width,height,position,rotationY){
    var root=new T.Group(),frameMat=material(0x6f432d,.64,.04),backMat=material(0x241714,.82,0);
    var frame=mesh(new T.BoxGeometry(width+.18,height+.18,.1),frameMat,true,true);frame.position.z=0;root.add(frame);
    var inset=mesh(new T.BoxGeometry(width+.055,height+.055,.035),backMat,true,true);inset.position.z=.057;root.add(inset);
    var artMat=new T.MeshStandardMaterial({map:texture,color:0xffffff,roughness:.88,metalness:0,emissive:0xffffff,emissiveMap:texture,emissiveIntensity:.1,side:T.DoubleSide});
    var art=mesh(new T.PlaneGeometry(width,height),artMat,false,false);art.position.z=.078;root.add(art);
    root.position.set(position[0],position[1],position[2]);root.rotation.y=rotationY;modelRoot.add(root);return root;
  }

  var manager=new T.LoadingManager();
  var modelPaths={
    room_shell:'assets/models/room_shell.glb',
    display_case:'assets/models/display_case.glb',
    wall_shelf:'assets/models/wall_shelf.glb',
    checkout_counter:'assets/models/checkout_counter.glb',
    logo_sign:'assets/models/logo_sign.glb',
    menu_board:'assets/models/menu_board.glb',
    plant_large:'assets/models/plant_large.glb',
    plant_hanging:'assets/models/plant_hanging.glb',
    pendant_light:'assets/models/pendant_light.glb',
    bench:'assets/models/bench.glb',
    poster_frame:'assets/models/poster_frame.glb'
  };
  var loader=new T.GLTFLoader(manager),files=Object.keys(modelPaths),promises={};
  function updateLoadProgress(){
    stats.loaded++;
    var pct=Math.round(stats.loaded/files.length*100);els.loadingFill.style.width=pct+'%';els.ageLoad.textContent='PREPARING STORE · '+pct+'%';
  }
  files.forEach(function(name){promises[name]=new Promise(function(resolve,reject){
    var filename=modelPaths[name].split('/').pop(),primary='./models/'+filename,fallback='assets/models/'+filename;
    function loaded(g){try{updateLoadProgress();resolve(prepareModel(g.scene));}catch(error){reject(error);}}
    loader.load(primary,loaded,undefined,function(){loader.load(fallback,loaded,undefined,function(){reject(new Error(name+': GLB load failed'));});});
  });});
  /* v2 shopper GLBs: same primary/fallback pattern, but the promise NEVER
     rejects — a missing variant just means that walker falls back to the
     procedural person, and the store still loads. */
  shopperLoadPromise=new Promise(function(resolve){
    var settled=0;
    SHOPPER_VARIANTS.forEach(function(variant){
      var filename='shopper_'+variant+'.glb';
      function ok(g){shopperTemplates[variant]=g.scene;if(++settled===SHOPPER_VARIANTS.length)resolve();}
      function fail(){if(++settled===SHOPPER_VARIANTS.length)resolve();}
      loader.load('./models/'+filename,ok,undefined,function(){
        loader.load('assets/models/'+filename,ok,undefined,fail);
      });
    });
  });
  var artworkPromise=Promise.all([
    loadTexture('assets/posters/logo-fixed.webp',true),
    loadTexture('assets/posters/poster-mindbodysoul.webp',true),
    loadTexture('assets/posters/poster-goodvibes.webp',true),
    loadTexture('assets/posters/poster-est2026.webp',true)
  ]);
  Promise.all([Promise.all(files.map(function(n){return promises[n];})),artworkPromise,shopperLoadPromise]).then(function(results){
    var models=results[0],artwork=results[1],m={};files.forEach(function(n,i){m[n]=models[i];});
    applyLogoTexture(m.logo_sign,artwork[0]);
    var shell=addModel(m.room_shell,[0,0,0],0);shell.userData.topHidden=[];shell.traverse(function(o){if(o.name==='ceiling'||o.name.indexOf('panel_')===0)shell.userData.topHidden.push(o);});modelRoot.userData.shell=shell;
    addModel(m.display_case,[-2.2,0,.25],0);addModel(m.display_case,[2.2,0,.25],0);
    addModel(m.wall_shelf,[-4.5,0,5.48],0);addModel(m.wall_shelf,[4.5,0,5.48],0);addModel(m.wall_shelf,[-7.52,0,1.55],-Math.PI/2);
    addModel(m.checkout_counter,[5.55,0,3.45],-Math.PI/2);
    addModel(m.logo_sign,[0,1.55,5.62],0);
    addModel(m.menu_board,[7.62,1.18,0],Math.PI/2);
    addModel(m.poster_frame,[-7.62,1.42,-1.8],-Math.PI/2);
    createFramedPoster(artwork[1],1.05,1.58,[-7.58,2.25,3.55],Math.PI/2);
    createFramedPoster(artwork[2],2.1,1.4,[7.58,2.35,-2.7],-Math.PI/2);
    createFramedPoster(artwork[3],1.02,1.36,[-6.65,2.3,5.6],Math.PI);
    addModel(m.plant_large,[-6.9,0,-4.8],0);addModel(m.plant_large,[6.85,0,-4.8],0);
    addModel(m.plant_hanging,[-3.1,3.05,2.45],0);addModel(m.plant_hanging,[3.1,3.05,2.45],0);
    addModel(m.pendant_light,[-2.2,3.9,.25],0);addModel(m.pendant_light,[2.2,3.9,.25],0);addModel(m.pendant_light,[0,3.9,-3.05],0);
    addModel(m.bench,[0,0,2.35],Math.PI);
    makeSunbeams();makeStoreAccents();makeShopDressing(m);makeStreetScene();makeFrontWall();makeCozyLighting();makePeople();
    stats.loaded=files.length;ready=true;els.ageLoad.textContent='STORE READY';els.loading.classList.add('ready');
    dirtyFrames=Math.max(dirtyFrames,60);
    updateCamera(.016);checkHotspots();updateMarkers();renderScene();lastNpcRender=performance.now();
  }).catch(function(error){var detail=(error&&error.message)||'unknown store error';console.error('Store asset failed:',detail);fail('STORE COULD NOT LOAD');});

  var WALK_BOUNDS={minX:-7.1,maxX:7.1,minZ:-7.7,maxZ:4.97};
  function blocked(x,z){if(x<WALK_BOUNDS.minX||x>WALK_BOUNDS.maxX||z<WALK_BOUNDS.minZ||z>WALK_BOUNDS.maxZ)return true;for(var i=0;i<collisions.length;i++){var b=collisions[i],hw=b.w/2,hd=b.d/2;if(x+player.r>b.x-hw&&x-player.r<b.x+hw&&z+player.r>b.z-hd&&z-player.r<b.z+hd)return true;}for(i=0;i<people.length;i++){var p=people[i];if(p.inside&&!p.employee&&Math.hypot(x-p.root.position.x,z-p.root.position.z)<player.r+.4)return true;}return false;}
  function move(dx,dz){var moved=false;if(dx){var nx=player.x+dx;if(!blocked(nx,player.z)){player.x=nx;moved=true;}else stats.collisions++;}if(dz){var nz=player.z+dz;if(!blocked(player.x,nz)){player.z=nz;moved=true;}else stats.collisions++;}if(moved)stats.steps++;return moved;}
  function angleDelta(a,b){return Math.atan2(Math.sin(b-a),Math.cos(b-a));}
  function lerp(a,b,t){return a+(b-a)*t;}
  function unwrapYawNear(reference,yaw){return reference+Math.atan2(Math.sin(yaw-reference),Math.cos(yaw-reference));}
  function updateCamera(dt){
    var safeDt=Math.max(0,Math.min(dt,.05)),ease=1-Math.exp(-18*safeDt);
    var yawStep=angleDelta(cameraState.yaw,cameraState.targetYaw)*ease,maxYawStep=safeDt*8;
    cameraState.yaw+=Math.max(-maxYawStep,Math.min(maxYawStep,yawStep));
    if(cameraState.targetYaw>Math.PI||cameraState.targetYaw<-Math.PI){var w=Math.round(cameraState.targetYaw/(Math.PI*2))*Math.PI*2;cameraState.targetYaw-=w;cameraState.yaw-=w;}
    cameraState.pitch=lerp(cameraState.pitch,cameraState.targetPitch,ease);
    camera.position.set(player.x,PLAYER_EYE_HEIGHT+player.y,player.z);
    var cp=Math.cos(cameraState.pitch);
    cameraDir.set(Math.sin(cameraState.yaw)*cp,Math.sin(cameraState.pitch),Math.cos(cameraState.yaw)*cp);
    cameraLook.copy(camera.position).addScaledVector(cameraDir,5);
    camera.lookAt(cameraLook);
  }
  function checkHotspots(){
    activeHotspot=null;var best=Infinity;
    hotspots.forEach(function(h){
      hotVector.set(h.x-player.x,h.y-(PLAYER_EYE_HEIGHT+player.y),h.z-player.z);var distance=hotVector.length(),facing=hotVector.normalize().dot(cameraDir);
      var usable=distance<3.5&&facing>.72;
      h.el.classList.toggle('near',usable);
      if(usable&&distance<best){activeHotspot=h;best=distance;}
    });
    if(activeHotspot){els.proximity.textContent=(coarse?'TAP':'E OR CLICK')+' · '+activeHotspot.label;els.proximity.classList.add('show');}
    else els.proximity.classList.remove('show');
  }
  function updateMarkers(){hotspots.forEach(function(h){markerVector.set(h.x,h.y,h.z).project(camera);var distance=Math.hypot(player.x-h.x,player.z-h.z),visible=markerVector.z>-1&&markerVector.z<1&&markerVector.x>-.98&&markerVector.x<.98&&markerVector.y>-.92&&markerVector.y<.92&&distance<5;h.el.classList.toggle('visible',visible);if(visible){h.el.style.left=((markerVector.x*.5+.5)*innerWidth).toFixed(1)+'px';h.el.style.top=((-markerVector.y*.5+.5)*innerHeight).toFixed(1)+'px';}});}
  function interact(){if(!activeHotspot)return false;activate(activeHotspot.action,activeHotspot.el,activeHotspot.label);return true;}
  function startJump(){
    if(!player.grounded)return false;player.grounded=false;player.velocityY=jump.velocity;dirtyFrames=Math.max(dirtyFrames,4);return true;
  }
  function updateJump(dt){
    if(player.grounded)return;
    player.velocityY-=jump.gravity*dt;
    player.y=Math.min(jump.maxY,player.y+player.velocityY*dt);
    if(player.y>=jump.maxY&&player.velocityY>0)player.velocityY=0;
    if(player.y<=0&&player.velocityY<=0){player.y=0;player.velocityY=0;player.grounded=true;}
    dirtyFrames=Math.max(dirtyFrames,2);
  }
  var frameMark=0,markerTick=0,lastNpcRender=0;
  function animate(now){
    requestAnimationFrame(animate);if(frameMark&&now-frameMark<(softwareRenderer?33:16))return;frameMark=now||performance.now();if(!ready)return;
    var lookPending=Math.abs(cameraState.targetYaw-cameraState.yaw)>.0001||Math.abs(cameraState.targetPitch-cameraState.pitch)>.0001;
    var interaction=keys.ArrowLeft||keys.ArrowRight||keys.ArrowUp||keys.ArrowDown||keys.w||keys.a||keys.s||keys.d||joy.pointer!==null||!player.grounded||lookPending;
    var npcDue=people.length&&!motionReduced&&now-lastNpcRender>(softwareRenderer?1200:100);
    if(!interaction&&dirtyFrames<=0&&!npcDue)return;if(dirtyFrames>0)dirtyFrames--;
    var dt=Math.min(clock.getDelta(),.05),mx=0,mz=0;updateJump(dt);if(keys.ArrowLeft||keys.a)mx-=1;if(keys.ArrowRight||keys.d)mx+=1;if(keys.ArrowUp||keys.w)mz+=1;if(keys.ArrowDown||keys.s)mz-=1;mx+=joy.x;mz+=-joy.y;
    if(mx||mz){var len=Math.hypot(mx,mz);if(len>1){mx/=len;mz/=len;}var sinYaw=Math.sin(cameraState.yaw),cosYaw=Math.cos(cameraState.yaw);var dx=sinYaw*mz-cosYaw*mx,dz=cosYaw*mz+sinYaw*mx;move(dx*player.speed*dt,dz*player.speed*dt);}
    updatePeople(dt,now);updateMoodLights(now);updateSwayers(now);updateSlidingDoor(dt);updateCamera(dt);if(++markerTick%2===0){checkHotspots();updateMarkers();}renderScene();lastNpcRender=performance.now();
  }

  function setOpen(panel,open,trigger){
    [els.lineup,els.brand,els.poster,els.bagPanel,els.checkoutPanel].forEach(function(p){p.classList.remove('open');p.setAttribute('aria-hidden','true');});
    activePanel=open?panel:null;
    if(open){if(document.pointerLockElement===els.viewport)document.exitPointerLock();panel.classList.add('open');panel.setAttribute('aria-hidden','false');lastTrigger=trigger||lastTrigger;var close=panel.querySelector('[data-close]');if(close)close.focus();}
    els.scrim.classList.toggle('open',!!open);
  }
  function closePanels(){setOpen(els.lineup,false);closePhone();if(lastTrigger&&document.body.contains(lastTrigger))els.viewport.focus();dirtyFrames=4;}
  function renderCheckout(){
    var names=['Thai Stick','Northern Lights','Maui Wowie'];
    els.receiptCount.textContent=bagTotal+' ITEM'+(bagTotal===1?'':'S');
    els.demoCheckout.disabled=!bagTotal;els.demoCheckout.textContent=checkoutComplete?'CHECKED OUT':'CHECKOUT';
    if(!bagTotal){els.checkoutContents.innerHTML='<p class="receipt-empty">Your bag is empty. Add a revealed strain before checking out.</p>';return;}
    var html='<ul class="receipt-list">';names.forEach(function(name){if(bag[name])html+='<li><span>'+name+'<small>FLWRPWR 4g Smalls</small></span><span>× '+bag[name]+'</span></li>';});html+='</ul>';els.checkoutContents.innerHTML=html;
  }
  function openCheckout(trigger){
    els.checkoutPanel.classList.remove('feedback-only');els.checkoutTag.textContent='COUNTER · CONCEPT DEMO';els.checkoutTitle.textContent='Ready at checkout.';els.checkoutLede.textContent='Review your bag, then try the demo checkout. No payment details are collected.';els.checkoutConfirmation.hidden=!checkoutComplete;els.feedbackForm.hidden=!checkoutComplete||feedbackSubmitted;els.feedbackThanks.hidden=!checkoutComplete||!feedbackSubmitted;els.feedbackStatus.textContent='';renderCheckout();setOpen(els.checkoutPanel,true,trigger);
  }
  function openFeedback(trigger){
    els.checkoutPanel.classList.add('feedback-only');els.checkoutTag.textContent='FEEDBACK · CONCEPT DEMO';els.checkoutTitle.textContent='Your take.';els.checkoutLede.textContent='Rate this exact store concept. Your notes stay in this session and are not saved.';els.feedbackForm.hidden=feedbackSubmitted;els.feedbackThanks.hidden=!feedbackSubmitted;els.feedbackStatus.textContent='';setOpen(els.checkoutPanel,true,trigger);
  }
  function activate(action,trigger,label){stats.triggers[action]=(stats.triggers[action]||0)+1;if(action==='exit'){player.x=0;player.z=-6.3;player.y=0;player.grounded=true;player.velocityY=0;dirtyFrames=8;els.proximity.textContent='OUTSIDE · WALK BACK IN THROUGH THE DOOR';els.proximity.classList.add('show');setTimeout(function(){if(!activeHotspot)els.proximity.classList.remove('show');},2600);return;}if(action==='lineup')setOpen(els.lineup,true,trigger);if(action==='poster')setOpen(els.poster,true,trigger);if(action==='brand')setOpen(els.brand,true,trigger);if(action==='checkout')openCheckout(trigger);if(action==='feedback')openFeedback(trigger);}
  function switchPhonePage(name){document.querySelectorAll('[data-phone-tab]').forEach(function(tab){var on=tab.dataset.phoneTab===name;tab.setAttribute('aria-selected',String(on));tab.tabIndex=on?0:-1;});document.querySelectorAll('.phone-page').forEach(function(page){var on=page.id==='phone-'+name;page.classList.toggle('active',on);page.hidden=!on;});var pages=document.querySelector('.phone-pages');if(pages)pages.scrollTop=0;}
  function openPhone(){setOpen(els.lineup,false);if(document.pointerLockElement===els.viewport)document.exitPointerLock();document.body.classList.add('phone-open');els.phoneOverlay.classList.add('open');els.phoneOverlay.setAttribute('aria-hidden','false');els.phoneClose.focus();}
  function closePhone(){if(!els.phoneOverlay.classList.contains('open'))return;els.phoneOverlay.classList.remove('open');els.phoneOverlay.setAttribute('aria-hidden','true');document.body.classList.remove('phone-open');dirtyFrames=4;}
  function setVibe(on){vibeOn=on;renderer.toneMappingExposure=on?1.18:1.15;sun.intensity=on?1.0:1.2;hemi.intensity=on?.68:.75;ambient.intensity=on?.55:.5;windowBounce.intensity=on?.23:.26;mintFill.intensity=on?.25:.28;pinkFill.intensity=on?.38:.32;scene.fog.color.setHex(on?0xe8d8f0:0xcfe6f2);moodLights.forEach(function(l){l.userData.vibe=on?1.22:1;});els.vibeStatus.classList.toggle('show',on);els.phoneVibe.setAttribute('aria-pressed',String(on));els.phoneVibe.textContent=on?'TURN OFF':'TURN ON';dirtyFrames=12;}
  function renderBag(){
    els.bagCount.textContent=bagTotal;els.bagLaunch.setAttribute('aria-label','Open bag, '+bagTotal+' item'+(bagTotal===1?'':'s'));
    var names=['Thai Stick','Northern Lights','Maui Wowie'];
    if(!bagTotal){els.bagContents.innerHTML='<p class="bag-empty">Your bag is empty. Face a product display and interact.</p>';return;}
    var html='<ul class="bag-list">';names.forEach(function(name){if(bag[name])html+='<li><span>'+name+'<small>FLWRPWR 4g Smalls</small></span><span class="qty">× '+bag[name]+'</span></li>';});html+='</ul><p class="bag-summary">'+bagTotal+' item'+(bagTotal===1?'':'s')+' in bag · concept only</p>';els.bagContents.innerHTML=html;
  }
  function addToBag(name,source){
    bag[name]=(bag[name]||0)+1;bagTotal++;checkoutComplete=false;els.checkoutConfirmation.hidden=true;if(!feedbackSubmitted)els.feedbackForm.hidden=true;renderBag();renderCheckout();
    var r=(source||els.lineup).getBoundingClientRect(),br=els.bagLaunch.getBoundingClientRect(),fly=document.createElement('div');fly.className='bag-fly';fly.textContent=name;fly.style.left=(r.left+r.width/2-48)+'px';fly.style.top=(r.top+r.height/2-27)+'px';fly.style.setProperty('--bag-dest-x',(br.left+br.width/2)+'px');fly.style.setProperty('--bag-dest-y',(br.top+br.height/2)+'px');document.body.appendChild(fly);setTimeout(function(){fly.remove();},680);
    els.bagLaunch.classList.remove('bump');void els.bagLaunch.offsetWidth;els.bagLaunch.classList.add('bump');setTimeout(function(){els.bagLaunch.classList.remove('bump');},780);
    els.proximity.textContent=name.toUpperCase()+' ADDED';els.proximity.classList.add('show');setTimeout(function(){if(!activeHotspot)els.proximity.classList.remove('show');},900);
  }

  els.enter.addEventListener('click',function(){enteredAge=true;els.gate.classList.add('dismissed');els.gate.setAttribute('aria-hidden','true');els.experience.setAttribute('aria-hidden','false');els.experience.inert=false;els.viewport.focus();if(!coarse){els.lookPrompt.classList.add('show');els.lookPrompt.setAttribute('aria-hidden','false');}if(ready)els.loading.classList.add('ready');dirtyFrames=0;lastNpcRender=performance.now()+(softwareRenderer?10000:0);});
  els.leave.addEventListener('click',function(){els.ageNote.textContent='You need to be 21 or older to enter.';els.enter.focus();});
  document.addEventListener('pointerlockchange',function(){var locked=document.pointerLockElement===els.viewport;els.viewport.classList.toggle('locked',locked);if(locked){els.lookPrompt.classList.add('hidden');els.lookPrompt.classList.remove('show');els.lookPrompt.setAttribute('aria-hidden','true');}dirtyFrames=8;});
  document.addEventListener('mousemove',function(e){if(document.pointerLockElement!==els.viewport||activePanel||els.phoneOverlay.classList.contains('open'))return;var mx=Math.max(-120,Math.min(120,e.movementX||0)),my=Math.max(-120,Math.min(120,e.movementY||0));cameraState.targetYaw-=mx*.00235;cameraState.targetPitch=Math.max(-1.08,Math.min(1.08,cameraState.targetPitch-my*.00205));dirtyFrames=8;});
  document.addEventListener('keydown',function(e){
    var k=e.key.length===1?e.key.toLowerCase():e.key;
    if(els.phoneOverlay.classList.contains('open')){if(e.key==='Escape')closePhone();return;}
    if(activePanel){if(e.key==='Escape')closePanels();return;}
    if(['ArrowLeft','ArrowRight','ArrowUp','ArrowDown','w','a','s','d'].indexOf(k)>-1){e.preventDefault();keys[k]=true;if(!e.repeat){var f=new T.Vector3(Math.sin(cameraState.yaw),0,Math.cos(cameraState.yaw)),r=new T.Vector3(-Math.cos(cameraState.yaw),0,Math.sin(cameraState.yaw)),dx=0,dz=0;if(k==='ArrowUp'||k==='w'){dx+=f.x;dz+=f.z;}if(k==='ArrowDown'||k==='s'){dx-=f.x;dz-=f.z;}if(k==='ArrowLeft'||k==='a'){dx-=r.x;dz-=r.z;}if(k==='ArrowRight'||k==='d'){dx+=r.x;dz+=r.z;}move(dx*.14,dz*.14);}}
    if(k===' '||e.code==='Space'){e.preventDefault();if(!e.repeat)startJump();}
    if(!enteredAge){dirtyFrames=5;return;}
    if(k==='e'){e.preventDefault();checkHotspots();interact();}if(k==='b'){e.preventDefault();setOpen(els.bagPanel,true,els.bagLaunch);}if(k==='c'){e.preventDefault();openCheckout(els.viewport);}if(k==='f'){e.preventDefault();openFeedback(els.viewport);}if(k==='v')setVibe(!vibeOn);
    if(e.key==='Escape'&&document.pointerLockElement!==els.viewport)closePanels();dirtyFrames=5;
  });
  document.addEventListener('keyup',function(e){var k=e.key.length===1?e.key.toLowerCase():e.key;keys[k]=false;});
  els.viewport.addEventListener('click',function(){if(!enteredAge||activePanel||els.phoneOverlay.classList.contains('open')||coarse)return;if(document.pointerLockElement===els.viewport){checkHotspots();interact();}else if(els.viewport.requestPointerLock)els.viewport.requestPointerLock();});
  els.viewport.addEventListener('pointerdown',function(e){if(!coarse||e.target!==els.viewport&&e.target!==els.canvas)return;touchLook.pointer=e.pointerId;touchLook.x=e.clientX;touchLook.y=e.clientY;touchLook.moved=false;els.viewport.setPointerCapture(e.pointerId);});
  els.viewport.addEventListener('pointermove',function(e){if(!coarse||touchLook.pointer!==e.pointerId||els.phoneOverlay.classList.contains('open'))return;var dx=e.clientX-touchLook.x,dy=e.clientY-touchLook.y;dx=Math.max(-60,Math.min(60,dx));dy=Math.max(-60,Math.min(60,dy));if(Math.abs(dx)+Math.abs(dy)>4)touchLook.moved=true;touchLook.x=e.clientX;touchLook.y=e.clientY;cameraState.targetYaw+=dx*.006;cameraState.targetPitch=Math.max(-1.02,Math.min(1.02,cameraState.targetPitch-dy*.005));dirtyFrames=8;});
  function endTouchLook(e){if(touchLook.pointer!==e.pointerId)return;var wasTap=!touchLook.moved;touchLook.pointer=null;if(wasTap)interact();}
  els.viewport.addEventListener('pointerup',endTouchLook);els.viewport.addEventListener('pointercancel',function(e){if(touchLook.pointer===e.pointerId)touchLook.pointer=null;});
  function moveStick(e){var r=els.joystick.getBoundingClientRect(),dx=e.clientX-(r.left+r.width/2),dy=e.clientY-(r.top+r.height/2),dist=Math.hypot(dx,dy),max=36;if(dist>max){dx=dx/dist*max;dy=dy/dist*max;}joy.x=dx/max;joy.y=dy/max;els.stick.style.transform='translate3d('+dx+'px,'+dy+'px,0)';dirtyFrames=4;}
  els.joystick.addEventListener('pointerdown',function(e){e.preventDefault();e.stopPropagation();joy.pointer=e.pointerId;els.joystick.setPointerCapture(e.pointerId);moveStick(e);});els.joystick.addEventListener('pointermove',function(e){if(joy.pointer===e.pointerId)moveStick(e);});function releaseStick(e){if(joy.pointer!==e.pointerId)return;joy.pointer=null;joy.x=0;joy.y=0;els.stick.style.transform='translate3d(0,0,0)';}els.joystick.addEventListener('pointerup',releaseStick);els.joystick.addEventListener('pointercancel',releaseStick);
  els.phoneLaunch.addEventListener('click',openPhone);els.phoneClose.addEventListener('click',closePhone);els.phoneOverlay.addEventListener('click',function(e){if(e.target===els.phoneOverlay)closePhone();});els.phoneVibe.addEventListener('click',function(){setVibe(!vibeOn);});document.querySelectorAll('[data-phone-tab]').forEach(function(t){t.addEventListener('click',function(){switchPhonePage(t.dataset.phoneTab);});});
  els.bagLaunch.addEventListener('click',function(){setOpen(els.bagPanel,true,els.bagLaunch);});
  els.demoCheckout.addEventListener('click',function(){if(!bagTotal)return;checkoutComplete=true;els.checkoutConfirmation.hidden=false;els.demoCheckout.textContent='CHECKED OUT';if(feedbackSubmitted){els.feedbackThanks.hidden=false;}else{els.feedbackForm.hidden=false;var firstStar=els.feedbackForm.querySelector('.star');if(firstStar)firstStar.focus();}els.checkoutConfirmation.scrollIntoView({block:'nearest',behavior:motionReduced?'auto':'smooth'});});
  document.querySelectorAll('.star').forEach(function(star){star.addEventListener('click',function(){feedbackRating=Number(star.dataset.rating)||0;document.querySelectorAll('.star').forEach(function(item){var selected=Number(item.dataset.rating)<=feedbackRating;item.classList.toggle('selected',selected);item.setAttribute('aria-pressed',String(selected));});els.feedbackStatus.textContent=feedbackRating+' STAR'+(feedbackRating===1?'':'S')+' SELECTED';});});
  els.feedbackForm.addEventListener('submit',function(e){e.preventDefault();if(!feedbackRating){els.feedbackStatus.textContent='PICK A STAR RATING FIRST.';var firstStar=els.feedbackForm.querySelector('.star');if(firstStar)firstStar.focus();return;}feedbackSubmitted=true;els.feedbackForm.hidden=true;els.feedbackThanks.hidden=false;els.feedbackThanks.focus&&els.feedbackThanks.focus();});
  document.addEventListener('click',function(e){if(e.target.closest('[data-close]')||e.target===els.scrim)closePanels();var strain=e.target.closest('.strain[data-product]');if(strain)addToBag(strain.dataset.product,strain);});
  function resize(){renderer.setPixelRatio(softwareRenderer ? .62 : Math.min(devicePixelRatio||1,coarse?1:1.25));renderer.setSize(innerWidth,innerHeight,false);renderer.getDrawingBufferSize(renderSize);sceneTarget.setSize(Math.max(1,renderSize.x),Math.max(1,renderSize.y));gradeMaterial.uniforms.uTexel.value.set(1/renderSize.x,1/renderSize.y);camera.aspect=innerWidth/innerHeight;camera.updateProjectionMatrix();dirtyFrames=10;}addEventListener('resize',resize);
  function tickClock(){var d=new Date(),time=[d.getHours(),d.getMinutes(),d.getSeconds()].map(function(n){return String(n).padStart(2,'0');}).join(':');document.getElementById('timestamp').innerHTML='03:20:27<br><span>'+time+'</span>';var h=d.getHours()%12||12,m=String(d.getMinutes()).padStart(2,'0');document.getElementById('phoneClock').textContent=h+':'+m+' '+(d.getHours()>=12?'PM':'AM');}tickClock();setInterval(tickClock,1000);switchPhonePage('lineup');setVibe(false);

  window.__gameDebug={
    getState:function(){return{ready:ready,player:{x:player.x,y:player.y,z:player.z,grounded:player.grounded,velocityY:player.velocityY},camera:{mode:'first-person',yaw:cameraState.yaw,targetYaw:cameraState.targetYaw,pitch:cameraState.pitch,targetPitch:cameraState.targetPitch},pointerLocked:document.pointerLockElement===els.viewport,activeHotspot:activeHotspot&&activeHotspot.id,stats:JSON.parse(JSON.stringify(stats)),open:activePanel?activePanel.id:null,phone:els.phoneOverlay.classList.contains('open'),phonePage:(document.querySelector('.phone-page.active')||{}).id||null,vibe:vibeOn,bag:Object.assign({},bag),bagTotal:bagTotal,checkoutComplete:checkoutComplete,feedbackRating:feedbackRating,feedbackSubmitted:feedbackSubmitted,walkBounds:Object.assign({},WALK_BOUNDS),people:people.map(function(p){return{employee:p.employee,inside:p.inside,x:p.root.position.x,z:p.root.position.z,walking:p.walking,bagSwing:p.bagSwing?{x:+p.bagSwing.x.toFixed(3),z:+p.bagSwing.z.toFixed(3),bx:+p.bagSwing.bx.toFixed(3),bz:+p.bagSwing.bz.toFixed(3)}:null};}),collisions:collisions.map(function(c){return Object.assign({},c);}),hotspots:hotspots.map(function(h){return{id:h.id,label:h.label,action:h.action,x:h.x,z:h.z,r:h.r};})};},
    jump:startJump,
    setPlayer:function(x,z){if(!blocked(x,z)){player.x=x;player.z=z;dirtyFrames=8;return true;}return false;},
    setCamera:function(yaw,pitch){cameraState.yaw=cameraState.targetYaw=yaw;cameraState.pitch=cameraState.targetPitch=Math.max(-1.08,Math.min(1.08,pitch));dirtyFrames=8;return true;},
    lookAtHotspot:function(id){var h=hotspots.filter(function(item){return item.id===id;})[0];if(!h)return false;var yaw=Math.atan2(h.x-player.x,h.z-player.z);cameraState.yaw=cameraState.targetYaw=unwrapYawNear(cameraState.yaw,yaw);cameraState.pitch=cameraState.targetPitch=Math.atan2(h.y-(PLAYER_EYE_HEIGHT+player.y),Math.hypot(h.x-player.x,h.z-player.z));dirtyFrames=8;return true;},
    interact:interact,
    verifyLayout:function(){var overlaps=[];for(var i=0;i<collisions.length;i++){for(var j=i+1;j<collisions.length;j++){var a=collisions[i],b=collisions[j];if(Math.abs(a.x-b.x)<(a.w+b.w)/2&&Math.abs(a.z-b.z)<(a.d+b.d)/2)overlaps.push([a.name,b.name]);}}return{clear:overlaps.length===0,overlaps:overlaps,walkLaneMinimum:1.2,footprints:collisions.map(function(c){return{name:c.name,x:c.x,z:c.z,width:c.w,depth:c.d};})};},
    activate:function(action){activate(action,els.viewport,action==='lineup'?'PRODUCT DISPLAY':action==='poster'?'POSTERS':action==='feedback'?'FEEDBACK':'CHECKOUT');return true;},
    addToBag:function(name){if(['Thai Stick','Northern Lights','Maui Wowie'].indexOf(name)<0)return false;addToBag(name,els.lineup);return true;},
    openBag:function(){setOpen(els.bagPanel,true,els.bagLaunch);return true;},
    openCheckout:function(){openCheckout(els.viewport);return true;},openFeedback:function(){openFeedback(els.viewport);return true;},
    openPhone:openPhone,switchPhonePage:switchPhonePage,closePanels:closePanels
  };
  updateCamera(.016);requestAnimationFrame(animate);els.enter.focus();
})();
