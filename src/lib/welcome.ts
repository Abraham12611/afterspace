/** The welcome pop-up's once-per-browser rule. Pure: callers pass in what they read from the page. */
export const WELCOME_KEY = "afterspace:welcome-seen";

export type WelcomeInput = {
  /** `?notice=` from the url (search or hash query): "0" hides, "1" forces */
  notice: string | null;
  /** `?take=1`: a recording, never shown */
  recording: boolean;
  /** the page belongs to the tour (not a made space) */
  tour: boolean;
  /** the localStorage value for WELCOME_KEY */
  stored: string | null;
  /** only the first call of a page load honours `?notice=1` */
  allowForce?: boolean;
};

export function welcomeWanted({ notice, recording, tour, stored, allowForce = true }: WelcomeInput): boolean {
  if (recording || !tour) return false;
  if (notice === "0") return false;
  if (notice === "1" && allowForce) return true;
  return stored !== "seen";
}