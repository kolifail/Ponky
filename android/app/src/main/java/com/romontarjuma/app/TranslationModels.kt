package com.romontarjuma.app

data class TranslationSegment(
    val order: Int,
    val kind: String,
    val speaker: String,
    val original: String,
    val romanUrdu: String
)

data class TranslationResponse(
    val detectedLanguage: String,
    val detectedFormat: String,
    val romanUrdu: String,
    val segments: List<TranslationSegment>
)
