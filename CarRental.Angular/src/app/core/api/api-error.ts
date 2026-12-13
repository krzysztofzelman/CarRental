export type ApiErrorKind = 'network' | 'timeout' | 'http' | 'contract' | 'busy' | 'unknown';

/**
 * Normalised transport failure. Components never inspect raw HttpErrorResponse
 * objects, so network, timeout, protocol and contract failures are translated
 * consistently in every part of the UI.
 */
export class ApiError extends Error {
  constructor(
    readonly kind: ApiErrorKind,
    readonly status: number | null = null,
    readonly detail: string | null = null,
  ) {
    super(detail ?? `${kind}${status === null ? '' : ` (${status})`}`);
    this.name = 'ApiError';
  }

  get isNotFound(): boolean {
    return this.kind === 'http' && this.status === 404;
  }

  get isConflict(): boolean {
    return this.kind === 'http' && this.status === 409;
  }

  /**
   * True when a failed write may still have been committed by the API.
   *
   * A timeout, a dropped connection or an unreadable 2xx confirmation says
   * nothing about what the server did. Only an explicit HTTP status (4xx/5xx)
   * proves the request was rejected.
   */
  get isWriteOutcomeUnknown(): boolean {
    return this.kind === 'network' || this.kind === 'timeout' || this.kind === 'contract';
  }
}

export interface ApiErrorMessage {
  key: string;
  params?: Record<string, unknown>;
}

export function apiErrorMessage(error: ApiError): ApiErrorMessage {
  switch (error.kind) {
    case 'network':
      return { key: 'errors.network' };
    case 'timeout':
      return { key: 'errors.timeout' };
    case 'contract':
      return { key: 'errors.contract' };
    case 'busy':
      return { key: 'errors.busy' };
    case 'http': {
      const status = error.status;
      if (status === 400 || status === 422) {
        return { key: 'errors.validation' };
      }
      if (status === 401 || status === 403) {
        return { key: 'errors.forbidden' };
      }
      if (status === 404) {
        return { key: 'errors.notFound' };
      }
      if (status === 409) {
        return { key: 'errors.conflict' };
      }
      if (status !== null && status >= 500) {
        return { key: 'errors.server' };
      }
      return { key: 'errors.status', params: { status: status ?? 0 } };
    }
    default:
      return { key: 'errors.unknown' };
  }
}
