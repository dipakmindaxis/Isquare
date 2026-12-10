import {
  HubConnection,
  HubConnectionBuilder,
  HubConnectionState,
  LogLevel,
} from "@microsoft/signalr";
import { fetchNotifications } from "../../../features/Notifications/notificationSlice";
import type { AppDispatch } from "../../../store";
import { API_ENDPOINTS } from "../../../API/apiConfig";
import { toast } from "sonner";

export interface SignalRNotificationPayload {
  id?: number;
  employeeId?: number;
  message?: string;
  Message?: string;
  isRead?: boolean;
  createdAt?: string;
  entityType?: string | null;
  entityId?: number | null;
}

let connection: HubConnection | null = null;
let startPromise: Promise<void> | null = null;
let pendingStopTimer: ReturnType<typeof setTimeout> | null = null;
let sharedAudioContext: AudioContext | null = null;
let audioUnlockRegistered = false;

const getAudioContext = (): AudioContext | null => {
  if (typeof window.AudioContext !== "function") return null;
  if (!sharedAudioContext) {
    sharedAudioContext = new window.AudioContext();
  }
  return sharedAudioContext;
};

const registerAudioUnlock = (): void => {
  if (audioUnlockRegistered) return;
  audioUnlockRegistered = true;

  const unlock = () => {
    const ctx = getAudioContext();
    if (ctx && ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    window.removeEventListener("pointerdown", unlock);
    window.removeEventListener("keydown", unlock);
  };

  window.addEventListener("pointerdown", unlock, { passive: true });
  window.addEventListener("keydown", unlock, { passive: true });
};

export const playNotificationTone = (): void => {
  try {
    if (localStorage.getItem("notificationSoundEnabled") === "false") {
      return;
    }

    const ctx = getAudioContext();
    if (!ctx) return;

    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }

    const now = ctx.currentTime;
    const notes = [
      { freq: 880, start: 0, duration: 0.14 },
      { freq: 1174.66, start: 0.11, duration: 0.22 },
    ];

    notes.forEach(({ freq, start, duration }) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();

      osc.type = "sine";
      osc.frequency.setValueAtTime(freq, now + start);

      gain.gain.setValueAtTime(0.0001, now + start);
      gain.gain.exponentialRampToValueAtTime(0.14, now + start + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + start + duration);

      osc.connect(gain);
      gain.connect(ctx.destination);

      osc.start(now + start);
      osc.stop(now + start + duration + 0.02);
    });
  } catch {
    // Ignore audio playback errors if browser blocks autoplay
  }
};

const extractNotificationMessage = (
  payload: string | SignalRNotificationPayload
): string => {
  if (typeof payload === "string") {
    return payload;
  }
  return payload?.message || payload?.Message || "You have a new notification.";
};

export const startSignalRConnection = async (dispatch: AppDispatch): Promise<void> => {
  registerAudioUnlock();

  if (pendingStopTimer) {
    clearTimeout(pendingStopTimer);
    pendingStopTimer = null;
  }

  const token = sessionStorage.getItem("token");
  if (!token) {
    return;
  }

  if (
    connection &&
    (connection.state === HubConnectionState.Connected ||
      connection.state === HubConnectionState.Connecting ||
      connection.state === HubConnectionState.Reconnecting)
  ) {
    return startPromise ?? Promise.resolve();
  }

  if (startPromise) {
    return startPromise;
  }

  const hubUrl = `${API_ENDPOINTS.BaseUrl.replace(/\/api\/?$/, "")}/notificationHub`;

  const newConnection = new HubConnectionBuilder()
    .withUrl(hubUrl, {
      accessTokenFactory: () => sessionStorage.getItem("token") || "",
    })
    .withAutomaticReconnect()
    .configureLogging(LogLevel.Information)
    .build();

  newConnection.off("ReceiveNotification");
  newConnection.on(
    "ReceiveNotification",
    (payload: string | SignalRNotificationPayload) => {
      const msg = extractNotificationMessage(payload);
      playNotificationTone();
      toast.info(msg);
      dispatch(fetchNotifications());
    }
  );

  newConnection.onreconnected(() => {
    dispatch(fetchNotifications());
  });

  connection = newConnection;
  startPromise = newConnection
    .start()
    .then(() => {
      dispatch(fetchNotifications());
    })
    .catch((err) => {
      console.error("SignalR Connection Error: ", err);
      if (connection === newConnection) {
        connection = null;
      }
    })
    .finally(() => {
      startPromise = null;
    });

  return startPromise;
};

export const stopSignalRConnection = (): void => {
  if (pendingStopTimer) {
    clearTimeout(pendingStopTimer);
  }

  // Brief debounce prevents React StrictMode double-mount from aborting negotiation
  pendingStopTimer = setTimeout(async () => {
    pendingStopTimer = null;
    const current = connection;
    connection = null;
    startPromise = null;

    if (current) {
      current.off("ReceiveNotification");
      if (current.state !== HubConnectionState.Disconnected) {
        try {
          await current.stop();
        } catch {
          // Ignore stop errors during teardown
        }
      }
    }
  }, 150);
};
