export const environment = {
  /**
   * Empty base URL means the browser calls the API with relative paths such as
   * `/Cars`. In development the Angular dev-server proxy forwards those calls
   * to the CarRental.Api project (see proxy.conf.json).
   */
  apiBaseUrl: '',
  requestTimeoutMs: 20_000,
} as const;
