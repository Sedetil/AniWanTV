import { useState } from "react";
import { AvatarFrame } from "@/components/cosmetics/Cosmetics";
import { usePublicCosmetics } from "@/hooks/useCosmetics";
import { cn } from "@/lib/utils";

/** Foto profil + bingkai kosmetik (data kosmetik digabung per batch, jadi aman dipakai di daftar panjang). */
export const UserAvatar = ({
  uid,
  name,
  photo,
  className,
}: {
  uid: string;
  name: string;
  photo: string | null;
  className?: string;
}) => {
  const cosmetics = usePublicCosmetics([uid])[uid];
  const [broken, setBroken] = useState(false);
  return (
    <AvatarFrame item={cosmetics?.equipped.frame}>
      {photo && !broken ? (
        <img
          src={photo}
          alt=""
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setBroken(true)}
          className={cn("rounded-full object-cover", className)}
        />
      ) : (
        <span className={cn("grid place-items-center rounded-full bg-muted text-sm font-bold uppercase text-muted-foreground", className)}>
          {name.charAt(0) || "?"}
        </span>
      )}
    </AvatarFrame>
  );
};
