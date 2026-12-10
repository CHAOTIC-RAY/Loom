package com.chaosstudio.loom;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.File;
import java.io.FileNotFoundException;
import java.util.List;

/** Serves only final private update APKs, to the system installer via a one-URI read grant. */
public final class LoomUpdateFile extends ContentProvider {
 @Override public boolean onCreate(){return true;}
 private File readTarget(Uri uri)throws FileNotFoundException{
  Context context=getContext();
  List<String> path=uri.getPathSegments();
  if(context==null||!"content".equals(uri.getScheme())||!(context.getPackageName()+".updates").equals(uri.getAuthority())||
    uri.getQuery()!=null||uri.getFragment()!=null||path.size()!=2||!"install".equals(path.get(0))||
    !path.get(1).matches(LoomUpdates.FILE_PATTERN))throw new FileNotFoundException();
  File file=new File(LoomUpdates.cache(context),path.get(1));
  if(!file.isFile()||!LoomReleasePolicy.validSize(file.length()))throw new FileNotFoundException();
  return file;
 }
 @Override public ParcelFileDescriptor openFile(Uri uri,String mode)throws FileNotFoundException{
  if(!"r".equals(mode))throw new FileNotFoundException();
  return ParcelFileDescriptor.open(readTarget(uri),ParcelFileDescriptor.MODE_READ_ONLY);
 }
 @Override public String getType(Uri uri){
  try{readTarget(uri);return LoomUpdates.MIME;}catch(FileNotFoundException e){return null;}
 }
 @Override public Cursor query(Uri uri,String[] projection,String selection,String[] args,String sort){
  String[] cols=projection==null?new String[]{OpenableColumns.DISPLAY_NAME,OpenableColumns.SIZE}:projection;
  MatrixCursor result=new MatrixCursor(cols,1);
  try{
   File file=readTarget(uri);Object[] row=new Object[cols.length];
   for(int i=0;i<cols.length;i++){
    if(OpenableColumns.DISPLAY_NAME.equals(cols[i]))row[i]=LoomReleasePolicy.APK;
    if(OpenableColumns.SIZE.equals(cols[i]))row[i]=file.length();
   }
   result.addRow(row);
  }catch(FileNotFoundException ignored){}
  return result;
 }
 @Override public Uri insert(Uri uri,ContentValues values){throw new UnsupportedOperationException();}
 @Override public int delete(Uri uri,String selection,String[] args){throw new UnsupportedOperationException();}
 @Override public int update(Uri uri,ContentValues values,String selection,String[] args){throw new UnsupportedOperationException();}
}
