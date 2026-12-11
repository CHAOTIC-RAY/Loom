package com.chaosstudio.loom;
public final class LoomInviteMapTransportTest {
 public static void main(String[] args){
  String path="https://loom.local/api/invite-map?lat=4.17550&lon=73.50930";
  if(!"https://loom.chaoticstudio.workers.dev/api/invite-map?lat=4.17550&lon=73.50930".equals(LoomInviteMapTransport.remoteUrl(path,"GET",false).toString()))
   throw new AssertionError("Incorrect fixed map route");
  for(String bad:new String[]{path+"&q=private",path+"#fragment",path.replace("loom.local","example.com"),path.replace("/api/invite-map","/api/elsewhere")})
   if(LoomInviteMapTransport.remoteUrl(bad,"GET",false)!=null)throw new AssertionError("Non-map request accepted");
  if(LoomInviteMapTransport.remoteUrl(path,"POST",false)!=null||LoomInviteMapTransport.remoteUrl(path,"GET",true)!=null)throw new AssertionError("Invalid navigation accepted");
  System.out.println("Native map relay accepts only the fixed HTTPS coordinate endpoint.");
 }
}