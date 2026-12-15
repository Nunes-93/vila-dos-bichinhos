package br.com.viladasmoedinhas.app;

import android.os.Build;
import android.os.Bundle;
import android.view.Display;
import android.view.WindowManager;
import androidx.core.view.WindowCompat;
import androidx.core.view.WindowInsetsCompat;
import androidx.core.view.WindowInsetsControllerCompat;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {

    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(LanPlugin.class);
        registerPlugin(ScreenPlugin.class);
        registerPlugin(AtualizarPlugin.class);
        super.onCreate(savedInstanceState);
        // Tela acesa: quem decide é o jogo (ScreenPlugin), só na partida e nas salas.
        preferSixtyHz();
        hideSystemBars();
    }

    /**
     * Celulares e tablets de 90/120/144 Hz: pede 60 Hz enquanto o jogo está aberto. Para um jogo de
     * tabuleiro fica igualmente liso, e desenhar metade dos quadros esquenta menos e gasta menos bateria.
     */
    private void preferSixtyHz() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.M) return;
        Display display = getWindowManager().getDefaultDisplay();
        Display.Mode current = display.getMode();
        Display.Mode sixty = null;
        for (Display.Mode m : display.getSupportedModes()) {
            if (m.getPhysicalWidth() != current.getPhysicalWidth() || m.getPhysicalHeight() != current.getPhysicalHeight()) continue;
            if (Math.abs(m.getRefreshRate() - 60f) < 1f) sixty = m;
        }
        if (sixty == null || Math.abs(current.getRefreshRate() - 60f) < 1f) return;
        WindowManager.LayoutParams lp = getWindow().getAttributes();
        lp.preferredDisplayModeId = sixty.getModeId();
        getWindow().setAttributes(lp);
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemBars();
    }

    /** Tela cheia: esconde as barras do sistema (aparecem por um instante ao deslizar da borda). */
    private void hideSystemBars() {
        WindowCompat.setDecorFitsSystemWindows(getWindow(), false);
        // Usa a tela toda, inclusive ao lado de câmera/notch; o CSS respeita as áreas seguras.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.P) {
            getWindow().getAttributes().layoutInDisplayCutoutMode =
                WindowManager.LayoutParams.LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES;
        }
        WindowInsetsControllerCompat controller = WindowCompat.getInsetsController(getWindow(), getWindow().getDecorView());
        controller.hide(WindowInsetsCompat.Type.systemBars());
        controller.setSystemBarsBehavior(WindowInsetsControllerCompat.BEHAVIOR_SHOW_TRANSIENT_BARS_BY_SWIPE);
    }
}
