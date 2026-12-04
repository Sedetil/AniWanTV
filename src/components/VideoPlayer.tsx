import { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import Hls from "hls.js";
import {
  Play,
  Pause,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  Settings,
  Download,
  Wifi,
  WifiOff,
  SkipBack,
  SkipForward,
  PictureInPicture,
  PictureInPicture2,
  X,
  ChevronUp,
  ChevronDown,
  RefreshCw,
  AlertTriangle,
  Captions,
  Check,
  ChevronLeft,
  ChevronRight,
  Gauge,
  SlidersHorizontal,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";
import { useIsMobile } from "@/hooks/use-mobile";

export interface VideoSubtitle {
  url: string;
  lang: string;
  label?: string;
}

interface VideoPlayerProps {
  src: string;
  title?: string;
  poster?: string;
  className?: string;
  /** Track subtitle WebVTT yang ditawarkan di menu setting. */
  subtitles?: VideoSubtitle[];
  /** Label kualitas yang tersedia (mis. "auto", "1080p"); dipilih lewat menu setting. */
  qualities?: string[];
  quality?: string;
  onQualityChange?: (quality: string) => void;
  /** Lanjutkan dari detik ini (riwayat tonton). Di-seek sekali per mount. */
  startTime?: number;
  /** Dipanggil tiap timeupdate dengan posisi & durasi (detik). */
  onProgress?: (currentTime: number, duration: number) => void;
  onError?: () => void;
  onEnded?: () => void;
  maxRetries?: number;
}

const SUBTITLE_PREF_KEY = "aniwan.subtitleLang";
const SUBTITLE_OFF = "off";

/** Teks cue WebVTT tanpa tag (<i>, <b>, <c.x>, dll.). */
const cueToText = (cue: TextTrackCue) =>
  ((cue as VTTCue).text || "").replace(/<[^>]+>/g, "").trim();

const SPEEDS = [0.5, 0.75, 1, 1.25, 1.5, 2];

/** Jarak menu setting dari bawah player (px) = tepat di atas bar kontrol. */
const SETTINGS_BOTTOM = 72;
const SETTINGS_BOTTOM_FULLSCREEN = 96;

type SettingsPage = "main" | "quality" | "subtitle" | "speed";

/** Baris menu utama: ikon, nama, nilai saat ini, panah (seperti YouTube). */
const MenuRow = ({
  icon: Icon,
  label,
  value,
  onClick,
}: {
  icon: typeof Gauge;
  label: string;
  value: string;
  onClick: () => void;
}) => (
  <button
    onClick={onClick}
    className="flex w-full items-center gap-3 px-4 py-2.5 text-sm text-white hover:bg-white/10 transition-colors"
  >
    <Icon className="h-4 w-4 shrink-0" />
    <span className="flex-1 text-left">{label}</span>
    <span className="text-white/60">{value}</span>
    <ChevronRight className="h-4 w-4 text-white/60" />
  </button>
);

/** Satu pilihan di sub-menu, dengan tanda centang untuk yang aktif. */
const OptionRow = ({ active, label, onClick }: { active: boolean; label: string; onClick: () => void }) => (
  <button
    onClick={onClick}
    className="flex w-full items-center gap-3 px-4 py-2 text-sm text-white hover:bg-white/10 transition-colors"
  >
    <Check className={cn("h-4 w-4 shrink-0", active ? "opacity-100" : "opacity-0")} />
    <span className="flex-1 text-left">{label}</span>
  </button>
);

const qualityLabel = (q?: string) => (!q || q === "auto" ? "Otomatis" : q);
const speedLabel = (s: number) => (s === 1 ? "Normal" : `${s}x`);

/**
 * Menu setting player ala YouTube: daftar utama → sub-menu (Kualitas, Subtitle,
 * Kecepatan) di tempat yang sama, dengan tombol kembali.
 */
const SettingsPanel = ({
  playbackSpeed,
  onSpeedChange,
  qualities,
  quality,
  onQualityChange,
  subtitles,
  activeSubtitleLang,
  onSubtitleChange,
}: {
  playbackSpeed: number;
  onSpeedChange: (speed: number) => void;
  qualities: string[];
  quality?: string;
  onQualityChange: (quality: string) => void;
  subtitles: VideoSubtitle[];
  activeSubtitleLang: string;
  onSubtitleChange: (lang: string) => void;
}) => {
  const [page, setPage] = useState<SettingsPage>("main");
  const subtitleLabel =
    activeSubtitleLang === SUBTITLE_OFF
      ? "Mati"
      : subtitles.find((s) => s.lang === activeSubtitleLang)?.label || activeSubtitleLang;

  if (page !== "main") {
    const title = { quality: "Kualitas", subtitle: "Subtitle", speed: "Kecepatan" }[page];
    return (
      <div className="py-1">
        <button
          onClick={() => setPage("main")}
          className="flex w-full items-center gap-2 border-b border-white/10 px-3 py-2.5 text-sm font-medium text-white hover:bg-white/10"
        >
          <ChevronLeft className="h-4 w-4" /> {title}
        </button>
        <div className="py-1">
          {page === "quality" &&
            qualities.map((q) => (
              <OptionRow key={q} active={q === quality} label={qualityLabel(q)} onClick={() => onQualityChange(q)} />
            ))}
          {page === "subtitle" && (
            <>
              <OptionRow
                active={activeSubtitleLang === SUBTITLE_OFF}
                label="Mati"
                onClick={() => onSubtitleChange(SUBTITLE_OFF)}
              />
              {subtitles.map((s) => (
                <OptionRow
                  key={s.url}
                  active={s.lang === activeSubtitleLang}
                  label={s.label || s.lang}
                  onClick={() => onSubtitleChange(s.lang)}
                />
              ))}
            </>
          )}
          {page === "speed" &&
            SPEEDS.map((speed) => (
              <OptionRow
                key={speed}
                active={playbackSpeed === speed}
                label={speedLabel(speed)}
                onClick={() => onSpeedChange(speed)}
              />
            ))}
        </div>
      </div>
    );
  }

  return (
    <div className="py-1">
      {qualities.length > 1 && (
        <MenuRow icon={SlidersHorizontal} label="Kualitas" value={qualityLabel(quality)} onClick={() => setPage("quality")} />
      )}
      {subtitles.length > 0 && (
        <MenuRow icon={Captions} label="Subtitle" value={subtitleLabel} onClick={() => setPage("subtitle")} />
      )}
      <MenuRow icon={Gauge} label="Kecepatan" value={speedLabel(playbackSpeed)} onClick={() => setPage("speed")} />
    </div>
  );
};

const isHlsUrl = (url: string) => /\.m3u8(\?|$)/i.test(url) || url.includes("/proxy/m3u8");

/** Safari (dan sebagian browser Android) memutar HLS tanpa hls.js. */
const canPlayHlsNatively = () =>
  typeof document !== "undefined" &&
  document.createElement("video").canPlayType("application/vnd.apple.mpegurl") !== "";

const VideoPlayer = ({
  src,
  title,
  poster,
  className,
  subtitles = [],
  qualities = [],
  quality,
  onQualityChange,
  startTime,
  onProgress,
  onError,
  onEnded,
  maxRetries = 3
}: VideoPlayerProps) => {
  const videoRef = useRef<HTMLVideoElement>(null);
  const containerRef = useRef<HTMLDivElement>(null);
  const progressBarRef = useRef<HTMLDivElement>(null);
  const controlsTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  /** Posisi tonton yang dipulihkan setelah `src` berganti (ganti kualitas). */
  const pendingResumeRef = useRef<{ time: number; play: boolean } | null>(null);
  const trackElsRef = useRef<(HTMLTrackElement | null)[]>([]);
  const onProgressRef = useRef(onProgress);
  onProgressRef.current = onProgress;
  const resumedRef = useRef(false);
  
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [buffered, setBuffered] = useState(0);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isBuffering, setIsBuffering] = useState(false);
  const [networkStatus, setNetworkStatus] = useState<'online' | 'offline'>('online');
  const [settingsMenuOpen, setSettingsMenuOpen] = useState(false);
  const [isTheaterMode, setIsTheaterMode] = useState(false);
  const [isMiniPlayer, setIsMiniPlayer] = useState(false);
  const [lastActivity, setLastActivity] = useState(Date.now());
  const [volumeSliderOpen, setVolumeSliderOpen] = useState(false);
  const [isOrientationLocked, setIsOrientationLocked] = useState(false);
  const [retryCount, setRetryCount] = useState(0);
  const [isRetrying, setIsRetrying] = useState(false);
  
  const isMobile = useIsMobile();

  // ─── Subtitle: dirender sendiri seperti di aplikasi (posisi & gaya terkontrol) ──
  const [subtitleLang, setSubtitleLang] = useState<string>(() => {
    try {
      return localStorage.getItem(SUBTITLE_PREF_KEY) || "";
    } catch {
      return "";
    }
  });
  const [cueText, setCueText] = useState("");
  // Pilihan user bila tersedia; bila belum pernah memilih → track pertama (Indonesia didahulukan oleh induk).
  const activeSubtitle =
    subtitleLang === SUBTITLE_OFF
      ? null
      : subtitles.find((s) => s.lang === subtitleLang) ?? subtitles[0] ?? null;
  const subtitleKey = subtitles.map((s) => s.url).join("|");

  useEffect(() => {
    const video = videoRef.current;
    setCueText("");
    if (!video) return;

    const activeIndex = activeSubtitle ? subtitles.findIndex((s) => s.url === activeSubtitle.url) : -1;
    const activeTrack = activeIndex >= 0 ? trackElsRef.current[activeIndex]?.track ?? null : null;
    // Semua track lain (termasuk yang dibuat hls.js) dimatikan agar browser tidak ikut merender.
    for (const t of Array.from(video.textTracks)) {
      t.mode = t === activeTrack ? "hidden" : "disabled";
    }
    if (!activeTrack) return;

    const onCueChange = () => {
      const cues = activeTrack.activeCues ? Array.from(activeTrack.activeCues) : [];
      setCueText(cues.map(cueToText).filter(Boolean).join("\n"));
    };
    activeTrack.addEventListener("cuechange", onCueChange);
    onCueChange();
    return () => activeTrack.removeEventListener("cuechange", onCueChange);
    // subtitleKey mewakili isi `subtitles` (array baru tiap render induk).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeSubtitle?.url, subtitleKey]);

  // Pulihkan posisi & status putar setelah sumber berganti (ganti kualitas).
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    const onLoadedMetadata = () => {
      const pending = pendingResumeRef.current;
      if (!pending) return;
      pendingResumeRef.current = null;
      video.currentTime = pending.time;
      if (pending.play) video.play().catch(() => undefined);
    };
    video.addEventListener("loadedmetadata", onLoadedMetadata);
    return () => video.removeEventListener("loadedmetadata", onLoadedMetadata);
  }, []);

  // Lanjutkan dari riwayat tonton (seperti app: seek ke lastPosition bila > 0).
  // Tidak dilanjutkan bila posisi tinggal <10 detik dari akhir (agar tidak langsung pindah episode).
  useEffect(() => {
    const video = videoRef.current;
    if (!video || resumedRef.current || !startTime || startTime <= 0) return;
    const apply = () => {
      if (resumedRef.current) return;
      resumedRef.current = true;
      const d = video.duration;
      if (!Number.isFinite(d) || startTime < d - 10) video.currentTime = startTime;
    };
    if (video.readyState >= 1) {
      apply();
      return;
    }
    video.addEventListener("loadedmetadata", apply);
    return () => video.removeEventListener("loadedmetadata", apply);
  }, [startTime]);

  // HLS (.m3u8) diputar lewat hls.js kecuali browser mendukungnya secara native.
  const useHlsJs = isHlsUrl(src) && !canPlayHlsNatively() && Hls.isSupported();

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !useHlsJs) return;

    setIsLoading(true);
    setError(null);
    const hls = new Hls({ enableWorker: true });
    // Subtitle bawaan manifest tidak ditampilkan; subtitle dirender sendiri.
    hls.subtitleDisplay = false;
    let recovered = 0;
    hls.on(Hls.Events.ERROR, (_event, data) => {
      if (!data.fatal) return;
      // Coba pulih dua kali sebelum menyerah.
      if (recovered < 2 && data.type === Hls.ErrorTypes.NETWORK_ERROR) {
        recovered++;
        hls.startLoad();
        return;
      }
      if (recovered < 2 && data.type === Hls.ErrorTypes.MEDIA_ERROR) {
        recovered++;
        hls.recoverMediaError();
        return;
      }
      setError("Gagal memuat video. Coba server lain.");
      setIsLoading(false);
      onError?.();
    });
    hls.loadSource(src);
    hls.attachMedia(video);
    return () => hls.destroy();
  }, [src, useHlsJs, onError]);

  // Monitor network status
  useEffect(() => {
    const handleOnline = () => setNetworkStatus('online');
    const handleOffline = () => setNetworkStatus('offline');
    
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    
    setNetworkStatus(navigator.onLine ? 'online' : 'offline');
    
    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  // Format time for display
  const formatTime = (time: number) => {
    if (isNaN(time)) return "00:00";
    const hours = Math.floor(time / 3600);
    const minutes = Math.floor((time % 3600) / 60);
    const seconds = Math.floor(time % 60);
    
    if (hours > 0) {
      return `${hours}:${minutes.toString().padStart(2, "0")}:${seconds
        .toString()
        .padStart(2, "0")}`;
    }
    
    return `${minutes.toString().padStart(2, "0")}:${seconds
      .toString()
      .padStart(2, "0")}`;
  };

  // Handle play/pause
  const togglePlay = useCallback(() => {
    if (!videoRef.current) return;
    
    if (isPlaying) {
      videoRef.current.pause();
    } else {
      videoRef.current.play();
    }
    setIsPlaying(!isPlaying);
    resetControlsTimer();
  }, [isPlaying]);

  // Handle volume change
  const handleVolumeChange = useCallback((newVolume: number[]) => {
    const vol = newVolume[0];
    if (!videoRef.current) return;
    
    videoRef.current.volume = vol;
    setVolume(vol);
    setIsMuted(vol === 0);
  }, []);

  // Toggle mute
  const toggleMute = useCallback(() => {
    if (!videoRef.current) return;
    
    if (isMuted) {
      videoRef.current.volume = volume;
      setIsMuted(false);
    } else {
      videoRef.current.volume = 0;
      setIsMuted(true);
    }
  }, [isMuted, volume]);

  // Handle seek
  const handleSeek = useCallback((newTime: number[]) => {
    if (!videoRef.current) return;
    
    const time = newTime[0];
    videoRef.current.currentTime = time;
    setCurrentTime(time);
  }, []);

  // Skip forward/backward
  const skip = useCallback((seconds: number) => {
    if (!videoRef.current) return;
    
    videoRef.current.currentTime += seconds;
    setCurrentTime(videoRef.current.currentTime);
    resetControlsTimer();
  }, []);

  // Lock screen orientation to landscape
  const lockOrientation = useCallback(async () => {
    if (!isMobile) return;
    
    try {
      // Check if Screen Orientation API is supported
      if (screen.orientation && (screen.orientation as any).lock) {
        await (screen.orientation as any).lock('landscape');
        setIsOrientationLocked(true);
      } else if ((screen as any).lockOrientation) {
        // Fallback for older browsers
        (screen as any).lockOrientation('landscape');
        setIsOrientationLocked(true);
      } else if ((screen as any).mozLockOrientation) {
        // Firefox fallback
        (screen as any).mozLockOrientation('landscape');
        setIsOrientationLocked(true);
      } else if ((screen as any).msLockOrientation) {
        // IE/Edge fallback
        (screen as any).msLockOrientation('landscape');
        setIsOrientationLocked(true);
      }
    } catch {
      // Diabaikan: fitur browser opsional (orientasi/fullscreen/PiP) tidak tersedia.
    }
  }, [isMobile]);

  // Unlock screen orientation
  const unlockOrientation = useCallback(() => {
    if (!isMobile || !isOrientationLocked) return;
    
    try {
      if (screen.orientation && (screen.orientation as any).unlock) {
        (screen.orientation as any).unlock();
        setIsOrientationLocked(false);
      } else if ((screen as any).unlockOrientation) {
        (screen as any).unlockOrientation();
        setIsOrientationLocked(false);
      } else if ((screen as any).mozUnlockOrientation) {
        (screen as any).mozUnlockOrientation();
        setIsOrientationLocked(false);
      } else if ((screen as any).msUnlockOrientation) {
        (screen as any).msUnlockOrientation();
        setIsOrientationLocked(false);
      }
    } catch {
      // Diabaikan: fitur browser opsional (orientasi/fullscreen/PiP) tidak tersedia.
    }
  }, [isMobile, isOrientationLocked]);

  // Toggle fullscreen with orientation lock
  const toggleFullscreen = useCallback(async () => {
    if (!containerRef.current) return;
    
    if (!isFullscreen) {
      try {
        // Enter fullscreen
        if (containerRef.current.requestFullscreen) {
          await containerRef.current.requestFullscreen();
        } else if ((containerRef.current as any).webkitRequestFullscreen) {
          await (containerRef.current as any).webkitRequestFullscreen();
        } else if ((containerRef.current as any).mozRequestFullScreen) {
          await (containerRef.current as any).mozRequestFullScreen();
        } else if ((containerRef.current as any).msRequestFullscreen) {
          await (containerRef.current as any).msRequestFullscreen();
        }
        
        // Lock orientation to landscape on mobile devices
        if (isMobile) {
          // Small delay to ensure fullscreen is active before locking orientation
          setTimeout(() => {
            lockOrientation();
          }, 300);
        }
      } catch {
        // Diabaikan: fitur browser opsional (orientasi/fullscreen/PiP) tidak tersedia.
      }
    } else {
      try {
        // Unlock orientation before exiting fullscreen
        if (isMobile && isOrientationLocked) {
          unlockOrientation();
        }
        
        // Exit fullscreen
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else if ((document as any).webkitExitFullscreen) {
          await (document as any).webkitExitFullscreen();
        } else if ((document as any).mozCancelFullScreen) {
          await (document as any).mozCancelFullScreen();
        } else if ((document as any).msExitFullscreen) {
          await (document as any).msExitFullscreen();
        }
      } catch {
        // Diabaikan: fitur browser opsional (orientasi/fullscreen/PiP) tidak tersedia.
      }
    }
  }, [isFullscreen, isMobile, isOrientationLocked, lockOrientation, unlockOrientation]);

  // Toggle theater mode
  const toggleTheaterMode = useCallback(() => {
    setIsTheaterMode(!isTheaterMode);
  }, [isTheaterMode]);

  // Toggle mini player
  const toggleMiniPlayer = useCallback(async () => {
    if (!videoRef.current) return;
    
    try {
      if (!isMiniPlayer) {
        await videoRef.current.requestPictureInPicture();
        setIsMiniPlayer(true);
      } else {
        if (document.pictureInPictureElement) {
          await document.exitPictureInPicture();
          setIsMiniPlayer(false);
        }
      }
    } catch {
      // Diabaikan: fitur browser opsional (orientasi/fullscreen/PiP) tidak tersedia.
    }
  }, [isMiniPlayer]);

  // Handle playback speed change
  const handleSpeedChange = useCallback((speed: number) => {
    if (!videoRef.current) return;
    
    videoRef.current.playbackRate = speed;
    setPlaybackSpeed(speed);
    setSettingsMenuOpen(false);
  }, []);

  // Ganti kualitas: induk mengganti `src`; posisi tonton dipulihkan oleh effect di bawah.
  const handleQualityChange = useCallback((newQuality: string) => {
    const video = videoRef.current;
    if (video) {
      pendingResumeRef.current = { time: video.currentTime, play: !video.paused };
    }
    onQualityChange?.(newQuality);
    setSettingsMenuOpen(false);
  }, [onQualityChange]);

  const handleSubtitleChange = useCallback((lang: string) => {
    setSubtitleLang(lang);
    try {
      localStorage.setItem(SUBTITLE_PREF_KEY, lang);
    } catch {
      // localStorage tidak tersedia (mode privat): pilihan cukup berlaku di sesi ini.
    }
    setSettingsMenuOpen(false);
  }, []);

  // Reset controls timer
  const resetControlsTimer = useCallback(() => {
    setLastActivity(Date.now());
    setShowControls(true);
    
    if (controlsTimeoutRef.current) {
      clearTimeout(controlsTimeoutRef.current);
    }
    
    // Seperti YouTube: kontrol tidak disembunyikan selama menu setting terbuka.
    if (isPlaying && !settingsMenuOpen) {
      controlsTimeoutRef.current = setTimeout(() => {
        setShowControls(false);
      }, 3000);
    }
  }, [isPlaying, settingsMenuOpen]);

  // Menu dibuka → kontrol tetap tampil; ditutup → timer auto-hide berjalan lagi.
  useEffect(() => {
    resetControlsTimer();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [settingsMenuOpen]);

  // Handle mouse movement
  const handleMouseMove = useCallback(() => {
    resetControlsTimer();
  }, [resetControlsTimer]);

  // Handle video click for play/pause
  const handleVideoClick = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    togglePlay();
  }, [togglePlay]);

  // Handle double click for fullscreen
  const handleVideoDoubleClick = useCallback((e: React.MouseEvent) => {
    e.stopPropagation();
    toggleFullscreen();
  }, [toggleFullscreen]);

  // Show/hide controls on mouse movement
  useEffect(() => {
    const container = containerRef.current;
    if (container) {
      container.addEventListener("mousemove", handleMouseMove);
      container.addEventListener("mouseenter", handleMouseMove);
    }
    
    return () => {
      if (controlsTimeoutRef.current) {
        clearTimeout(controlsTimeoutRef.current);
      }
      if (container) {
        container.removeEventListener("mousemove", handleMouseMove);
        container.removeEventListener("mouseenter", handleMouseMove);
      }
    };
  }, [handleMouseMove]);

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (event: MouseEvent) => {
      // Klik di dalam menu / tombol gerigi / lapisan penutupnya diurus elemen itu sendiri.
      const insideSettings = (event.target as Element | null)?.closest?.("[data-settings-menu]");
      if (settingsMenuOpen && !insideSettings) {
        setSettingsMenuOpen(false);
      }
      if (volumeSliderOpen) {
        setVolumeSliderOpen(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setSettingsMenuOpen(false);
        setVolumeSliderOpen(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [settingsMenuOpen, volumeSliderOpen]);

  // Update video events
  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    
    const handleLoadedMetadata = () => {
      setDuration(video.duration);
      setIsLoading(false);
      setError(null);
    };
    
    const handleTimeUpdate = () => {
      setCurrentTime(video.currentTime);
      onProgressRef.current?.(video.currentTime, video.duration);
      
      // Update buffered progress
      if (video.buffered.length > 0) {
        const bufferedEnd = video.buffered.end(video.buffered.length - 1);
        setBuffered((bufferedEnd / video.duration) * 100);
      }
    };
    
    const handleEnded = () => {
      setIsPlaying(false);
      if (onEnded) onEnded();
    };
    
    const handleNetworkError = (e: Event) => {
      // Sumber HLS ditangani hls.js (lihat effect di atas).
      if (useHlsJs) return;
      const target = e.target as HTMLVideoElement;
      if (!target.error) return;

      if (retryCount < maxRetries) {
        setRetryCount((prev) => prev + 1);
        setIsRetrying(true);
        setTimeout(() => {
          if (videoRef.current) {
            const separator = src.includes("?") ? "&" : "?";
            videoRef.current.src = `${src}${separator}_t=${Date.now()}`;
            videoRef.current.load();
            setIsRetrying(false);
          }
        }, 2000);
        return;
      }

      const messages: Record<number, string> = {
        [target.error.MEDIA_ERR_ABORTED]: "Pemutaran dibatalkan.",
        [target.error.MEDIA_ERR_NETWORK]: "Koneksi bermasalah. Periksa internet lalu coba lagi.",
        [target.error.MEDIA_ERR_DECODE]: "Format video tidak didukung.",
        [target.error.MEDIA_ERR_SRC_NOT_SUPPORTED]: "Sumber video tidak didukung. Coba server lain.",
      };
      setError(messages[target.error.code] || "Gagal memuat video. Coba server lain.");
      setIsLoading(false);
      if (onError) onError();
    };
    
    const handleCanPlay = () => {
      setIsLoading(false);
      setRetryCount(0); // Reset retry count on successful load
    };
    
    const handleWaiting = () => {
      setIsBuffering(true);
    };
    
    const handlePlaying = () => {
      setIsLoading(false);
      setIsBuffering(false);
    };

    const handleEnterPiP = () => {
      setIsMiniPlayer(true);
    };

    const handleLeavePiP = () => {
      setIsMiniPlayer(false);
    };
    
    video.addEventListener("loadedmetadata", handleLoadedMetadata);
    video.addEventListener("timeupdate", handleTimeUpdate);
    video.addEventListener("ended", handleEnded);
    video.addEventListener("error", handleNetworkError);
    video.addEventListener("canplay", handleCanPlay);
    video.addEventListener("waiting", handleWaiting);
    video.addEventListener("playing", handlePlaying);
    video.addEventListener("enterpictureinpicture", handleEnterPiP);
    video.addEventListener("leavepictureinpicture", handleLeavePiP);
    
    return () => {
      video.removeEventListener("loadedmetadata", handleLoadedMetadata);
      video.removeEventListener("timeupdate", handleTimeUpdate);
      video.removeEventListener("ended", handleEnded);
      video.removeEventListener("error", handleNetworkError);
      video.removeEventListener("canplay", handleCanPlay);
      video.removeEventListener("waiting", handleWaiting);
      video.removeEventListener("playing", handlePlaying);
      video.removeEventListener("enterpictureinpicture", handleEnterPiP);
      video.removeEventListener("leavepictureinpicture", handleLeavePiP);
    };
  }, [onError, onEnded, src, useHlsJs, retryCount, maxRetries]);

  // Handle fullscreen change
  useEffect(() => {
    const handleFullscreenChange = () => {
      const isCurrentlyFullscreen = !!document.fullscreenElement;
      setIsFullscreen(isCurrentlyFullscreen);
      
      // If we're no longer in fullscreen, unlock orientation
      if (!isCurrentlyFullscreen && isMobile && isOrientationLocked) {
        unlockOrientation();
      }
    };
    
    // Listen for fullscreen changes
    document.addEventListener("fullscreenchange", handleFullscreenChange);
    document.addEventListener("webkitfullscreenchange", handleFullscreenChange);
    document.addEventListener("mozfullscreenchange", handleFullscreenChange);
    document.addEventListener("MSFullscreenChange", handleFullscreenChange);
    
    return () => {
      document.removeEventListener("fullscreenchange", handleFullscreenChange);
      document.removeEventListener("webkitfullscreenchange", handleFullscreenChange);
      document.removeEventListener("mozfullscreenchange", handleFullscreenChange);
      document.removeEventListener("MSFullscreenChange", handleFullscreenChange);
      
      // Clean up orientation lock when component unmounts
      if (isOrientationLocked) {
        unlockOrientation();
      }
    };
  }, [isMobile, isOrientationLocked, unlockOrientation]);

  // Handle keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!videoRef.current) return;
      
      switch (e.key) {
        case " ":
          e.preventDefault();
          togglePlay();
          break;
        case "ArrowLeft":
          skip(-5);
          break;
        case "ArrowRight":
          skip(5);
          break;
        case "ArrowUp":
          e.preventDefault();
          handleVolumeChange([Math.min(1, volume + 0.1)]);
          break;
        case "ArrowDown":
          e.preventDefault();
          handleVolumeChange([Math.max(0, volume - 0.1)]);
          break;
        case "f":
          toggleFullscreen();
          break;
        case "m":
          toggleMute();
          break;
        case "t":
          toggleTheaterMode();
          break;
        case "i":
          toggleMiniPlayer();
          break;
      }
    };
    
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [togglePlay, skip, handleVolumeChange, toggleMute, toggleFullscreen, toggleTheaterMode, toggleMiniPlayer, volume]);

  return (
    <div
      ref={containerRef}
      className={cn(
        "relative bg-black overflow-hidden transition-all duration-300 ease-in-out",
        isFullscreen
          ? "fixed inset-0 w-screen h-screen z-50"
          : isTheaterMode
            ? "w-full max-w-none"
            : "w-full aspect-video",
        isMiniPlayer ? "fixed bottom-4 right-4 w-80 h-45 z-50 rounded-lg shadow-2xl" : "",
        className
      )}
    >
      <video
        ref={videoRef}
        src={useHlsJs ? undefined : src}
        poster={poster}
        className={cn(
          "w-full h-full object-contain transition-all duration-300 ease-in-out",
          isFullscreen ? "max-w-full max-h-full" : ""
        )}
        onClick={handleVideoClick}
        onDoubleClick={handleVideoDoubleClick}
        crossOrigin="anonymous"
        controls={false}
        playsInline
        style={{
          aspectRatio: isFullscreen ? "16/9" : "auto"
        }}
      >
        {subtitles.map((sub, i) => (
          <track
            key={sub.url}
            ref={(el) => {
              trackElsRef.current[i] = el;
            }}
            kind="subtitles"
            src={sub.url}
            srcLang={sub.lang.slice(0, 2).toLowerCase()}
            label={sub.label || sub.lang}
          />
        ))}
      </video>

      {/* Subtitle (gaya seperti aplikasi): teks putih + outline hitam, di atas bar kontrol saat tampil. */}
      {cueText && (
        <div
          className="pointer-events-none absolute inset-x-0 z-10 flex justify-center px-6 transition-[bottom] duration-300 ease-in-out"
          style={{ bottom: showControls ? (isFullscreen ? 120 : 96) : isFullscreen ? 48 : 20 }}
        >
          <p
            className={cn(
              "max-w-[92%] whitespace-pre-line text-center font-medium leading-snug text-white",
              isFullscreen ? "text-2xl md:text-3xl" : "text-base sm:text-lg"
            )}
            style={{
              textShadow:
                "1.5px 1.5px 2px #000, -1.5px -1.5px 2px #000, 1.5px -1.5px 2px #000, -1.5px 1.5px 2px #000",
            }}
          >
            {cueText}
          </p>
        </div>
      )}

      {/* Menu setting ala YouTube: menempel di kanan bawah player, tepat di atas bar kontrol.
          Lapisan transparan menutup menu saat area video diklik (tanpa mem-pause video). */}
      {settingsMenuOpen && (
        <div
          data-settings-menu
          className="absolute inset-0 z-30"
          onClick={(e) => {
            e.stopPropagation();
            setSettingsMenuOpen(false);
          }}
        />
      )}
      <AnimatePresence>
        {settingsMenuOpen && (
          <motion.div
            data-settings-menu
            role="menu"
            className="absolute right-3 z-40 w-64 max-w-[calc(100%-1.5rem)] origin-bottom-right overflow-y-auto rounded-xl border border-white/10 bg-black/90 shadow-2xl backdrop-blur-md"
            style={{
              bottom: isFullscreen ? SETTINGS_BOTTOM_FULLSCREEN : SETTINGS_BOTTOM,
              maxHeight: `calc(100% - ${(isFullscreen ? SETTINGS_BOTTOM_FULLSCREEN : SETTINGS_BOTTOM) + 16}px)`,
            }}
            initial={{ opacity: 0, scale: 0.96, y: 6 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: 6 }}
            transition={{ duration: 0.15, ease: "easeOut" }}
            onClick={(e) => e.stopPropagation()}
          >
            <SettingsPanel
              playbackSpeed={playbackSpeed}
              onSpeedChange={handleSpeedChange}
              qualities={qualities}
              quality={quality}
              onQualityChange={handleQualityChange}
              subtitles={subtitles}
              activeSubtitleLang={activeSubtitle?.lang ?? SUBTITLE_OFF}
              onSubtitleChange={handleSubtitleChange}
            />
          </motion.div>
        )}
      </AnimatePresence>

      {/* Loading indicator */}
      <AnimatePresence>
        {isLoading && (
          <motion.div
            className="absolute inset-0 flex items-center justify-center bg-black/70 backdrop-blur-sm z-20"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
          >
            <div className="flex flex-col items-center space-y-3">
              <div className="w-12 h-12 border-4 border-purple-500 border-t-transparent rounded-full animate-spin"></div>
              <p className="text-white text-sm">Loading...</p>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      
      {/* Buffering indicator */}
      <AnimatePresence>
        {isBuffering && !isLoading && (
          <motion.div
            className="absolute top-4 right-4 z-20"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.3 }}
          >
            <div className="flex items-center space-x-2 bg-black/60 backdrop-blur-sm rounded-full px-3 py-1.5">
              <div className="w-3 h-3 border-2 border-purple-500 border-t-transparent rounded-full animate-spin"></div>
              <span className="text-white text-xs">Buffering...</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      
      {/* Retry indicator */}
      <AnimatePresence>
        {isRetrying && (
          <motion.div
            className="absolute top-4 left-1/2 transform -translate-x-1/2 z-20"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.3 }}
          >
            <div className="flex items-center space-x-2 bg-orange-500/90 backdrop-blur-sm rounded-full px-4 py-2">
              <RefreshCw className="w-4 h-4 text-white animate-spin" />
              <span className="text-white text-sm">Retrying... ({retryCount}/{maxRetries})</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      
      {/* Network status indicator */}
      <AnimatePresence>
        {networkStatus === 'offline' && (
          <motion.div
            className="absolute top-4 left-4 z-20"
            initial={{ opacity: 0, y: -10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.3 }}
          >
            <div className="flex items-center space-x-2 bg-black/60 backdrop-blur-sm rounded-full px-3 py-1.5">
              <WifiOff className="h-3 w-3 text-orange-400" />
              <span className="text-white text-xs">Offline</span>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      
      {/* Error message */}
      <AnimatePresence>
        {error && (
          <motion.div
            className="absolute inset-0 flex items-center justify-center bg-black/80 backdrop-blur-sm z-20"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
          >
            <div className="text-center p-6 max-w-md">
              <div className="w-16 h-16 rounded-full bg-red-500/20 flex items-center justify-center mx-auto mb-4">
                <X className="h-8 w-8 text-red-500" />
              </div>
              <p className="text-white mb-4">{error}</p>
              <div className="flex flex-col sm:flex-row gap-2 justify-center">
                <Button
                  onClick={() => {
                    setRetryCount(0);
                    setError(null);
                    setIsLoading(true);
                    if (videoRef.current) {
                      videoRef.current.load();
                    }
                  }}
                  className="bg-purple-600 hover:bg-purple-700"
                >
                  <RefreshCw className="w-4 h-4 mr-2" />
                  Try Again
                </Button>
                {onError && (
                  <Button
                    onClick={onError}
                    variant="outline"
                    className="border-white/20 text-white hover:bg-white/10"
                  >
                    Try Another Source
                  </Button>
                )}
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
      
      {/* Video controls */}
      <AnimatePresence>
        {showControls && (
          <motion.div
            className="absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black via-black/80 to-transparent p-4"
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            transition={{ duration: 0.3 }}
          >
            {/* Progress bar */}
            <div
              ref={progressBarRef}
              // Area klik lebih tinggi dari jalurnya supaya mudah disentuh.
              className="relative w-full h-4 flex items-center mb-2 cursor-pointer group z-40"
              onClick={(e) => {
                e.stopPropagation();
                if (!videoRef.current || !progressBarRef.current) return;
                const rect = progressBarRef.current.getBoundingClientRect();
                const pos = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
                handleSeek([pos * duration]);
              }}
            >
              {/* Jalur, buffer, dan bagian yang sudah ditonton menebal bersamaan saat hover. */}
              <div className="relative w-full h-1 group-hover:h-1.5 transition-[height] duration-150 bg-white/20 rounded-full overflow-hidden">
                <div
                  className="absolute inset-y-0 left-0 bg-white/30"
                  style={{ width: `${Math.min(buffered, 100)}%` }}
                />
                <div
                  className="absolute inset-y-0 left-0 bg-purple-600"
                  style={{ width: `${(currentTime / duration) * 100 || 0}%` }}
                />
              </div>
              <div
                className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-purple-600 shadow-lg ring-2 ring-white/80 scale-0 group-hover:scale-100 transition-transform duration-150 pointer-events-none"
                style={{ left: `${(currentTime / duration) * 100 || 0}%` }}
              />
            </div>
            
            {isMobile ? (
              // Mobile layout with controls at the bottom
              <div className="flex items-center justify-between z-40">
                <div className="flex items-center space-x-3">
                  {/* Play/Pause button */}
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={(e) => {
                      e.stopPropagation();
                      togglePlay();
                    }}
                    className="text-white hover:text-purple-400 hover:bg-white/20 h-10 w-10"
                  >
                    {isPlaying ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5 ml-0.5" />}
                  </Button>
                  
                  {/* Time display */}
                  <div className="text-white text-sm">
                    {formatTime(currentTime)} / {formatTime(duration)}
                  </div>
                </div>
                
                <div className="flex items-center space-x-1">
                  {/* Volume control - simplified for mobile */}
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleMute();
                    }}
                    className="text-white hover:text-purple-400 hover:bg-white/20 h-8 w-8"
                  >
                    {isMuted || volume === 0 ? (
                      <VolumeX className="h-4 w-4" />
                    ) : (
                      <Volume2 className="h-4 w-4" />
                    )}
                  </Button>
                  
                  {/* Settings button */}
                  <div className="relative">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-white hover:text-purple-400 hover:bg-white/20 h-8 w-8"
                      data-settings-menu
                      aria-label="Pengaturan"
                      aria-expanded={settingsMenuOpen}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSettingsMenuOpen(!settingsMenuOpen);
                      }}
                    >
                      <Settings className="h-4 w-4" />
                    </Button>
                    
                  </div>
                  
                  {/* Fullscreen button */}
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleFullscreen();
                    }}
                    className="text-white hover:text-purple-400 hover:bg-white/20 h-8 w-8"
                  >
                    {isFullscreen ? (
                      <Minimize className="h-4 w-4" />
                    ) : (
                      <Maximize className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </div>
            ) : (
              // Desktop layout with horizontal controls
              <div className="flex items-center justify-between">
                <div className="flex items-center space-x-3">
                  {/* Play/Pause button */}
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={(e) => {
                      e.stopPropagation();
                      togglePlay();
                    }}
                    className="text-white hover:text-purple-400 hover:bg-white/20 h-10 w-10 rounded-full"
                  >
                    {isPlaying ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5 ml-1" />}
                  </Button>
                  
                  {/* Skip buttons */}
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={(e) => {
                      e.stopPropagation();
                      skip(-5);
                    }}
                    className="text-white hover:text-purple-400 hover:bg-white/20 h-8 w-8 rounded-full"
                  >
                    <SkipBack className="h-4 w-4" />
                  </Button>
                  
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={(e) => {
                      e.stopPropagation();
                      skip(5);
                    }}
                    className="text-white hover:text-purple-400 hover:bg-white/20 h-8 w-8 rounded-full"
                  >
                    <SkipForward className="h-4 w-4" />
                  </Button>
                  
                  {/* Volume control */}
                  <div className="flex items-center space-x-2">
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={(e) => {
                        e.stopPropagation();
                        toggleMute();
                      }}
                      className="text-white hover:text-purple-400 hover:bg-white/20 h-8 w-8 rounded-full"
                    >
                      {isMuted || volume === 0 ? (
                        <VolumeX className="h-4 w-4" />
                      ) : (
                        <Volume2 className="h-4 w-4" />
                      )}
                    </Button>
                    <AnimatePresence>
                      {volumeSliderOpen && (
                        <motion.div
                          className="w-24"
                          initial={{ opacity: 0, width: 0 }}
                          animate={{ opacity: 1, width: "6rem" }}
                          exit={{ opacity: 0, width: 0 }}
                          transition={{ duration: 0.2 }}
                        >
                          <Slider
                            value={[isMuted ? 0 : volume]}
                            max={1}
                            step={0.05}
                            onValueChange={handleVolumeChange}
                            className="w-full"
                          />
                        </motion.div>
                      )}
                    </AnimatePresence>
                    <Button
                      variant="ghost"
                      size="icon"
                      onClick={(e) => {
                        e.stopPropagation();
                        setVolumeSliderOpen(!volumeSliderOpen);
                      }}
                      className="text-white hover:text-purple-400 hover:bg-white/20 h-6 w-6 rounded-full"
                    >
                      {volumeSliderOpen ? <ChevronUp className="h-3 w-3" /> : <ChevronDown className="h-3 w-3" />}
                    </Button>
                  </div>
                  
                  {/* Time display */}
                  <div className="text-white text-sm font-medium">
                    {formatTime(currentTime)} / {formatTime(duration)}
                  </div>
                </div>
                
                <div className="flex items-center space-x-2">
                  {/* Theater mode button */}
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleTheaterMode();
                    }}
                    className={cn(
                      "h-8 w-8 rounded-full",
                      isTheaterMode 
                        ? "text-purple-400 bg-white/20" 
                        : "text-white hover:text-purple-400 hover:bg-white/20"
                    )}
                  >
                    <PictureInPicture2 className="h-4 w-4" />
                  </Button>
                  
                  {/* Mini player button */}
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleMiniPlayer();
                    }}
                    className="text-white hover:text-purple-400 hover:bg-white/20 h-8 w-8 rounded-full"
                  >
                    <PictureInPicture className="h-4 w-4" />
                  </Button>
                  
                  {/* Settings button */}
                  <div className="relative">
                    <Button
                      variant="ghost"
                      size="icon"
                      className="text-white hover:text-purple-400 hover:bg-white/20 h-8 w-8 rounded-full"
                      data-settings-menu
                      aria-label="Pengaturan"
                      aria-expanded={settingsMenuOpen}
                      onClick={(e) => {
                        e.stopPropagation();
                        setSettingsMenuOpen(!settingsMenuOpen);
                      }}
                    >
                      <Settings className="h-4 w-4" />
                    </Button>
                    
                  </div>
                  
                  {/* Download button */}
                  <Button
                    variant="ghost"
                    size="icon"
                    className="text-white hover:text-purple-400 hover:bg-white/20 h-8 w-8 rounded-full"
                    asChild
                  >
                    <a href={src} download title={title}>
                      <Download className="h-4 w-4" />
                    </a>
                  </Button>
                  
                  {/* Fullscreen button */}
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={(e) => {
                      e.stopPropagation();
                      toggleFullscreen();
                    }}
                    className="text-white hover:text-purple-400 hover:bg-white/20 h-8 w-8 rounded-full"
                  >
                    {isFullscreen ? (
                      <Minimize className="h-4 w-4" />
                    ) : (
                      <Maximize className="h-4 w-4" />
                    )}
                  </Button>
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
      
      {/* Play button overlay - different for mobile and desktop */}
      <AnimatePresence>
        {!isPlaying && !isLoading && !error && (
          <>
            {isMobile ? (
              // Mobile: Smaller play button at the bottom center
              <motion.div
                className="absolute inset-0 flex items-center justify-center pointer-events-none z-30"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                transition={{ duration: 0.3 }}
              >
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={(e) => {
                    e.stopPropagation();
                    togglePlay();
                  }}
                  className="w-14 h-14 rounded-full bg-white/20 backdrop-blur-sm hover:bg-white/30 text-white pointer-events-auto transition-all duration-200 hover:scale-105"
                >
                  <Play className="h-7 w-7 ml-1" />
                </Button>
              </motion.div>
            ) : (
              // Desktop: Larger play button in the center
              <motion.div
                className="absolute inset-0 flex items-center justify-center pointer-events-none z-30"
                initial={{ opacity: 0, scale: 0.8 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.8 }}
                transition={{ duration: 0.3 }}
              >
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={(e) => {
                    e.stopPropagation();
                    togglePlay();
                  }}
                  className="w-20 h-20 rounded-full bg-white/20 backdrop-blur-sm hover:bg-white/30 text-white pointer-events-auto transition-all duration-200 hover:scale-105"
                >
                  <Play className="h-10 w-10 ml-1" />
                </Button>
              </motion.div>
            )}
          </>
        )}
      </AnimatePresence>
    </div>
  );
};

export default VideoPlayer;
