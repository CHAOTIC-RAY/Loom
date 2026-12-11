package com.chaosstudio.loom;

import android.animation.ValueAnimator;
import android.content.Context;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.Paint;
import android.os.SystemClock;
import android.view.View;

/** Theme-matched startup cover. Main owns readiness, errors and retries. */
final class LoomBootStitch extends View {
 private final Paint paint=new Paint(Paint.ANTI_ALIAS_FLAG);
 private final int dim,bright,label;
 private final float density;
 private final long started=SystemClock.uptimeMillis();

 // Mirrors Loom's Paper/Accent/Quiet tokens and muted thread blend on the web.
 static int background(boolean dark){return dark?0xff1a101b:0xfff9f4ea;}
 LoomBootStitch(Context context,boolean dark){
  super(context);
  density=getResources().getDisplayMetrics().density;
  setBackgroundColor(background(dark));
  bright=dark?0xffffafd3:0xff913e62;
  dim=color(background(dark),bright,.32f);
  label=dark?0xffe2bcd3:0xff695861;
  setImportantForAccessibility(IMPORTANT_FOR_ACCESSIBILITY_YES);
  setContentDescription("Loading Loom");
 }
 private static float smooth(float v){
  float t=Math.max(0f,Math.min(1f,v));
  return t*t*(3f-2f*t);
 }
 private static int color(int a,int b,float t){
  return Color.rgb(Math.round(Color.red(a)+(Color.red(b)-Color.red(a))*t),
   Math.round(Color.green(a)+(Color.green(b)-Color.green(a))*t),
   Math.round(Color.blue(a)+(Color.blue(b)-Color.blue(a))*t));
 }
 @Override protected void onDraw(Canvas canvas){
  super.onDraw(canvas);
  boolean animate=ValueAnimator.areAnimatorsEnabled();
  long age=SystemClock.uptimeMillis()-started;
  canvas.save();
  canvas.translate(getWidth()/2f,getHeight()/2f);
  canvas.scale(density,density);
  for(int row=0;row<2;row++){
   for(int col=0;col<3;col++){
    long elapsed=age-140-col*170-row*250;
    float phase=elapsed<0?0f:(elapsed%1430)/1430f;
    float pulse=animate?smooth(phase/.14f)*(1f-smooth((phase-.14f)/.23f)):0f;
    paint.setColor(color(dim,bright,.1f+.9f*pulse));
    float x=-21+14*col+5*row,y=-16+8*row;
    canvas.drawRoundRect(x,y,x+8.9f,y+3.2f,1.6f,1.6f,paint);
   }
  }
  paint.setColor(label);paint.setTextAlign(Paint.Align.CENTER);
  paint.setTextSize(12.5f*getResources().getConfiguration().fontScale);
  canvas.drawText("Loading\u2026",0,17,paint);
  canvas.restore();
  if(animate&&isShown()&&getWindowVisibility()==VISIBLE)postInvalidateDelayed(33);
 }
 @Override protected void onWindowVisibilityChanged(int visibility){
  super.onWindowVisibilityChanged(visibility);
  if(visibility==VISIBLE)invalidate();
 }
}
