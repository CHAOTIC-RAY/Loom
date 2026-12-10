package com.chaosstudio.loom;

import java.net.URL;

public final class LoomReleasePolicyTest {
 public static void main(String[] args)throws Exception{
  expect(LoomReleasePolicy.newer("0.1.10","0.1.9"));
  expect(!LoomReleasePolicy.newer("0.1.7","0.1.7"));
  expect(!LoomReleasePolicy.newer("0.1.9","0.1.10"));
  expect(!LoomReleasePolicy.newer("99999999.0.0","0.1.7"));
  expect(LoomReleasePolicy.urlForTag("v0.1.8").equals("https://github.com/CHAOTIC-RAY/Loom/releases/download/v0.1.8/Loom.apk"));
  for(String bad:new String[]{"0.1.8","v0.1.8-rc.1","v0.1.8/../other","//attacker.example","v0.1.8%2Ffoo","v0.1.8+build"}){
   expect(LoomReleasePolicy.urlForTag(bad)==null);
  }
  expect(!LoomReleasePolicy.allows("android-test-0.1.32",true,false));
  expect(!LoomReleasePolicy.allows("android-test-0.1.32",false,true));
  expect(!LoomReleasePolicy.allows("v0.1.32",true,true));
  expect(LoomReleasePolicy.allows("android-test-0.1.32",true,true));
  expect(LoomReleasePolicy.allows("v0.1.32",false,false));
  expect(LoomReleasePolicy.urlForTag("android-test-0.1.32",true).endsWith("/android-test-0.1.32/Loom.apk"));
  expect(LoomReleasePolicy.urlForTag("v01.1.32",true)==null);
  expect(LoomReleasePolicy.urlForTag("android-test-0.1.32/../v2.0.0",true)==null);
  expect(LoomReleasePolicy.acceptableBuild("0.1.32",33,"0.1.31",32,"0.1.32"));
  expect(!LoomReleasePolicy.acceptableBuild("0.1.32",31,"0.1.31",32,"0.1.32"));
  expect(!LoomReleasePolicy.acceptableBuild("0.1.31",33,"0.1.31",32,"0.1.31"));
  expect(!LoomReleasePolicy.acceptableBuild("0.1.32",33,"0.1.31",32,"0.1.33"));
  expect(!LoomReleasePolicy.acceptableBuild(null,35,"0.1.31",32,"0.1.33"));
  expect(LoomReleasePolicy.validSize(700000));
  expect(!LoomReleasePolicy.validSize(0));
  expect(!LoomReleasePolicy.validSize(LoomReleasePolicy.MAX_APK_BYTES+1));
  expect(LoomReleasePolicy.validDigest(""));
  expect(LoomReleasePolicy.validDigest("sha256:"+new String(new char[64]).replace('\0','a')));
  expect(!LoomReleasePolicy.validDigest("sha1:"+new String(new char[64]).replace('\0','a')));
  String official=LoomReleasePolicy.urlForTag("v0.1.32");
  expect(LoomReleasePolicy.allowedRedirect(new URL(official),official));
  for(String good:new String[]{"https://release-assets.githubusercontent.com/blob?sig=a", "https://objects.githubusercontent.com/blob?sig=a", "https://github-releases.githubusercontent.com/blob?sig=a"}){
   expect(LoomReleasePolicy.allowedRedirect(new URL(good),official));
  }
  for(String rejected:new String[]{"https://github.com/other/repo/releases/download/v0.1.32/Loom.apk","https://user@release-assets.githubusercontent.com/blob",
    "https://release-assets.githubusercontent.com.evil.test/blob","https://release-assets.githubusercontent.com:444/blob",
    "https://release-assets.githubusercontent.com/blob#x","http://release-assets.githubusercontent.com/blob","https://raw.githubusercontent.com/anything"}){
   expect(!LoomReleasePolicy.allowedRedirect(new URL(rejected),official));
  }
  System.out.println("Release policy verifies channels, monotonic version/name codes, metadata bounds and trusted download redirects.");
 }
 private static void expect(boolean value){if(!value)throw new AssertionError("Release policy");}
}
