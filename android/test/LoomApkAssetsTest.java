package com.chaosstudio.loom;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.InputStream;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.Arrays;
import java.util.HashMap;
import java.util.Map;
import java.util.stream.Stream;
import java.util.zip.ZipEntry;
import java.util.zip.ZipFile;

public final class LoomApkAssetsTest {
 private static void require(boolean condition,String failure){if(!condition)throw new AssertionError(failure);}
 private static int collect(Map<String,Path> sources,Path root,String prefix)throws Exception{
  int size=sources.size();
  try(Stream<Path> files=Files.walk(root)){
   files.filter(Files::isRegularFile).forEach(p->sources.put(prefix+
     root.relativize(p).toString().replace(File.separatorChar,'/'),p));
  }
  return sources.size()-size;
 }
 public static void main(String[] args)throws Exception{
  require(args.length==2||args.length==3||(args.length==4&&"firebase".equals(args[3])),"Usage: signed.apk web-dist-directory [night-sound-directory [firebase]]");
  Map<String,Path> sources=new HashMap<>();
  collect(sources,Paths.get(args[1]),"assets/web/");
  if(args.length>=3)require(collect(sources,Paths.get(args[2]),"assets/night-sounds/")>0,"No native Night Sounds assets");
  for(String core:new String[]{"index.html","main.js","loom.css","knowledge-catalog.json"}){
   Path required=sources.get("assets/web/"+core);
   require(required!=null&&Files.size(required)>0,"Empty or missing web source "+core);
  }
  int actual=0;
  try(ZipFile zip=new ZipFile(args[0])){
   // This checks raw names. Python zipfile on Windows normalizes backslashes
   // to slashes, hiding the exact bug in Windows-produced Loom 0.1.22.
   for(java.util.Enumeration<? extends ZipEntry> files=zip.entries();files.hasMoreElements();){
    ZipEntry entry=files.nextElement();
    String name=entry.getName();
    require(name.indexOf((char)92)<0,"Literal backslash in APK path: "+name);
    if(entry.isDirectory()||!name.startsWith("assets/"))continue;
    if(args.length==4&&("assets/dexopt/baseline.prof".equals(name)||"assets/dexopt/baseline.profm".equals(name))){
     require(entry.getSize()>0,"Empty Android performance profile: "+name);
     continue;
    }
    Path source=sources.remove(name);
    require(source!=null,"Unexpected APK asset: "+name);
    byte[] expected=Files.readAllBytes(source);
    require(entry.getSize()==expected.length,"Wrong packaged size: "+name);
    try(InputStream in=zip.getInputStream(entry)){
     ByteArrayOutputStream body=new ByteArrayOutputStream();
     byte[] buffer=new byte[8192];
     for(int count;(count=in.read(buffer))!=-1;){
      require(body.size()+count<=expected.length,"Oversized packaged body: "+name);
      body.write(buffer,0,count);
     }
     require(Arrays.equals(expected,body.toByteArray()),"Changed APK asset: "+name);
    }
    actual++;
   }
  }
  require(sources.isEmpty(),"Missing APK assets: "+sources.keySet());
  System.out.println("Signed APK archive has "+actual+" canonical Android asset paths, all byte-for-byte identical to the staged sources.");
 }
}
