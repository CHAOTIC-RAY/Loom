package com.chaosstudio.loom;

public final class LoomReleasePolicyTest {
 public static void main(String[] args){
  expect(LoomReleasePolicy.newer("0.1.10","0.1.9"));
  expect(!LoomReleasePolicy.newer("0.1.7","0.1.7"));
  expect(!LoomReleasePolicy.newer("0.1.9","0.1.10"));
  expect(!LoomReleasePolicy.newer("99999999.0.0","0.1.7"));
  expect(LoomReleasePolicy.urlForTag("v0.1.8").equals("https://github.com/CHAOTIC-RAY/Loom/releases/download/v0.1.8/Loom.apk"));
  for(String bad:new String[]{"0.1.8","v0.1.8-rc.1","v0.1.8/../other","//attacker.example","v0.1.8%2Ffoo","v0.1.8+build"}){
   expect(LoomReleasePolicy.urlForTag(bad)==null);
  }
  System.out.println("Release policy verifies stable versions, downgrades, and the exact official APK asset URL.");
 }
 private static void expect(boolean value){if(!value)throw new AssertionError("Release policy");}
}
