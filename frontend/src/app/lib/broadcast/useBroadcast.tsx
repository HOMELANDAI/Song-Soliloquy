import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { useAnnounceLiveStream } from "../live/liveStatus";
import { BroadcastController, type ControllerState } from "./controller";

const Ctx = createContext<{ controller: BroadcastController; state: ControllerState } | null>(null);

/** Hosts one BroadcastController for the page; cleans it up on unmount. */
export function BroadcastControllerProvider({ children }: { children: ReactNode }) {
  const controller = useMemo(() => new BroadcastController(), []);
  const [state, setState] = useState(controller.state);
  useEffect(() => {
    const off = controller.onChange(setState);
    return () => {
      off();
      void controller.disconnect();
    };
  }, [controller]);
  // Site-wide LIVE only when the provider itself confirms an active stream (never rehearsal).
  useAnnounceLiveStream(state.connection === "connected" && state.status.streaming === true && !state.rehearsal && state.provider !== "rehearsal");
  return <Ctx.Provider value={{ controller, state }}>{children}</Ctx.Provider>;
}

export function useBroadcast() {
  const v = useContext(Ctx);
  if (!v) throw new Error("useBroadcast must be used within BroadcastControllerProvider");
  return v;
}
