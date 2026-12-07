package top.izuna.foliamajor.online

import java.util.concurrent.TimeUnit
import kotlin.math.abs
import okhttp3.HttpUrl
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import okhttp3.OkHttpClient
import okhttp3.Request
import org.json.JSONObject

/** 为后台队列续播重新获取咪咕、酷狗允许游客播放的完整音频。 */
internal object MusicSquareGuestTransport {
    private val miguId = Regex("migu-([0-9]{1,24})-([A-Z0-9]{1,24})", RegexOption.IGNORE_CASE)
    private val kugouId = Regex("kugou-([a-f0-9]{32})-([0-9]{1,8})", RegexOption.IGNORE_CASE)
    private val client = OkHttpClient.Builder()
        .followRedirects(false)
        .callTimeout(5, TimeUnit.SECONDS)
        .build()

    fun requiresFreshUrl(providerId: String, songId: String): Boolean = providerId == "musicsquare" &&
        (miguId.matches(songId) || kugouId.matches(songId) || MusicSquareBilibiliTransport.matches(songId))

    fun resolvePlayUrl(songId: String?): String? {
        val id = songId.orEmpty()
        miguId.matchEntire(id)?.let { return miguAudio(it.groupValues[1], it.groupValues[2]) }
        kugouId.matchEntire(id)?.let { return kugouAudio(it.groupValues[1], it.groupValues[2].toInt()) }
        return MusicSquareBilibiliTransport.resolvePlayUrl(id)
    }

    private fun getJson(url: String): JSONObject? = client.newCall(Request.Builder().url(url).build()).execute().use { response ->
        if (!response.isSuccessful) return null
        response.body?.string()?.let(::JSONObject)
    }

    private fun publicAudioUrl(value: String?, allowedHost: (String) -> Boolean): HttpUrl? = value?.toHttpUrlOrNull()?.takeIf {
        it.isHttps && it.port == 443 && it.username.isEmpty() && it.password.isEmpty() && allowedHost(it.host)
    }

    private fun miguAudio(contentId: String, copyrightId: String): String? {
        val detail = getJson("https://app.c.nf.migu.cn/MIGUM2.0/v1.0/content/resourceinfo.do?resourceType=2&resourceId=$contentId") ?: return null
        if (detail.optString("code") != "000000") return null
        val resources = detail.optJSONArray("resource") ?: return null
        val track = (0 until resources.length()).asSequence().mapNotNull { resources.optJSONObject(it) }.firstOrNull {
            it.optString("contentId") == contentId && it.optString("copyrightId") == copyrightId
        } ?: return null
        if (track.optString("vipType", "unknown") != "" || track.optString("chargeAuditions") != "0" || track.optString("copyright") != "1") return null
        val formats = track.optJSONArray("rateFormats") ?: return null
        val expectedBytes = (0 until formats.length()).asSequence().mapNotNull { formats.optJSONObject(it) }
            .firstOrNull { it.optString("formatType") == "PQ" && it.optString("fileType") == "mp3" }?.optLong("size") ?: return null
        if (expectedBytes <= 0) return null
        val endpoint = "https://app.pd.nf.migu.cn/MIGUM3.0/v1.0/content/sub/listenSong.do" +
            "?channel=mx&contentId=$contentId&copyrightId=$copyrightId&toneFlag=PQ&resourceType=2&netType=01&scene="
        val url = client.newCall(Request.Builder().url(endpoint).header("Range", "bytes=0-31").build()).execute().use { response ->
            if (response.code != 302) return null
            publicAudioUrl(response.header("Location")) { host -> host == "freetyst.nf.migu.cn" }
        } ?: return null
        return client.newCall(Request.Builder().url(url).head().build()).execute().use { response ->
            val type = response.header("Content-Type")?.substringBefore(';')?.trim()
            val bytes = response.header("Content-Length")?.toLongOrNull()
            if (response.code == 200 && type.equals("audio/mpeg", ignoreCase = true) && bytes == expectedBytes) url.toString() else null
        }
    }

    private fun kugouAudio(hash: String, duration: Int): String? {
        val track = getJson("https://m.kugou.com/app/i/getSongInfo.php?cmd=playInfo&hash=$hash") ?: return null
        if (track.optInt("status") != 1 || track.optInt("privilege", -1) != 0 || track.optLong("fileSize") <= 0) return null
        val seconds = track.optInt("timeLength")
        if (seconds <= 0 || (duration > 0 && abs(seconds - duration) > 2)) return null
        return publicAudioUrl(track.optString("url")) { host -> host.endsWith(".kugou.com") }?.toString()
    }
}
