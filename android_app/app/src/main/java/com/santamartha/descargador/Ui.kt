package com.santamartha.descargador

import android.content.Context
import android.content.res.ColorStateList
import android.graphics.Color
import android.graphics.Typeface
import android.graphics.drawable.GradientDrawable
import android.widget.Button
import android.widget.LinearLayout
import android.widget.ProgressBar
import android.widget.TextView

/** Colores y piezas visuales del tema oscuro. */
object Ui {
    val BG = Color.parseColor("#0F1115")
    val CARD = Color.parseColor("#1B1F27")
    val ACCENT = Color.parseColor("#7C5CFF")
    val TEXT = Color.parseColor("#F2F4F8")
    val MUTED = Color.parseColor("#9AA3B2")
    val GOOD = Color.parseColor("#3DDC97")
    val BAD = Color.parseColor("#FF6B6B")

    fun dp(c: Context, n: Int) = (n * c.resources.displayMetrics.density).toInt()

    fun round(color: Int, radiusPx: Int) = GradientDrawable().apply {
        setColor(color)
        cornerRadius = radiusPx.toFloat()
    }

    fun text(c: Context, s: String, size: Float, color: Int, bold: Boolean = false) =
        TextView(c).apply {
            text = s
            textSize = size
            setTextColor(color)
            if (bold) setTypeface(typeface, Typeface.BOLD)
        }

    fun button(c: Context, label: String, filled: Boolean = true) = Button(c).apply {
        text = label
        isAllCaps = false
        textSize = 15f
        setTextColor(TEXT)
        stateListAnimator = null
        background = round(if (filled) ACCENT else CARD, dp(c, 12))
        setPadding(dp(c, 16), dp(c, 8), dp(c, 16), dp(c, 8))
    }

    fun card(c: Context) = LinearLayout(c).apply {
        orientation = LinearLayout.VERTICAL
        background = round(CARD, dp(c, 16))
        val p = dp(c, 12)
        setPadding(p, p, p, p)
    }

    fun bar(c: Context) = ProgressBar(c, null, android.R.attr.progressBarStyleHorizontal).apply {
        max = 100
        progressTintList = ColorStateList.valueOf(ACCENT)
    }
}
