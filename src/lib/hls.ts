export const isHlsUrl = (url: string) => /\.m3u8(\?|$)/i.test(url) || url.includes("/proxy/m3u8");

/** Safari (dan sebagian browser Android) memutar HLS tanpa hls.js. */
export const canPlayHlsNatively = () =>
  typeof document !== "undefined" &&
  document.createElement("video").canPlayType("application/vnd.apple.mpegurl") !== "";
