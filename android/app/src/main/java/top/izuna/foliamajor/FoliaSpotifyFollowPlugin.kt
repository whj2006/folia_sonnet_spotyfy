package top.izuna.foliamajor

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.media.MediaMetadata
import android.media.session.MediaSessionManager
import android.media.session.PlaybackState
import android.os.SystemClock
import android.provider.Settings
import android.service.notification.NotificationListenerService
import androidx.core.app.NotificationManagerCompat
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import org.json.JSONObject

// Android grants media-session visibility to an enabled listener. No notification content is read.
class SpotifyFollowAccessService : NotificationListenerService()

@CapacitorPlugin(name = "FoliaSpotifyFollow")
class FoliaSpotifyFollowPlugin : Plugin() {
    @PluginMethod
    fun openAccessSettings(call: PluginCall) {
        try {
            activity.startActivity(Intent(Settings.ACTION_NOTIFICATION_LISTENER_SETTINGS))
            call.resolve()
        } catch (error: Exception) {
            call.reject("Unable to open Android notification access", error)
        }
    }

    @PluginMethod
    fun readPlayback(call: PluginCall) {
        val access = NotificationManagerCompat.getEnabledListenerPackages(context).contains(context.packageName)
        val result = JSObject().put("access", access).put("track", JSONObject.NULL)
        if (access) {
            val component = ComponentName(context, SpotifyFollowAccessService::class.java)
            val manager = context.getSystemService(Context.MEDIA_SESSION_SERVICE) as MediaSessionManager
            // The grant may be visible just before Android binds the listener.
            val sessions = try {
                manager.getActiveSessions(component)
            } catch (_: SecurityException) {
                emptyList()
            }
            val spotify = sessions.firstOrNull { it.packageName == "com.spotify.music" }
            val metadata = spotify?.metadata
            val playback = spotify?.playbackState
            val title = metadata?.getString(MediaMetadata.METADATA_KEY_TITLE)?.trim().orEmpty()
            if (metadata != null && playback != null && title.isNotEmpty()
                && playback.state != PlaybackState.STATE_NONE && playback.state != PlaybackState.STATE_STOPPED
                && playback.state != PlaybackState.STATE_ERROR) {
                val playing = playback.state == PlaybackState.STATE_PLAYING
                val elapsed = if (playing && playback.position >= 0 && playback.lastPositionUpdateTime > 0) {
                    (SystemClock.elapsedRealtime() - playback.lastPositionUpdateTime).coerceAtLeast(0)
                } else {
                    0L
                }
                val duration = metadata.getLong(MediaMetadata.METADATA_KEY_DURATION).coerceAtLeast(0)
                val speed = playback.playbackSpeed.toDouble().takeIf { it.isFinite() && it > 0 } ?: 1.0
                val position = (playback.position.coerceAtLeast(0) + elapsed * speed).toLong()
                result.put("track", JSObject()
                    .put("mediaId", metadata.getString(MediaMetadata.METADATA_KEY_MEDIA_ID).orEmpty())
                    .put("title", title)
                    .put("artist", metadata.getString(MediaMetadata.METADATA_KEY_ARTIST).orEmpty())
                    .put("album", metadata.getString(MediaMetadata.METADATA_KEY_ALBUM).orEmpty())
                    .put("durationMs", duration)
                    .put("positionMs", if (duration > 0) position.coerceAtMost(duration) else position)
                    .put("playing", playing)
                    .put("positionKnown", playback.position >= 0)
                    .put("speed", speed))
            }
        }
        call.resolve(result)
    }
}
