package com.edhtournaments.lifecounter;

import android.os.Bundle;
import android.view.WindowManager;
import androidx.activity.EdgeToEdge;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        registerPlugin(GoogleLoginPlugin.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        // El teléfono queda en la mesa durante toda la partida.
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (!hasFocus) return;
        // Pantalla completa: las barras del sistema aparecen un momento al deslizar desde el borde.
        WindowInsetsControllerCompat bars = WindowCompat.getInsetsController(
            getWindow(),
            getWindow().getDecorView()
        );
        bars.setSystemBarsBehavior(
            WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE
        );
        bars.hide(WindowInsetsCompat.Type.systemBars());
    }
}
