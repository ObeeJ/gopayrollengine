import { fireEvent, render, screen } from "@testing-library/react";
import { ContactForm } from "@/components/site/contact-form";
import { mailTo, START_LINK } from "@/lib/contact";
import { FAQS } from "@/lib/faqs";

test("the contact form says what is missing instead of opening an empty email", () => {
  render(<ContactForm />);
  fireEvent.click(screen.getByRole("button", { name: /open in my email app/i }));
  expect(screen.getByText("Enter your name")).toBeInTheDocument();
  expect(screen.getByText("Write your message")).toBeInTheDocument();
  expect(screen.queryByText(/email app should be open/i)).not.toBeInTheDocument();
});

test("text typed by a visitor cannot add extra parts to the email link", () => {
  const url = new URL(mailTo("Hi & bye", "a&bcc=someone@x.com\nsecond line"));
  expect(url.searchParams.get("subject")).toBe("Hi & bye");
  expect(url.searchParams.get("bcc")).toBeNull();
  expect(START_LINK).toContain("Number%20of%20staff");
});

test("every pricing question exists in the shared list", () => {
  for (const q of ["Who pays for early pay?", "Do I pay anything in a month with no salaries?", "What if a payment fails?", "Can I stop using Haytcharr any time?"])
    expect(FAQS.some((f) => f.q === q)).toBe(true);
});
