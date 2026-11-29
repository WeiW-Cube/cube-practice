import React, { useEffect, useState } from "react";
import { msUntilQuoteDay, quoteIndex, quotes } from "./quotes.mjs";

function useDailyQuote() {
  const [index, setIndex] = useState(() => quoteIndex());
  useEffect(() => {
    let timeout;
    function sync() {
      const now = new Date();
      setIndex(quoteIndex(now));
      clearTimeout(timeout);
      // Reconcile wake/sleep, background throttling and device clock changes.
      timeout = window.setTimeout(sync, Math.max(25, Math.min(msUntilQuoteDay(now) + 15, 60_000)));
    }
    sync();
    document.addEventListener("visibilitychange", sync);
    window.addEventListener("focus", sync);
    window.addEventListener("pageshow", sync);
    return () => {
      clearTimeout(timeout);
      document.removeEventListener("visibilitychange", sync);
      window.removeEventListener("focus", sync);
      window.removeEventListener("pageshow", sync);
    };
  }, []);
  return quotes[index];
}

function Quote({ quote, as: Heading }) {
  const [first, second, english] = quote;
  return (
    <div className="quote-lockup">
      <Heading className="quote-zh">
        <span className="quote-first">{first}</span>
        <span className="quote-second" data-long={second.length > 6 ? "true" : undefined}>{second}</span>
      </Heading>
      <p className="quote-en" lang="en">{english}</p>
    </div>
  );
}

export function Cover() {
  const today = useDailyQuote();
  return (
    <main className="cover-page">
      <section className="quote-screen cover" id="cover" aria-label="每日一句">
        <nav className="cover-quote-nav" aria-label="名言导航">
          <a href="#/quotes/daily">每日名言</a>
          <a href="#/quotes">语录库</a>
        </nav>
        <Quote quote={today} as="h1" />
        <a className="screen-link" href="#/formulas">进入</a>
      </section>
      <section className="quote-library" aria-label="句子库">
        {quotes.map((quote, index) => (
          <article className={`quote-screen palette-${index % 5}`} key={quote[0] + quote[1]}>
            {index === 0 && <div className="quote-library-label quote-library-heading"><p>句子库</p><a href="#/quotes/daily">每日名言<span aria-hidden="true"> ↗</span></a></div>}
            <Quote quote={quote} as="h2" />
            {index === quotes.length - 1 && <a className="screen-link" href="#/">回首页</a>}
          </article>
        ))}
      </section>
    </main>
  );
}
