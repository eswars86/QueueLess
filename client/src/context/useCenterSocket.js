import { useCallback, useEffect, useState } from "react";
import { io } from "socket.io-client";
import { API_BASE_URL } from "../api/client.js";

export function useCenterSocket(serviceCenterId, { onQueueUpdated, onTokenCalled } = {}) {
  const [connected, setConnected] = useState(false);
  const [socketError, setSocketError] = useState("");
  const [retryCount, setRetryCount] = useState(0);

  useEffect(() => {
    if (!serviceCenterId) {
      setConnected(false);
      setSocketError("");
      return undefined;
    }

    const socket = io(API_BASE_URL, { autoConnect: true, reconnection: true });
    const joinRoom = () => {
      socket.emit("join_center", { serviceCenterId }, (result) => {
        if (result?.error) setSocketError(result.error);
        else setSocketError("");
      });
    };
    const handleConnect = () => {
      setConnected(true);
      joinRoom();
    };
    const handleDisconnect = () => setConnected(false);
    const handleConnectError = (error) => {
      setConnected(false);
      setSocketError(`Live updates could not connect: ${error.message}`);
    };
    const handleSocketError = (payload) => {
      setSocketError(payload?.message || "The server could not join this service center's live updates.");
    };

    socket.on("connect", handleConnect);
    socket.on("disconnect", handleDisconnect);
    socket.on("connect_error", handleConnectError);
    socket.on("queue:error", handleSocketError);
    socket.on("queue:updated", onQueueUpdated);
    socket.on("token:called", onTokenCalled);

    return () => {
      socket.off("connect", handleConnect);
      socket.off("disconnect", handleDisconnect);
      socket.off("connect_error", handleConnectError);
      socket.off("queue:error", handleSocketError);
      socket.off("queue:updated", onQueueUpdated);
      socket.off("token:called", onTokenCalled);
      socket.disconnect();
    };
  }, [serviceCenterId, onQueueUpdated, onTokenCalled, retryCount]);

  const retry = useCallback(() => setRetryCount((count) => count + 1), []);
  return { connected, socketError, retry };
}
