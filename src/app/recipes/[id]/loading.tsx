export default function Loading() {
  return (
    <div className="mx-auto max-w-xl" role="status" aria-label="Loading recipe">
      <div className="skeleton h-64 w-full" />
      <div className="space-y-3 px-5 pt-5">
        <div className="skeleton h-4 w-40 rounded" />
        <div className="skeleton h-8 w-3/4 rounded" />
        <div className="skeleton h-4 w-52 rounded" />
        <p className="pt-4 text-base text-mute">Writing out the steps for you…</p>
        {Array.from({ length: 5 }, (_, n) => <div key={n} className="skeleton h-10 w-full rounded" />)}
      </div>
    </div>
  );
}
