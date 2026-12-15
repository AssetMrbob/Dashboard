import { formatTimelineDate, type TimelineGroup } from "@/lib/meeting-ai/timeline";

export function TimelineSection({ groups }: { groups: TimelineGroup[] }) {
  if (!groups.length) return null;
  return <section aria-labelledby="meeting-timeline-title" className="space-y-4">
    <h3 id="meeting-timeline-title" className="text-lg font-semibold">Timeline</h3>
    <div className="space-y-5 border-l border-[var(--s3-border)] pl-4 sm:pl-5">
      {groups.map(group => <div key={group.date || "unscheduled"} className="relative space-y-2">
        <span aria-hidden className="absolute -left-[21px] top-1.5 size-2 rounded-full bg-[var(--s3-action)] sm:-left-[25px]" />
        <h4 className="text-sm font-semibold text-[var(--s3-text)]">{formatTimelineDate(group.date)}</h4>
        <ul className="space-y-1.5 text-sm leading-6">
          {group.items.map((item, index) => <li key={`${item.title}-${index}`} className="break-words text-[var(--s3-text)]">
            {item.pic && <><span className="font-medium">{item.pic}</span>{item.picUnconfirmed&&<span className="text-xs text-[var(--s3-muted)]"> (konfirmasi)</span>}<span aria-hidden> · </span></>}
            {item.kind === "meeting" && <span className="text-[var(--s3-muted)]">Meeting · </span>}
            {item.title}
            {item.status && <span className="ml-2 text-xs text-[var(--s3-muted)]">{item.status}</span>}
          </li>)}
        </ul>
      </div>)}
    </div>
  </section>;
}
