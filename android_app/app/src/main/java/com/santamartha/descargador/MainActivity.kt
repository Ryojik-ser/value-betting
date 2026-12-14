package com.santamartha.descargador

import android.app.Activity
import android.content.ContentValues
import android.content.Intent
import android.os.Bundle
import android.provider.MediaStore
import android.view.Gravity
import android.view.View
import android.webkit.MimeTypeMap
import android.widget.ArrayAdapter
import android.widget.Button
import android.widget.EditText
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.Spinner
import android.widget.TextView
import com.yausername.ffmpeg.FFmpeg
import com.yausername.youtubedl_android.YoutubeDL
import com.yausername.youtubedl_android.YoutubeDLRequest
import java.io.File
import java.net.HttpURLConnection
import java.net.URL

class MainActivity : Activity() {
    private lateinit var urlBox: EditText
    private lateinit var formatBox: Spinner
    private lateinit var button: Button
    private lateinit var bar: ProgressBar
    private lateinit var status: TextView

    @Volatile private var ready = false

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        buildUi()
        handleShared(intent)
        Thread {
            try {
                YoutubeDL.getInstance().init(applicationContext)
                FFmpeg.getInstance().init(applicationContext)
                ready = true
                say("Pega un enlace y pulsa Descargar.")
            } catch (e: Exception) {
                say("No se pudo preparar la app: ${e.message}")
            }
        }.start()
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handleShared(intent)
    }

    private fun handleShared(i: Intent?) {
        if (i?.action != Intent.ACTION_SEND) return
        val text = i.getStringExtra(Intent.EXTRA_TEXT) ?: return
        Regex("https?://\\S+").find(text)?.let { urlBox.setText(it.value) }
    }

    private fun dp(n: Int) = (n * resources.displayMetrics.density).toInt()

    private fun buildUi() {
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setPadding(dp(20), dp(40), dp(20), dp(20))
        }
        root.addView(TextView(this).apply {
            text = "Descargador"
            textSize = 24f
            gravity = Gravity.CENTER
        })
        urlBox = EditText(this).apply {
            hint = "Pega aquí el enlace"
            setSingleLine(true)
        }
        root.addView(urlBox)
        formatBox = Spinner(this).apply {
            adapter = ArrayAdapter(
                this@MainActivity, android.R.layout.simple_spinner_dropdown_item,
                listOf("Video MP4", "Audio MP3")
            )
        }
        root.addView(formatBox)
        button = Button(this).apply {
            text = "Descargar"
            setOnClickListener { start() }
        }
        root.addView(button)
        bar = ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal).apply { max = 100 }
        root.addView(bar)
        status = TextView(this).apply {
            text = "Preparando la app (necesita internet)…"
            setPadding(0, dp(12), 0, 0)
        }
        root.addView(status)
        setContentView(root)
    }

    private fun say(msg: String) = runOnUiThread { status.text = msg }

    private fun start() {
        val url = urlBox.text.toString().trim()
        if (url.isEmpty()) { say("Pega un enlace primero."); return }
        if (!ready) { say("Espera, la app se está preparando…"); return }
        val audio = formatBox.selectedItemPosition == 1
        button.isEnabled = false
        bar.progress = 0
        Thread { download(url, audio) }.start()
    }

    private fun download(url: String, audio: Boolean) {
        val dir = File(cacheDir, "job${System.currentTimeMillis()}").apply { mkdirs() }
        try {
            if (Regex("^https?://(t|telegram)\\.me/").containsMatchIn(url)) {
                telegram(url, dir)
            } else {
                try {
                    ytdlp(url, audio, dir)
                } catch (e: Exception) {
                    // Posible cambio del sitio: actualizar yt-dlp y reintentar una vez.
                    say("Falló. Actualizando el descargador y reintentando…")
                    YoutubeDL.getInstance().updateYoutubeDL(
                        applicationContext, YoutubeDL.UpdateChannel.STABLE
                    )
                    ytdlp(url, audio, dir)
                }
            }
            val n = saveAll(dir)
            if (n == 0) throw Exception("no se obtuvo ningún archivo")
            say("Listo ✔ guardado en la carpeta Descargas/Descargas.")
            runOnUiThread { bar.progress = 100 }
        } catch (e: Exception) {
            val msg = (e.message ?: "error desconocido").trim().lines().lastOrNull { it.isNotBlank() } ?: "error"
            say("Error: ${msg.take(250)}")
            runOnUiThread { bar.progress = 0 }
        } finally {
            dir.deleteRecursively()
            runOnUiThread { button.isEnabled = true }
        }
    }

    private fun ytdlp(url: String, audio: Boolean, dir: File) {
        val r = YoutubeDLRequest(url)
        r.addOption("--no-playlist")
        r.addOption("-o", dir.absolutePath + "/%(title).120B.%(ext)s")
        r.addOption("--write-thumbnail")
        r.addOption("--convert-thumbnails", "jpg")
        if (audio) {
            r.addOption("-x")
            r.addOption("--audio-format", "mp3")
            r.addOption("--embed-thumbnail")
        } else {
            r.addOption("-f", "bv*[ext=mp4]+ba[ext=m4a]/b[ext=mp4]/bv*+ba/b")
            r.addOption("--merge-output-format", "mp4")
        }
        if ("music.youtube.com" in url) {
            r.addOption("--ppa", "ThumbnailsConvertor+ffmpeg_o:-vf crop=ih:ih")
        }
        YoutubeDL.getInstance().execute(r, "descarga") { progress, _, _ ->
            runOnUiThread {
                if (progress >= 0) bar.progress = progress.toInt()
                status.text = "Descargando… ${progress.toInt().coerceAtLeast(0)}%"
            }
        }
    }

    // Telegram: solo publicaciones de canales públicos (yt-dlp no lo soporta).
    private fun telegram(url: String, dir: File) {
        say("Buscando el archivo en Telegram…")
        val html = httpGet(url.substringBefore("?") + "?embed=1&mode=tme")
        val video = Regex("<video[^>]*src=\"([^\"]+)\"").find(html)?.groupValues?.get(1)
        val photo = Regex("tgme_widget_message_photo_wrap[^>]*url\\('([^']+)'\\)").find(html)?.groupValues?.get(1)
        val src = (video ?: photo)?.replace("&amp;", "&")
            ?: throw Exception("no encontré video ni foto. Solo funciona con canales públicos.")
        val name = "telegram_${System.currentTimeMillis()}." + if (video != null) "mp4" else "jpg"
        val conn = URL(src).openConnection() as HttpURLConnection
        conn.setRequestProperty("User-Agent", "Mozilla/5.0")
        val total = conn.contentLengthLong
        var done = 0L
        File(dir, name).outputStream().use { out ->
            conn.inputStream.use { input ->
                val buf = ByteArray(64 * 1024)
                while (true) {
                    val n = input.read(buf)
                    if (n < 0) break
                    out.write(buf, 0, n)
                    done += n
                    if (total > 0) {
                        val p = (done * 100 / total).toInt()
                        runOnUiThread { bar.progress = p; status.text = "Descargando… $p%" }
                    }
                }
            }
        }
    }

    private fun httpGet(u: String): String {
        val c = URL(u).openConnection() as HttpURLConnection
        c.setRequestProperty("User-Agent", "Mozilla/5.0")
        return c.inputStream.bufferedReader().use { it.readText() }
    }

    private fun saveAll(dir: File): Int {
        var n = 0
        for (f in dir.listFiles().orEmpty()) {
            if (f.extension in listOf("part", "ytdl", "temp", "webp", "png")) continue
            val mime = MimeTypeMap.getSingleton().getMimeTypeFromExtension(f.extension.lowercase())
                ?: "application/octet-stream"
            val values = ContentValues().apply {
                put(MediaStore.Downloads.DISPLAY_NAME, f.name)
                put(MediaStore.Downloads.MIME_TYPE, mime)
                put(MediaStore.Downloads.RELATIVE_PATH, "Download/Descargas")
                put(MediaStore.Downloads.IS_PENDING, 1)
            }
            val uri = contentResolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values) ?: continue
            contentResolver.openOutputStream(uri)?.use { out -> f.inputStream().use { it.copyTo(out) } }
            values.clear()
            values.put(MediaStore.Downloads.IS_PENDING, 0)
            contentResolver.update(uri, values, null, null)
            n++
        }
        return n
    }
}
