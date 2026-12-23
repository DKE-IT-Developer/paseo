# Expo's View() DSL registers this view under its class name and builds it through
# reflection on the (Context) constructor. expo-modules-core keeps both for ExpoView
# subclasses only, and this view extends ReactViewGroup.
-keep class sh.paseo.keyboard.HardwareKeyboardSubmitView {
  public <init>(android.content.Context);
}
