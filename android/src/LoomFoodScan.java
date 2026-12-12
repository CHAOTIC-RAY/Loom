package com.chaosstudio.loom;

import android.content.*;
import android.graphics.*;
import android.media.ExifInterface;
import android.net.Uri;
import android.os.Build;
import android.provider.MediaStore;
import java.io.*;
import java.util.Objects;

/** One user-initiated picker or camera operation, processed and resized locally. */
final class LoomFoodScan {
 static final int REQUEST=16;
 static final int MAX_JPEG=6*1024*1024;
 static final long MAX_PIXELS=80000000L;
 private static final int MAX_IMAGE=16*1024*1024, MAX_EDGE=2500;
 static final String CAMERA_SUFFIX=".foodscan";
 final String id;
 private File capture;
 private Uri cameraUri;
 LoomFoodScan(String id){this.id=Objects.requireNonNull(id);}
 Intent open(Context context,boolean camera)throws IOException{
  if(!camera)return new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*")
   .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
  capture=File.createTempFile("food-scan-", ".jpg",context.getCacheDir());
  cameraUri=new Uri.Builder().scheme("content").authority(context.getPackageName()+CAMERA_SUFFIX).appendPath(capture.getName()).build();
  LoomFoodScanFile.offer(cameraUri,capture);
  Intent intent=new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT,cameraUri);
  intent.setClipData(ClipData.newRawUri("Loom scan capture",cameraUri));
  return intent.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION|Intent.FLAG_GRANT_READ_URI_PERMISSION);
 }
 private InputStream source(Context context,Intent result)throws IOException{
  if(capture!=null)return new FileInputStream(capture);
  Uri uri=result==null?null:result.getData();
  if(uri==null||!"content".equals(uri.getScheme()))throw new IOException();
  InputStream in=context.getContentResolver().openInputStream(uri);
  if(in==null)throw new IOException();
  return in;
 }
 byte[] image(Context context,Intent result)throws IOException{return image(context,result,MAX_EDGE,MAX_JPEG);}
 byte[] image(Context context,Intent result,int requestedEdge,int jpegLimit)throws IOException{
  int maxEdge=Math.min(MAX_EDGE,Math.max(320,requestedEdge));
  int cap=Math.min(MAX_JPEG,Math.max(64*1024,jpegLimit));
  byte[] raw;
  try(InputStream in=source(context,result);ByteArrayOutputStream bytes=new ByteArrayOutputStream()){
   byte[] buffer=new byte[16384];int written;
   while((written=in.read(buffer))!=-1){
    if(written>MAX_IMAGE-bytes.size())throw new IOException();
    bytes.write(buffer,0,written);
   }
   raw=bytes.toByteArray();
  }
  Bitmap bitmap=Build.VERSION.SDK_INT>=28?ImageApi28.decode(raw,maxEdge):decodeOreo(raw,maxEdge);
  if(bitmap==null)throw new IOException();
  try(ByteArrayOutputStream output=new ByteArrayOutputStream()){
   for(int quality:new int[]{84,72,58,45}){
    output.reset();
    if(bitmap.compress(Bitmap.CompressFormat.JPEG,quality,output)&&output.size()<=cap)return output.toByteArray();
   }
   throw new IOException();
  }finally{bitmap.recycle();}
 }
 private static boolean validDimensions(int w,int h){return w>0&&h>0&&(long)w*h<=MAX_PIXELS;}
 private static Bitmap decodeOreo(byte[] raw,int maxEdge)throws IOException{
  BitmapFactory.Options bounds=new BitmapFactory.Options();bounds.inJustDecodeBounds=true;
  BitmapFactory.decodeByteArray(raw,0,raw.length,bounds);
  if(!validDimensions(bounds.outWidth,bounds.outHeight))throw new IOException();
  BitmapFactory.Options options=new BitmapFactory.Options();
  options.inSampleSize=1;
  while(Math.max(bounds.outWidth,bounds.outHeight)/options.inSampleSize>maxEdge)options.inSampleSize*=2;
  Bitmap image=BitmapFactory.decodeByteArray(raw,0,raw.length,options);
  if(image==null)return null;
  Matrix m=new Matrix();
  try {
   int orientation=new ExifInterface(new ByteArrayInputStream(raw)).getAttributeInt(ExifInterface.TAG_ORIENTATION,ExifInterface.ORIENTATION_NORMAL);
   switch(orientation){
    case ExifInterface.ORIENTATION_FLIP_HORIZONTAL:m.setScale(-1,1);break;
    case ExifInterface.ORIENTATION_FLIP_VERTICAL:m.setScale(1,-1);break;
    case ExifInterface.ORIENTATION_ROTATE_90:m.setRotate(90);break;
    case ExifInterface.ORIENTATION_ROTATE_180:m.setRotate(180);break;
    case ExifInterface.ORIENTATION_ROTATE_270:m.setRotate(270);break;
    case ExifInterface.ORIENTATION_TRANSPOSE:m.setRotate(90);m.postScale(-1,1);break;
    case ExifInterface.ORIENTATION_TRANSVERSE:m.setRotate(-90);m.postScale(-1,1);break;
    default:return image;
   }
  }catch(IOException ignored){return image;}
  Bitmap changed=Bitmap.createBitmap(image,0,0,image.getWidth(),image.getHeight(),m,true);
  if(image!=changed)image.recycle();
  return changed;
 }
 void close(Context context){
  if(cameraUri!=null){
   try{context.revokeUriPermission(cameraUri,Intent.FLAG_GRANT_WRITE_URI_PERMISSION|Intent.FLAG_GRANT_READ_URI_PERMISSION);}catch(SecurityException ignored){}
   LoomFoodScanFile.remove(cameraUri);
  }
  if(capture!=null)capture.delete();
 }
 static void prune(Context context){
  File[] old=context.getCacheDir().listFiles((dir,name)->name.matches("food-scan-[0-9]+\\.jpg"));
  long now=System.currentTimeMillis();
  if(old!=null)for(File f:old)if(now-f.lastModified()>3600000L)f.delete();
 }
 private static class ImageApi28 {
  static Bitmap decode(byte[] raw,int maxEdge)throws IOException{
   return ImageDecoder.decodeBitmap(ImageDecoder.createSource(java.nio.ByteBuffer.wrap(raw)),(decoder,info,source)->{
    int w=info.getSize().getWidth(),h=info.getSize().getHeight();
    if(!validDimensions(w,h))throw new IllegalArgumentException("Unsupported scan image size");
    double ratio=Math.min(1,(double)maxEdge/Math.max(w,h));
    decoder.setTargetSize(Math.max(1,(int)Math.round(w*ratio)),Math.max(1,(int)Math.round(h*ratio)));
    decoder.setAllocator(ImageDecoder.ALLOCATOR_SOFTWARE);
   });
  }
 }
}
