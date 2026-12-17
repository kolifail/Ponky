package com.romontarjuma.app

import android.animation.ValueAnimator
import android.app.Activity
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.graphics.Bitmap
import android.graphics.PixelFormat
import android.hardware.display.DisplayManager
import android.hardware.display.VirtualDisplay
import android.media.ImageReader
import android.media.projection.MediaProjection
import android.media.projection.MediaProjectionManager
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper
import android.util.Base64
import android.view.Gravity
import android.view.LayoutInflater
import android.view.MotionEvent
import android.view.View
import android.view.WindowManager
import android.view.animation.DecelerateInterpolator
import android.widget.Button
import android.widget.ImageButton
import android.widget.ProgressBar
import android.widget.TextView
import android.widget.Toast
import androidx.core.app.NotificationCompat
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch
import java.io.ByteArrayOutputStream
import kotlin.math.abs

class FloatingTranslatorService : Service() {

    companion object {
        const val ACTION_STOP = "com.romontarjuma.app.STOP_OVERLAY"
        const val EXTRA_RESULT_CODE = "result_code"
        const val EXTRA_RESULT_DATA = "result_data"
        private const val CHANNEL_ID = "romon_overlay_channel"
        private const val NOTIF_ID = 1042

        @Volatile
        var isRunning: Boolean = false
    }

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private val mainHandler = Handler(Looper.getMainLooper())

    private lateinit var windowManager: WindowManager
    private var floatingView: View? = null
    private var resultCardView: View? = null
    private var floatingParams: WindowManager.LayoutParams? = null

    private var mediaProjection: MediaProjection? = null
    private var virtualDisplay: VirtualDisplay? = null
    private var imageReader: ImageReader? = null
    private var screenWidth = 1080
    private var screenHeight = 1920
    private var screenDensity = 320
    private var isTranslating = false

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        isRunning = true
        windowManager = getSystemService(Context.WINDOW_SERVICE) as WindowManager
        val metrics = resources.displayMetrics
        screenWidth = metrics.widthPixels.coerceAtLeast(720)
        screenHeight = metrics.heightPixels.coerceAtLeast(1280)
        screenDensity = metrics.densityDpi
        createNotificationChannel()
    }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == ACTION_STOP) {
            stopSelf()
            return START_NOT_STICKY
        }

        val notification = buildNotification()
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
            startForeground(
                NOTIF_ID,
                notification,
                ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PROJECTION
            )
        } else {
            startForeground(NOTIF_ID, notification)
        }

        val resultCode = intent?.getIntExtra(EXTRA_RESULT_CODE, Activity.RESULT_CANCELED) ?: Activity.RESULT_CANCELED
        @Suppress("DEPRECATION")
        val resultData: Intent? = intent?.getParcelableExtra(EXTRA_RESULT_DATA)

        if (resultCode == Activity.RESULT_OK && resultData != null && mediaProjection == null) {
            setupMediaProjection(resultCode, resultData)
        }

        if (floatingView == null) {
            showFloatingButton()
        }

        return START_STICKY
    }

    private fun setupMediaProjection(resultCode: Int, resultData: Intent) {
        val manager = getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
        val projection = manager.getMediaProjection(resultCode, resultData) ?: return
        mediaProjection = projection

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.UPSIDE_DOWN_CAKE) {
            projection.registerCallback(object : MediaProjection.Callback() {
                override fun onStop() {
                    stopSelf()
                }
            }, mainHandler)
        }

        imageReader = ImageReader.newInstance(screenWidth, screenHeight, PixelFormat.RGBA_8888, 2)
        virtualDisplay = projection.createVirtualDisplay(
            "RomonTarjumaCapture",
            screenWidth,
            screenHeight,
            screenDensity,
            DisplayManager.VIRTUAL_DISPLAY_FLAG_AUTO_MIRROR,
            imageReader!!.surface,
            null,
            mainHandler
        )
    }

    private fun showFloatingButton() {
        val view = LayoutInflater.from(this).inflate(R.layout.overlay_floating_button, null)
        val marginPx = (14 * resources.displayMetrics.density).toInt()
        val params = WindowManager.LayoutParams(
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.WRAP_CONTENT,
            WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
            WindowManager.LayoutParams.FLAG_NOT_FOCUSABLE,
            PixelFormat.TRANSLUCENT
        ).apply {
            gravity = Gravity.TOP or Gravity.START
            x = screenWidth - (64 * resources.displayMetrics.density).toInt() - marginPx
            y = (screenHeight * 0.72f).toInt()
        }

        val bubbleBtn = view.findViewById<ImageButton>(R.id.btn_floating_bubble)
        var initialX = 0
        var initialY = 0
        var initialTouchX = 0f
        var initialTouchY = 0f
        var moved = false

        bubbleBtn.setOnTouchListener { _, event ->
            when (event.action) {
                MotionEvent.ACTION_DOWN -> {
                    initialX = params.x
                    initialY = params.y
                    initialTouchX = event.rawX
                    initialTouchY = event.rawY
                    moved = false
                    true
                }
                MotionEvent.ACTION_MOVE -> {
                    val dx = (event.rawX - initialTouchX).toInt()
                    val dy = (event.rawY - initialTouchY).toInt()
                    if (abs(dx) > 10 || abs(dy) > 10) {
                        moved = true
                        params.x = (initialX + dx).coerceIn(0, screenWidth - view.width.coerceAtLeast(120))
                        params.y = (initialY + dy).coerceIn(0, screenHeight - view.height.coerceAtLeast(120))
                        windowManager.updateViewLayout(view, params)
                    }
                    true
                }
                MotionEvent.ACTION_UP -> {
                    if (!moved) {
                        captureAndTranslateScreen()
                    } else {
                        snapBubbleToNearestEdge(view, params, marginPx)
                    }
                    true
                }
                else -> false
            }
        }

        floatingView = view
        floatingParams = params
        windowManager.addView(view, params)
    }

    private fun snapBubbleToNearestEdge(
        view: View,
        params: WindowManager.LayoutParams,
        marginPx: Int
    ) {
        val bubbleWidth = view.width.takeIf { it > 0 } ?: (64 * resources.displayMetrics.density).toInt()
        val startX = params.x
        val targetX = if (startX + bubbleWidth / 2 < screenWidth / 2) {
            marginPx
        } else {
            (screenWidth - bubbleWidth - marginPx).coerceAtLeast(marginPx)
        }

        ValueAnimator.ofInt(startX, targetX).apply {
            duration = 180
            interpolator = DecelerateInterpolator()
            addUpdateListener { animator ->
                if (floatingView != null) {
                    params.x = animator.animatedValue as Int
                    runCatching { windowManager.updateViewLayout(view, params) }
                }
            }
            start()
        }
    }

    private fun captureAndTranslateScreen() {
        if (isTranslating) return
        val reader = imageReader
        if (reader == null) {
            Toast.makeText(this, "Screen capture permission dubara on karein.", Toast.LENGTH_SHORT).show()
            return
        }

        isTranslating = true
        floatingView?.visibility = View.INVISIBLE
        resultCardView?.visibility = View.GONE

        mainHandler.postDelayed({
            val base64Image = grabLatestFrameBase64(reader)
            floatingView?.visibility = View.VISIBLE
            setBubbleLoading(true)

            if (base64Image == null) {
                setBubbleLoading(false)
                isTranslating = false
                showResultOverlay(
                    title = "Capture Dobara Try Karein",
                    meta = "Screen frame ready nahi tha",
                    body = "Ek baar phir floating button dabayein."
                )
                return@postDelayed
            }

            scope.launch {
                try {
                    val response = TranslationClient.translate(
                        context = this@FloatingTranslatorService,
                        imageBase64 = base64Image
                    )
                    val formatted = if (response.segments.isNotEmpty()) {
                        response.segments.joinToString("\n\n") { seg ->
                            val prefix = if (seg.speaker.isNotBlank()) "${seg.order}. [${seg.speaker}] " else "${seg.order}. "
                            "$prefix${seg.romanUrdu}"
                        }
                    } else {
                        response.romanUrdu
                    }
                    val finalOutput = formatted.ifBlank { response.romanUrdu }
                    TranslationClient.saveLastTranslation(this@FloatingTranslatorService, finalOutput)

                    showResultOverlay(
                        title = "Original Roman Urdu",
                        meta = "${response.detectedLanguage} · ${response.detectedFormat}",
                        body = finalOutput
                    )
                } catch (e: Exception) {
                    showResultOverlay(
                        title = "Translation Error",
                        meta = "Engine Connection",
                        body = e.message ?: "Internet ya Engine URL check karein."
                    )
                } finally {
                    setBubbleLoading(false)
                    isTranslating = false
                }
            }
        }, 160)
    }

    private fun grabLatestFrameBase64(reader: ImageReader): String? {
        val image = reader.acquireLatestImage() ?: return null
        return try {
            val plane = image.planes[0]
            val buffer = plane.buffer
            val pixelStride = plane.pixelStride
            val rowStride = plane.rowStride
            val rowPadding = rowStride - pixelStride * image.width

            val rawBitmap = Bitmap.createBitmap(
                image.width + rowPadding / pixelStride,
                image.height,
                Bitmap.Config.ARGB_8888
            )
            rawBitmap.copyPixelsFromBuffer(buffer)
            val cropped = Bitmap.createBitmap(rawBitmap, 0, 0, image.width, image.height)
            if (rawBitmap != cropped) rawBitmap.recycle()

            val targetWidth = 1080
            val finalBitmap = if (cropped.width > targetWidth) {
                val ratio = targetWidth.toFloat() / cropped.width.toFloat()
                val scaledH = (cropped.height * ratio).toInt().coerceAtLeast(1)
                Bitmap.createScaledBitmap(cropped, targetWidth, scaledH, true).also {
                    cropped.recycle()
                }
            } else {
                cropped
            }

            val out = ByteArrayOutputStream()
            finalBitmap.compress(Bitmap.CompressFormat.JPEG, 82, out)
            finalBitmap.recycle()
            Base64.encodeToString(out.toByteArray(), Base64.NO_WRAP)
        } catch (_: Exception) {
            null
        } finally {
            image.close()
        }
    }

    private fun setBubbleLoading(loading: Boolean) {
        val view = floatingView ?: return
        val progress = view.findViewById<ProgressBar>(R.id.progress_bubble)
        val btn = view.findViewById<ImageButton>(R.id.btn_floating_bubble)
        progress.visibility = if (loading) View.VISIBLE else View.GONE
        btn.alpha = if (loading) 0.55f else 1.0f
    }

    private fun showResultOverlay(title: String, meta: String, body: String) {
        if (resultCardView == null) {
            val card = LayoutInflater.from(this).inflate(R.layout.overlay_result_card, null)
            val params = WindowManager.LayoutParams(
                (screenWidth * 0.94f).toInt(),
                WindowManager.LayoutParams.WRAP_CONTENT,
                WindowManager.LayoutParams.TYPE_APPLICATION_OVERLAY,
                WindowManager.LayoutParams.FLAG_NOT_TOUCH_MODAL,
                PixelFormat.TRANSLUCENT
            ).apply {
                gravity = Gravity.BOTTOM or Gravity.CENTER_HORIZONTAL
                y = 28
            }

            card.findViewById<Button>(R.id.btn_overlay_close).setOnClickListener {
                card.visibility = View.GONE
            }
            card.findViewById<Button>(R.id.btn_overlay_rescan).setOnClickListener {
                captureAndTranslateScreen()
            }
            card.findViewById<Button>(R.id.btn_overlay_copy).setOnClickListener {
                val text = card.findViewById<TextView>(R.id.tv_overlay_result).text.toString()
                val clipboard = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
                clipboard.setPrimaryClip(ClipData.newPlainText("Roman Urdu", text))
                Toast.makeText(this, "Roman Urdu copy ho gaya!", Toast.LENGTH_SHORT).show()
            }

            resultCardView = card
            windowManager.addView(card, params)
        }

        resultCardView?.apply {
            findViewById<TextView>(R.id.tv_overlay_header).text = title
            findViewById<TextView>(R.id.tv_overlay_meta).text = meta
            findViewById<TextView>(R.id.tv_overlay_result).text = body
            visibility = View.VISIBLE
        }
    }

    private fun createNotificationChannel() {
        val manager = getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
        val channel = NotificationChannel(
            CHANNEL_ID,
            getString(R.string.notif_channel_name),
            NotificationManager.IMPORTANCE_LOW
        )
        manager.createNotificationChannel(channel)
    }

    private fun buildNotification(): Notification {
        val openIntent = Intent(this, MainActivity::class.java)
        val openPending = PendingIntent.getActivity(
            this,
            0,
            openIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        val stopIntent = Intent(this, FloatingTranslatorService::class.java).apply {
            action = ACTION_STOP
        }
        val stopPending = PendingIntent.getService(
            this,
            1,
            stopIntent,
            PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
        )

        return NotificationCompat.Builder(this, CHANNEL_ID)
            .setSmallIcon(R.drawable.ic_translate)
            .setContentTitle(getString(R.string.notif_title))
            .setContentText(getString(R.string.notif_text))
            .setContentIntent(openPending)
            .addAction(0, "Stop", stopPending)
            .setOngoing(true)
            .build()
    }

    override fun onDestroy() {
        super.onDestroy()
        isRunning = false
        scope.cancel()
        floatingView?.let { runCatching { windowManager.removeView(it) } }
        resultCardView?.let { runCatching { windowManager.removeView(it) } }
        virtualDisplay?.release()
        imageReader?.close()
        mediaProjection?.stop()
    }
}
