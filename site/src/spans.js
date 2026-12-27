// Walk the long edge and the two short edges of a triangle. Reuse the same
// workspace for every face. Both depth passes sample at integer pixel centres
// after the viewport transform has subtracted half a pixel.
export class Spans {
  set(x0,y0,x1,y1,x2,y2){
    if(y0>y1){let t=y0;y0=y1;y1=t;t=x0;x0=x1;x1=t;}
    if(y1>y2){let t=y1;y1=y2;y2=t;t=x1;x1=x2;x2=t;}
    if(y0>y1){let t=y0;y0=y1;y1=t;t=x0;x0=x1;x1=t;}
    this.x=x0;this.y=y0;this.midX=x1;this.midY=y1;
    this.long=(x2-x0)/(y2-y0);
    this.upper=y0===y1?0:(x1-x0)/(y1-y0);
    this.lower=y1===y2?0:(x2-x1)/(y2-y1);
    this.bottom=y2;
  }
  row(y,width){
    const a=this.x+this.long*(y-this.y);
    const b=y<this.midY||this.bottom===this.midY
      ?this.x+this.upper*(y-this.y):this.midX+this.lower*(y-this.midY);
    this.left=Math.max(0,Math.ceil(Math.min(a,b)-1e-6));
    this.right=Math.min(width-1,Math.floor(Math.max(a,b)+1e-6));
  }
}
