// src/features/Notifications/notificationSlice.ts
import {
  createAsyncThunk,
  createSlice,
  type PayloadAction,
} from "@reduxjs/toolkit";
import {
  clearAllNotifications,
  deleteNotification,
  getNotifications as fetchNotificationsAPI,
  markAllNotificationsAsRead,
  markNotificationAsRead,
} from "../../Modules/HRMS/Services/notificationService";

export interface Notification {
  id: number;
  employeeId?: number;
  message: string;
  isRead: boolean;
  createdAt: string;
  readAt?: string | null;
  entityType?: string | null;
  entityId?: number | null;
}

interface NotificationState {
  notifications: Notification[];
  unreadCount: number;
}

const initialState: NotificationState = {
  notifications: [],
  unreadCount: 0,
};

export const fetchNotifications = createAsyncThunk(
  "notifications/fetchNotifications",
  async () => {
    const response = await fetchNotificationsAPI();
    return response;
  }
);

export const markOneNotificationRead = createAsyncThunk(
  "notifications/markOneRead",
  async (notificationId: number) => {
    await markNotificationAsRead(notificationId);
    return notificationId;
  }
);

export const markAllNotificationsRead = createAsyncThunk(
  "notifications/markAllRead",
  async () => {
    await markAllNotificationsAsRead();
  }
);

export const deleteOneNotification = createAsyncThunk(
  "notifications/deleteOne",
  async (notificationId: number) => {
    await deleteNotification(notificationId);
    return notificationId;
  }
);

export const clearAllNotificationsThunk = createAsyncThunk(
  "notifications/clearAll",
  async () => {
    await clearAllNotifications();
  }
);

const notificationSlice = createSlice({
  name: "notifications",
  initialState,
  reducers: {
    markAllAsRead(state) {
      state.notifications.forEach((n) => (n.isRead = true));
      state.unreadCount = 0;
    },
    clearNotifications(state) {
      state.notifications = [];
      state.unreadCount = 0;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(
        fetchNotifications.fulfilled,
        (state, action: PayloadAction<Notification[]>) => {
          state.notifications = action.payload;
          state.unreadCount = action.payload.filter((n) => !n.isRead).length;
        }
      )
      .addCase(
        markOneNotificationRead.fulfilled,
        (state, action: PayloadAction<number>) => {
          const notificationId = action.payload;
          const notification = state.notifications.find(
            (n) => n.id === notificationId
          );

          if (notification && !notification.isRead) {
            notification.isRead = true;
            state.unreadCount = Math.max(0, state.unreadCount - 1);
          }
        }
      )
      .addCase(markAllNotificationsRead.fulfilled, (state) => {
        state.notifications.forEach((n) => {
          n.isRead = true;
        });
        state.unreadCount = 0;
      })
      .addCase(
        deleteOneNotification.fulfilled,
        (state, action: PayloadAction<number>) => {
          const targetId = action.payload;
          const existing = state.notifications.find((n) => n.id === targetId);
          if (existing && !existing.isRead) {
            state.unreadCount = Math.max(0, state.unreadCount - 1);
          }
          state.notifications = state.notifications.filter(
            (n) => n.id !== targetId
          );
        }
      )
      .addCase(clearAllNotificationsThunk.fulfilled, (state) => {
        state.notifications = [];
        state.unreadCount = 0;
      });
  },
});

export const { markAllAsRead, clearNotifications } = notificationSlice.actions;
export default notificationSlice.reducer;
