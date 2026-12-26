import { Stop } from './models';

export function directionsUrl(stop: Pick<Stop, 'name' | 'address'>): string {
  const destination = [stop.name, stop.address].filter(Boolean).join(', ');
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}`;
}
