import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import type {
  AnnouncementDto,
  CreateAnnouncementRequest,
  CreateNotificationRequest,
  NotificationDto,
  NotificationInboxDto,
} from '../../models/api.models';
import { ApiClientService } from '../api-client.service';

@Injectable({ providedIn: 'root' })
export class NotificationApiService {
  private readonly api = inject(ApiClientService);

  getMyInbox(): Observable<NotificationInboxDto> {
    return this.api.get<NotificationInboxDto>(this.api.endpoints.notifications.me);
  }

  markRead(id: string): Observable<NotificationDto> {
    return this.api.patch<NotificationDto>(this.api.endpoints.notifications.markRead(id), {});
  }

  markAllRead(): Observable<void> {
    return this.api.patch<void>(this.api.endpoints.notifications.readAll, {});
  }

  createNotification(payload: CreateNotificationRequest): Observable<NotificationDto> {
    return this.api.post<NotificationDto>(this.api.endpoints.notifications.base, payload);
  }

  listAnnouncements(): Observable<AnnouncementDto[]> {
    return this.api.get<AnnouncementDto[]>(this.api.endpoints.notifications.announcements);
  }

  createAnnouncement(payload: CreateAnnouncementRequest): Observable<AnnouncementDto> {
    return this.api.post<AnnouncementDto>(this.api.endpoints.notifications.announcements, payload);
  }

  deleteAnnouncement(id: string): Observable<void> {
    return this.api.delete<void>(this.api.endpoints.notifications.announcementById(id));
  }
}
