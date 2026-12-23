// Flat fallback of the landing phone: a CSS phone frame around a plain
// <video>. Used when WebGL 2 is missing, its context was lost or the 3D phone
// failed (PhoneErrorBoundary), and as the static placeholder while Phone3D
// loads (clipSrc null).
//
// Props (same meaning as in Phone3D; playback states in playback.js)
//   clipSrc          clip of the active chapter; null loads no video.
//   posterSrc        first frame, shown until the clip has a frame.
//   stillSrc         string | null; when set, an image covers the video.
//   statusBar        colour of the strip above the video (default DEFAULT_STATUS_BAR).
//   autoplay, paused, playToken, onPlaybackChange: see playback.js.
import { useEffect, useRef, useState } from 'react';
import { DEFAULT_STATUS_BAR } from './chapters';
import { createClipVideo, createPlayback } from './playback';

const FlatPhone = ({
  clipSrc = null,
  posterSrc,
  stillSrc = null,
  statusBar = DEFAULT_STATUS_BAR,
  autoplay = false,
  paused = false,
  playToken = 0,
  onPlaybackChange,
}) => {
  const slot = useRef(null);
  const [{ video, playback }] = useState(() => {
    const element = createClipVideo();
    element.className = 'absolute inset-0 w-full h-full object-cover';
    return { video: element, playback: createPlayback(element, playToken) };
  });

  // The video element belongs to the playback, React only places it.
  useEffect(() => {
    const parent = slot.current;
    parent.prepend(video);
    return () => video.remove();
  }, [video]);

  useEffect(() => {
    if (posterSrc) video.setAttribute('poster', posterSrc);
    else video.removeAttribute('poster');
  }, [video, posterSrc]);

  // Order matters: listener, autoplay and pause are set before a clip loads.
  useEffect(() => playback.attach(), [playback]);

  useEffect(() => {
    playback.setListener(onPlaybackChange);
  }, [playback, onPlaybackChange]);

  useEffect(() => {
    playback.setAutoplay(autoplay);
  }, [playback, autoplay]);

  useEffect(() => {
    playback.setPaused(paused);
  }, [playback, paused]);

  useEffect(() => {
    if (!clipSrc) return undefined;
    playback.load(clipSrc);
    return () => playback.release();
  }, [playback, clipSrc]);

  useEffect(() => {
    if (clipSrc) playback.replay(playToken);
  }, [playback, playToken, clipSrc]);

  return (
    <div className="relative h-full max-h-[600px] aspect-[280/600] border-[10px] border-gray-800 rounded-[2.5rem] shadow-2xl bg-black overflow-hidden flex flex-col">
      {/* Status-bar strip in the chapter's colour with the punch-hole camera. */}
      <div className="relative h-[3.5%] shrink-0" style={{ backgroundColor: statusBar }}>
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-black" />
      </div>
      <div ref={slot} className="relative flex-1 min-h-0">
        {(stillSrc || !clipSrc) && (
          <img
            src={stillSrc ?? posterSrc}
            alt=""
            className="absolute inset-0 w-full h-full object-cover"
          />
        )}
      </div>
    </div>
  );
};

export default FlatPhone;
