package com.romontarjuma.app

import android.Manifest
import android.app.Activity
import android.content.ClipData
import android.content.ClipboardManager
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.media.projection.MediaProjectionManager
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.provider.Settings
import android.widget.Toast
import androidx.activity.result.contract.ActivityResultContracts
import androidx.appcompat.app.AppCompatActivity
import androidx.core.content.ContextCompat
import com.romontarjuma.app.databinding.ActivityMainBinding

class MainActivity : AppCompatActivity() {

    private lateinit var binding: ActivityMainBinding

    private val overlayPermissionLauncher =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) {
            refreshStatus()
        }

    private val screenCaptureLauncher =
        registerForActivityResult(ActivityResultContracts.StartActivityForResult()) { result ->
            if (result.resultCode == Activity.RESULT_OK && result.data != null) {
                val serviceIntent = Intent(this, FloatingTranslatorService::class.java).apply {
                    putExtra(FloatingTranslatorService.EXTRA_RESULT_CODE, result.resultCode)
                    putExtra(FloatingTranslatorService.EXTRA_RESULT_DATA, result.data)
                }
                ContextCompat.startForegroundService(this, serviceIntent)
                Toast.makeText(
                    this,
                    "Floating button on ho gaya! Ab Chrome, Manga ya Novel app kholein.",
                    Toast.LENGTH_LONG
                ).show()
                refreshStatus()
            } else {
                Toast.makeText(this, "Screen capture permission zaroori hai.", Toast.LENGTH_SHORT).show()
            }
        }

    private val notificationPermissionLauncher =
        registerForActivityResult(ActivityResultContracts.RequestPermission()) { _ ->
            requestScreenCaptureAndStart()
        }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        binding = ActivityMainBinding.inflate(layoutInflater)
        setContentView(binding.root)

        setupInitialState()
        setupListeners()
    }

    override fun onResume() {
        super.onResume()
        refreshStatus()
    }

    private fun setupInitialState() {
        binding.etServerUrl.setText(TranslationClient.getServerUrl(this))

        when (TranslationClient.getMode(this)) {
            "manga" -> binding.rbManga.isChecked = true
            "novel" -> binding.rbNovel.isChecked = true
            "chrome" -> binding.rbChrome.isChecked = true
            else -> binding.rbAuto.isChecked = true
        }

        when (TranslationClient.getTone(this)) {
            "dramatic" -> binding.rbDramatic.isChecked = true
            else -> binding.rbNatural.isChecked = true
        }
    }

    private fun setupListeners() {
        binding.btnOverlayPermission.setOnClickListener {
            val intent = Intent(
                Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                Uri.parse("package:$packageName")
            )
            overlayPermissionLauncher.launch(intent)
        }

        binding.btnToggleFloating.setOnClickListener {
            if (FloatingTranslatorService.isRunning) {
                stopService(Intent(this, FloatingTranslatorService::class.java))
                refreshStatus()
                return@setOnClickListener
            }

            if (!Settings.canDrawOverlays(this)) {
                Toast.makeText(
                    this,
                    "Pehle 'Display Over Other Apps' allow karein.",
                    Toast.LENGTH_SHORT
                ).show()
                binding.btnOverlayPermission.performClick()
                return@setOnClickListener
            }

            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
                ContextCompat.checkSelfPermission(this, Manifest.permission.POST_NOTIFICATIONS) !=
                PackageManager.PERMISSION_GRANTED
            ) {
                notificationPermissionLauncher.launch(Manifest.permission.POST_NOTIFICATIONS)
            } else {
                requestScreenCaptureAndStart()
            }
        }

        binding.rgMode.setOnCheckedChangeListener { _, checkedId ->
            val mode = when (checkedId) {
                R.id.rb_manga -> "manga"
                R.id.rb_novel -> "novel"
                R.id.rb_chrome -> "chrome"
                else -> "auto"
            }
            TranslationClient.saveMode(this, mode)
        }

        binding.rgTone.setOnCheckedChangeListener { _, checkedId ->
            val tone = if (checkedId == R.id.rb_dramatic) "dramatic" else "natural"
            TranslationClient.saveTone(this, tone)
        }

        binding.btnSaveServer.setOnClickListener {
            val url = binding.etServerUrl.text.toString().trim()
            if (url.startsWith("http://") || url.startsWith("https://")) {
                TranslationClient.saveServerUrl(this, url)
                Toast.makeText(this, "Engine URL save ho gaya!", Toast.LENGTH_SHORT).show()
            } else {
                Toast.makeText(this, "Sahi https:// URL likhein.", Toast.LENGTH_SHORT).show()
            }
        }

        binding.btnCopyLast.setOnClickListener {
            val text = binding.tvLastTranslation.text.toString()
            val clipboard = getSystemService(Context.CLIPBOARD_SERVICE) as ClipboardManager
            clipboard.setPrimaryClip(ClipData.newPlainText("Roman Urdu", text))
            Toast.makeText(this, "Copy ho gaya!", Toast.LENGTH_SHORT).show()
        }
    }

    private fun requestScreenCaptureAndStart() {
        val projectionManager =
            getSystemService(Context.MEDIA_PROJECTION_SERVICE) as MediaProjectionManager
        screenCaptureLauncher.launch(projectionManager.createScreenCaptureIntent())
    }

    private fun refreshStatus() {
        val hasOverlay = Settings.canDrawOverlays(this)
        binding.btnOverlayPermission.visibility =
            if (hasOverlay) android.view.View.GONE else android.view.View.VISIBLE

        binding.tvOverlayStatus.text = when {
            !hasOverlay -> "Step 1: 'Display Over Other Apps' permission allow karein."
            FloatingTranslatorService.isRunning -> "Floating button ON hai — kisi bhi app (Chrome, Manga, Novel) par tap karein."
            else -> "Ready! Niche button daba kar screen capture allow karein."
        }

        binding.btnToggleFloating.text = if (FloatingTranslatorService.isRunning) {
            "Floating Button Band Karein"
        } else {
            "Floating Button On Karein"
        }

        val last = TranslationClient.getLastTranslation(this)
        if (last.isNotBlank()) {
            binding.tvLastTranslation.text = last
        }
    }
}
