// "Now" on Today: a thin accent line between the rows that are past and the ones still to come.
export function Ribbon({ label }: { label: string }) {
  return (
    <li aria-label={`Now, ${label}`} className="flex items-center gap-2.5 border-t border-rule px-4 py-1.5 first:border-t-0">
      <span className="tnum shrink-0 font-mono text-[0.8125rem] font-medium text-ribbon">Now {label}</span>
      <span aria-hidden className="h-px flex-1 bg-ribbon/50" />
    </li>
  );
}
