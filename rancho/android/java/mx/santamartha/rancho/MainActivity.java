package mx.santamartha.rancho;

import android.annotation.TargetApi;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ContentValues;
import android.content.Intent;
import android.content.pm.ApplicationInfo;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;
import android.view.ViewGroup;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.Toast;
import java.io.ByteArrayInputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import org.json.JSONException;
import org.json.JSONObject;

/** La interfaz vive en assets/web; esta clase le da base de datos, fotos, archivos y cámara. */
public final class MainActivity extends Activity {
    private static final String HOST = "rancho.local"; // dirección interna: nada sale a internet
    private static final int FOTO = 1, RESTAURAR = 2;
    private static final Map<String, String> MIME = new HashMap<String, String>();
    static {
        MIME.put("html", "text/html"); MIME.put("js", "text/javascript"); MIME.put("css", "text/css"); MIME.put("svg", "image/svg+xml");
        MIME.put("png", "image/png"); MIME.put("jpg", "image/jpeg"); MIME.put("woff2", "font/woff2"); MIME.put("ttf", "font/ttf");
    }

    private WebView web;
    private Base base;
    private File fotos;
    private ValueCallback<Uri[]> esperaFoto;
    private File fotoCamara;

    @Override protected void onCreate(Bundle estado) {
        super.onCreate(estado);
        base = new Base(this);
        fotos = new File(getFilesDir(), "fotos");
        fotos.mkdirs();
        if ((getApplicationInfo().flags & ApplicationInfo.FLAG_DEBUGGABLE) != 0) WebView.setWebContentsDebuggingEnabled(true); // solo con DEPURAR=1
        web = new WebView(this);
        web.setBackgroundColor(0xFFFBF6EC);
        web.setLayoutParams(new ViewGroup.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setAllowFileAccess(false);
        s.setTextZoom(Math.min(s.getTextZoom(), 130));
        web.setWebViewClient(new Cliente());
        web.setWebChromeClient(new Cromo());
        web.addJavascriptInterface(new Nativo(), "Nativo");
        setContentView(web);
        web.loadUrl("https://" + HOST + "/");
    }

    @Override public void onBackPressed() {
        web.evaluateJavascript("window.atras ? atras() : 'salir'", new ValueCallback<String>() {
            @Override public void onReceiveValue(String r) { if (r == null || r.contains("salir")) finish(); }
        });
    }

    @Override protected void onDestroy() {
        web.destroy();
        base.close();
        super.onDestroy();
    }

    // ── Página ─────────────────────────────────────────────────────
    private final class Cliente extends WebViewClient {
        @Override public WebResourceResponse shouldInterceptRequest(WebView v, WebResourceRequest q) {
            String p = q.getUrl().getPath();
            if (p == null || p.equals("/")) p = "/index.html";
            String mime = MIME.get(p.substring(p.lastIndexOf('.') + 1));
            try {
                if (HOST.equals(q.getUrl().getHost()) && mime != null && !p.contains("..")) {
                    InputStream e = p.startsWith("/fotos/") ? new FileInputStream(new File(fotos, p.substring(7))) : getAssets().open("web" + p);
                    return new WebResourceResponse(mime, mime.startsWith("text/") ? "utf-8" : null, e);
                }
            } catch (IOException e) { /* cae al 404 */ }
            return new WebResourceResponse("text/plain", "utf-8", 404, "No existe", new HashMap<String, String>(), new ByteArrayInputStream(new byte[0]));
        }

        @Override public boolean shouldOverrideUrlLoading(WebView v, WebResourceRequest q) {
            if ("tel".equals(q.getUrl().getScheme())) lanzar(new Intent(Intent.ACTION_DIAL, q.getUrl()));
            return true;
        }
    }

    private final class Cromo extends WebChromeClient {
        @Override public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
            if (esperaFoto != null) esperaFoto.onReceiveValue(null);
            esperaFoto = cb;
            Intent i;
            if (p.isCaptureEnabled()) {
                fotoCamara = new File(Archivos.carpeta(MainActivity.this), "foto" + System.currentTimeMillis() + ".jpg");
                Uri u = Archivos.uri(fotoCamara);
                i = new Intent(MediaStore.ACTION_IMAGE_CAPTURE).putExtra(MediaStore.EXTRA_OUTPUT, u);
                i.setClipData(ClipData.newRawUri(null, u));
                i.addFlags(Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_READ_URI_PERMISSION);
            } else {
                fotoCamara = null;
                i = new Intent(Intent.ACTION_GET_CONTENT).addCategory(Intent.CATEGORY_OPENABLE).setType("image/*");
            }
            try { startActivityForResult(i, FOTO); } catch (ActivityNotFoundException e) {
                esperaFoto = null;
                cb.onReceiveValue(null);
                Toast.makeText(MainActivity.this, "No encontré la cámara.", Toast.LENGTH_LONG).show();
            }
            return true;
        }
    }

    @Override protected void onActivityResult(int que, int r, final Intent d) {
        if (que == FOTO && esperaFoto != null) {
            Uri u = r != RESULT_OK ? null : fotoCamara != null ? Archivos.uri(fotoCamara) : d == null ? null : d.getData();
            esperaFoto.onReceiveValue(u == null ? null : new Uri[] {u});
            esperaFoto = null;
        } else if (que == RESTAURAR) {
            if (r != RESULT_OK || d == null || d.getData() == null) { termino("restaurar", "cancelado"); return; }
            new Thread() { @Override public void run() { restaurarDe(d.getData()); } }.start();
        }
    }

    // ── Archivos ───────────────────────────────────────────────────
    private static final class Destino { Uri uri; OutputStream salida; String donde; }

    private Destino crear(String nombre, String mime) throws IOException {
        Destino d = new Destino();
        if (Build.VERSION.SDK_INT >= 29) {
            d.uri = enDescargas(nombre, mime);
            d.donde = "Descargas, carpeta Rancho Santa Martha";
            d.salida = getContentResolver().openOutputStream(d.uri);
        } else { // Android 9 o menor: se comparte desde la app, sin pedir permisos
            File f = new File(Archivos.carpeta(this), nombre);
            d.uri = Archivos.uri(f);
            d.donde = "la app. Compártelo o ábrelo para guardarlo";
            d.salida = new FileOutputStream(f);
        }
        if (d.salida == null) throw new IOException("No se pudo crear el archivo.");
        return d;
    }

    @TargetApi(29) private Uri enDescargas(String nombre, String mime) throws IOException {
        ContentValues v = new ContentValues();
        v.put(MediaStore.MediaColumns.DISPLAY_NAME, nombre);
        v.put(MediaStore.MediaColumns.MIME_TYPE, mime);
        v.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/Rancho Santa Martha");
        Uri u = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
        if (u == null) throw new IOException("No se pudo guardar en Descargas.");
        return u;
    }

    private void lanzar(final Intent i) {
        runOnUiThread(new Runnable() { @Override public void run() {
            try { startActivity(i); } catch (ActivityNotFoundException e) { Toast.makeText(MainActivity.this, "No hay una app para abrir esto.", Toast.LENGTH_LONG).show(); }
        } });
    }

    private void enviar(Uri u, String mime) {
        Intent i = new Intent(Intent.ACTION_SEND).setType(mime).putExtra(Intent.EXTRA_STREAM, u).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        i.setClipData(ClipData.newRawUri(null, u));
        lanzar(Intent.createChooser(i, "Mandar por"));
    }

    private void termino(final String que, final String error) {
        runOnUiThread(new Runnable() { @Override public void run() {
            web.evaluateJavascript("window.alTerminar && alTerminar(" + JSONObject.quote(que) + "," + JSONObject.quote(error) + ")", null);
        } });
    }

    private void restaurarDe(Uri u) {
        File temporal = new File(getFilesDir(), "fotos_nuevas"), viejas = new File(getFilesDir(), "fotos_viejas");
        try {
            InputStream e = getContentResolver().openInputStream(u);
            JSONObject datos;
            try { datos = Respaldo.leer(e, temporal); } finally { if (e != null) e.close(); }
            base.reemplazar(datos);
            Respaldo.borrar(viejas);
            fotos.renameTo(viejas);
            if (!temporal.renameTo(fotos)) { viejas.renameTo(fotos); throw new IOException("Se recuperaron los datos, pero no las fotos."); }
            Respaldo.borrar(viejas);
            runOnUiThread(new Runnable() { @Override public void run() { web.evaluateJavascript("recargar()", null); } });
            termino("restaurar", "");
        } catch (Exception x) {
            Respaldo.borrar(temporal);
            termino("restaurar", x instanceof JSONException ? "Ese respaldo está dañado. No se cambió nada." : "No se pudo recuperar. " + x.getMessage());
        }
    }

    // ── Lo que puede llamar la página (corre fuera del hilo principal) ──
    private final class Nativo {
        @JavascriptInterface public String cargar() { return base.todo(); }

        @JavascriptInterface public String lote(String json) {
            try { base.lote(json); return ""; } catch (Exception e) { return String.valueOf(e.getMessage()); }
        }

        @JavascriptInterface public String guardarFoto(String id, String b64) {
            if (!id.matches("[a-z0-9]+")) return "Nombre inválido";
            try {
                OutputStream s = new FileOutputStream(new File(fotos, id + ".jpg"));
                try { s.write(Base64.decode(b64, Base64.DEFAULT)); } finally { s.close(); }
                Respaldo.borrar(Archivos.carpeta(MainActivity.this)); // la foto original de la cámara ya no hace falta
                return "";
            } catch (IOException e) { return String.valueOf(e.getMessage()); }
        }

        /** El color de arriba del teléfono y el fondo siguen lo que se escoja en Personalizar. */
        @JavascriptInterface public void barra(final String arriba, final String fondo) {
            runOnUiThread(new Runnable() { @Override public void run() {
                getWindow().setStatusBarColor(Color.parseColor(arriba));
                web.setBackgroundColor(Color.parseColor(fondo));
            } });
        }

        @JavascriptInterface public void borrarFoto(String id) {
            if (id.matches("[a-z0-9]+")) new File(fotos, id + ".jpg").delete();
        }

        @JavascriptInterface public String exportar(String nombre, String mime, String b64) throws JSONException {
            JSONObject r = new JSONObject();
            try {
                Destino d = crear(nombre.replace('/', '-'), mime);
                try { d.salida.write(Base64.decode(b64, Base64.DEFAULT)); } finally { d.salida.close(); }
                return r.put("uri", d.uri.toString()).put("donde", d.donde).toString();
            } catch (Exception e) { return r.put("error", String.valueOf(e.getMessage())).toString(); }
        }

        @JavascriptInterface public void abrir(String uri, String mime) {
            lanzar(new Intent(Intent.ACTION_VIEW).setDataAndType(Uri.parse(uri), mime).addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION));
        }

        @JavascriptInterface public void compartir(String uri, String mime) { enviar(Uri.parse(uri), mime); }

        @JavascriptInterface public void respaldar() {
            try {
                Destino d = crear("Respaldo rancho " + new SimpleDateFormat("yyyy-MM-dd HHmm", Locale.US).format(new Date()) + ".zip", "application/zip");
                try { Respaldo.escribir(base.todo(), fotos, d.salida); } finally { d.salida.close(); }
                termino("respaldar", "");
                enviar(d.uri, "application/zip");
            } catch (Exception e) { termino("respaldar", "No se pudo hacer el respaldo. " + e.getMessage()); }
        }

        @JavascriptInterface public void restaurar() {
            runOnUiThread(new Runnable() { @Override public void run() {
                try { startActivityForResult(new Intent(Intent.ACTION_OPEN_DOCUMENT).addCategory(Intent.CATEGORY_OPENABLE).setType("*/*"), RESTAURAR); }
                catch (ActivityNotFoundException e) { termino("restaurar", "No encontré el explorador de archivos."); }
            } });
        }
    }
}
