package mx.santamartha.rancho;

import android.content.ContentValues;
import android.content.Context;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.database.sqlite.SQLiteOpenHelper;
import java.util.Iterator;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/** Una sola tabla de documentos JSON: coleccion + id → doc. */
final class Base extends SQLiteOpenHelper {
    Base(Context c) { super(c, "rancho.db", null, 1); }

    @Override public void onCreate(SQLiteDatabase db) {
        db.execSQL("CREATE TABLE docs (col TEXT NOT NULL, id TEXT NOT NULL, doc TEXT NOT NULL, PRIMARY KEY (col, id))");
    }

    @Override public void onUpgrade(SQLiteDatabase db, int viejo, int nuevo) { }

    /** {"animales":{"id":{...}},"eventos":{...}} */
    String todo() {
        StringBuilder s = new StringBuilder("{");
        String actual = null;
        Cursor c = getReadableDatabase().rawQuery("SELECT col, id, doc FROM docs ORDER BY col", null);
        try {
            while (c.moveToNext()) {
                String col = c.getString(0);
                if (!col.equals(actual)) {
                    if (actual != null) s.append("},");
                    s.append(JSONObject.quote(col)).append(":{");
                    actual = col;
                } else s.append(',');
                s.append(JSONObject.quote(c.getString(1))).append(':').append(c.getString(2));
            }
        } finally { c.close(); }
        return s.append(actual == null ? "}" : "}}").toString();
    }

    /** [{col, id, doc|null}]: se guardan todos o ninguno. */
    void lote(String json) throws JSONException {
        JSONArray l = new JSONArray(json);
        SQLiteDatabase db = getWritableDatabase();
        db.beginTransaction();
        try {
            for (int i = 0; i < l.length(); i++) {
                JSONObject x = l.getJSONObject(i);
                if (x.isNull("doc")) db.delete("docs", "col = ? AND id = ?", new String[] {x.getString("col"), x.getString("id")});
                else poner(db, x.getString("col"), x.getString("id"), x.getJSONObject("doc"));
            }
            db.setTransactionSuccessful();
        } finally { db.endTransaction(); }
    }

    /** Cambia todo el contenido por el de un respaldo. */
    void reemplazar(JSONObject todo) throws JSONException {
        SQLiteDatabase db = getWritableDatabase();
        db.beginTransaction();
        try {
            db.delete("docs", null, null);
            for (Iterator<String> c = todo.keys(); c.hasNext();) {
                String col = c.next();
                JSONObject docs = todo.getJSONObject(col);
                for (Iterator<String> d = docs.keys(); d.hasNext();) {
                    String id = d.next();
                    poner(db, col, id, docs.getJSONObject(id));
                }
            }
            db.setTransactionSuccessful();
        } finally { db.endTransaction(); }
    }

    private static void poner(SQLiteDatabase db, String col, String id, JSONObject doc) {
        ContentValues v = new ContentValues();
        v.put("col", col);
        v.put("id", id);
        v.put("doc", doc.toString());
        db.insertWithOnConflict("docs", null, v, SQLiteDatabase.CONFLICT_REPLACE);
    }
}
