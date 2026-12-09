// Shared "Ел. точки" badges: big coloured plates with a drawn socket/switch icon and a label,
// always drawn on top of the furniture (depthTest off). Used by hol-kuhnya/v5/model.html and apartament/model.html.
// Tochki.make(kind, n, hCm) -> THREE.Mesh: a plane in XY facing +Z, centred on the point.
(function(){
  var COL={socket:'#f2a91c',switch:'#e0503c',point:'#4f8fe0',water:'#2fb4c8',ac:'#8e6fd6'};
  var NAME={socket:['КОНТАКТ','КОНТАКТА'],switch:['КЛЮЧ','КЛЮЧА'],point:['ИЗВОД','ИЗВОДА'],water:['ВОДА','ВОДА'],ac:['КЛИМАТИК','КЛИМАТИК']};
  function rr(g,x,y,w,h,r){g.beginPath();g.moveTo(x+r,y);g.arcTo(x+w,y,x+w,y+h,r);g.arcTo(x+w,y+h,x,y+h,r);g.arcTo(x,y+h,x,y,r);g.arcTo(x,y,x+w,y,r);g.closePath();}
  function size(kind,n){
    if(kind==='socket'||kind==='switch')return [Math.max(0.3,0.08+n*0.085),0.2];
    if(kind==='ac')return [0.84,0.3];
    return [0.11,0.11];
  }
  function make(kind,n,hCm){
    n=n||1;var s=size(kind,n),PX=900,w=Math.round(s[0]*PX),h=Math.round(s[1]*PX);
    var c=document.createElement('canvas');c.width=w;c.height=h;var g=c.getContext('2d'),col=COL[kind]||'#888';
    if(kind==='point'||kind==='water'){
      g.fillStyle=col;g.beginPath();g.arc(w/2,h/2,w/2-2,0,7);g.fill();
      g.fillStyle='#fff';g.beginPath();g.arc(w/2,h/2,w*0.28,0,7);g.fill();
      g.fillStyle=col;g.beginPath();g.arc(w/2,h/2,w*0.14,0,7);g.fill();
    }else{
      g.fillStyle=col;rr(g,2,2,w-4,h-4,22);g.fill();g.lineWidth=6;g.strokeStyle='#fff';rr(g,5,5,w-10,h-10,19);g.stroke();
      if(kind==='ac'){
        g.fillStyle='#fff';g.font='bold 64px system-ui,Segoe UI,sans-serif';g.textAlign='center';g.textBaseline='middle';g.fillText('КЛИМАТИК',w/2,h/2);
      }else{
        // faceplate with n modules
        var M=72,fw=n*M+16,fx=(w-fw)/2,fy=16,fh=M+16;
        g.fillStyle='#fbfaf6';rr(g,fx,fy,fw,fh,12);g.fill();g.lineWidth=3;g.strokeStyle='rgba(0,0,0,.25)';g.stroke();
        for(var i=0;i<n;i++){var cx=fx+8+M*(i+0.5),cy=fy+fh/2;
          if(kind==='socket'){
            g.fillStyle='#e9e6de';g.beginPath();g.arc(cx,cy,29,0,7);g.fill();g.strokeStyle='#bdb8ad';g.lineWidth=2;g.stroke();
            g.fillStyle='#2c2b28';g.beginPath();g.arc(cx-11,cy,5.5,0,7);g.fill();g.beginPath();g.arc(cx+11,cy,5.5,0,7);g.fill();
          }else{
            g.fillStyle='#fff';rr(g,cx-26,cy-30,52,60,6);g.fill();g.strokeStyle='#bdb8ad';g.lineWidth=2;g.stroke();
            g.fillStyle='#d8d4ca';g.fillRect(cx-24,cy-2,48,4);
          }
        }
        g.fillStyle='#fff';g.textAlign='center';g.textBaseline='middle';
        var t=(n>1?n+' ':'')+NAME[kind][n>1?1:0]+(hCm!=null?' · '+hCm+' см':''),fs=36;
        do{g.font='bold '+fs+'px system-ui,Segoe UI,sans-serif';fs-=2;}while(g.measureText(t).width>w-28&&fs>14);
        g.fillText(t,w/2,fy+fh+(h-fy-fh)/2);
      }
    }
    var tex=new THREE.CanvasTexture(c);tex.anisotropy=8;
    if(THREE.sRGBEncoding)tex.encoding=THREE.sRGBEncoding;
    var m=new THREE.MeshBasicMaterial({map:tex,transparent:true,depthTest:false,depthWrite:false,toneMapped:false});m.name='tochka-'+kind;
    var o=new THREE.Mesh(new THREE.PlaneGeometry(s[0],s[1]),m);o.name='tochka';
    // grow with distance so the badge stays readable from across the room (k 1..3.5)
    var wp=new THREE.Vector3();o.onBeforeRender=function(r,sc,cam){o.getWorldPosition(wp);var k=Math.min(2.6,Math.max(1,wp.distanceTo(cam.position)/2.2));if(Math.abs(o.scale.x-k)>0.01){o.scale.setScalar(k);o.updateMatrixWorld();}};
    o.renderOrder=(kind==='socket'||kind==='switch')?1001:999;o.userData.noHit=true;o.castShadow=o.receiveShadow=false;
    return o;
  }
  // place a badge on a wall: nrm = outward normal of the wall face ('+x','-x','+z','-z')
  function place(o,x,y,z,nrm,off){off=off==null?0.03:off;
    var r={'+z':0,'-z':Math.PI,'+x':Math.PI/2,'-x':-Math.PI/2}[nrm];o.rotation.y=r;
    var d={'+z':[0,1],'-z':[0,-1],'+x':[1,0],'-x':[-1,0]}[nrm];o.position.set(x+d[0]*off,y,z+d[1]*off);return o;}
  window.Tochki={make:make,place:place,size:size,COL:COL};
})();
