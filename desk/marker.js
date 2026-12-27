const SECTOR_COLORS=[];
const SCALE = 3;
const [WIDTH, HEIGHT] = [40, 56];
export const companyIcon = (color, saved = false) => `company-${color}${saved ? '-saved' : ''}`;
const SAVED = '#ffb300';
/** A small building in each sector's colour, standing on its own shadow. Saved ones have a gold edge. */
export function addCompanyIcons(map) {
    for (const color of SECTOR_COLORS)
        for (const saved of [false, true])
            map.addImage(companyIcon(color, saved), draw(color, saved), { pixelRatio: SCALE });
}
export function draw(color, saved) {
    const canvas = document.createElement('canvas');
    [canvas.width, canvas.height] = [WIDTH * SCALE, HEIGHT * SCALE];
    const c = canvas.getContext('2d');
    c.scale(SCALE, SCALE);
    const shape = (points, fill) => {
        c.beginPath();
        points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)));
        c.closePath();
        c.fillStyle = fill;
        c.fill();
    };
    c.filter = `blur(${1.6 * SCALE}px)`;
    shape([
        [20, 43],
        [36, 46],
        [24, 54],
        [7, 47],
    ], 'rgb(15 20 18 / 0.6)');
    c.filter = 'none';
    const [left, middle, right] = [7, 20, 33];
    const [roof, front, eave] = [4, 16, 10];
    const [floor, corner] = [44, 50];
    const outline = [
        [middle, roof],
        [right, eave],
        [right, floor],
        [middle, corner],
        [left, floor],
        [left, eave],
    ];
    c.lineJoin = 'round';
    c.lineWidth = 5;
    c.strokeStyle = '#ffffff';
    shape(outline, '#ffffff');
    if (saved) {
        c.lineWidth = 8;
        c.strokeStyle = SAVED;
    }
    c.stroke();
    shape([
        [left, eave],
        [middle, front],
        [middle, corner],
        [left, floor],
    ], `color-mix(in srgb, ${color}, black 26%)`);
    shape([
        [middle, front],
        [right, eave],
        [right, floor],
        [middle, corner],
    ], color);
    shape([
        [middle, roof],
        [right, eave],
        [middle, front],
        [left, eave],
    ], `color-mix(in srgb, ${color}, white 45%)`);
    // Windows follow the slope of each wall.
    for (let row = 0; row < 4; row++) {
        for (let column = 0; column < 2; column++) {
            const y = 21 + row * 6.6;
            const [near, far] = [middle + 2.6 + column * 5.2, middle - 2.6 - column * 5.2];
            const slope = (x) => -Math.abs(x - middle) * (6 / 13);
            for (const [x, direction, light] of [
                [near, 1, 0.92],
                [far, -1, 0.6],
            ]) {
                const end = x + direction * 3;
                shape([
                    [x, y + slope(x)],
                    [end, y + slope(end)],
                    [end, y + slope(end) + 3.6],
                    [x, y + slope(x) + 3.6],
                ], `rgb(255 255 255 / ${light})`);
            }
        }
    }
    return c.getImageData(0, 0, canvas.width, canvas.height);
}
