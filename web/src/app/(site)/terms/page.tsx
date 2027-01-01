import type { Metadata } from "next";
import { type Clause, LegalPage } from "@/components/site/legal-page";

export const metadata: Metadata = { title: "Terms and conditions | haytcharr", description: "What you can expect from Haytcharr, and what we expect from you." };

const CLAUSES: Clause[] = [
  {
    id: "agree", title: "The agreement", short: "When you use Haytcharr, you agree to these terms.",
    points: [
      "If you sign up for a business, you confirm you are allowed to act for it.",
      "\"Worker\" means anyone paid through Haytcharr. \"Early pay\" means collecting part of your pay after you earn it and before payday.",
    ],
  },
  {
    id: "do", title: "What we do", short: "We help you pay salaries, offer early pay, and see who was paid.",
    points: [
      "Licensed payment companies move the money. Haytcharr is not a bank.",
      "We work out tax and pension figures from what you enter. You are still responsible for checking them and sending the money to the right offices.",
    ],
  },
  {
    id: "business", title: "If you run a business", short: "Give correct details, and put the money in before you pay.",
    points: [
      "We check every business that signs up. Until we approve it, you can look around, but you cannot add staff, pay salaries or offer early pay.",
      "We can refuse a business, or lock it again, if its details are wrong or we suspect fraud.",
      "Only add people who really work for you, and get their permission to use their details.",
      "Check names, bank accounts and amounts before you confirm. A payment that has been sent cannot be recalled from Haytcharr.",
      "Keep your salary wallet funded. If there is not enough money in it, payments may not go out.",
      "You remain the employer. You are responsible for your workers' contracts, pay and legal rights.",
    ],
  },
  {
    id: "fees", title: "Our fees", short: "You pay only when salaries go out or early pay is collected.",
    points: [
      "Our fee on salaries paid in a month is 1.20% of the first ₦5 million, 0.95% of the next ₦15 million, and 0.75% of anything above ₦20 million.",
      "You get 25% off that fee when your wallet is funded before payday.",
      "The business pays 1% of any early pay its workers collect.",
      "No monthly subscription. We cover the bank transfer charges.",
      "We will tell you at least 30 days before we raise any fee.",
    ],
  },
  {
    id: "early", title: "Early pay", short: "It is the worker's own earned money, not a loan, and it costs the worker ₦0.",
    points: [
      "A worker can collect only part of what they have already earned, within the limits the employer set.",
      "What they collect is taken off their next salary. There is no interest and no late fee.",
      "The worker agrees to this before they collect.",
      "If you joined by yourself, without your employer, early pay is repaid from the bank account you linked. You can see and cancel that permission in the app, but you still owe what you already collected.",
      "The employer must keep early pay, and every other deduction, within what the law allows. We suggest no more than one-third of pay.",
      "An employer can pause or switch off early pay at any time. It does not change pay already collected.",
    ],
  },
  {
    id: "failed", title: "Failed or wrong payments", short: "We will show you what went wrong and help you fix it.",
    points: [
      "If a payment fails, you will see whose it was and you can send it again.",
      "If money went to the wrong account because of details you entered, we will help you ask the bank, but we cannot promise it will come back.",
      "If the mistake was ours, we will put it right.",
    ],
  },
  {
    id: "rules", title: "What is not allowed", short: "No fraud, no fake workers, no sharing of logins.",
    points: [
      "Do not use Haytcharr for money that is not real pay, or to hide where money came from.",
      "Do not try to break into the service or see other people's details.",
      "We may pause an account while we look into something serious. We will tell you why unless the law stops us.",
    ],
  },
  {
    id: "leave", title: "Leaving", short: "You can stop at any time, with no exit fee.",
    points: [
      "Write to help@haytcharr.com. We will send you your records and close your account.",
      "We will return money left in your wallet, after any fee you already owe.",
      "We keep the payment records the law asks us to keep.",
    ],
  },
  {
    id: "responsible", title: "What we are responsible for", short: "We answer for our own mistakes, but not for things outside our control.",
    points: [
      "We are not responsible for delays caused by banks, power or network failures, or by wrong details you entered.",
      "Apart from money we must return to you, the most we would owe a business is the fees it paid us in the 12 months before the problem.",
      "Nothing here removes a right that Nigerian law says cannot be removed, including for fraud or serious carelessness.",
    ],
  },
  {
    id: "disputes", title: "If we disagree", short: "Talk to us first. Nigerian law applies.",
    points: [
      "Write to help@haytcharr.com. We will try to settle it with you within 30 days.",
      "If we cannot, either of us can go to a Nigerian court.",
      "If we change these terms in an important way, we will tell you at least 30 days before. If you do not agree, you can leave.",
    ],
  },
];

export default function TermsPage() {
  return <LegalPage title="Terms you can actually read" lead="What you can expect from us, and what we expect from you. No small print hiding at the bottom." clauses={CLAUSES} />;
}
