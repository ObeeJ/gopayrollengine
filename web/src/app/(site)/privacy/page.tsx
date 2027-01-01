import type { Metadata } from "next";
import { type Clause, LegalPage } from "@/components/site/legal-page";

export const metadata: Metadata = { title: "Privacy policy | haytcharr", description: "What Haytcharr knows about you, why, and how to have it changed or removed." };

// Every statement here was checked against the code. If the app starts collecting, keeping or sharing something new, change this page too.
const CLAUSES: Clause[] = [
  {
    id: "who", title: "Who we are", short: "We are Haytcharr. We help businesses in Nigeria pay their workers.",
    points: [
      "If your employer added you, your employer decides why your details are used. We handle them for your employer.",
      "If you joined by yourself as a worker, or you run a business account, we decide how your details are used and we are responsible for them.",
      "For anything about your details, write to help@haytcharr.com.",
    ],
  },
  {
    id: "collect", title: "What we collect", short: "Only what is needed to pay the right person the right amount.",
    points: [
      "About workers: name, email, phone number, bank account, pay, hours worked, and early pay collected.",
      "Your BVN, used for one check that you are a real person. We do not keep the number. We keep only the result of the check.",
      "About business users: name, email, role and sign-in history.",
      "About a business that signs up: its registered name, CAC number and address, and the owner's name and phone number. We use these to check that the business is real.",
      "What you choose to add, such as bills you want to plan around or a savings setting.",
      "Your internet address (IP) when important actions happen, so we can trace misuse.",
    ],
  },
  {
    id: "use", title: "Why we use it", short: "To pay you, protect you, and follow the law.",
    points: [
      "To send salaries and early pay, and to work out tax and pension figures.",
      "To confirm who you are and stop fraud.",
      "To text you your login code, and to warn you if your bank details or phone number change.",
      "We do this because it is needed for the service, because the law asks for it, or because you agreed to it.",
      "Early pay limits are worked out by fixed rules: what you have earned, what you already collected, and the limits your employer set.",
    ],
  },
  {
    id: "share", title: "Who sees it", short: "We never sell your details. We share only what each job needs.",
    points: [
      "Your employer sees your pay, your payments and the early pay you collected.",
      "Monnify and Paystack receive bank details and amounts, to move the money.",
      "Dojah receives your BVN, to check it.",
      "Termii receives your phone number, to send you texts.",
      "The courts, regulators or police, only when the law requires it.",
      "Some of these companies may handle details outside Nigeria. Where that happens, the law asks for proper protection, and so do we.",
    ],
  },
  {
    id: "protect", title: "How we protect it", short: "Email, bank details and business owners' details are scrambled before we store them.",
    points: [
      "One business cannot see another business's workers.",
      "Records of money movements cannot be edited, not even by us through the app.",
      "No system is perfect. If a leak puts you at risk, we will tell you and the Nigeria Data Protection Commission as the law requires.",
    ],
  },
  {
    id: "keep", title: "How long we keep it", short: "As long as you use Haytcharr, and then only as long as the law needs.",
    points: [
      "Payment and tax records must be kept for some years after they are made, even if you leave.",
      "When there is no longer a reason to keep something, we delete it or remove your name from it.",
    ],
  },
  {
    id: "rights", title: "Your rights", short: "They are your details. You stay in charge of them.",
    points: [
      "Ask for a copy of what we have, ask us to correct it, or ask us to delete what we do not have to keep.",
      "Take back a permission you gave. This does not undo what was already done.",
      "Object to how we use your details, or ask a person to look again at an early pay decision.",
      "Write to help@haytcharr.com and we will answer within 30 days.",
      "If you are not happy with our answer, you can complain to the Nigeria Data Protection Commission.",
    ],
  },
  {
    id: "browser", title: "Cookies and your browser", short: "No adverts and no tracking.",
    points: [
      "We keep you signed in by saving a login key in your browser. Signing out removes it.",
      "We do not use advertising or tracking cookies.",
    ],
  },
  {
    id: "changes", title: "Changes to this page", short: "If something important changes, we will tell you before it starts.",
    points: ["Haytcharr is for people old enough to work under Nigerian law. It is not made for children."],
  },
];

export default function PrivacyPage() {
  return <LegalPage title="Your details belong to you" lead="Our privacy policy, in plain words: what we know about you, why, and how to change it." clauses={CLAUSES} />;
}
