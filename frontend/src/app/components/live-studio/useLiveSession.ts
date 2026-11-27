import { useEffect, useMemo, useRef, useState } from "react";
import { LiveSessionStore, type StudioSession } from "../../lib/live/presentation/session";
import { createStudioPublisher, type OverlayPresence, type TransportStatus } from "../../lib/live/presentation/transport";
import { assetsOf } from "../../lib/live/presentation/payloads";
import type { BridgeAdapter } from "../../lib/broadcast/bridgeAdapter";
import { useBroadcast } from "../../lib/broadcast/useBroadcast";

let singleton: LiveSessionStore | null = null;
export const sessionStore = () => (singleton ??= new LiveSessionStore());

export function preloadImages(urls: string[]): Promise<{ ok: number; failed: string[] }> {
  return Promise.all(
    urls.map(
      (src) =>
        new Promise<string | null>((res) => {
          const img = new Image();
          img.onload = () => res(null);
          img.onerror = () => res(src);
          img.src = src;
        }),
    ),
  ).then((r) => ({ ok: r.filter((x) => x === null).length, failed: r.filter((x): x is string => !!x) }));
}

/** Studio session state + live publishing of Program to every Browser Source transport. */
export function useLiveSession() {
  const store = useMemo(sessionStore, []);
  const [session, setSession] = useState<StudioSession>(store.state);
  const [overlays, setOverlays] = useState<OverlayPresence[]>([]);
  const [bridgeOverlays, setBridgeOverlays] = useState<OverlayPresence[]>([]);
  const [transport, setTransport] = useState<TransportStatus>("connecting");
  const [assets, setAssets] = useState<{ pending: boolean; failed: string[]; total: number }>({ pending: false, failed: [], total: 0 });
  const { controller, state: bc } = useBroadcast();
  const publisher = useRef<ReturnType<typeof createStudioPublisher> | null>(null);

  useEffect(() => store.onChange(setSession), [store]);

  // One publisher per session id; republish the current state on (re)subscribe.
  useEffect(() => {
    const pub = createStudioPublisher(session.sessionId, setOverlays, setTransport);
    publisher.current = pub;
    pub.publish(store.publicState());
    const off = store.onProgram((s) => pub.publish(s));
    return () => {
      off();
      pub.close();
      publisher.current = null;
    };
  }, [session.sessionId, store]);

  // Mirror to the companion bridge when it is the connected provider.
  useEffect(() => {
    if (bc.provider !== "bridge" || bc.connection !== "connected") return;
    const a = controller.provider as BridgeAdapter | null;
    a?.sendSession(store.publicState());
    const offProgram = store.onProgram((s) => a?.sendSession(s));
    // Browser Sources connected through the bridge (SSE) count toward readiness too.
    const sync = () => {
      const c = a?.sessionClients.get(store.state.sessionId);
      setBridgeOverlays(c && c.count > 0 ? Array.from({ length: c.count }, (_, i) => ({ key: `bridge-${i}`, ack: c.revision, preview: false, at: new Date().toISOString(), transport: "bridge" })) : []);
    };
    const offClients = a?.onSessionClients(sync);
    sync();
    return () => {
      offProgram();
      offClients?.();
      setBridgeOverlays([]);
    };
  }, [bc.provider, bc.connection, controller, store, session.sessionId]);

  // Preload visual assets for whatever is in Preview or Program.
  const assetKey = [...assetsOf(session.preview), ...assetsOf(session.program)].join("|");
  useEffect(() => {
    const urls = assetKey ? [...new Set(assetKey.split("|"))] : [];
    if (!urls.length) return setAssets({ pending: false, failed: [], total: 0 });
    setAssets({ pending: true, failed: [], total: urls.length });
    let cancelled = false;
    void preloadImages(urls).then((r) => !cancelled && setAssets({ pending: false, failed: r.failed, total: urls.length }));
    return () => {
      cancelled = true;
    };
  }, [assetKey]);

  return { store, session, overlays: [...overlays, ...bridgeOverlays], transport, assets };
}
