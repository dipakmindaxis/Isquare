import apiClient from "../../../API/apiClient";
import { API_ENDPOINTS } from "../../../API/apiConfig";
import type { Notification } from '../../../features/Notifications/notificationSlice';

export const getNotifications = async (): Promise<Notification[]> => {
    const response = await apiClient.get<Notification[]>(API_ENDPOINTS.Notifications);
    return Array.isArray(response.data) ? response.data : [];
};

export const markAllNotificationsAsRead = async (): Promise<void> => {
    await apiClient.put(API_ENDPOINTS.MarkAllNotificationsRead);
};

export const markNotificationAsRead = async (notificationId: number): Promise<void> => {
    const url = `${API_ENDPOINTS.Notifications}/${notificationId}/read`;
    await apiClient.put(url);
};

export const deleteNotification = async (notificationId: number): Promise<void> => {
    const url = `${API_ENDPOINTS.Notifications}/${notificationId}`;
    await apiClient.delete(url);
};

export const clearAllNotifications = async (): Promise<void> => {
    const url = `${API_ENDPOINTS.Notifications}/clear-all`;
    await apiClient.delete(url);
};