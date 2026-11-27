// Site-wide live status over Supabase Realtime presence. The broadcaster's
// browser (any page hosting OBSProvider) announces itself only while OBS reports
// an active stream output; every visitor's header listens. When that tab closes
// or its connection drops, presence leaves and the site stops showing LIVE.
// No tables or functions are involved. If Realtime is unavailable, status stays
// off — the site never claims to be live without a confirmed stream.
import { useEffect, useState } from "react";
import type { RealtimeChannel } from "@supabase/supabase-js";
import { supabase } from "../supabaseClient";

const TOPIC = "song-soliloquy:live-status";
type LivePresence = { live: true; since: string };

let channel: RealtimeChannel | null = null;
let users = 0;
let subscribed = false;
let isLive = false;
/** What this tab should announce once subscribed (null = nothing). */
let announce: LivePresence | null = null;
const listeners = new Set<(live: boolean) => void>();

function recompute() {
  const state = channel?.presenceState<LivePresence>() ?? {};
  const next = Object.values(state).some((metas) => metas.some((m) => m.live === true));
  if (next !== isLive) {
    isLive = next;
    listeners.forEach((l) => l(isLive));
  }
}

function sync() {
  if (!channel || !subscribed) return;
  void (announce ? channel.track(announce) : channel.untrack());
}

function acquire() {
  users += 1;
  if (channel) return;
  const key = typeof crypto !== "undefined" && "randomUUID" in crypto ? crypto.randomUUID() : String(Math.random());
  channel = supabase.channel(TOPIC, { config: { presence: { key } } });
  channel
    .on("presence", { event: "sync" }, recompute)
    .subscribe((status) => {
      subscribed = status === "SUBSCRIBED";
      if (subscribed) sync();
      else if (isLive) {
        // Lost the connection: stop claiming live until presence resyncs.
        isLive = false;
        listeners.forEach((l) => l(false));
      }
    });
}

function release() {
  users -= 1;
  if (users > 0 || !channel) return;
  void supabase.removeChannel(channel);
  channel = null;
  subscribed = false;
  users = 0;
  if (isLive) {
    isLive = false;
    listeners.forEach((l) => l(false));
  }
}

/** True while a broadcaster's stream is confirmed live. */
export function useLiveStatus(): boolean {
  const [live, setLive] = useState(isLive);
  useEffect(() => {
    acquire();
    listeners.add(setLive);
    setLive(isLive);
    return () => {
      listeners.delete(setLive);
      release();
    };
  }, []);
  return live;
}

/** Announce this tab as live while `streaming` is true (OBS output active). */
export function useAnnounceLiveStream(streaming: boolean) {
  useEffect(() => {
    acquire();
    return () => {
      announce = null;
      sync();
      release();
    };
  }, []);
  useEffect(() => {
    announce = streaming ? { live: true, since: new Date().toISOString() } : null;
    sync();
  }, [streaming]);
}
