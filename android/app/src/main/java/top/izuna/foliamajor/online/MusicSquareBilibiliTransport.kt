package top.izuna.foliamajor.online

import java.util.concurrent.TimeUnit
import kotlin.math.abs
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import okhttp3.OkHttpClient
import okhttp3.Request
import org.json.JSONObject
import top.izuna.foliamajor.VideoStreamProxy

/** 为多源搜索的后台队列获取 B 站音乐投稿的公开独立音轨。 */
internal object MusicSquareBilibiliTransport {
    private val mediaId = Regex("bili-mv-(BV[a-zA-Z0-9]{10})")
    private val referer = "https://www.bilibili.com/"
    private val client = OkHttpClient.Builder()
        .followRedirects(false)
        .callTimeout(5, TimeUnit.SECONDS)
        .build()

    fun matches(id: String): Boolean = mediaId.matches(id)

    fun resolvePlayUrl(id: String): String? {
        val bvid = mediaId.matchEntire(id)?.groupValues?.get(1) ?: return null
        val parts = getPayload(bvid, "player/pagelist?bvid=$bvid")?.optJSONArray("data") ?: return null
        if (parts.length() != 1) return null
        val part = parts.optJSONObject(0) ?: return null
        val cid = part.optLong("cid")
        val duration = part.optLong("duration")
        if (duration < 60L || cid <= 0L) return null
        val playback = getPayload(bvid, "player/playurl?fnval=16&bvid=$bvid&cid=$cid")?.optJSONObject("data") ?: return null
        if (playback.optBoolean("is_preview") || playback.optInt("is_preview") > 0 ||
            abs(playback.optLong("timelength") - duration * 1000L) > 3000L) return null
        val audio = playback.optJSONObject("dash")?.optJSONArray("audio") ?: return null
        val track = (0 until audio.length()).asSequence().mapNotNull { audio.optJSONObject(it) }
            .filter { it.optString("mimeType") == "audio/mp4" }.maxByOrNull { it.optInt("id") } ?: return null
        val backups = track.optJSONArray("backupUrl")
        val urls = buildList {
            add(track.optString("baseUrl"))
            if (backups != null) for (index in 0 until backups.length()) add(backups.optString(index))
        }.mapNotNull(::publicAudioUrl).distinct()
        return VideoStreamProxy.register(urls, mapOf(
            "Referer" to referer, "Origin" to "https://www.bilibili.com", "Range" to "bytes=0-1073741823",
            "User-Agent" to MusicGateway.BILIBILI_USER_AGENT,
        ))
    }

    private fun getPayload(bvid: String, path: String): JSONObject? {
        val request = Request.Builder().url("https://api.bilibili.com/x/$path")
            .header("Referer", "${referer}video/$bvid/")
            .header("Accept", "application/json, text/plain, */*")
            .header("Origin", referer.trimEnd('/'))
            .header("User-Agent", MusicGateway.BILIBILI_USER_AGENT)
            .build()
        return client.newCall(request).execute().use { response ->
            if (!response.isSuccessful) return null
            val payload = response.body?.string()?.let(::JSONObject) ?: return null
            payload.takeIf { it.optInt("code", -1) == 0 }
        }
    }

    private fun publicAudioUrl(raw: String): String? = raw.toHttpUrlOrNull()?.takeIf {
        it.isHttps && it.port == 443 && it.username.isEmpty() && it.password.isEmpty() &&
            (it.host == "upos-hz-mirrorakam.akamaized.net" || streamCdn.matches(it.host))
    }?.toString()

    private val streamCdn = Regex(".+\\.bilivideo\\.(com|cn|net)")
}
