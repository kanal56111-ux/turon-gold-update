package uz.turongold.app;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(GallerySaverPlugin.class);   // tayyor videoni Galereyaga saqlash
        registerPlugin(ApkInstaller.class);         // yangilanishni ilovaning o'zi yuklab o'rnatadi
        super.onCreate(savedInstanceState);
    }
}
