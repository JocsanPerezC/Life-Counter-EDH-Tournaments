import { SEAT_COLORS } from '@/features/counter/seats';

export function SeatDot({ index }: { index: number }) {
  return <i className="seat-dot" style={{ background: SEAT_COLORS[index] }} aria-hidden="true" />;
}
