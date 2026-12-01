export interface AppEnvironment {
  production: boolean;
  /** Replace this relative base with the new application's backend URL. */
  apiBaseUrl: string;
}
