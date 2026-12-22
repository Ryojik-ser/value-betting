package com.santamartha.descargador

import android.app.Activity
import android.content.ClipboardManager
import android.content.ContentValues
import android.content.Context
import android.content.Intent
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.net.Uri
import android.os.Bundle
import android.provider.MediaStore
import android.text.TextUtils
import android.view.Gravity
import android.view.View
import android.view.ViewGroup
import android.view.inputmethod.EditorInfo
import android.webkit.MimeTypeMap
import android.widget.AdapterView
import android.widget.ArrayAdapter
import android.widget.EditText
import android.widget.ImageView
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.ScrollView
import android.widget.Spinner
import android.widget.TextView
import android.widget.Toast
import com.yausername.ffmpeg.FFmpeg
import com.yausername.youtubedl_android.YoutubeDL
import com.yausername.youtubedl_android.YoutubeDLRequest
import com.yausername.youtubedl_android.mapper.VideoInfo
import java.io.File
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors

class MainActivity : Activity() {
    private val queue = Executors.newSingleThreadExecutor() // una descarga a la vez
    private val io = Executors.newCachedThreadPool()        // miniaturas y vista previa

    @Volatile private var ready = false
    private var info: VideoInfo? = null
    private var infoUrl = ""

    private lateinit var urlBox: EditText
    private lateinit var formatBox: Spinner
    private lateinit var qualityBox: Spinner
    private lateinit var previewCard: LinearLayout
    private lateinit var previewThumb: ImageView
    private lateinit var previewTitle: TextView
    private lateinit var previewMeta: TextView
    private lateinit var list: LinearLayout

    private val heights = listOf(0, 1080, 720, 480, 360)

    // ---------- Pantalla ----------

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.statusBarColor = Ui.BG
        window.navigationBarColor = Ui.BG
        buildUi()
        handleShared(intent)
        History.load(this).forEach { addHistoryRow(it) }
        Thread {
            try {
                YoutubeDL.getInstance().init(applicationContext)
                FFmpeg.getInstance().init(applicationContext)
                ready = true
                runOnUiThread { if (urlBox.text.isNotBlank()) preview() }
            } catch (e: Exception) {
                runOnUiThread { toast("No se pudo preparar la app: ${e.message}") }
            }
        }.start()
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        handleShared(intent)
        if (ready && urlBox.text.isNotBlank()) preview()
    }

    private fun handleShared(i: Intent?) {
        if (i?.action != Intent.ACTION_SEND) return
        val text = i.getStringExtra(Intent.EXTRA_TEXT) ?: return
        Regex("https?://\\S+").find(text)?.let { urlBox.setText(it.value) }
    }

    private fun dp(n: Int) = Ui.dp(this, n)

    private fun lp(w: Int, h: Int, top: Int = 0, weight: Float = 0f) =
        LinearLayout.LayoutParams(w, h, weight).apply { topMargin = dp(top) }

    private fun buildUi() {
        val root = LinearLayout(this).apply {
            orientation = LinearLayout.VERTICAL
            setBackgroundColor(Ui.BG)
            setPadding(dp(16), dp(36), dp(16), dp(24))
        }
        root.addView(Ui.text(this, "Descargador", 28f, Ui.TEXT, true))
        root.addView(
            Ui.text(this, "YouTube · TikTok · Instagram · Facebook · Telegram", 12f, Ui.MUTED),
            lp(-2, -2, 2)
        )

        // Enlace + Pegar
        val inputRow = LinearLayout(this).apply { gravity = Gravity.CENTER_VERTICAL }
        urlBox = EditText(this).apply {
            hint = "Pega aquí el enlace"
            setHintTextColor(Ui.MUTED)
            setTextColor(Ui.TEXT)
            setSingleLine(true)
            imeOptions = EditorInfo.IME_ACTION_SEARCH
            background = Ui.round(Ui.CARD, dp(12))
            setPadding(dp(14), dp(12), dp(14), dp(12))
            setOnEditorActionListener { _, _, _ -> preview(); true }
        }
        inputRow.addView(urlBox, lp(0, -2, 0, 1f))
        inputRow.addView(Ui.button(this, "Pegar", false).apply {
            setOnClickListener { pasteFromClipboard() }
        }, lp(-2, -2).apply { leftMargin = dp(8) })
        root.addView(inputRow, lp(-1, -2, 18))

        // Vista previa (oculta hasta tener un enlace)
        previewCard = Ui.card(this).apply { visibility = View.GONE }
        previewThumb = ImageView(this).apply {
            scaleType = ImageView.ScaleType.CENTER_CROP
            background = Ui.round(Ui.BG, dp(12))
            clipToOutline = true
        }
        previewCard.addView(previewThumb, lp(-1, dp(180)))
        previewTitle = Ui.text(this, "", 16f, Ui.TEXT, true).apply {
            maxLines = 2
            ellipsize = TextUtils.TruncateAt.END
        }
        previewCard.addView(previewTitle, lp(-1, -2, 10))
        previewMeta = Ui.text(this, "", 13f, Ui.MUTED)
        previewCard.addView(previewMeta, lp(-1, -2, 2))
        root.addView(previewCard, lp(-1, -2, 14))

        // Formato y calidad
        val optRow = LinearLayout(this).apply { gravity = Gravity.CENTER_VERTICAL }
        formatBox = spinner(listOf("Video MP4", "Audio MP3")).apply {
            onItemSelectedListener = object : AdapterView.OnItemSelectedListener {
                override fun onItemSelected(p: AdapterView<*>?, v: View?, pos: Int, id: Long) {
                    qualityBox.visibility = if (pos == 1) View.GONE else View.VISIBLE
                }
                override fun onNothingSelected(p: AdapterView<*>?) {}
            }
        }
        qualityBox = spinner(qualityLabels(null))
        optRow.addView(formatBox, lp(0, -2, 0, 1f))
        optRow.addView(qualityBox, lp(0, -2, 0, 1f).apply { leftMargin = dp(8) })
        root.addView(optRow, lp(-1, -2, 14))

        root.addView(Ui.button(this, "Descargar").apply {
            textSize = 17f
            setOnClickListener { enqueue() }
        }, lp(-1, dp(54), 14))

        root.addView(Ui.text(this, "Descargas", 18f, Ui.TEXT, true), lp(-2, -2, 26))
        list = LinearLayout(this).apply { orientation = LinearLayout.VERTICAL }
        root.addView(list, lp(-1, -2, 8))

        setContentView(ScrollView(this).apply {
            setBackgroundColor(Ui.BG)
            addView(root)
        })
    }

    private fun spinner(items: List<String>) = Spinner(this).apply {
        adapter = ArrayAdapter(this@MainActivity, android.R.layout.simple_spinner_dropdown_item, items)
        background = Ui.round(Ui.CARD, dp(12))
        setPadding(dp(6), dp(10), dp(6), dp(10))
    }

    private fun toast(s: String) = Toast.makeText(this, s, Toast.LENGTH_LONG).show()

    private fun pasteFromClipboard() {
        val cm = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
        val t = cm.primaryClip?.getItemAt(0)?.coerceToText(this)?.toString().orEmpty()
        if (t.isBlank()) { toast("No hay nada copiado."); return }
        urlBox.setText(t)
        preview()
    }

    private fun currentUrl(): String {
        val t = urlBox.text.toString().trim()
        return Regex("https?://\\S+").find(t)?.value ?: t
    }

    private fun isInstagram(url: String) = "instagram.com/" in url

    private fun isTelegram(url: String) = Regex("^https?://(t|telegram)\\.me/").containsMatchIn(url)

    // ---------- Vista previa y calidad ----------

    private fun qualityLabels(i: VideoInfo?): List<String> = heights.map { h ->
        val base = if (h == 0) "Mejor calidad" else "${h}p"
        val mb = (i?.let { estimateSize(it, h) } ?: 0L) / 1_048_576
        if (mb > 0) "$base · ~$mb MB" else base
    }

    private fun estimateSize(i: VideoInfo, h: Int): Long {
        val fs = i.formats ?: return 0L
        fun sz(f: com.yausername.youtubedl_android.mapper.VideoFormat) =
            if (f.fileSize > 0) f.fileSize else f.fileSizeApproximate
        val vids = fs.filter {
            it.vcodec != null && it.vcodec != "none" && it.height > 0 && (h == 0 || it.height <= h)
        }
        val top = vids.maxOfOrNull { it.height } ?: return 0L
        val best = vids.filter { it.height == top }.maxByOrNull { sz(it) } ?: return 0L
        val hasAudio = best.acodec != null && best.acodec != "none"
        val audio = if (hasAudio) 0L else fs.filter {
            it.vcodec == "none" && it.acodec != null && it.acodec != "none"
        }.maxOfOrNull { sz(it) } ?: 0L
        return sz(best) + audio
    }

    private fun duration(s: Int) =
        if (s >= 3600) "%d:%02d:%02d".format(s / 3600, s % 3600 / 60, s % 60)
        else "%d:%02d".format(s / 60, s % 60)

    private fun preview() {
        val url = currentUrl()
        if (url.isEmpty()) return
        if (!ready) { toast("Espera, la app se está preparando…"); return }
        info = null
        previewCard.visibility = View.VISIBLE
        previewThumb.setImageDrawable(null)
        previewTitle.text = "Buscando…"
        previewMeta.text = ""
        io.execute {
            try {
                if (isTelegram(url)) {
                    runOnUiThread {
                        previewTitle.text = "Publicación de Telegram"
                        previewMeta.text = "Se descargará directo (solo canales públicos)."
                    }
                    return@execute
                }
                val i = try {
                    YoutubeDL.getInstance().getInfo(url)
                } catch (e: Exception) {
                    YoutubeDL.getInstance().updateYoutubeDL(applicationContext, YoutubeDL.UpdateChannel.STABLE)
                    YoutubeDL.getInstance().getInfo(url)
                }
                val bmp = i.thumbnail?.let { loadUrlBitmap(it) }
                runOnUiThread {
                    info = i
                    infoUrl = url
                    previewTitle.text = i.title ?: url
                    val meta = listOfNotNull(
                        i.uploader?.takeIf { it.isNotBlank() },
                        if (i.duration > 0) duration(i.duration) else null
                    )
                    previewMeta.text = meta.joinToString(" · ")
                    bmp?.let { previewThumb.setImageBitmap(it) }
                    val keep = qualityBox.selectedItemPosition
                    qualityBox.adapter = ArrayAdapter(
                        this, android.R.layout.simple_spinner_dropdown_item, qualityLabels(i)
                    )
                    qualityBox.setSelection(keep)
                }
            } catch (e: Exception) {
                runOnUiThread {
                    previewTitle.text = "No pude leer el enlace"
                    previewMeta.text = "Aun así puedes intentar descargarlo."
                }
            }
        }
    }

    private fun loadUrlBitmap(u: String): Bitmap? = try {
        val c = URL(u).openConnection() as HttpURLConnection
        c.setRequestProperty("User-Agent", "Mozilla/5.0")
        c.inputStream.use { BitmapFactory.decodeStream(it) }
    } catch (e: Exception) { null }

    private fun loadUriBitmap(u: String): Bitmap? = try {
        contentResolver.openInputStream(Uri.parse(u))?.use {
            BitmapFactory.decodeStream(it, null, BitmapFactory.Options().apply { inSampleSize = 2 })
        }
    } catch (e: Exception) { null }

    // ---------- Lista de descargas ----------

    private inner class Row(title: String) {
        val root = Ui.card(this@MainActivity)
        val thumb = ImageView(this@MainActivity)
        val titleView = Ui.text(this@MainActivity, title, 14f, Ui.TEXT, true)
        val statusView = Ui.text(this@MainActivity, "", 12f, Ui.MUTED)
        val bar = Ui.bar(this@MainActivity)
        val openBtn = Ui.button(this@MainActivity, "Abrir", false)

        init {
            val row = LinearLayout(this@MainActivity).apply { gravity = Gravity.CENTER_VERTICAL }
            thumb.scaleType = ImageView.ScaleType.CENTER_CROP
            thumb.background = Ui.round(Ui.BG, dp(10))
            thumb.clipToOutline = true
            row.addView(thumb, LinearLayout.LayoutParams(dp(96), dp(54)))
            val col = LinearLayout(this@MainActivity).apply { orientation = LinearLayout.VERTICAL }
            titleView.maxLines = 2
            titleView.ellipsize = TextUtils.TruncateAt.END
            col.addView(titleView)
            col.addView(statusView, lp(-2, -2, 2))
            col.addView(bar, lp(-1, -2, 4))
            row.addView(col, lp(0, -2, 0, 1f).apply { leftMargin = dp(12) })
            root.addView(row)
            openBtn.visibility = View.GONE
            root.addView(openBtn, lp(-1, dp(44), 8))
            root.layoutParams = lp(-1, -2, 10)
        }

        fun status(msg: String, color: Int = Ui.MUTED) =
            runOnUiThread { statusView.text = msg; statusView.setTextColor(color) }

        fun progress(p: Int) = runOnUiThread {
            bar.visibility = View.VISIBLE
            bar.progress = p
            statusView.setTextColor(Ui.MUTED)
            statusView.text = "Descargando… $p%"
        }

        fun finished(uri: String, mime: String, msg: String = "Listo ✔") = runOnUiThread {
            bar.visibility = View.GONE
            statusView.setTextColor(Ui.GOOD)
            statusView.text = msg
            openBtn.visibility = View.VISIBLE
            openBtn.setOnClickListener { openFile(uri, mime) }
        }

        fun failed(msg: String) = runOnUiThread {
            bar.visibility = View.GONE
            statusView.setTextColor(Ui.BAD)
            statusView.text = msg
        }

        fun thumbBitmap(b: Bitmap?) { if (b != null) runOnUiThread { thumb.setImageBitmap(b) } }
    }

    private fun addHistoryRow(e: Entry) {
        val row = Row(e.title)
        row.bar.visibility = View.GONE
        row.finished(e.media, e.mime, "Guardado")
        list.addView(row.root)
        if (e.thumb.isNotEmpty()) io.execute { row.thumbBitmap(loadUriBitmap(e.thumb)) }
    }

    private fun openFile(uri: String, mime: String) {
        try {
            startActivity(
                Intent(Intent.ACTION_VIEW)
                    .setDataAndType(Uri.parse(uri), mime)
                    .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION)
            )
        } catch (e: Exception) {
            toast("No se pudo abrir (¿ya lo borraste?).")
        }
    }

    // ---------- Descargas ----------

    private fun enqueue() {
        val url = currentUrl()
        if (url.isEmpty()) { toast("Pega un enlace primero."); return }
        if (!ready) { toast("Espera, la app se está preparando…"); return }
        val audio = formatBox.selectedItemPosition == 1
        val height = heights[qualityBox.selectedItemPosition.coerceIn(0, heights.size - 1)]
        val known = info.takeIf { infoUrl == url }
        val title = known?.title ?: url.take(70)
        val row = Row(title)
        row.status("En cola…")
        list.addView(row.root, 0)
        known?.thumbnail?.let { t -> io.execute { row.thumbBitmap(loadUrlBitmap(t)) } }
        queue.execute { runJob(url, audio, height, title, row) }
    }

    private class Saved(val uri: Uri, val name: String, val mime: String)

    private fun runJob(url: String, audio: Boolean, height: Int, title: String, row: Row) {
        val dir = File(cacheDir, "job${System.nanoTime()}").apply { mkdirs() }
        try {
            row.status("Descargando…")
            if (isTelegram(url)) {
                telegram(url, dir) { row.progress(it) }
            } else {
                try {
                    ytdlp(url, audio, height, dir) { row.progress(it) }
                } catch (e: Exception) {
                    // Instagram con fotos (carrusel): yt-dlp no las trae, se buscan aparte.
                    var imgs = 0
                    if (isInstagram(url)) {
                        row.status("Buscando las imágenes del post…")
                        imgs = try { instagramImages(url, dir) { row.progress(it) } } catch (x: Exception) { 0 }
                    }
                    if (imgs == 0) {
                        // Posible cambio del sitio: actualizar yt-dlp y reintentar una vez.
                        row.status("Falló. Actualizando y reintentando…")
                        YoutubeDL.getInstance().updateYoutubeDL(
                            applicationContext, YoutubeDL.UpdateChannel.STABLE
                        )
                        ytdlp(url, audio, height, dir) { row.progress(it) }
                    }
                }
            }
            val saved = saveAll(dir)
            val media = saved.firstOrNull { !it.mime.startsWith("image/") }
                ?: saved.firstOrNull()
                ?: throw Exception("no se obtuvo ningún archivo")
            val cover = saved.firstOrNull { it.mime.startsWith("image/") }
            val msg = if (media.mime.startsWith("image/") && saved.size > 1)
                "Listo ✔ ${saved.size} imágenes en Descargas/Descargas"
            else "Listo ✔ en Descargas/Descargas"
            row.finished(media.uri.toString(), media.mime, msg)
            if (cover != null) row.thumbBitmap(loadUriBitmap(cover.uri.toString()))
            History.add(this, Entry(title, media.uri.toString(), cover?.uri?.toString() ?: "", media.mime))
        } catch (e: Exception) {
            val msg = (e.message ?: "error desconocido").trim().lines().lastOrNull { it.isNotBlank() } ?: "error"
            row.failed("Error: ${msg.take(200)}")
        } finally {
            dir.deleteRecursively()
        }
    }

    private fun ytdlp(url: String, audio: Boolean, height: Int, dir: File, onProgress: (Int) -> Unit) {
        val r = YoutubeDLRequest(url)
        if (!isInstagram(url)) r.addOption("--no-playlist")
        r.addOption("-o", dir.absolutePath + "/%(title).120B.%(ext)s")
        r.addOption("--write-thumbnail")
        r.addOption("--convert-thumbnails", "jpg")
        if (audio) {
            r.addOption("-x")
            r.addOption("--audio-format", "mp3")
            r.addOption("--embed-thumbnail")
        } else {
            val cap = if (height > 0) "[height<=$height]" else ""
            r.addOption("-f", "bv*$cap[ext=mp4]+ba[ext=m4a]/b$cap[ext=mp4]/bv*$cap+ba/b$cap/b")
            r.addOption("--merge-output-format", "mp4")
        }
        if ("music.youtube.com" in url) {
            r.addOption("--ppa", "ThumbnailsConvertor+ffmpeg_o:-vf crop=ih:ih")
        }
        YoutubeDL.getInstance().execute(r, "descarga${System.nanoTime()}") { progress, _, _ ->
            if (progress >= 0) onProgress(progress.toInt())
        }
    }

    // Telegram: solo publicaciones de canales públicos (yt-dlp no lo soporta).
    private fun telegram(url: String, dir: File, onProgress: (Int) -> Unit) {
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
                    if (total > 0) onProgress((done * 100 / total).toInt())
                }
            }
        }
    }

    // Instagram: fotos de un post o carrusel (best effort, sin iniciar sesión).
    private fun instagramImages(url: String, dir: File, onProgress: (Int) -> Unit): Int {
        val code = Regex("instagram\\.com/(?:[^/]+/)?(?:p|reel|tv)/([A-Za-z0-9_-]+)")
            .find(url)?.groupValues?.get(1) ?: return 0
        val html = httpGet("https://www.instagram.com/p/$code/embed/captioned/")
        val txt = html.replace("\\\\/", "/").replace("\\/", "/")
            .replace("\\u0026", "&").replace("\\\"", "\"").replace("&amp;", "&")
        val found = LinkedHashSet<String>()
        Regex("\"display_url\":\"(https:[^\"]+)\"").findAll(txt).forEach { found.add(it.groupValues[1]) }
        if (found.isEmpty()) {
            Regex("class=\"EmbeddedMediaImage\"[^>]*src=\"([^\"]+)\"").findAll(txt)
                .forEach { found.add(it.groupValues[1]) }
        }
        var n = 0
        for (src in found) {
            val c = URL(src).openConnection() as HttpURLConnection
            c.setRequestProperty("User-Agent", "Mozilla/5.0")
            n++
            File(dir, "instagram_${code}_$n.jpg").outputStream().use { out ->
                c.inputStream.use { it.copyTo(out) }
            }
            onProgress(n * 100 / found.size)
        }
        return n
    }

    private fun httpGet(u: String): String {
        val c = URL(u).openConnection() as HttpURLConnection
        c.setRequestProperty("User-Agent", "Mozilla/5.0")
        return c.inputStream.bufferedReader().use { it.readText() }
    }

    private fun saveAll(dir: File): List<Saved> {
        val out = mutableListOf<Saved>()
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
            contentResolver.openOutputStream(uri)?.use { o -> f.inputStream().use { it.copyTo(o) } }
            values.clear()
            values.put(MediaStore.Downloads.IS_PENDING, 0)
            contentResolver.update(uri, values, null, null)
            out.add(Saved(uri, f.name, mime))
        }
        return out
    }
}
