import { useCallback, useEffect, useRef, useState } from "react";
import { errMsg } from "../api";

/**
 * Runs an async loader and tracks data / loading / error.
 * Stale responses (from a previous dependency set) are ignored.
 */
export default function useLoad(loader, deps = []) {
  const [state, setState] = useState({ data: null, loading: true, error: "" });
  const requestId = useRef(0);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const run = useCallback(async () => {
    const id = ++requestId.current;
    setState((s) => ({ ...s, loading: true, error: "" }));

    try {
      const data = await loader();
      if (id === requestId.current) setState({ data, loading: false, error: "" });
    } catch (error) {
      if (id === requestId.current) {
        setState({ data: null, loading: false, error: errMsg(error) });
      }
    }
  }, deps);

  useEffect(() => {
    run();
  }, [run]);

  return { ...state, reload: run };
}
