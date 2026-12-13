function drawWeightChart(canvas, weights) {
  const width = canvas.clientWidth, height = canvas.clientHeight, ratio = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * ratio);
  canvas.height = Math.round(height * ratio);
  canvas.setAttribute('aria-label', weights.map(([day,item]) => day + ' ' + item.weight + ' kg').join(', '));
  const ctx = canvas.getContext('2d');
  ctx.scale(ratio,ratio);
  ctx.font = '12px system-ui';
  const values = weights.map(([,item]) => item.weight);
  const low = Math.min(...values)-0.5, high = Math.max(...values)+0.5;
  const first = Date.parse(weights[0][0]), last = Date.parse(weights.at(-1)[0]);
  const points = weights.map(([day,item]) => [
    first === last ? (width+44)/2 : 44+(width-54)*(Date.parse(day)-first)/(last-first),
    12+(height-44)*(high-item.weight)/(high-low)
  ]);
  for(let i=0;i<4;i++) {
    const y=12+(height-44)*i/3;
    ctx.fillStyle='#47665e';
    ctx.fillText((high-(high-low)*i/3).toFixed(1),0,y+4);
    ctx.strokeStyle='#dbe6df';
    ctx.beginPath();ctx.moveTo(44,y);ctx.lineTo(width-10,y);ctx.stroke();
  }
  ctx.strokeStyle='#17654f';
  ctx.lineWidth=2.5;
  ctx.beginPath();
  points.forEach(([x,y],i) => i ? ctx.lineTo(x,y) : ctx.moveTo(x,y));
  ctx.stroke();
  ctx.fillStyle='#17654f';
  for(const [x,y] of points){ctx.beginPath();ctx.arc(x,y,3.5,0,Math.PI*2);ctx.fill();}
  ctx.fillText(weights[0][0].slice(5),44,height-8);
  if(first!==last){ctx.textAlign='right';ctx.fillText(weights.at(-1)[0].slice(5),width-10,height-8);}
}
