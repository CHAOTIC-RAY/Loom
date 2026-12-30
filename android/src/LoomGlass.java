package com.chaosstudio.loom;

import android.graphics.RenderEffect;
import android.graphics.RuntimeShader;
import android.view.View;

// Loaded only on API 33+. The WebView remains the sole owner of touch and accessibility.
final class LoomGlass {
 private static final String SOURCE =
  "uniform shader content; uniform float4 bounds; uniform float rim;"+
  "half4 main(float2 xy) {"+
  " float2 p=xy-bounds.xy; float r=bounds.w;"+
  " float2 axis=float2(clamp(p.x,r-bounds.z,bounds.z-r),0.0);"+
  " float2 v=p-axis; float d=length(v); float inset=r-d;"+
  " if(inset<=0.0 || inset>=rim) return content.eval(xy);"+
  " float2 n=v/max(d,0.001); float t=inset/rim;"+
  " float bevel=4.0*t*(1.0-t);"+
  " half4 c=content.eval(xy-n*(rim*0.32*bevel));"+
  " float light=dot(n,float2(-0.6,-0.8));"+
  " float edge=(1.0-smoothstep(0.02,0.38,t))*smoothstep(0.0,0.08,t);"+
  " float shine=pow(abs(light),4.0)*edge*0.52;"+
  " return half4(mix(c.rgb,half3(c.a),half(shine))*(1.0-half(0.065*bevel)),c.a);"+
  "}";
 private RuntimeShader lens;
 private boolean failed;
 void apply(View view,float x,float y,float w,float h){
  if(failed)return;
  if(!(x>=0 && y>=0 && w>h && h>0 && x+w<=1.001f && y+h<=1.001f)
     || !view.isHardwareAccelerated() || view.getWidth()==0 || view.getHeight()==0){
   view.setRenderEffect(null);return;
  }
  try{
   if(lens==null)lens=new RuntimeShader(SOURCE);
   float width=view.getWidth(),height=view.getHeight();
   lens.setFloatUniform("bounds",(x+w/2)*width,(y+h/2)*height,w*width/2,h*height/2);
   lens.setFloatUniform("rim",Math.min(h*height*.09f,5f*view.getResources().getDisplayMetrics().density));
   view.setRenderEffect(RenderEffect.createRuntimeShaderEffect(lens,"content"));
  }catch(RuntimeException error){
   failed=true;view.setRenderEffect(null);
   android.util.Log.w("LoomGlass","Using the compatible glass renderer",error);
  }
 }
}
