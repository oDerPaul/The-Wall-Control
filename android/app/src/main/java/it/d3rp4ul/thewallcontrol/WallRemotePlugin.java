package it.d3rp4ul.thewallcontrol;

// The Wall Control – Web-Remote: kleiner HTTP-/WebSocket-Server in der App.
// Liefert die Control-Oberfläche (assets/public/control, /shared) an Browser im selben WLAN aus
// und reicht WebSocket-Nachrichten an die WebView (src/tv/hub.js) weiter.
// © oDerPaul – MIT-Lizenz

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import org.nanohttpd.protocols.http.IHTTPSession;
import org.nanohttpd.protocols.http.response.Response;
import org.nanohttpd.protocols.http.response.Status;
import org.nanohttpd.protocols.websockets.CloseCode;
import org.nanohttpd.protocols.websockets.NanoWSD;
import org.nanohttpd.protocols.websockets.WebSocket;
import org.nanohttpd.protocols.websockets.WebSocketFrame;

import java.io.IOException;
import java.io.InputStream;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.util.ArrayList;
import java.util.Collections;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Timer;
import java.util.TimerTask;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.atomic.AtomicInteger;

@CapacitorPlugin(name = "WallRemote")
public class WallRemotePlugin extends Plugin {

    private RemoteServer server;
    private Timer pinger;
    private final AtomicInteger ids = new AtomicInteger();
    private final Map<Integer, Client> clients = new ConcurrentHashMap<>();

    // ------------------------------------------------------------ JS-API
    @PluginMethod
    public void start(PluginCall call) {
        int port = call.getInt("port", 8080);
        synchronized (this) {
            if (server == null) {
                RemoteServer s = new RemoteServer(port);
                try {
                    // Timeout 0: WebSockets bleiben offen; tote Verbindungen erkennt der Ping-Timer
                    s.start(0, true);
                } catch (IOException e) {
                    call.reject("Web-Remote: Port " + port + " nicht verfügbar (" + e.getMessage() + ")");
                    return;
                }
                server = s;
                startPinger();
            }
        }
        call.resolve(info());
    }

    @PluginMethod
    public void stop(PluginCall call) {
        shutdown();
        call.resolve();
    }

    @PluginMethod
    public void getInfo(PluginCall call) {
        call.resolve(info());
    }

    /** Nachricht an einen Client (client = ID) oder an alle (client = -1). */
    @PluginMethod
    public void send(PluginCall call) {
        int target = call.getInt("client", -1);
        String data = call.getString("data", "");
        if (target >= 0) {
            Client c = clients.get(target);
            if (c != null) c.trySend(data);
        } else {
            for (Client c : clients.values()) c.trySend(data);
        }
        call.resolve();
    }

    @Override
    protected void handleOnDestroy() {
        shutdown();
        super.handleOnDestroy();
    }

    // ------------------------------------------------------------ intern
    private synchronized void shutdown() {
        if (pinger != null) { pinger.cancel(); pinger = null; }
        if (server != null) { server.stop(); server = null; }
        clients.clear();
    }

    private void startPinger() {
        pinger = new Timer("wall-remote-ping", true);
        pinger.scheduleAtFixedRate(new TimerTask() {
            @Override
            public void run() {
                for (Client c : clients.values()) {
                    try { c.ping(new byte[] { 1 }); } catch (IOException e) { c.drop(); }
                }
            }
        }, 5000, 5000);
    }

    private JSObject info() {
        JSObject r = new JSObject();
        RemoteServer s = server;
        r.put("running", s != null);
        JSArray urls = new JSArray();
        if (s != null) {
            int port = s.getListeningPort();
            r.put("port", port);
            for (String ip : localIps()) urls.put("http://" + ip + ":" + port);
        }
        r.put("urls", urls);
        r.put("clients", clients.size());
        return r;
    }

    /** IPv4-Adressen im lokalen Netz (WLAN / Ethernet). */
    private static List<String> localIps() {
        List<String> out = new ArrayList<>();
        try {
            for (NetworkInterface ni : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!ni.isUp() || ni.isLoopback()) continue;
                for (InetAddress a : Collections.list(ni.getInetAddresses())) {
                    if (a instanceof Inet4Address && a.isSiteLocalAddress()) out.add(a.getHostAddress());
                }
            }
        } catch (Exception ignored) { }
        return out;
    }

    private static String mime(String path) {
        String p = path.toLowerCase(Locale.ROOT);
        if (p.endsWith(".html")) return "text/html; charset=utf-8";
        if (p.endsWith(".js")) return "text/javascript; charset=utf-8";
        if (p.endsWith(".css")) return "text/css; charset=utf-8";
        if (p.endsWith(".json")) return "application/json";
        if (p.endsWith(".png")) return "image/png";
        if (p.endsWith(".svg")) return "image/svg+xml";
        return "application/octet-stream";
    }

    // ------------------------------------------------------------ Server
    private class RemoteServer extends NanoWSD {
        RemoteServer(int port) { super(port); }

        @Override
        protected WebSocket openWebSocket(IHTTPSession handshake) {
            return new Client(handshake, ids.incrementAndGet());
        }

        @Override
        protected Response serveHttp(IHTTPSession session) {
            String uri = session.getUri();
            if (uri == null || uri.equals("/") || uri.isEmpty()) {
                Response r = Response.newFixedLengthResponse(Status.TEMPORARY_REDIRECT, "text/plain", "");
                r.addHeader("Location", "/control/index.html");
                return r;
            }
            // nur die Control-Oberfläche ausliefern, keine Pfad-Tricks
            if (uri.contains("..") || !(uri.startsWith("/control/") || uri.startsWith("/shared/"))) {
                return Response.newFixedLengthResponse(Status.NOT_FOUND, "text/plain", "Not found");
            }
            try {
                InputStream in = getContext().getAssets().open("public" + uri);
                Response r = Response.newChunkedResponse(Status.OK, mime(uri), in);
                r.addHeader("Cache-Control", "no-cache");
                return r;
            } catch (IOException e) {
                return Response.newFixedLengthResponse(Status.NOT_FOUND, "text/plain", "Not found");
            }
        }
    }

    private class Client extends WebSocket {
        final int id;
        private volatile boolean open = false;

        Client(IHTTPSession handshake, int id) {
            super(handshake);
            this.id = id;
        }

        void trySend(String data) {
            if (!open) return;
            try { send(data); } catch (IOException e) { drop(); }
        }

        void drop() {
            if (clients.remove(id) == null) return;
            open = false;
            JSObject d = new JSObject();
            d.put("client", id);
            notifyListeners("close", d);
            try { close(CloseCode.GoingAway, "", false); } catch (IOException ignored) { }
        }

        @Override
        protected void onOpen() {
            open = true;
            clients.put(id, this);
            JSObject d = new JSObject();
            d.put("client", id);
            notifyListeners("open", d);
        }

        @Override
        protected void onClose(CloseCode code, String reason, boolean initiatedByRemote) {
            open = false;
            if (clients.remove(id) != null) {
                JSObject d = new JSObject();
                d.put("client", id);
                notifyListeners("close", d);
            }
        }

        @Override
        protected void onMessage(WebSocketFrame message) {
            JSObject d = new JSObject();
            d.put("client", id);
            d.put("data", message.getTextPayload());
            notifyListeners("message", d);
        }

        @Override
        protected void onPong(WebSocketFrame pong) { }

        @Override
        protected void onException(IOException exception) {
            drop();
        }
    }
}
