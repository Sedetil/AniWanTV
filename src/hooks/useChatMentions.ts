import { useEffect, useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { isFirebaseConfigured } from "@/lib/firebase";
import { subscribeMentionRooms } from "@/services/chat";

/** Jumlah room chat yang punya mention belum dibaca untuk user yang login. */
export function useChatMentions(): number {
  const { user } = useAuth();
  const [count, setCount] = useState(0);
  useEffect(() => {
    if (!user || !isFirebaseConfigured) {
      setCount(0);
      return;
    }
    return subscribeMentionRooms(user.uid, (ids) => setCount(ids.length));
  }, [user]);
  return count;
}
