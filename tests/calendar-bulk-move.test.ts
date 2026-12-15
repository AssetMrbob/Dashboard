import { describe, expect, it } from 'vitest';
import { planCalendarMove, reverseCalendarMoves } from '../src/lib/calendar-bulk-move';
const items = [{ id: 'a', publish_at: '2026-12-15T00:30:00+07:00' }, { id: 'b', publish_at: '2026-12-16T18:15:23+07:00' }, { id: 'c', publish_at: null }];
describe('calendar bulk move', () => {
  it('anchors to the grabbed card and preserves WIB dates, time and seconds across months', () => {
    const moves = planCalendarMove(items, ['a','b'], 'b', '2027-01-02');
    expect(moves).toEqual([{ id:'a', before:items[0].publish_at, after:'2026-12-31T17:30:00.000Z' }, { id:'b', before:items[1].publish_at, after:'2027-01-02T11:15:23.000Z' }]);
    expect(reverseCalendarMoves(moves)).toEqual(moves.map(m=>({id:m.id,before:m.after,after:m.before})));
  });
  it('does not move a partial group, duplicate IDs, invalid dates, or a no-op', () => {
    for (const ids of [['a','c'],['a','a'],['a','missing'],['b']]) expect(planCalendarMove(items,ids,'a','2026-12-20')).toEqual([]);
    expect(planCalendarMove(items,['a'],'a','2026-02-30')).toEqual([]);
    expect(planCalendarMove(items,['a'],'a','2026-12-15')).toEqual([]);
  });
  it('supports one card and backwards moves', () => {
    expect(planCalendarMove(items,['b'],'b','2026-12-14')[0].after).toBe('2026-12-14T11:15:23.000Z');
  });
});
