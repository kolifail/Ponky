package com.romontarjuma.app

import android.content.Context
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.BufferedReader
import java.io.InputStreamReader
import java.io.OutputStreamWriter
import java.net.HttpURLConnection
import java.net.URL

object TranslationClient {

    private const val PREFS_NAME = "romon_prefs"
    private const val KEY_SERVER_URL = "server_url"
    private const val KEY_MODE = "mode"
    private const val KEY_TONE = "tone"
    private const val KEY_LAST_TRANSLATION = "last_translation"

    fun getServerUrl(context: Context): String {
        val prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
        val saved = prefs.getString(KEY_SERVER_URL, null)?.trim()
        return if (!saved.isNullOrEmpty()) saved.trimEnd('/') else BuildConfig.DEFAULT_API_URL.trimEnd('/')
    }

    fun saveServerUrl(context: Context, url: String) {
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_SERVER_URL, url.trim().trimEnd('/'))
            .apply()
    }

    fun getMode(context: Context): String {
        return context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .getString(KEY_MODE, "auto") ?: "auto"
    }

    fun saveMode(context: Context, mode: String) {
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_MODE, mode)
            .apply()
    }

    fun getTone(context: Context): String {
        return context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .getString(KEY_TONE, "natural") ?: "natural"
    }

    fun saveTone(context: Context, tone: String) {
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_TONE, tone)
            .apply()
    }

    fun getLastTranslation(context: Context): String {
        return context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .getString(KEY_LAST_TRANSLATION, "") ?: ""
    }

    fun saveLastTranslation(context: Context, text: String) {
        context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE)
            .edit()
            .putString(KEY_LAST_TRANSLATION, text)
            .apply()
    }

    suspend fun translate(
        context: Context,
        imageBase64: String,
        mode: String = getMode(context),
        tone: String = getTone(context)
    ): TranslationResponse = withContext(Dispatchers.IO) {
        val baseUrl = getServerUrl(context)
        val endpoint = "$baseUrl/api/translate"
        val connection = (URL(endpoint).openConnection() as HttpURLConnection).apply {
            requestMethod = "POST"
            connectTimeout = 20000
            readTimeout = 45000
            doOutput = true
            setRequestProperty("Content-Type", "application/json")
        }

        val payload = JSONObject().apply {
            put("imageBase64", imageBase64)
            put("mimeType", "image/jpeg")
            put("mode", mode)
            put("tone", tone)
        }

        OutputStreamWriter(connection.outputStream, Charsets.UTF_8).use { writer ->
            writer.write(payload.toString())
            writer.flush()
        }

        val responseCode = connection.responseCode
        val stream = if (responseCode in 200..299) connection.inputStream else connection.errorStream
        val bodyText = stream?.let {
            BufferedReader(InputStreamReader(it, Charsets.UTF_8)).use { reader -> reader.readText() }
        } ?: ""

        if (responseCode !in 200..299) {
            val errMsg = try {
                JSONObject(bodyText).optString("error", "Server error ($responseCode)")
            } catch (_: Exception) {
                "Server error ($responseCode). App publish karke uska URL settings mein save karein."
            }
            throw IllegalStateException(errMsg)
        }

        val json = JSONObject(bodyText)
        val segArray = json.optJSONArray("segments")
        val segments = mutableListOf<TranslationSegment>()
        if (segArray != null) {
            for (i in 0 until segArray.length()) {
                val item = segArray.optJSONObject(i) ?: continue
                segments.add(
                    TranslationSegment(
                        order = item.optInt("order", i + 1),
                        kind = item.optString("kind", "dialogue"),
                        speaker = item.optString("speaker", ""),
                        original = item.optString("original", ""),
                        romanUrdu = item.optString("romanUrdu", "")
                    )
                )
            }
        }

        TranslationResponse(
            detectedLanguage = json.optString("detectedLanguage", "Unknown"),
            detectedFormat = json.optString("detectedFormat", "Screen"),
            romanUrdu = json.optString("romanUrdu", ""),
            segments = segments
        )
    }
}
