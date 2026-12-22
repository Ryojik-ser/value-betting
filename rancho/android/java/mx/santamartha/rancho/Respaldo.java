package mx.santamartha.rancho;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;
import java.util.zip.ZipOutputStream;
import org.json.JSONException;
import org.json.JSONObject;

/** El respaldo es un .zip con datos.json y fotos/ID.jpg. */
final class Respaldo {
    static void escribir(String datos, File fotos, OutputStream salida) throws IOException {
        ZipOutputStream z = new ZipOutputStream(salida);
        z.putNextEntry(new ZipEntry("datos.json"));
        z.write(datos.getBytes("UTF-8"));
        z.closeEntry();
        File[] l = fotos.listFiles();
        if (l != null) for (File f : l) {
            z.putNextEntry(new ZipEntry("fotos/" + f.getName()));
            InputStream e = new FileInputStream(f);
            try { copiar(e, z); } finally { e.close(); }
            z.closeEntry();
        }
        z.finish();
        z.flush();
    }

    /** Lee todo a una carpeta temporal y revisa los datos antes de que se toque nada de lo que ya había. */
    static JSONObject leer(InputStream entrada, File temporal) throws IOException, JSONException {
        borrar(temporal);
        if (!temporal.mkdirs()) throw new IOException("No hay espacio en el teléfono.");
        JSONObject datos = null;
        ZipInputStream z = new ZipInputStream(entrada);
        for (ZipEntry e = z.getNextEntry(); e != null; e = z.getNextEntry()) {
            String n = e.getName();
            if (n.equals("datos.json")) {
                ByteArrayOutputStream b = new ByteArrayOutputStream();
                copiar(z, b);
                datos = new JSONObject(b.toString("UTF-8"));
            } else if (n.matches("fotos/[a-z0-9]+\\.jpg")) { // cualquier otro nombre se ignora
                OutputStream s = new FileOutputStream(new File(temporal, n.substring(6)));
                try { copiar(z, s); } finally { s.close(); }
            }
        }
        if (datos == null || !datos.has("animales")) throw new IOException("Ese archivo no es un respaldo del rancho.");
        return datos;
    }

    static void copiar(InputStream e, OutputStream s) throws IOException {
        byte[] b = new byte[16384];
        for (int n = e.read(b); n > 0; n = e.read(b)) s.write(b, 0, n);
    }

    static void borrar(File f) {
        File[] l = f.listFiles();
        if (l != null) for (File x : l) borrar(x);
        f.delete();
    }
}
