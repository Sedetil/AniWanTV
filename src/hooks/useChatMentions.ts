import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { isFirebaseConfigured } from "@/lib/firebase";

/** Jumlah room chat yang punya mention belum dibaca untuk user yang login. */
export function useChatMentions(): number {
  const { user } = useAuth();
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!user || !isFirebaseConfigured) {
      setCount(0);
      return;
    }
    let unsubscribe: (() => void) | undefined;
    let left = false;
    import("@/services/chat").then(
      ({ subscribeMentionRooms }) => {
        if (!left) unsubscribe = subscribeMentionRooms(user.uid, (ids) => setCount(ids.length));
      },
      () => undefined
    );
    return () => {
      left = true;
      unsubscribe?.();
    };
  }, [user]);
  return count;
}
