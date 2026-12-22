package mx.santamartha.rancho;

import java.io.*;
import java.nio.file.*;
import java.util.zip.*;
import org.json.JSONObject;

/** Corre en la JVM: el respaldo va y vuelve igual, y un archivo malo no pasa. */
public final class PruebaRespaldo {
    static void si(boolean b, String m) { if (!b) throw new AssertionError(m); System.out.println("ok " + m); }

    static byte[] zip(String... nombreYtexto) throws IOException {
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        ZipOutputStream z = new ZipOutputStream(b);
        for (int i = 0; i < nombreYtexto.length; i += 2) { z.putNextEntry(new ZipEntry(nombreYtexto[i])); z.write(nombreYtexto[i + 1].getBytes("UTF-8")); }
        z.close();
        return b.toByteArray();
    }

    static boolean falla(byte[] z, File t) { try { Respaldo.leer(new ByteArrayInputStream(z), t); return false; } catch (Exception e) { return true; } }

    public static void main(String[] a) throws Exception {
        File d = Files.createTempDirectory("rancho").toFile(), fotos = new File(d, "fotos"), t = new File(d, "nuevas");
        fotos.mkdirs();
        byte[] foto = new byte[50000];
        new java.util.Random(1).nextBytes(foto);
        Files.write(new File(fotos, "abc123.jpg").toPath(), foto);
        String datos = "{\"animales\":{\"x\":{\"arete\":\"1042\",\"raza\":\"Suizo x Cebú\",\"nombre\":\"Ñoña\"}}}";
        ByteArrayOutputStream b = new ByteArrayOutputStream();
        Respaldo.escribir(datos, fotos, b);
        JSONObject r = Respaldo.leer(new ByteArrayInputStream(b.toByteArray()), t);
        si(r.getJSONObject("animales").getJSONObject("x").getString("nombre").equals("Ñoña"), "datos con acentos");
        si(java.util.Arrays.equals(foto, Files.readAllBytes(new File(t, "abc123.jpg").toPath())), "foto idéntica");
        Respaldo.leer(new ByteArrayInputStream(zip("fotos/../../fuera.jpg", "x", "../fuera.jpg", "x", "datos.json", datos)), t);
        si(!new File(d, "fuera.jpg").exists() && t.list().length == 0, "ignora rutas que se salen de la carpeta");
        si(falla(zip("otra.txt", "hola"), t), "rechaza un zip que no es respaldo");
        si(falla(zip("datos.json", "{\"animales\":{"), t), "rechaza datos cortados");
        si(falla("no soy zip".getBytes(), t), "rechaza un archivo cualquiera");
        Respaldo.borrar(d);
    }
}
