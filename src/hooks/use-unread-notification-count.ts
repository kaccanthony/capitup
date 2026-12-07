"use client";

import { useEffect, useState } from "react";
import { createBrowserSupabaseClient } from "@/lib/supabase/browser";

type CountState = { userId: string; count: number | null };

export function useUnreadNotificationCount(
  userId: string | undefined,
  initialCount: number | null,
): number | null {
  const [state, setState] = useState<CountState>(() => ({
    userId: userId ?? "",
    count: initialCount,
  }));

  useEffect(() => {
    if (!userId) return;

    let active = true;
    let request = 0;
    let removeChannel: (() => void) | undefined;
    const update = (count: number | null) => {
      if (active) setState({ userId, count });
    };

    async function connect() {
      try {
        const client = createBrowserSupabaseClient();

        async function refresh() {
          const currentRequest = ++request;
          try {
            const { data, error: authError } = await client.auth.getUser();
            if (!active || currentRequest !== request) return;
            if (authError || data.user?.id !== userId) {
              update(null);
              return;
            }

            const { count, error } = await client
              .from("workflow_notifications")
              .select("id", { count: "exact", head: true })
              .eq("recipient_user_id", userId)
              .is("read_at", null);
            if (!active || currentRequest !== request) return;
            update(error || count === null ? null : count);
          } catch {
            if (active && currentRequest === request) update(null);
          }
        }

        const { data, error } = await client.auth.getUser();
        if (!active) return;
        if (error || data.user?.id !== userId) {
          update(null);
          return;
        }

        const channel = client
          .channel(`workspace-unread:${userId}`)
          .on(
            "postgres_changes",
            {
              event: "*",
              schema: "public",
              table: "workflow_notifications",
              filter: `recipient_user_id=eq.${userId}`,
            },
            () => void refresh(),
          )
          .subscribe((status) => {
            if (!active) return;
            if (status === "SUBSCRIBED") void refresh();
            else if (
              status === "CHANNEL_ERROR" ||
              status === "TIMED_OUT" ||
              status === "CLOSED"
            ) {
              ++request;
              update(null);
            }
          });
        removeChannel = () => void client.removeChannel(channel);

        // Reconcile the server snapshot immediately, even if Realtime is slow.
        void refresh();
        const onVisible = () => {
          if (document.visibilityState === "visible") void refresh();
        };
        const onFocus = () => void refresh();
        const onAuthChange = client.auth.onAuthStateChange((event, session) => {
          if (event === "SIGNED_OUT" || session?.user.id !== userId) {
            ++request;
            update(null);
          } else if (event === "SIGNED_IN") {
            void refresh();
          }
        });
        document.addEventListener("visibilitychange", onVisible);
        window.addEventListener("focus", onFocus);
        const previousRemove = removeChannel;
        removeChannel = () => {
          document.removeEventListener("visibilitychange", onVisible);
          window.removeEventListener("focus", onFocus);
          onAuthChange.data.subscription.unsubscribe();
          previousRemove?.();
        };
      } catch {
        update(null);
      }
    }

    void connect();
    return () => {
      active = false;
      ++request;
      removeChannel?.();
    };
  }, [userId]);

  return state.userId === (userId ?? "") ? state.count : null;
}
