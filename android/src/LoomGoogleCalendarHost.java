package com.chaosstudio.loom;

import android.content.Intent;

/** Android SDK-free compile boundary for the optional Google Calendar adapter. */
public interface LoomGoogleCalendarHost {
 boolean onActivityResult(int request,int result,Intent intent);
 void close();
}
