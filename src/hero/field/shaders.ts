// 3D simplex noise — Ashima Arts / Stefan Gustavson (MIT).
const SIMPLEX = /* glsl */ `
vec3 mod289(vec3 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 mod289(vec4 x){return x-floor(x*(1.0/289.0))*289.0;}
vec4 permute(vec4 x){return mod289(((x*34.0)+10.0)*x);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0);
  const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy));
  vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz);
  vec3 l=1.0-g;
  vec3 i1=min(g.xyz,l.zxy);
  vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx;
  vec3 x2=x0-i2+C.yyy;
  vec3 x3=x0-D.yyy;
  i=mod289(i);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=0.142857142857;
  vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z);
  vec4 x_=floor(j*ns.z);
  vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy;
  vec4 y=y_*ns.x+ns.yyyy;
  vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy);
  vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0;
  vec4 s1=floor(b1)*2.0+1.0;
  vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy;
  vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x);
  vec3 p1=vec3(a0.zw,h.y);
  vec3 p2=vec3(a1.xy,h.z);
  vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x;p1*=norm.y;p2*=norm.z;p3*=norm.w;
  vec4 m=max(0.5-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0);
  m=m*m;
  return 105.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}
// Divergence-free 2D flow: curl of a scalar noise potential.
vec2 curl2(vec2 p, float t){
  const float e=0.01;
  float n1=snoise(vec3(p.x,p.y+e,t));
  float n2=snoise(vec3(p.x,p.y-e,t));
  float n3=snoise(vec3(p.x+e,p.y,t));
  float n4=snoise(vec3(p.x-e,p.y,t));
  return vec2(n1-n2,-(n3-n4))/(2.0*e);
}
float hash12(vec2 p){
  vec3 p3=fract(vec3(p.xyx)*0.1031);
  p3+=dot(p3,p3.yzx+33.33);
  return fract((p3.x+p3.y)*p3.z);
}
`;

const SIM_UNIFORMS = /* glsl */ `
uniform float uTime;
uniform float uDt;
uniform vec2 uPointer;
uniform vec2 uPointerVel;
uniform float uPointerActive;
uniform float uIntensity;
uniform float uAspect;
uniform float uXScale;
uniform float uScrollVel;
`;

/** Velocity: follow the curl-noise field, magnetic pointer (ring pull, core push, swirl, wake), damping. */
export const velocityShader = /* glsl */ `
${SIM_UNIFORMS}
${SIMPLEX}
void main(){
  vec2 uv=gl_FragCoord.xy/resolution.xy;
  vec2 pos=texture2D(texturePosition,uv).xy;
  vec2 vel=texture2D(textureVelocity,uv).xy;

  vec2 flow=curl2(pos*0.9,uTime*0.08)*0.16;
  vel+=(flow*uIntensity-vel)*1.6*uDt;

  vec2 d=uPointer-pos;
  float r2=dot(d,d);
  vec2 dir=d/sqrt(r2+1e-5);
  vec2 tangent=vec2(-dir.y,dir.x);
  float pull=1.8*exp(-r2/0.15);
  float push=4.0*exp(-r2/0.004);
  float swirl=1.2*exp(-r2/0.06);
  // Wake: particles near the cursor are dragged toward its velocity, so moving stirs the field.
  float wake=exp(-r2/0.08);
  vel+=uPointerActive*((dir*(pull-push)+tangent*swirl)*uDt+(uPointerVel-vel)*wake*6.0*uDt);

  // Scroll drag: the page content moves at uScrollVel; pull particles toward 35% of it.
  // 2.5/s is the combined flow-follow + damping rate, so that is the steady state.
  vel.y+=uScrollVel*0.35*2.5*uDt;

  vel*=exp(-0.9*uDt);
  gl_FragColor=vec4(vel,0.0,1.0);
}
`;

/** Position: integrate, wrap at the edges, and slowly respawn so clumps dissolve. */
export const positionShader = /* glsl */ `
${SIM_UNIFORMS}
${SIMPLEX}
void main(){
  vec2 uv=gl_FragCoord.xy/resolution.xy;
  vec4 data=texture2D(texturePosition,uv);
  vec2 vel=texture2D(textureVelocity,uv).xy;
  // uXScale != 1 for one frame after the aspect changes, so particles fill the new width.
  vec2 pos=vec2(data.x*uXScale,data.y)+vel*uDt;

  vec2 bounds=vec2(uAspect,1.0)+0.05;
  pos=mod(pos+bounds,2.0*bounds)-bounds;

  float h=hash12(uv*1000.0+uTime);
  if(h<uDt*0.03){
    pos=(vec2(hash12(uv+uTime*1.3),hash12(uv.yx-uTime*0.7))*2.0-1.0)*vec2(uAspect,1.0);
  }
  gl_FragColor=vec4(pos,data.zw);
}
`;

export const renderVertexShader = /* glsl */ `
uniform sampler2D texturePosition;
uniform sampler2D textureVelocity;
uniform float uAspect;
uniform float uSize;
attribute vec2 reference;
varying float vSpeed;
varying float vY;
varying float vSeed;
void main(){
  vec2 pos=texture2D(texturePosition,reference).xy;
  vec2 vel=texture2D(textureVelocity,reference).xy;
  vSpeed=length(vel);
  vY=pos.y;
  vSeed=fract(sin(dot(reference,vec2(12.9898,78.233)))*43758.5453);
  gl_Position=vec4(pos.x/uAspect,pos.y,0.0,1.0);
  gl_PointSize=uSize*(0.6+0.8*vSeed);
}
`;

export const renderFragmentShader = /* glsl */ `
uniform vec3 uC0;
uniform vec3 uC1;
uniform vec3 uC2;
uniform float uAlpha;
varying float vSpeed;
varying float vY;
varying float vSeed;
void main(){
  vec2 c=gl_PointCoord-0.5;
  float d=length(c);
  if(d>0.5) discard;
  float soft=smoothstep(0.5,0.1,d);
  float t=clamp(0.5-vY*0.45+(vSeed-0.5)*0.3,0.0,1.0);
  vec3 col=t<0.5?mix(uC0,uC1,t*2.0):mix(uC1,uC2,t*2.0-1.0);
  float energy=clamp(vSpeed*6.0,0.0,1.0);
  col=mix(col,vec3(1.0),energy*0.35);
  float a=uAlpha*soft*(0.45+0.55*energy+0.3*vSeed);
  gl_FragColor=vec4(col*a,a); // premultiplied
}
`;
