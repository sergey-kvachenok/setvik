# What KeptFile writes is read by the next build of the app too, by the names of its classes and of their fields.
-keep class app.setvik.** implements java.io.Serializable { *; }
