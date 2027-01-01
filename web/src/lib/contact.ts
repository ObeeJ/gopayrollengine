export const HELP_EMAIL = "help@haytcharr.com";

export const mailTo = (subject: string, body: string) => `mailto:${HELP_EMAIL}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(body)}`;

/** Until a business can sign up by itself, "Set up my business" opens an email with the questions we need answered. */
export const START_LINK = mailTo("Set up my business on Haytcharr", "Business name:\nNumber of staff:\nMy phone number:");
