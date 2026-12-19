import type { ReactNode } from "react";
import { Container } from "@/components/ui/Container";
import { ReviewForm } from "@/components/sections/ReviewForm";
import { ReviewsCarousel } from "@/components/sections/ReviewsCarousel";
import { createClient } from "@/lib/supabase/server";

type Review = {
  id: string;
  author_name: string;
  rating: number;
  content: string;
  published_at: string | null;
};

// Capped, not unbounded — comfortably covers real-world review volume
// (tens of reviews) without an unbounded query against a public table.
const MAX_REVIEWS = 60;
const REVIEWS_TIMEOUT_MS = 2000;

// ReviewsShell is the single, permanent owner of id="recensioni" and must
// wrap the Suspense boundary from outside. While streaming, React keeps the
// fallback in the DOM and parks the resolved content in a hidden container
// until it swaps them, so only the content inside the boundary may differ —
// and the loading fallback must not reuse any id the resolved content renders.
//
// The accessible name lives on the shell itself, so it stays "Recensioni" in
// every state, including loading, without pointing at elements that come and
// go inside the boundary.
export function ReviewsShell({ children }: { children: ReactNode }) {
  return (
    <section id="recensioni" aria-label="Recensioni">
      {children}
    </section>
  );
}

export async function ReviewsSection() {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from("reviews")
    .select("id, author_name, rating, content, published_at")
    .eq("status", "published")
    .order("published_at", { ascending: false })
    .limit(MAX_REVIEWS)
    .abortSignal(AbortSignal.timeout(REVIEWS_TIMEOUT_MS));

  const reviews = (!error && data ? data : []) as Review[];

  if (error) {
    return <ReviewsPlaceholder state="unavailable" />;
  }

  if (reviews.length === 0) {
    return <ReviewsPlaceholder state="empty" />;
  }

  return (
    <div className="py-10 sm:py-16 lg:py-20">
      <Container className="flex flex-col gap-6 lg:gap-8">
        <ReviewsCarousel reviews={reviews} />
        <div className="flex justify-center lg:justify-start">
          <ReviewForm />
        </div>
      </Container>
    </div>
  );
}

type ReviewsPlaceholderState = "loading" | "empty" | "unavailable";

const placeholderMessages: Record<ReviewsPlaceholderState, string> = {
  loading: "Caricamento delle recensioni…",
  empty: "Sii tra i primi a lasciare una recensione.",
  unavailable: "Le recensioni sono temporaneamente non disponibili.",
};

export function ReviewsPlaceholder({ state }: { state: ReviewsPlaceholderState }) {
  const isLoading = state === "loading";

  return (
    <div className="py-8 sm:py-10 lg:py-12">
      <Container className="flex flex-col items-center gap-3 text-center">
        <span className="text-sm font-semibold uppercase tracking-wide text-editorial-blue">
          Recensioni
        </span>
        <p
          role={isLoading ? "status" : undefined}
          className="flex min-h-12 items-center justify-center text-base font-medium text-foreground"
        >
          {placeholderMessages[state]}
        </p>
        {isLoading ? (
          // Inert stand-in with the same look as ReviewForm's trigger: the
          // fallback is replaced once the reviews load, so a dialog opened
          // here would lose whatever the visitor had typed.
          <button
            type="button"
            disabled
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-md border border-border bg-surface px-5 py-2.5 text-sm font-medium text-foreground disabled:cursor-not-allowed disabled:opacity-70"
          >
            Lascia una recensione
          </button>
        ) : (
          <ReviewForm />
        )}
      </Container>
    </div>
  );
}
