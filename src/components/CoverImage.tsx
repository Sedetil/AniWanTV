import { useEffect, useState, type ImgHTMLAttributes } from "react";
import { coverSrcSet, resized } from "@/lib/images";

interface CoverImageProps extends Omit<ImgHTMLAttributes<HTMLImageElement>, "src" | "srcSet" | "onError"> {
  src: string;
  /** Dipanggil bila gambar aslinya juga gagal dimuat. */
  onError?: () => void;
}

/** Sampul seukuran kartunya. Bila versi kecilnya gagal, gambar aslinya yang dimuat. */
const CoverImage = ({ src, onError, sizes = "(min-width: 768px) 220px, 46vw", ...props }: CoverImageProps) => {
  const [original, setOriginal] = useState(false);
  useEffect(() => setOriginal(false), [src]);
  const srcSet = original ? undefined : coverSrcSet(src);

  return (
    <img
      width={300}
      height={450}
      loading="lazy"
      decoding="async"
      {...props}
      sizes={srcSet && sizes}
      srcSet={srcSet}
      src={srcSet ? resized(src, 360) : src}
      onError={() => (srcSet ? setOriginal(true) : onError?.())}
    />
  );
};

export default CoverImage;
