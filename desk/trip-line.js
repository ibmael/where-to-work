const M_PER_LAT = 111_320;
const metresPerLng = (lat) => M_PER_LAT * Math.cos((lat * Math.PI) / 180);
/** Metres in a straight line. Accurate enough within a city, and close enough between cities. */
export function distanceBetween(a, b) {
    const [dLat, dLng] = [((b[1] - a[1]) * Math.PI) / 360, ((b[0] - a[0]) * Math.PI) / 360];
    const h = Math.sin(dLat) ** 2 +
        Math.cos((a[1] * Math.PI) / 180) * Math.cos((b[1] * Math.PI) / 180) * Math.sin(dLng) ** 2;
    return 12_742_000 * Math.asin(Math.sqrt(h));
}
export function toLine(points) {
    const distances = [0];
    for (let i = 1; i < points.length; i++)
        distances.push(distances[i - 1] + distanceBetween(points[i - 1], points[i]));
    return { points, distances, length: distances[distances.length - 1] };
}
/** The place on the line that is nearest to a position. */
export function locateOn(line, [lng, lat]) {
    const mPerLng = metresPerLng(lat);
    let best = { along: 0, offset: Infinity, bearing: 0 };
    for (let i = 1; i < line.points.length; i++) {
        const [a, b] = [line.points[i - 1], line.points[i]];
        const [ax, ay] = [(a[0] - lng) * mPerLng, (a[1] - lat) * M_PER_LAT];
        const [dx, dy] = [(b[0] - a[0]) * mPerLng, (b[1] - a[1]) * M_PER_LAT];
        const squared = dx * dx + dy * dy;
        const t = squared ? Math.min(1, Math.max(0, -(ax * dx + ay * dy) / squared)) : 0;
        const offset = Math.hypot(ax + dx * t, ay + dy * t);
        if (offset < best.offset)
            best = {
                offset,
                along: line.distances[i - 1] + (line.distances[i] - line.distances[i - 1]) * t,
                bearing: (Math.atan2(dx, dy) * 180) / Math.PI,
            };
    }
    return best;
}
/** A circle on the ground, as a closed ring. */
export function circleAround([lng, lat], metres) {
    return Array.from({ length: 49 }, (_, i) => {
        const angle = (i * Math.PI) / 24;
        return [
            lng + (metres * Math.cos(angle)) / metresPerLng(lat),
            lat + (metres * Math.sin(angle)) / M_PER_LAT,
        ];
    });
}
/** The point at a distance in metres from the start of the line. */
export function pointAt({ points, distances }, along) {
    const next = distances.findIndex((distance) => distance >= along);
    if (next < 1)
        return points[next === 0 ? 0 : points.length - 1];
    const t = (along - distances[next - 1]) / (distances[next] - distances[next - 1]);
    const [a, b] = [points[next - 1], points[next]];
    return [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
}
/** Direction from one position to another, in degrees from north (0 to 360). */
export function bearingTo(from, to) {
    const east = (to[0] - from[0]) * metresPerLng(from[1]);
    const north = (to[1] - from[1]) * M_PER_LAT;
    return ((Math.atan2(east, north) * 180) / Math.PI + 360) % 360;
}
