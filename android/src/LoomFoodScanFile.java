package com.chaosstudio.loom;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.File;
import java.io.FileNotFoundException;

/** Only the exact URI granted to a launched system camera can be opened. */
public final class LoomFoodScanFile extends ContentProvider {
 private static Uri active;
 private static File target;
 static synchronized void offer(Uri u,File f){active=u;target=f;}
 static synchronized void remove(Uri u){if(u.equals(active)){active=null;target=null;}}
 private static synchronized File fileFor(Uri u)throws FileNotFoundException{
  if(active==null||!active.equals(u)||target==null||!target.isFile())throw new FileNotFoundException();
  return target;
 }
 @Override public boolean onCreate(){return true;}
 @Override public String getType(Uri u){
  try{fileFor(u);return "image/jpeg";}catch(FileNotFoundException e){return null;}
 }
 @Override public ParcelFileDescriptor openFile(Uri u,String mode)throws FileNotFoundException{
  if(!"w".equals(mode)&&!"wt".equals(mode)&&!"rw".equals(mode)&&!"rwt".equals(mode)&&!"r".equals(mode))throw new FileNotFoundException();
  return ParcelFileDescriptor.open(fileFor(u),ParcelFileDescriptor.parseMode(mode));
 }
 @Override public Cursor query(Uri u,String[] projection,String selection,String[] args,String sort){
  String[] cols=projection==null?new String[]{OpenableColumns.DISPLAY_NAME,OpenableColumns.SIZE}:projection;
  MatrixCursor result=new MatrixCursor(cols,1);
  try{
   File f=fileFor(u);Object[] row=new Object[cols.length];
   for(int i=0;i<cols.length;i++){
    if(OpenableColumns.DISPLAY_NAME.equals(cols[i]))row[i]="loom-scan.jpg";
    if(OpenableColumns.SIZE.equals(cols[i]))row[i]=f.length();
   }
   result.addRow(row);
  }catch(FileNotFoundException ignored){}
  return result;
 }
 @Override public Uri insert(Uri u,ContentValues values){throw new UnsupportedOperationException();}
 @Override public int delete(Uri u,String selection,String[] args){throw new UnsupportedOperationException();}
 @Override public int update(Uri u,ContentValues values,String selection,String[] args){throw new UnsupportedOperationException();}
}
