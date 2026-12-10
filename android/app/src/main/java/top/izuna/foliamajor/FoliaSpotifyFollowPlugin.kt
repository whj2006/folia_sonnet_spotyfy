package top.izuna.foliamajor

import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.media.MediaMetadata
import android.media.session.MediaController
import android.media.session.MediaSessionManager
import android.media.session.PlaybackState
import android.os.SystemClock
import android.provider.Settings
import android.service.notification.NotificationListenerService
import android.view.KeyEvent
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
    private fun hasAccess() = NotificationManagerCompat.getEnabledListenerPackages(context).contains(context.packageName)

    private fun spotifySession(): MediaController? {
        val component = ComponentName(context, SpotifyFollowAccessService::class.java)
        val manager = context.getSystemService(Context.MEDIA_SESSION_SERVICE) as MediaSessionManager
        // The grant may be visible just before Android binds the listener.
        return try {
            manager.getActiveSessions(component).firstOrNull { it.packageName == "com.spotify.music" }
        } catch (_: SecurityException) {
            null
        }
    }

    private fun PlaybackState.supports(action: Long) = actions and action != 0L

    private fun PlaybackState.toggleAction() = if (state == PlaybackState.STATE_PLAYING) {
        PlaybackState.ACTION_PAUSE
    } else {
        PlaybackState.ACTION_PLAY
    }

    private fun PlaybackState.supportsToggle() = supports(toggleAction()) || supports(PlaybackState.ACTION_PLAY_PAUSE)

    @PluginMethod
    fun sendPlaybackAction(call: PluginCall) {
        val spotify = if (hasAccess()) spotifySession() else null
        val playback = spotify?.playbackState
        if (spotify == null || playback == null) {
            call.resolve(JSObject().put("sent", false))
            return
        }
        val controls = spotify.transportControls
        val sent = when (call.getString("action")) {
            "toggle" -> when {
                playback.supports(playback.toggleAction()) -> {
                    if (playback.toggleAction() == PlaybackState.ACTION_PAUSE) controls.pause() else controls.play()
                    true
                }
                playback.supports(PlaybackState.ACTION_PLAY_PAUSE) -> {
                    val handled = spotify.dispatchMediaButtonEvent(KeyEvent(KeyEvent.ACTION_DOWN, KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE))
                    spotify.dispatchMediaButtonEvent(KeyEvent(KeyEvent.ACTION_UP, KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE))
                    handled
                }
                else -> false
            }
            "previous" -> if (playback.supports(PlaybackState.ACTION_SKIP_TO_PREVIOUS)) {
                controls.skipToPrevious()
                true
            } else false
            "next" -> if (playback.supports(PlaybackState.ACTION_SKIP_TO_NEXT)) {
                controls.skipToNext()
                true
            } else false
            else -> false
        }
        call.resolve(JSObject().put("sent", sent))
    }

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
        val access = hasAccess()
        val result = JSObject().put("access", access).put("track", JSONObject.NULL)
        if (access) {
            val spotify = spotifySession()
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
                    .put("actions", JSObject()
                        .put("toggle", playback.supportsToggle())
                        .put("previous", playback.supports(PlaybackState.ACTION_SKIP_TO_PREVIOUS))
                        .put("next", playback.supports(PlaybackState.ACTION_SKIP_TO_NEXT)))
                    .put("speed", speed))
            }
        }
        call.resolve(result)
    }
}
