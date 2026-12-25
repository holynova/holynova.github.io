(() => {
  const wave = document.querySelector('#wave');
  const ctx = wave.getContext('2d');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let visible = true;
  let pointer, frame, last = -100, width, height;
  function paint(time){
    frame = 0;
    if (document.hidden || !visible || !width) return;
    const moving = !reduced.matches;
    if(moving) frame = requestAnimationFrame(paint);
    if(moving && time-last<40)return;
    last=time;
    const t=moving?time*.0006:0;
    ctx.clearRect(0,0,width,height);
    ctx.fillStyle=getComputedStyle(wave).getPropertyValue('--intro-blue');
    const n=Math.ceil(width/4);
    for(let i=0;i<n;i++){
      const u=i/n, a=6.283*u;
      for(let j=0;j<17;j++){
        const v=(j-8)/8, phase=1.42*a-t;
        let x=u*width, y=height*(.5+.21*Math.sin(phase+v*1.85)+.115*v*Math.sin(a+t)+.095*v);
        if(pointer){
          const dx=x-pointer.x,dy=y-pointer.y;
          const f=.85*Math.exp(-(dx*dx+dy*dy)/940);
          x+=dx*f;y+=dy*f;
        }
        ctx.globalAlpha=Math.max(0,Math.min(1,Math.sin(a/2)*2))*(.58+.31*Math.cos(phase+v));
        ctx.beginPath();ctx.arc(x,y,height < 60 ? .65 : 1.12,0,Math.PI*2);ctx.fill();
      }
    }
  }
  function refresh(){
    cancelAnimationFrame(frame);last=-100;
    const scale=Math.min(devicePixelRatio,2);
    width=wave.clientWidth;height=wave.clientHeight;
    wave.width=width*scale;wave.height=height*scale;
    ctx.setTransform(scale,0,0,scale,0,0);
    frame=requestAnimationFrame(paint);
  }
  wave.onpointermove=e=>{pointer={x:e.offsetX,y:e.offsetY};if(reduced.matches)refresh()};
  wave.onpointerleave=()=>{pointer=null;if(reduced.matches)refresh()};
  new ResizeObserver(refresh).observe(wave);
  new MutationObserver(refresh).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme']});
  document.addEventListener('visibilitychange',refresh);
  reduced.addEventListener('change',refresh);

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    refresh();
  }).observe(wave);
  refresh();
})();
