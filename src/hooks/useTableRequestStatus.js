import { useCallback, useEffect, useRef, useState } from "react";
import { getFineDineTableRequestStatus } from "../api/restaurantApi";
import { playOrderUpdateSound } from "../utils/orderNotificationSound";
import { useOrderStatusSoundUnlock } from "./useOrderStatusSoundUnlock";

const POLL_INTERVAL_MS = 4000;

const readRequests = (key) => {
  try {
    const requests = JSON.parse(sessionStorage.getItem(key));
    return Array.isArray(requests) ? requests : [];
  } catch {
    return [];
  }
};

export const useTableRequestStatus = ({ slug, sessionId, guestId, onCompleted }) => {
  const storageKey = `tableRequests:${JSON.stringify([slug, sessionId, guestId])}`;
  const [requests, setRequests] = useState(() => readRequests(storageKey));
  const requestsRef = useRef(requests);
  useOrderStatusSoundUnlock();

  const saveRequests = useCallback((next) => {
    requestsRef.current = next;
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(next));
    } catch {
      // Keep the requests visible in this view if storage is unavailable.
    }
    setRequests(next);
  }, [storageKey]);

  const trackRequest = (id, label) => {
    if (!id || requestsRef.current.some((request) => request.id === id)) return;
    saveRequests([{ id, label, status: "open" }, ...requestsRef.current]);
  };

  useEffect(() => {
    const controller = new AbortController();
    let polling = false;

    const poll = async () => {
      if (polling) return;
      const pending = requestsRef.current.filter((request) => request.status === "open");
      if (!pending.length) return;

      polling = true;
      const statuses = await Promise.allSettled(pending.map(({ id }) =>
        getFineDineTableRequestStatus(slug, id, controller.signal)
      ));
      polling = false;
      if (controller.signal.aborted) return;

      const completed = pending.filter((_, index) =>
        statuses[index].status === "fulfilled" && statuses[index].value === "acked"
      );
      if (!completed.length) return;

      const completedIds = new Set(completed.map(({ id }) => id));
      saveRequests(requestsRef.current.map((request) =>
        completedIds.has(request.id) ? { ...request, status: "acked" } : request
      ));
      playOrderUpdateSound("ready");
      onCompleted(completed.length === 1
        ? `Completed request for ${completed[0].label}.`
        : `${completed.length} table requests completed.`);
    };

    const onVisible = () => {
      if (document.visibilityState === "visible") void poll();
    };
    void poll();
    const timer = window.setInterval(poll, POLL_INTERVAL_MS);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [onCompleted, saveRequests, slug]);

  return { requests, trackRequest };
};
