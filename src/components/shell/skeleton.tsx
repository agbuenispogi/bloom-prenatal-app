// Placeholder shapes shown the instant a tab is tapped, while the server builds the real screen.
// They match the final layout so nothing jumps when it arrives.
function Bar({ className = "" }: { className?: string }) {
  return <span aria-hidden className={`block rounded-[8px] bg-rule motion-safe:animate-pulse ${className}`} />;
}

function Header({ wide = "w-56" }: { wide?: string }) {
  return (
    <div className="px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-4 sm:px-6">
      <Bar className={`h-8 ${wide}`} />
      <Bar className="mt-2 h-4 w-28" />
    </div>
  );
}

function ListCard({ rows }: { rows: number }) {
  return (
    <div className="cloth overflow-hidden rounded-[16px]">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex items-center gap-3 border-t border-rule px-4 py-4 first:border-t-0">
          <Bar className="h-4 w-12" />
          <div className="flex-1">
            <Bar className="h-4 w-32" />
            <Bar className="mt-2 h-3 w-24" />
          </div>
          <span aria-hidden className="size-[22px] rounded-full bg-rule motion-safe:animate-pulse" />
        </div>
      ))}
    </div>
  );
}

export function TodaySkeleton() {
  return (
    <div role="status" aria-label="Loading Today" className="mx-auto w-full max-w-[1120px]">
      <Header />
      <div className="grid grid-cols-[minmax(0,1fr)] gap-8 md:grid-cols-[minmax(0,26rem)_minmax(0,1fr)] md:gap-10 md:px-6">
        <div className="px-5 sm:px-6 md:px-0">
          <div className="cloth rounded-[20px] p-5">
            <div className="flex justify-between gap-4">
              <div>
                <Bar className="h-4 w-16" />
                <Bar className="mt-2 h-8 w-36" />
                <Bar className="mt-2 h-4 w-28" />
              </div>
              <Bar className="h-8 w-20" />
            </div>
            <div className="mt-5 grid grid-cols-[minmax(0,1fr)_52px_64px] gap-2">
              <Bar className="h-[52px] rounded-[14px]" />
              <Bar className="h-[52px] rounded-[14px]" />
              <Bar className="h-[52px] rounded-[14px]" />
            </div>
          </div>
        </div>
        <div className="px-5 sm:px-6">
          <Bar className="h-6 w-20" />
          <Bar className="mt-4 h-1.5 w-full" />
          <Bar className="mt-2 mb-5 h-3 w-24" />
          <Bar className="mb-2 h-3 w-16" />
          <ListCard rows={3} />
        </div>
      </div>
    </div>
  );
}

export function HistorySkeleton() {
  return (
    <div role="status" aria-label="Loading History" className="mx-auto w-full max-w-[720px]">
      <Header wide="w-32" />
      <div className="px-5 sm:px-6">
        <Bar className="h-6 w-28" />
        <div className="mt-4 flex items-center gap-4">
          <span aria-hidden className="size-[72px] rounded-full bg-rule motion-safe:animate-pulse" />
          <div className="flex-1">
            <Bar className="h-5 w-48" />
            <Bar className="mt-2 h-5 w-36" />
          </div>
        </div>
        <Bar className="mt-8 mb-3 h-6 w-24" />
        <ListCard rows={4} />
      </div>
    </div>
  );
}

export function SettingsSkeleton() {
  return (
    <div role="status" aria-label="Loading Settings" className="mx-auto w-full max-w-[640px]">
      <Header wide="w-36" />
      <div className="flex flex-col px-5 sm:px-6">
        {Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="border-t border-rule py-4">
            <Bar className="h-5 w-32" />
            <Bar className="mt-2 h-4 w-56" />
          </div>
        ))}
      </div>
    </div>
  );
}

export function SugarSkeleton() {
  return (
    <div role="status" aria-label="Loading Sugar" className="mx-auto w-full max-w-[720px]">
      <Header wide="w-28" />
      <div className="px-4 sm:px-6">
        <Bar className="h-12 w-full rounded-[12px]" />
        <Bar className="mt-5 h-5 w-64" />
        <div className="cloth mt-3 rounded-[16px] p-3">
          {Array.from({ length: 7 }, (_, i) => (
            <Bar key={i} className="mt-2 h-10 w-full first:mt-0" />
          ))}
        </div>
      </div>
    </div>
  );
}
