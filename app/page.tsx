import Link from 'next/link';

export default function Home() {
  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-6 p-8">
      <h1 className="text-4xl font-bold tracking-tight">Trivial</h1>
      <div className="flex gap-4">
        <Link
          href="/host"
          className="rounded-lg bg-black px-6 py-3 text-white font-medium hover:bg-neutral-800 transition-colors"
        >
          Host Panel
        </Link>
        <Link
          href="/display"
          className="rounded-lg border border-black px-6 py-3 font-medium hover:bg-neutral-100 transition-colors"
        >
          Display
        </Link>
      </div>
    </main>
  );
}
