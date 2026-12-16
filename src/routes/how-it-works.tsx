import { createFileRoute, Link } from "@tanstack/react-router";
import { disclaimer } from "@/components/polka/Footer";

const PAGE_URL = "https://polka.co.ke/how-it-works";
const TITLE = "How Polka Works: Prediction Markets in Kenya with M-Pesa | Polka";
const DESC =
  "Learn how Polka works: pick a market, choose an outcome, trade in KES with M-Pesa, and get paid when the result is confirmed. Rules, fees, resolution and FAQs.";

const faqs = [
  {
    q: "What is a prediction market?",
    a: "A prediction market lets you take a position on the outcome of a real event, such as an election, a football match or an economic figure. If the outcome you picked happens, you are paid out. If it does not, that position returns zero.",
  },
  {
    q: "Is Polka available in Kenya?",
    a: "Yes. Polka is built for Kenya and East Africa. Everything is priced in Kenyan shillings (KES) and you deposit and withdraw with Safaricom M-Pesa.",
  },
  {
    q: "How do I deposit money on Polka?",
    a: "Open the Cashier, choose Deposit, enter your Safaricom M-Pesa number and amount, then confirm the STK prompt on your phone with your M-Pesa PIN. The amount is credited to your Polka wallet.",
  },
  {
    q: "How do I withdraw my winnings?",
    a: "Open the Cashier, choose Withdraw, enter the amount and your M-Pesa number. The net amount after the withdrawal fee is shown before you confirm. Most payouts are sent straight to M-Pesa; some are checked by our team first.",
  },
  {
    q: "How is the result of a market decided?",
    a: "Every market lists its resolution condition and the official source used to settle it. When that source publishes the result, the market is resolved and winning positions are paid.",
  },
  {
    q: "Can I sell my position before the market ends?",
    a: "No. Polka positions are buy-and-hold: they stay open until the market settles. Early selling and holding opposing positions on the same market are not available.",
  },
  {
    q: "What are 60-second Flash rounds?",
    a: "Flash rounds are quick markets on whether a price will be higher or lower after 60 seconds. Trading closes in the final 15 seconds, the multiplier freezes at that moment, and you can hold one position per round.",
  },
  {
    q: "Who can use Polka?",
    a: "Polka is for adults aged 18 and over only. Please trade responsibly and only with money you can afford to lose.",
  },
];

export const Route = createFileRoute("/how-it-works")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESC },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESC },
      { property: "og:type", content: "article" },
      { property: "og:url", content: PAGE_URL },
      { name: "twitter:card", content: "summary_large_image" },
    ],
    links: [{ rel: "canonical", href: PAGE_URL }],
    scripts: [
      {
        type: "application/ld+json",
        children: JSON.stringify({
          "@context": "https://schema.org",
          "@type": "FAQPage",
          mainEntity: faqs.map((f) => ({
            "@type": "Question",
            name: f.q,
            acceptedAnswer: { "@type": "Answer", text: f.a },
          })),
        }),
      },
    ],
  }),
  component: Page,
});

function Page() {
  return (
    <article className="mx-auto max-w-3xl space-y-8 px-5 py-10">
      <header className="space-y-3">
        <h1 className="text-3xl font-bold">How Polka works</h1>
        <p className="text-sm leading-7 text-muted-foreground">
          Polka is a Kenyan prediction market. You take a position on what you think will happen
          in politics, football, the economy, crypto and trending stories, and you get paid in
          Kenyan shillings to your M-Pesa when you are right. This guide explains how it works,
          step by step.
        </p>
      </header>

      <section>
        <h2 className="mb-3 text-lg font-semibold">1. Create your account</h2>
        <p className="text-sm leading-7 text-muted-foreground">
          Sign up in under a minute. You must be 18 or older to use Polka. Once you are signed in
          you get a wallet in KES, a portfolio that tracks your positions, and a referral link you
          can share to earn rewards.
        </p>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold">2. Deposit with M-Pesa</h2>
        <p className="text-sm leading-7 text-muted-foreground">
          Go to the <Link to="/cashier" className="text-primary hover:underline">Cashier</Link>,
          choose Deposit, enter your Safaricom M-Pesa number and the amount, and confirm the STK
          prompt on your phone with your PIN. There is no card or bank account needed. The money
          lands in your Polka wallet, ready to trade.
        </p>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold">3. Pick a market</h2>
        <p className="text-sm leading-7 text-muted-foreground">
          Each market is a clear question about a future event, for example who will win an
          election, whether a team reaches the knockouts, or where the shilling will trade against
          the dollar. Browse markets on the <Link to="/" className="text-primary hover:underline">home page</Link>{" "}
          by category, or search for a topic. Every market page shows the question, the possible
          outcomes, the closing time, and the official source that will decide the result.
        </p>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold">4. Choose an outcome and trade</h2>
        <p className="text-sm leading-7 text-muted-foreground">
          Pick the outcome you believe in and enter how much you want to trade. Polka shows you a
          multiplier and your projected payout before you confirm: your payout equals your trade
          size multiplied by the quoted multiplier. Outcomes the crowd thinks are less likely pay
          higher multipliers; popular outcomes pay less. If your outcome does not happen, that
          position returns zero, so only trade what you can afford to lose.
        </p>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold">5. Hold until the result</h2>
        <p className="text-sm leading-7 text-muted-foreground">
          Polka positions are buy-and-hold. Once you trade, your position stays open until the
          market settles. You can follow it at any time from your portfolio. Early selling and
          holding opposite positions on the same market are not available.
        </p>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold">6. Resolution: how results are decided</h2>
        <p className="text-sm leading-7 text-muted-foreground">
          Every market states its resolution condition and its oracle source, such as an official
          electoral body, a league, the Central Bank of Kenya or a recognised price feed. When that
          source publishes the result, the market is resolved and winning positions are credited.
          If a result is unclear, the market can be marked as disputed while it is reviewed. Read
          the full <Link to="/rules" className="text-primary hover:underline">Rules & Resolution</Link>{" "}
          policy for details.
        </p>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold">7. Withdraw to M-Pesa</h2>
        <p className="text-sm leading-7 text-muted-foreground">
          When you want your money, open the Cashier, choose Withdraw, and enter the amount and
          your M-Pesa number. The exact amount you will receive after the withdrawal fee is shown
          before you confirm. Most withdrawals are sent straight to M-Pesa; some are reviewed by
          our team first for your security.
        </p>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold">60-second Flash rounds</h2>
        <p className="text-sm leading-7 text-muted-foreground">
          Want something faster? <Link to="/flash" className="text-primary hover:underline">Flash</Link>{" "}
          rounds ask a simple question: will the price be higher or lower after 60 seconds?
          Trading closes in the final 15 seconds of each round and the multiplier freezes at that
          moment, so your payout is locked in. You can hold one position per round.
        </p>
      </section>

      <section>
        <h2 className="mb-3 text-lg font-semibold">Fees</h2>
        <p className="text-sm leading-7 text-muted-foreground">
          Polka keeps a small platform fee that is already included in the multipliers you see,
          so the projected payout on screen is what you get if you win. Withdrawals carry a small
          fee that is always shown before you confirm.
        </p>
      </section>

      <section>
        <h2 className="mb-4 text-lg font-semibold">Frequently asked questions</h2>
        <div className="space-y-5">
          {faqs.map((f) => (
            <div key={f.q}>
              <h3 className="text-sm font-semibold">{f.q}</h3>
              <p className="mt-1 text-sm leading-7 text-muted-foreground">{f.a}</p>
            </div>
          ))}
        </div>
      </section>

      <div className="flex flex-wrap gap-3">
        <Link
          to="/"
          className="rounded-xl bg-primary px-5 py-2.5 text-sm font-semibold text-primary-foreground hover:opacity-90"
        >
          Browse markets
        </Link>
        <Link
          to="/rules"
          className="rounded-xl border border-border px-5 py-2.5 text-sm font-semibold hover:bg-muted"
        >
          Read the rules
        </Link>
      </div>

      <p className="border-t pt-6 text-xs leading-relaxed text-muted-foreground">{disclaimer}</p>
    </article>
  );
}
