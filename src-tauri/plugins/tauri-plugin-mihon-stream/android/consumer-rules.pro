# NewPipe Extractor yansıma (reflection) ve Rhino (JavaScript imza çözücü) kullanır
-keep class org.schabi.newpipe.extractor.** { *; }
-keep class org.mozilla.javascript.** { *; }
-keep class org.mozilla.classfile.** { *; }
-dontwarn org.mozilla.javascript.**
-dontwarn org.mozilla.classfile.**
-dontwarn java.beans.**
-dontwarn javax.script.**

-keep class com.mihon.stream.** { *; }
