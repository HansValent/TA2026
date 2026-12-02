// src/hooks/useJadwalSocket.ts
"use client";

import { useEffect } from "react";
import { io, Socket } from "socket.io-client";

const SOCKET_URL =
  process.env.NEXT_PUBLIC_WS_URL ||
  (typeof window !== "undefined"
    ? `${window.location.protocol}//${window.location.hostname}:3005`
    : "http://localhost:3005");

export function useJadwalSocket(events: string[], onEvent: () => void) {
  useEffect(() => {
    const socket: Socket = io(SOCKET_URL, {
      transports: ["websocket", "polling"],
      reconnectionAttempts: 3,
      reconnectionDelay: 2000,
      timeout: 3000,
    });

    events.forEach((eventName) => {
      socket.on(eventName, onEvent);
    });

    return () => {
      events.forEach((eventName) => {
        socket.off(eventName, onEvent);
      });
      socket.disconnect();
    };
  }, [events, onEvent]);
}