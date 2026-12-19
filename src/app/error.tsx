"use client";

export default function PageError({ reset, error }: { reset: () => void; error: Error & { digest?: string } }) {
  return (
    <main className="mx-auto max-w-lg p-10 text-center" role="alert">
      <h1 className="text-xl font-semibold">We couldn’t load this page</h1>
      <p className="my-4">Please try again in a moment.</p>
      <button className="rounded bg-indigo-600 px-4 py-2 text-white" onClick={reset}>Try again</button>
      {error.digest && <p className="mt-4 text-sm">Reference {error.digest}</p>}
    </main>
  );
}
