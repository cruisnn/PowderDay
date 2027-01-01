// Original vertical prints shared by the gear picker and the physical topsheet.
export function paintDeck(context, id, width, height) {
  const paint = { woodblock, aurora, koi }[id];
  if (typeof paint !== "function") return false;
  context.save();
  context.scale(width / 100, height / 500);
  context.lineWidth = 1;
  paint(context);
  context.restore();
  return true;
}

function woodblock(c){
  let b="#0b2038",p=(d,k="#fff1cd")=>{c.fillStyle=k;c.fill(new Path2D(d))}
  p("M0 0H100V500H0Z",b)
  c.fillStyle="#f43c20"
  c.beginPath()
  c.arc(46,70,41,0,7)
  c.fill()
  for(let i=0;i<4;i++){
  c.save()
  c.translate(i%2*100,[86,184,304,395][i])
  c.scale(1-i%2*2,i==1?1.3:1)
  p("M-2 48 16 24 24 32 36 18 42 17 58 0 73 25 78 23 104 49V106H-2Z",b)
  p("M-2 48 16 24 10 39 15 36-2 65M-5 72 36 18 42 17 58 0 49 24 53 21 24 68 33 44 0 91 29 34ZM58 0 73 25 66 21 83 57 62 29ZM78 23 104 49 103 66ZM9 99 45 45 26 83 34 75ZM43 86 57 39 53 67Z")
  c.restore()
  }
  for(let [x,y]of [[-15,44],[61,76],[-8,175],[55,276],[3,380],[52,466]])p(`M${x} ${y}h13q4-6 10-4q8-11 17 1h8q5 0 5 3H${x+29}v3h31v2H${x+7}v-2h15v-3Z`)
  }

function aurora(c){
  let i,j,x,y,g,k,w,s=Math.sin
  c.fillStyle="#090d31"
  c.fillRect(0,0,100,500)
  c.fillStyle="#dff"
  for(i=0;i<230;i++)c.fillRect(i*67%101,i*i*7%503,i%7?1:2,1)
  for(j=0;j<4;j++)for(x=0;x<100;x++){
  y=43+j*120+39*s(x/32+j*4)+8*s(x/13+j)
  g=c.createLinearGradient(0,y-96,0,y+24)
  g.addColorStop(0,"#803aff00")
  g.addColorStop(.52,"#7254ff85")
  g.addColorStop(.75,"#0edec999")
  g.addColorStop(.8,"#83ffca")
  g.addColorStop(1,"#06b5ad00")
  c.fillStyle=g
  c.globalAlpha=.78+.21*s(x*43)
  c.fillRect(x,y-96,1,120)}
  c.globalAlpha=1
  c.fillStyle=c.shadowColor="#fff4cc"
  c.shadowBlur=15
  c.beginPath()
  c.arc(50,228,16,0,7)
  c.fill()
  c.shadowBlur=0
  for(j=0;j<3;j++){
  c.fillStyle=["#215575","#102848","#040b1e"][j]
  for(i=-1;i<16;i++){
  x=i*(7+5*j)
  y=354+j*36+21*s(i*43+j)+24*s(x/28+j*3)
  for(k=0;k<80;k++){
  w=(k%16+k*.18)*(.24+j*.16)
  c.fillRect(x-w,y+k,2*w,1.3)}
  c.fillRect(x-9,y+74,18,130)}}}

function koi(c){
  let n="#043348",w="#fff6dc",o="#ff6417",p=(s,f)=>{let a=new Path2D("M"+s);c.fillStyle=f;c.fill(a);c.strokeStyle=n;c.stroke(a);return a}
  c.fillStyle="#00baba";c.fillRect(0,0,100,500)
  for(let i=2;i--;){p("0 281V0H100V94C71 25 21 55 42 100Q15 96 14 148L8 120Z",w);p("0 160V0H100V68Q17 -4 0 160",n);c.translate(100,500);c.scale(-1,-1)}
  p("42 159Q2 151 7 231L39 196M70 136Q99 139 94 204L73 188",o)
  c.save()
  c.clip(p("31 330Q64 229 32 174C-9 68 67 52 78 191Q89 249 38 331Q86 352 89 417Q48 395 32 365Q33 395 8 430Q2 363 31 330Z",o))
  p("0 117Q38 161 78 124L95 186Q37 141 24 217ZM24 232Q51 263 93 214L84 283L17 272ZM0 373L90 397V440H0Z",w)
  p("17 132Q42 132 42 157L29 168ZM83 172Q46 194 71 209L65 224L91 211ZM30 251L60 266L49 286L28 278Z",n)
  c.strokeStyle="#fff7"
  for(let j=0;j<14;j++)for(let i=-3;i<4;i++){c.beginPath();c.arc(61-(j-4)**2/3+i*8+j%2*4,170+j*10,5,.5,2.65);c.stroke()}
  for(let x of [25,54]){c.beginPath();c.arc(x,118,3,0,7);c.fill();c.strokeStyle=w;c.stroke()}
  c.restore()
  }
