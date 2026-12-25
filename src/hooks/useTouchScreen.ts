import { useEffect, useState } from "react";

const QUERY = "(hover: none) and (pointer: coarse)";

/** HP/tablet, dari jenis layarnya. Tidak memakai lebar: HP landscape bisa selebar desktop. */
export function useTouchScreen(): boolean {
  const [touch, setTouch] = useState(() => window.matchMedia(QUERY).matches);
  useEffect(() => {
    const media = window.matchMedia(QUERY);
    const update = () => setTouch(media.matches);
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  return touch;
}
