// Linear-light material response for the three rooms and the yard.
const BerlinLight=`
 {
  float t=show.x,beat=show.y,opacity=1.;
  vec3 ray=reflect(D,n);
  float dist=length(P-E);
  vec3 moon=vec3(.39,.55,.92),amber=vec3(1.,.317,.092),ice=vec3(.058,.238,1.),fire=vec3(1.,.031,.014);
  vec3 c=vec3(0.),haze=vec3(0.),lit=vec3(0.);
  if(I==36){
   vec4 paint=texture(ink,st);if(paint.a<.02)discard;
   opacity=paint.a;m.rgb=paint.rgb*paint.rgb;
  }
  if(I==32)m.rgb=vec3(.19,.084,.053);
  if(I==33)m.rgb=vec3(.013,.012,.014);
  if(I==34)m.rgb=vec3(.391,.36,.33);
  if(I==35)m.rgb=vec3(.046,.044,.058);
  bool outFront=P.y<=-18.01||I==19||I==33||I==35;
  bool pano=P.x< -11.15&&P.z>3.64;
  bool lower=P.z<-.37;
  float grainy=clamp(1.+(f-.5)*2.1+.36*(det-.5),.23,1.8);
  if(I==34||I==35||I==33)k=grainy;
  bool below=P.z<-.21&&P.y> -1.14&&P.y<6.45&&P.x>2.65&&P.x<8.48;
  bool wing=P.z>=-.05&&P.z<7.58&&P.x< -2.72&&P.x> -23.66&&P.y< -9.85&&P.y> -17.48;
  if(wing||below){
   bool stairs=wing&&P.x> -14.42&&P.x< -12.06;
   bool upper=wing&&P.z>3.74;
   float z=below?P.z+5.:(upper?P.z-4.:P.z);
   float d=below?P.y+1.:-10.-P.y;
   float center=below?5.56:(upper?-19.75:-7.5);
   float u=(P.x-center)*(below?-1.:1.);
   float w=below?2.79:(upper?3.72:4.65);
   float along=mod(u+w,1.86)-.93;
   vec3 tint=below?vec3(.075,.73,.92):(upper?vec3(1.,.51,.19):vec3(1.,.052,.014));
   vec3 soft=below?vec3(.47,.73,.9):vec3(.84,.59,.395);
   float strip=3.15/(.65+sq(vec3(.29*along,d-3.68,z-3.12)));
   float cabin=2.57/(.45+sq(vec3(along,d-5.56,z-2.85)));
   float bounce=1.86/(.61+sq(vec3(.32*along,d-.51,z-2.)));
   float occlusion=.42+.58*smoothstep(0.,.61,z);
   float corner=1.-.41*smoothstep(.57,.91,abs(along))*smoothstep(4.29,4.91,d);
   lit=(soft*(.235+bounce+.35*strip)+tint*(.093+strip)+vec3(.76,.72,.69)*cabin)*corner*occlusion;
   if(stairs){
    float ledge=clamp((d-1.55)/4.2,0.,1.)*4.;
    lit=moon*.22+amber*(.4+3.1/(1.+sq(vec3((P.x+13.24)*.73,mod(d,1.9)-.95,P.z-ledge-2.4))));
   }
   if(I==36)lit+=vec3(.27);
   float sheen=pow(max(0.,ray.z),5.)*.17+.06;
   c=m.rgb*lit*k*(.71+.29*abs(n.y)+.22*max(n.z,0.));
   if(I==5||I==6||I==7||I==8||I==26){
    c+=tint*sheen*grainy*(.24+.64*abs(ray.z));
    c+=soft*.13*pow(abs(sin((ray.x+.057*along)*6.)),6.);
   }
   if(I==2)c+=tint*grainy*.122*exp(-abs(d+ray.y*2.7-3.73));
   if(I==9||I==10)c+=tint*.027*grainy;
   haze=tint*.027*min(1.,dist*.21);
  }else if(P.x>11.33&&P.y< -11.9&&P.y> -17.9&&P.z< -1.68&&I!=19&&P.x<24.16){
   lit=vec3(.11,.112,.14)+amber*4./(.79+sq(vec3(mod(P.x-11.9,2.71)-1.35,abs(P.y+14.)-1.6,P.z+3.41)));
   c=m.rgb*lit*k;
  }else if(P.x>=24.16&&P.y> -17.2&&I!=19){
   float dy=abs(mod(P.y+17.,6.)-3.);
   float dx=abs(P.x-30.);
   lit=moon*(.28+.28*max(0.,n.z))+vec3(1.,.51,.22)*8./(.62+sq(vec3(dx*.29,dy,P.z+1.25)));
   c=m.rgb*k*lit;
   haze=moon*.062*min(1.,dist*.063);
  }else if(outFront){
   float h=clamp((P.z+4.9)/20.,0.,1.);
   vec3 sky=mix(vec3(.275,.255,.318),vec3(.031,.064,.148),smoothstep(.0,.56,D.z));
   sky*=.86+.25*noise(D.xy*vec2(34.,148.)+t*.13)+.15*noise(D.xz*80.);
   if(I==19){frag=vec4(sqrt(sky/(.87+sky)),1.);return;}
   lit=moon*(.136+.38*max(.0,dot(n,normalize(vec3(-.84,-.65,1.))))+.19*h);
   float pool=abs(abs(P.x)-3.64);
   float entry=23./(1.47+sq((P-vec3(0.,-20.,-2.8))*vec3(.62,.85,1.)));
   float lamp=13./(.79+sq(vec3(pool,P.y+22.,P.z+.61)));
   lit+=vec3(.82,.889,1.)*lamp+vec3(1.,.52,.23)*entry;
   lit+=amber*8./(.91+sq(vec3(abs(P.x)-5.43,mod(P.y+38.,10.)-5.,P.z+.52)));
   if(I==34||I==1){
    float bay=abs(mod(P.x+1.7,3.4)-1.7);
    float rib=smoothstep(.72,1.01,bay);
    float recess=1.-.42*(1.-rib)*(1.-smoothstep(11.45,11.86,P.z));
    float ledge=min(abs(P.z-11.65),abs(P.z-15.31));
    lit*=recess*(.55+.45*smoothstep(.0,.49,ledge));
    lit*=.76+.34*noise(P.xz*vec2(9.,.42))+.12*noise(P.xz*vec2(51.,2.));
    lit+=vec3(.92,.56,.27)*.42*exp(-.108*abs(P.x+6.))*(1.-h);
    lit+=vec3(.47,.12,.87)*.37*exp(-.33*abs(P.z-6.75)-.39*max(0.,abs(P.x+11.7)-4.96));
   }
   c=m.rgb*lit*k;
   if(I==26)c=moon*(.018+.016*f+.038*abs(ray.z));
   if(I==27){
    float level=floor((P.z-4.63)/.7);
    c=mix(vec3(.97,.138,.26),vec3(.31,.43,1.),.5+.47*sin(.74*P.x+level*.24+.64*t))*(.36+.84*f+.75*beat);
    c+=vec3(.4,.046,.071)*pow(max(0.,cos(P.x*5.-P.z)),9.);
   }
   if(I==35){
    float shine=max(.0,noise(p*2.)+.5*f-.47);
    c+=vec3(.68,.77,1.)*shine*exp(-1.69*abs(pool+2.*ray.x+(f-.5)))*max(.0,ray.y);
    c+=vec3(.65,.266,.081)*shine*exp(-.66*abs(P.x+5.*ray.x))*max(.0,ray.y);
    c*=.53+.66*det;
    vec2 foot=(P.xy-vec2(-1.64,-19.36))*vec2(1.63,2.14);
    c*=1.-.91*exp(-1.66*dot(foot,foot));
   }
   haze=vec3(.058,.072,.097)*min(1.,dist*.014);
  }else if(pano){
   float dawn=.28+.64*pow(.5+.5*sin(.42*t),5.);
   float slit=smoothstep(.56,.91,sin(33.*(P.z+.284*P.x)+.31*t));
   float sun=dawn*(.42+.85*slit)*exp(-.22*abs(P.x+23.4));
   lit=vec3(.22,.071,.089)+vec3(1.,.57,.31)*sun*2.7;
   lit+=amber*12./(.74+sq((P-vec3(-12.98,-4.75,6.32))*vec3(1.,.23,1.)));
   lit+=vec3(.78,.037,.086)*(1.+beat)*4.9/(1.+sq((P-vec3(-18.2,8.52,6.94))*vec3(.41,.72,1.)));
   float scatter=pow(max(0.,sin(4.7*P.z+7.7*P.x+t)*sin(P.y*8.+t*.37-P.x*3.)),14.);
   lit+=vec3(1.,.7,.45)*scatter*1.72;
   c=m.rgb*k*lit;
   if(I==31)c=vec3(1.,.69,.44)*(.8+5.*dawn);
   if(I>=22&&I<=25)c=m.rgb*(.25+amber*pow(abs(ray.x),6.)*5.+vec3(.98,.85,1.)*pow(max(0.,sin(18.*ray.z+t*2.)),17.)*4.);
   if(I==2)c+=vec3(.68,.23,.09)*pow(max(.0,-ray.x),4.)*.18*grainy;
   haze=vec3(.12,.031,.023)*min(1.,dist*.053);
  }else if(lower){
   float hall=smoothstep(-13.,-7.,P.y);
   float pool=abs(abs(P.x)-5.7);
   vec3 glow=mix(vec3(1.,.47,.226),vec3(.95,.047,.016),hall);
   lit=vec3(.136,.117,.148)+glow*(.21+5.4/(.74+sq(vec3(pool,mod(P.y+16.5,3.)-1.5,P.z+1.23))));
   lit+=vec3(.58,.68,1.)*8./(2.+sq((P-vec3(0.,-16.,-2.72))*vec3(1.,.72,1.)));
   lit+=fire*9./(.86+sq((P-vec3(9.27,-6.,-3.2))*vec3(1.,.24,1.)));
   lit+=moon*1.8/(1.+.21*P.x*P.x)*smoothstep(-11.,-2.,P.y);
   c=m.rgb*k*lit;
   if(I==2)c+=glow*grainy*.12*exp(-.94*pool);
   haze=glow*.038*min(1.,dist*.048);
  }else{
   float bar=11./(1.4+sq((P-vec3(12.32,.9,2.4))*vec3(.84,.24,1.)));
   float stage=16./(2.+sq((P-vec3(0.,10.64,3.7))*vec3(.32,1.,.74)));
   float sweep=pow(max(0.,sin(.41*P.y-1.15*P.x+t*.83)),7.);
   lit=vec3(.11,.105,.148)+moon*(.23+.72*beat)*(.42+.51*max(n.z,0.)+.36*abs(n.y));
   lit+=fire*(stage*(.86+.5*beat)+.26*max(.0,n.y+.06));
   lit+=ice*bar+vec3(.86,.82,1.)*sweep*(.38+.41*beat);
   lit+=amber*5./(1.+sq((P-vec3(-9.5,-2.8,3.))*vec3(.88,.32,1.)));
   lit*=.57+.43*max(n.z,abs(n.y));
   c=m.rgb*k*lit;
   if(I==4||I==5||I==6||I==10)c+=vec3(.13,.16,.22)*.68*pow(max(0.,ray.z),8.)+fire*.041*stage*max(0.,ray.y);
   if(pass==2&&I==2&&abs(P.z)<.06&&E.z>.1&&E.y> -10.&&E.x> -11.){
    vec3 shine=texture(mirrorMap,uv+(vec2(noise(p*24.),noise(p*16.))-.5)*.016,1.38).rgb;
    c+=shine*shine*(.16+.21*f);
   }
   haze=mix(vec3(.033,.044,.088),vec3(.116,.011,.013),smoothstep(0.,1.,D.y))*min(1.,dist*.06);
  }
  if(I==15||I==16)c=fire*(I==15?7.:1.76);
  if(I==17)c=vec3(2.51,1.28,.56);
  if(I==18)c=vec3(.31,1.8,2.);
  if(I==28)c=vec3(2.,.57,.135);
  if(I==29)c=vec3(4.5,5.,6.);
  if(I==30)c=vec3(.044,.52,3.35);
  if(I==60||I==63)c+=vec3(2.,.42,.09)*bulbPower;
  if(pass==2){
   c+=haze;
   if(E.y< -19.){
    for(int i=0;i<2;i++){
     vec3 to=vec3(i==0?-3.64:3.64,-22.,-.47)-E;
     vec3 q=D*length(to)-to;
     c+=vec3(.75,.82,1.)*1.03/(.12+sq(q))*smoothstep(length(to)-1.,length(to),dist);
    }
   }else if(E.x> -11.15&&E.y> -10.&&E.z>.5&&E.x<11.3)c+=fogLight(E,D,dist)*.81;
   else if(E.x< -11.15&&E.z>4.){
    c+=vec3(.95,.43,.21)*beam(E,D,dist,vec3(-23.,0.,7.8),vec3(1.,.28,-.38),.084)*.54;
   }
  }
  frag=vec4(sqrt(max(c,vec3(0.))/(.87+max(c,vec3(0.)))),opacity);
  return;
 }
`
