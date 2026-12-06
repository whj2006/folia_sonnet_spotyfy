package top.izuna.foliamajor.online

import java.util.concurrent.TimeUnit
import okhttp3.HttpUrl.Companion.toHttpUrlOrNull
import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.RequestBody.Companion.toRequestBody
import org.json.JSONObject

/** WebView 挂起时，按街声曲目的身份获取公开 HLS 地址。 */
internal object StreetVoiceTransport {
    private val mediaIdPattern = Regex("streetvoice-([0-9]{1,15})")
    private val client = OkHttpClient.Builder()
        .followRedirects(false)
        .callTimeout(10, TimeUnit.SECONDS)
        .build()

    fun resolvePlayUrl(mediaId: String?): String? {
        val id = mediaIdPattern.matchEntire(mediaId.orEmpty())?.groupValues?.get(1) ?: return null
        val request = Request.Builder()
            .url("https://streetvoice.com/api/v5/song/$id/hls/file/")
            .post(ByteArray(0).toRequestBody())
            .build()
        return client.newCall(request).execute().use { response ->
            if (!response.isSuccessful) return null
            val body = response.body?.string() ?: return null
            val url = JSONObject(body).optString("file").toHttpUrlOrNull() ?: return null
            url.takeIf {
                it.isHttps && it.host == "akhls.streetvoice.com" && it.port == 443
                    && it.username.isEmpty() && it.password.isEmpty()
                    && it.encodedPath.startsWith("/music/") && it.encodedPath.endsWith(".m3u8")
            }?.toString()
        }
    }
}
