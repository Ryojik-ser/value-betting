package mx.santamartha.rancho;

import android.content.ContentProvider;
import android.content.ContentValues;
import android.database.Cursor;
import android.database.MatrixCursor;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.File;
import java.io.FileNotFoundException;

/** Presta a otras apps un solo archivo a la vez (la cámara escribe la foto; WhatsApp lee el PDF). */
public final class Archivos extends ContentProvider {
    static File carpeta(android.content.Context c) {
        File f = new File(c.getCacheDir(), "prestados");
        f.mkdirs();
        return f;
    }

    static Uri uri(File f) {
        return new Uri.Builder().scheme("content").authority("mx.santamartha.rancho.archivos").appendPath(f.getName()).build();
    }

    private File archivo(Uri u) throws FileNotFoundException {
        String n = u.getLastPathSegment();
        if (n == null || n.contains("/") || n.contains("..")) throw new FileNotFoundException();
        return new File(carpeta(getContext()), n);
    }

    @Override public ParcelFileDescriptor openFile(Uri u, String modo) throws FileNotFoundException {
        return ParcelFileDescriptor.open(archivo(u), ParcelFileDescriptor.parseMode(modo));
    }

    @Override public Cursor query(Uri u, String[] cols, String s, String[] a, String o) {
        MatrixCursor c = new MatrixCursor(new String[] {OpenableColumns.DISPLAY_NAME, OpenableColumns.SIZE});
        try { File f = archivo(u); c.addRow(new Object[] {f.getName(), f.length()}); } catch (FileNotFoundException e) { /* cursor vacío */ }
        return c;
    }

    @Override public String getType(Uri u) {
        String n = String.valueOf(u.getLastPathSegment());
        if (n.endsWith(".jpg")) return "image/jpeg";
        if (n.endsWith(".pdf")) return "application/pdf";
        if (n.endsWith(".zip")) return "application/zip";
        return "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    }

    @Override public boolean onCreate() { return true; }
    @Override public Uri insert(Uri u, ContentValues v) { return null; }
    @Override public int delete(Uri u, String s, String[] a) { return 0; }
    @Override public int update(Uri u, ContentValues v, String s, String[] a) { return 0; }
}
