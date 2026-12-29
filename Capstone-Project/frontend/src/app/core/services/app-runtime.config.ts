import { InjectionToken } from '@angular/core';
import { environment } from '../../../environments/environment';

export interface AppRuntimeConfig {
  useMockApi: boolean;
  apiBaseUrl: string;
}

/**
 * Runtime configuration token defaulting to the Angular `environment`.
 * Allows unit tests to toggle demo vs. live API mode cleanly without module mocking.
 */
export const APP_RUNTIME_CONFIG = new InjectionToken<AppRuntimeConfig>('APP_RUNTIME_CONFIG', {
  providedIn: 'root',
  factory: () => ({
    useMockApi: environment.useMockApi,
    apiBaseUrl: environment.apiBaseUrl,
  }),
});
