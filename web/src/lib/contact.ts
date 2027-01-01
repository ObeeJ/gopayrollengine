export const HELP_EMAIL = "help@haytcharr.com";

export const mailTo = (subject: string, body: string) => `mailto:${HELP_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

/** Where every "Set up my business" button goes. */
export const START_LINK = "/sign-up";
