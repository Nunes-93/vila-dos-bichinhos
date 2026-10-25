package br.com.viladasmoedinhas.app;

import android.content.Context;
import android.net.nsd.NsdManager;
import android.net.nsd.NsdServiceInfo;
import android.net.wifi.WifiManager;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.java_websocket.WebSocket;
import org.java_websocket.client.WebSocketClient;
import org.java_websocket.handshake.ClientHandshake;
import org.java_websocket.handshake.ServerHandshake;
import org.java_websocket.server.WebSocketServer;

import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.NetworkInterface;
import java.net.URI;
import java.nio.charset.StandardCharsets;
import java.util.Collections;
import java.util.Map;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Partida em rede no mesmo Wi-Fi.
 * - Anfitrião: abre um servidor WebSocket e anuncia a sala por NSD (mDNS, "_vilamoedinhas._tcp").
 * - Convidado: procura as salas por NSD e conecta por WebSocket.
 * Só conversa com aparelhos da rede local; não usa a internet.
 * As mensagens do jogo são texto JSON; as regras ficam todas no JavaScript.
 */
@CapacitorPlugin(name = "Lan")
public class LanPlugin extends Plugin {

    private static final String SERVICE_TYPE = "_vilamoedinhas._tcp.";

    private NsdManager nsd;
    private WifiManager.MulticastLock multicastLock;

    private RoomServer server;
    private NsdManager.RegistrationListener registration;
    private final Map<String, WebSocket> clientsById = new ConcurrentHashMap<>();
    private final Map<WebSocket, String> idsByClient = new ConcurrentHashMap<>();
    private int nextClient = 1;

    private NsdManager.DiscoveryListener discovery;
    private RoomClient client;

    @Override
    public void load() {
        nsd = (NsdManager) getContext().getSystemService(Context.NSD_SERVICE);
    }

    // ------------------------------------------------------------------ anfitrião

    @PluginMethod
    public void startHost(PluginCall call) {
        stopHostInternal();
        String name = call.getString("name", "Vila das Moedinhas");
        boolean locked = Boolean.TRUE.equals(call.getBoolean("locked", false));
        int port = call.getInt("port", 47621);
        try {
            server = new RoomServer(new InetSocketAddress(port));
            server.setReuseAddr(true);
            server.start();
        } catch (Exception e) {
            call.reject("Não foi possível abrir a sala: " + e.getMessage());
            return;
        }
        NsdServiceInfo info = new NsdServiceInfo();
        info.setServiceName(name);
        info.setServiceType(SERVICE_TYPE);
        info.setPort(port);
        info.setAttribute("locked", locked ? "1" : "0");
        info.setAttribute("v", "1");
        registration = new NsdManager.RegistrationListener() {
            @Override public void onServiceRegistered(NsdServiceInfo s) {}
            @Override public void onRegistrationFailed(NsdServiceInfo s, int code) {}
            @Override public void onServiceUnregistered(NsdServiceInfo s) {}
            @Override public void onUnregistrationFailed(NsdServiceInfo s, int code) {}
        };
        try {
            nsd.registerService(info, NsdManager.PROTOCOL_DNS_SD, registration);
        } catch (Exception ignored) {
            registration = null; // sem anúncio: ainda dá para entrar pelo endereço
        }
        JSObject ret = new JSObject();
        ret.put("ip", localIp());
        ret.put("port", port);
        call.resolve(ret);
    }

    @PluginMethod
    public void stopHost(PluginCall call) {
        stopHostInternal();
        call.resolve();
    }

    @PluginMethod
    public void hostSend(PluginCall call) {
        WebSocket ws = clientsById.get(call.getString("clientId", ""));
        if (ws != null && ws.isOpen()) ws.send(call.getString("data", ""));
        call.resolve();
    }

    private void stopHostInternal() {
        if (registration != null) {
            try { nsd.unregisterService(registration); } catch (Exception ignored) {}
            registration = null;
        }
        if (server != null) {
            try { server.stop(500); } catch (Exception ignored) {}
            server = null;
        }
        clientsById.clear();
        idsByClient.clear();
    }

    private class RoomServer extends WebSocketServer {
        RoomServer(InetSocketAddress address) { super(address); }

        @Override public void onOpen(WebSocket conn, ClientHandshake handshake) {
            String id = "n" + (nextClient++);
            clientsById.put(id, conn);
            idsByClient.put(conn, id);
            JSObject d = new JSObject();
            d.put("clientId", id);
            notifyListeners("hostOpen", d);
        }

        @Override public void onClose(WebSocket conn, int code, String reason, boolean remote) {
            String id = idsByClient.remove(conn);
            if (id == null) return;
            clientsById.remove(id);
            JSObject d = new JSObject();
            d.put("clientId", id);
            notifyListeners("hostClose", d);
        }

        @Override public void onMessage(WebSocket conn, String message) {
            String id = idsByClient.get(conn);
            if (id == null || message.length() > 512_000) return;
            JSObject d = new JSObject();
            d.put("clientId", id);
            d.put("data", message);
            notifyListeners("hostMessage", d);
        }

        @Override public void onError(WebSocket conn, Exception ex) {}
        @Override public void onStart() { setConnectionLostTimeout(15); }
    }

    // ------------------------------------------------------------------ procurar salas

    @PluginMethod
    public void startDiscovery(PluginCall call) {
        stopDiscoveryInternal();
        WifiManager wifi = (WifiManager) getContext().getApplicationContext().getSystemService(Context.WIFI_SERVICE);
        if (wifi != null) {
            multicastLock = wifi.createMulticastLock("vila-lan");
            multicastLock.setReferenceCounted(false);
            multicastLock.acquire();
        }
        discovery = new NsdManager.DiscoveryListener() {
            @Override public void onDiscoveryStarted(String type) {}
            @Override public void onDiscoveryStopped(String type) {}
            @Override public void onStartDiscoveryFailed(String type, int code) {}
            @Override public void onStopDiscoveryFailed(String type, int code) {}

            @Override public void onServiceFound(NsdServiceInfo info) {
                if (!info.getServiceType().contains("_vilamoedinhas")) return;
                resolve(info);
            }

            @Override public void onServiceLost(NsdServiceInfo info) {
                JSObject d = new JSObject();
                d.put("id", info.getServiceName());
                notifyListeners("roomLost", d);
            }
        };
        nsd.discoverServices(SERVICE_TYPE, NsdManager.PROTOCOL_DNS_SD, discovery);
        call.resolve();
    }

    @SuppressWarnings("deprecation")
    private void resolve(NsdServiceInfo info) {
        nsd.resolveService(info, new NsdManager.ResolveListener() {
            @Override public void onResolveFailed(NsdServiceInfo s, int code) {}

            @Override public void onServiceResolved(NsdServiceInfo s) {
                InetAddress host = s.getHost();
                if (host == null || host.getHostAddress() == null) return;
                if (host.getHostAddress().equals(localIp()) && server != null) return; // a própria sala
                byte[] locked = s.getAttributes().get("locked");
                JSObject d = new JSObject();
                d.put("id", s.getServiceName());
                d.put("name", s.getServiceName());
                d.put("locked", locked != null && "1".equals(new String(locked, StandardCharsets.UTF_8)));
                d.put("host", host.getHostAddress());
                d.put("port", s.getPort());
                notifyListeners("roomFound", d);
            }
        });
    }

    @PluginMethod
    public void stopDiscovery(PluginCall call) {
        stopDiscoveryInternal();
        call.resolve();
    }

    private void stopDiscoveryInternal() {
        if (discovery != null) {
            try { nsd.stopServiceDiscovery(discovery); } catch (Exception ignored) {}
            discovery = null;
        }
        if (multicastLock != null && multicastLock.isHeld()) multicastLock.release();
        multicastLock = null;
    }

    // ------------------------------------------------------------------ convidado

    @PluginMethod
    public void connect(PluginCall call) {
        disconnectInternal();
        String host = call.getString("host", "");
        int port = call.getInt("port", 47621);
        try {
            client = new RoomClient(new URI("ws://" + host + ":" + port), call);
            client.setConnectionLostTimeout(15);
            client.connect();
        } catch (Exception e) {
            call.reject("Endereço inválido");
        }
    }

    /** Espia a sala sem entrar: liga, manda {"t":"peek"}, devolve a resposta e desliga. */
    @PluginMethod
    public void peek(PluginCall call) {
        String host = call.getString("host", "");
        int port = call.getInt("port", 47621);
        String request = call.getString("data", "{\"t\":\"peek\"}");
        try {
            WebSocketClient peeker = new WebSocketClient(new URI("ws://" + host + ":" + port)) {
                private boolean done = false;

                @Override public void onOpen(ServerHandshake h) { send(request); }

                @Override public void onMessage(String message) {
                    if (done || !message.contains("\"info\"")) return;
                    done = true;
                    JSObject ret = new JSObject();
                    ret.put("data", message);
                    call.resolve(ret);
                    close();
                }

                @Override public void onClose(int code, String reason, boolean remote) {
                    if (!done) { done = true; call.reject("Sem resposta"); }
                }

                @Override public void onError(Exception ex) {}
            };
            peeker.setConnectionLostTimeout(0);
            if (!peeker.connectBlocking(2, java.util.concurrent.TimeUnit.SECONDS)) {
                call.reject("Sem resposta");
                return;
            }
            new android.os.Handler(android.os.Looper.getMainLooper()).postDelayed(() -> {
                if (peeker.isOpen()) peeker.close();
            }, 3000);
        } catch (Exception e) {
            call.reject("Sem resposta");
        }
    }

    @PluginMethod
    public void clientSend(PluginCall call) {
        if (client != null && client.isOpen()) client.send(call.getString("data", ""));
        call.resolve();
    }

    @PluginMethod
    public void disconnect(PluginCall call) {
        disconnectInternal();
        call.resolve();
    }

    private void disconnectInternal() {
        if (client != null) {
            try { client.close(); } catch (Exception ignored) {}
            client = null;
        }
    }

    private class RoomClient extends WebSocketClient {
        private PluginCall pending;

        RoomClient(URI uri, PluginCall call) {
            super(uri);
            pending = call;
        }

        @Override public void onOpen(ServerHandshake handshake) {
            if (pending != null) { pending.resolve(); pending = null; }
        }

        @Override public void onMessage(String message) {
            JSObject d = new JSObject();
            d.put("data", message);
            notifyListeners("clientMessage", d);
        }

        @Override public void onClose(int code, String reason, boolean remote) {
            if (pending != null) { pending.reject("Não conectou"); pending = null; }
            notifyListeners("clientClose", new JSObject());
        }

        @Override public void onError(Exception ex) {
            if (pending != null) { pending.reject("Não conectou"); pending = null; }
        }
    }

    // ------------------------------------------------------------------ util

    /** IP deste aparelho no Wi-Fi (para mostrar "entre pelo endereço" no PC). */
    private static String localIp() {
        try {
            for (NetworkInterface ni : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!ni.isUp() || ni.isLoopback()) continue;
                for (InetAddress a : Collections.list(ni.getInetAddresses())) {
                    if (a instanceof Inet4Address && !a.isLoopbackAddress() && a.isSiteLocalAddress()) return a.getHostAddress();
                }
            }
        } catch (Exception ignored) {}
        return "";
    }

    @Override
    protected void handleOnDestroy() {
        stopDiscoveryInternal();
        disconnectInternal();
        stopHostInternal();
    }
}
