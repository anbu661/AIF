/**
 * Lightweight shimmer skeletons for public sections while initial API data hydrates.
 */
export function CardsSkeletonRow({ count = 3 }: { count?: number }) {
  return (
    <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6" aria-busy="true" aria-label="Loading content">
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="bg-surface border border-hairline rounded-2xl overflow-hidden">
          <div className="aspect-[4/3] w-full aif-skeleton" />
          <div className="p-5 space-y-2.5">
            <div className="h-3 w-28 rounded aif-skeleton" />
            <div className="h-4 w-3/4 rounded aif-skeleton" />
            <div className="h-3 w-full rounded aif-skeleton" />
            <div className="h-3 w-5/6 rounded aif-skeleton" />
          </div>
        </div>
      ))}
    </div>
  );
}
