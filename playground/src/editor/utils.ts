import type { ChangeSpec } from '@codemirror/state';
import type { YTextEvent } from 'yjs';

interface HasSpanStart {
  span: { start: number };
}

export function lowerBoundByStart<T extends HasSpanStart>(
  entries: T[],
  byte: number,
): number {
  let lo = 0;
  let hi = entries.length;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (entries[mid]!.span.start < byte) lo = mid + 1;
    else hi = mid;
  }
  return lo;
}

export function remoteChanges(event: YTextEvent): ChangeSpec[] {
  let from = 0;
  const changes: ChangeSpec[] = [];
  for (const part of event.delta) {
    if (part.retain) from += part.retain;
    if (part.delete) {
      changes.push({ from, to: from + part.delete });
      from += part.delete;
    }
    if (typeof part.insert === 'string')
      changes.push({ from, insert: part.insert });
  }
  return changes;
}
