import { inject, Injectable } from '@angular/core';
import { Observable } from 'rxjs';
import type {
  BackendCertificateStatus,
  CertificateDto,
  CertificateVerificationDto,
  PageResponse,
} from '../../models/api.models';
import { ApiClientService } from '../api-client.service';

@Injectable({ providedIn: 'root' })
export class CertificateApiService {
  private readonly api = inject(ApiClientService);

  issueCertificate(courseId: string, studentName?: string): Observable<CertificateDto> {
    return this.api.post<CertificateDto>(this.api.endpoints.certificates.issue, {
      courseId,
      studentName,
    });
  }

  listMyCertificates(): Observable<CertificateDto[]> {
    return this.api.get<CertificateDto[]>(this.api.endpoints.certificates.me);
  }

  listAllCertificates(page = 0, size = 50): Observable<PageResponse<CertificateDto>> {
    return this.api.getPage<CertificateDto>(this.api.endpoints.certificates.base, {
      params: { page, size },
    });
  }

  verifyByCode(code: string): Observable<CertificateVerificationDto> {
    return this.api.get<CertificateVerificationDto>(this.api.endpoints.certificates.verify(code));
  }

  updateStatus(
    id: string,
    status: BackendCertificateStatus,
    reason?: string
  ): Observable<CertificateDto> {
    return this.api.patch<CertificateDto>(this.api.endpoints.certificates.updateStatus(id), {
      status,
      reason,
    });
  }
}
