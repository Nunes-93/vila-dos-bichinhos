package br.com.viladasmoedinhas.app;

import android.app.Activity;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.pm.PackageInstaller;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;
import android.util.Log;
import androidx.core.content.ContextCompat;
import androidx.core.content.FileProvider;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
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
    private static final String ORIGEM = "https://github.com/Nunes-93/vila-dos-bichinhos/";
    private static final String ARQUIVO = "vila-dos-bichinhos.apk";
    /** Um APK nosso tem uns 4 MB; mais que isto é coisa errada. */
    private static final long LIMITE = 200L * 1024 * 1024;
    /** Por onde o instalador do Android volta a falar com a gente (só enquanto o jogo está vivo). */
    private static final String AVISO = "br.com.viladasmoedinhas.app.INSTALADOR";
    /** Número do pedido de confirmação. A resposta não interessa: o jogo é fechado antes dela. */
    private static final int PEDIDO = 7311;
    private static final String TAG = "Atualizar";

    /** O APK já baixado, guardado para o caminho de reserva se a instalação não vingar. */
    private File baixado;
    private BroadcastReceiver receptor;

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
            baixado = destino;
            try {
                instalar(destino);
            } catch (Exception e) {
                // A sessão não abriu: pelo menos entrega o arquivo do jeito antigo.
                try {
                    abrirInstaladorAntigo(destino);
                } catch (Exception e2) {
                    call.reject("não deu para abrir o instalador", e);
                    return;
                }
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

    /**
     * Entrega o APK ao instalador do Android pela PackageInstaller — a mesma porta que a loja
     * usa. Com ela o caminho tem UMA TELA A MENOS: vem direto o "Quer atualizar esse app?", com
     * o nome e o ícone do jogo, por cima do próprio jogo e deitado. Pelo `ACTION_VIEW` ainda
     * passava antes por uma tela de "preparando" do sistema.
     *
     * O que NÃO dá para tirar daqui é a tela do fim ("App instalado — CONCLUÍDO / ABRIR", com o
     * nome técnico do pacote): ela é do instalador do Android. Conferido no emulador com Android
     * 14 — nem a sessão, nem `startActivityForResult` com `EXTRA_RETURN_RESULT`, nem
     * `USER_ACTION_NOT_REQUIRED` fazem ela sumir. Já o jogo fecha sozinho: o Android mata o
     * processo ao trocar o APK.
     */
    private void instalar(File arquivo) throws Exception {
        Context ctx = getContext();
        PackageInstaller pi = ctx.getPackageManager().getPackageInstaller();
        PackageInstaller.SessionParams params = new PackageInstaller.SessionParams(PackageInstaller.SessionParams.MODE_FULL_INSTALL);
        // Dizer de quem é o APK deixa o Android mostrar o nome e o ícone certos na confirmação.
        params.setAppPackageName(ctx.getPackageName());
        // O jogo se atualizando a si mesmo, com a mesma assinatura: do Android 12 em diante dá
        // para pedir que nem precise confirmar. Quando o sistema não aceita, ele simplesmente
        // pede a confirmação como sempre — ou seja, isto nunca piora nada.
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
            params.setRequireUserAction(PackageInstaller.SessionParams.USER_ACTION_NOT_REQUIRED);
        }
        int id = pi.createSession(params);
        try (PackageInstaller.Session sessao = pi.openSession(id)) {
            try (InputStream entra = new FileInputStream(arquivo); OutputStream sai = sessao.openWrite(ARQUIVO, 0, arquivo.length())) {
                byte[] pedaco = new byte[64 * 1024];
                int lidos;
                while ((lidos = entra.read(pedaco)) != -1) sai.write(pedaco, 0, lidos);
                sessao.fsync(sai);
            }
            sessao.commit(recado().getIntentSender());
        } catch (Exception e) {
            pi.abandonSession(id);
            throw e;
        }
    }

    /**
     * O endereço de volta que a gente dá ao instalador. Ele responde duas coisas que importam:
     * "falta a pessoa confirmar" (aí a gente abre a confirmação) e "não deu" (aí a gente tenta
     * pelo jeito antigo, para a atualização nunca ficar pior do que era).
     */
    private PendingIntent recado() {
        Context ctx = getContext();
        if (receptor == null) {
            receptor = new BroadcastReceiver() {
                @Override
                public void onReceive(Context c, Intent intent) {
                    int status = intent.getIntExtra(PackageInstaller.EXTRA_STATUS, PackageInstaller.STATUS_FAILURE);
                    Log.i(TAG, "instalador respondeu status=" + status + " " + intent.getStringExtra(PackageInstaller.EXTRA_STATUS_MESSAGE));
                    if (status == PackageInstaller.STATUS_PENDING_USER_ACTION) {
                        Intent confirmar = intent.getParcelableExtra(Intent.EXTRA_INTENT);
                        if (confirmar != null) confirmar(confirmar);
                        return;
                    }
                    // Sucesso não precisa de nada: o Android fecha o jogo ao trocar o APK.
                    if (status == PackageInstaller.STATUS_SUCCESS || baixado == null) return;
                    try {
                        abrirInstaladorAntigo(baixado);
                    } catch (Exception ignorado) {
                        // Nem pelo jeito antigo: o botão continua lá para tentar de novo.
                    }
                }
            };
            ContextCompat.registerReceiver(ctx, receptor, new IntentFilter(AVISO), ContextCompat.RECEIVER_NOT_EXPORTED);
        }
        // O instalador escreve o recado dentro deste aviso, então ele precisa ser "mutável".
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) flags |= PendingIntent.FLAG_MUTABLE;
        Intent i = new Intent(AVISO).setPackage(ctx.getPackageName());
        return PendingIntent.getBroadcast(ctx, 0, i, flags);
    }

    /**
     * Pede a confirmação do Android — pela JANELA do jogo e ESPERANDO a resposta.
     *
     * Pelo caminho de dentro do jogo a confirmação abre por cima do jogo, deitada, em vez de
     * virar uma tarefa solta do sistema. O `EXTRA_RETURN_RESULT` pede ao instalador que devolva
     * o resultado para quem chamou — ele não evita a tela do fim neste Android (foi conferido),
     * mas é o certo a pedir e não custa nada.
     *
     * Sem janela não dá para esperar: aí vai do jeito solto mesmo, que ao menos instala.
     */
    private void confirmar(Intent i) {
        Activity a = getActivity();
        if (a == null) {
            Log.w(TAG, "sem janela: abrindo a confirmacao solta");
            abrir(i);
            return;
        }
        // O pedido de "me devolve o resultado": é por ele que o instalador do Android escolhe
        // entre responder para quem pediu e abrir a tela dele de "App instalado".
        i.putExtra(Intent.EXTRA_RETURN_RESULT, true);
        a.runOnUiThread(() -> {
            try {
                // Sem FLAG_ACTIVITY_NEW_TASK: em tarefa nova o Android responde "cancelado" na hora.
                Log.i(TAG, "pedindo a confirmacao esperando resposta");
                a.startActivityForResult(i, PEDIDO);
            } catch (Exception e) {
                Log.w(TAG, "nao deu para esperar resposta: " + e);
                abrir(i);
            }
        });
    }

    /** Caminho de reserva: o instalador de sempre, com o arquivo que já está baixado. */
    private void abrirInstaladorAntigo(File arquivo) {
        Context ctx = getContext();
        Uri uri = FileProvider.getUriForFile(ctx, ctx.getPackageName() + ".fileprovider", arquivo);
        Intent i = new Intent(Intent.ACTION_VIEW);
        i.setDataAndType(uri, "application/vnd.android.package-archive");
        i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        abrir(i);
    }

    /** Abre uma tela do sistema pela janela do jogo (ou solta, se o jogo já não tiver janela). */
    private void abrir(Intent i) {
        Context ctx = getContext();
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        Activity a = getActivity();
        if (a != null) a.runOnUiThread(() -> ctx.startActivity(i));
        else ctx.startActivity(i);
    }

    @Override
    protected void handleOnDestroy() {
        if (receptor != null) {
            try {
                getContext().unregisterReceiver(receptor);
            } catch (Exception ignorado) {
                // Já tinha saído: não é problema.
            }
            receptor = null;
        }
        super.handleOnDestroy();
    }
}
