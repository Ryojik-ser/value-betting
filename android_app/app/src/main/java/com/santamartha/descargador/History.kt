package com.santamartha.descargador

import android.content.Context
import org.json.JSONArray
import org.json.JSONObject

data class Entry(val title: String, val media: String, val thumb: String, val mime: String)

/** Historial de descargas guardado en el teléfono (las últimas 30). */
object History {
    private const val KEY = "historial"

    private fun prefs(c: Context) = c.getSharedPreferences("descargador", Context.MODE_PRIVATE)

    fun load(c: Context): List<Entry> {
        val arr = try { JSONArray(prefs(c).getString(KEY, "[]")) } catch (e: Exception) { JSONArray() }
        return (0 until arr.length()).map {
            val o = arr.getJSONObject(it)
            Entry(o.optString("t"), o.optString("m"), o.optString("p"), o.optString("x"))
        }
    }

    fun add(c: Context, e: Entry) {
        val all = listOf(e) + load(c)
        val arr = JSONArray()
        all.take(30).forEach {
            arr.put(JSONObject().put("t", it.title).put("m", it.media).put("p", it.thumb).put("x", it.mime))
        }
        prefs(c).edit().putString(KEY, arr.toString()).apply()
    }
}
