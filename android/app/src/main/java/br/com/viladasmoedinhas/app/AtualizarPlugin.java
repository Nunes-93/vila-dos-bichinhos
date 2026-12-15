package br.com.viladasmoedinhas.app;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * Atualizar sem sair do jogo: baixa o APK novo aqui dentro e entrega para o instalador do
 * Android. A pessoa toca uma vez e só confirma a instalação.
 *
 * O jogo continua funcionando sem nada disto: se qualquer passo falhar, o lado do TypeScript
 * volta para o jeito antigo (abrir o link no navegador).
 */
@CapacitorPlugin(name = "Atualizar")
public class AtualizarPlugin extends Plugin {

    /** Só aceita baixar do nosso próprio repositório. */
    private static final String ORIGEM = "https://github.com/Nunes-93/vila-das-moedinhas/";
    private static final String ARQUIVO = "vila-dos-bichinhos.apk";
    /** Um APK nosso tem uns 4 MB; mais que isto é coisa errada. */
    private static final long LIMITE = 200L * 1024 * 1024;

    /**
     * O Android deixa este app instalar outro? (Em Android 8 ou mais novo é uma permissão que
     * a pessoa liga à mão, uma vez só, nas configurações.)
     */
    @PluginMethod
    public void podeInstalar(PluginCall call) {
        JSObject r = new JSObject();
        r.put("pode", temPermissao());
        call.resolve(r);
    }

    /** Abre a tela do Android onde se liga "permitir instalar apps deste aplicativo". */
    @PluginMethod
    public void pedirPermissao(PluginCall call) {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) {
            call.resolve();
            return;
        }
        try {
            Intent i = new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getContext().getPackageName()));
            i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            getContext().startActivity(i);
            call.resolve();
        } catch (Exception e) {
            call.reject("não deu para abrir a tela de permissão", e);
        }
    }

    /**
     * Baixa o APK e abre o instalador do Android. Vai avisando o quanto já baixou pelo evento
     * "progresso" ({ pct: 0 a 100 }).
     */
    @PluginMethod
    public void baixarEInstalar(PluginCall call) {
        final String url = call.getString("url", "");
        if (url == null || !url.startsWith(ORIGEM)) {
            call.reject("este link não é do jogo");
            return;
        }
        if (!temPermissao()) {
            call.reject("o Android ainda não deixa instalar por aqui");
            return;
        }
        new Thread(() -> {
            File destino = new File(getContext().getCacheDir(), ARQUIVO);
            try {
                baixar(url, destino);
            } catch (Exception e) {
                // Pela metade não serve para nada: apaga para não ocupar espaço nem instalar lixo.
                if (destino.exists() && !destino.delete()) destino.deleteOnExit();
                call.reject("não deu para baixar", e);
                return;
            }
            try {
                abrirInstalador(destino);
            } catch (Exception e) {
                call.reject("não deu para abrir o instalador", e);
                return;
            }
            JSObject r = new JSObject();
            r.put("ok", true);
            call.resolve(r);
        }, "baixar-atualizacao").start();
    }

    // -------------------------------------------------------------------------

    private boolean temPermissao() {
        if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return true;
        return getContext().getPackageManager().canRequestPackageInstalls();
    }

    private void baixar(String url, File destino) throws Exception {
        HttpURLConnection con = null;
        String atual = url;
        // O link do GitHub sempre manda para outro endereço; o Java não segue sozinho quando
        // muda de servidor, então a gente segue na mão (com limite, para não rodar em círculo).
        for (int pulo = 0; pulo < 5; pulo++) {
            con = (HttpURLConnection) new URL(atual).openConnection();
            con.setInstanceFollowRedirects(false);
            con.setConnectTimeout(15000);
            con.setReadTimeout(30000);
            con.connect();
            int codigo = con.getResponseCode();
            if (codigo == 301 || codigo == 302 || codigo == 303 || codigo == 307 || codigo == 308) {
                String proximo = con.getHeaderField("Location");
                con.disconnect();
                if (proximo == null) throw new Exception("o servidor mandou para lugar nenhum");
                if (!proximo.startsWith("https://")) throw new Exception("link inseguro");
                atual = proximo;
                continue;
            }
            if (codigo != 200) throw new Exception("o servidor respondeu " + codigo);
            break;
        }
        if (con == null) throw new Exception("não deu para ligar no servidor");
        long total = con.getContentLengthLong();
        if (total > LIMITE) throw new Exception("arquivo grande demais");
        long feito = 0;
        int ultimoAviso = -1;
        try (InputStream entra = con.getInputStream(); FileOutputStream sai = new FileOutputStream(destino)) {
            byte[] pedaco = new byte[64 * 1024];
            int lidos;
            while ((lidos = entra.read(pedaco)) != -1) {
                sai.write(pedaco, 0, lidos);
                feito += lidos;
                if (feito > LIMITE) throw new Exception("arquivo grande demais");
                int pct = total > 0 ? (int) ((feito * 100) / total) : -1;
                if (pct != ultimoAviso) {
                    ultimoAviso = pct;
                    JSObject aviso = new JSObject();
                    aviso.put("pct", pct);
                    notifyListeners("progresso", aviso);
                }
            }
            sai.getFD().sync();
        } finally {
            con.disconnect();
        }
        if (destino.length() == 0) throw new Exception("veio vazio");
    }

    private void abrirInstalador(File arquivo) {
        Context ctx = getContext();
        Uri uri = FileProvider.getUriForFile(ctx, ctx.getPackageName() + ".fileprovider", arquivo);
        Intent i = new Intent(Intent.ACTION_VIEW);
        i.setDataAndType(uri, "application/vnd.android.package-archive");
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
        Activity a = getActivity();
        if (a != null) a.runOnUiThread(() -> ctx.startActivity(i));
        else ctx.startActivity(i);
    }
}
