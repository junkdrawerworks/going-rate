// Everything on the shelves: a made-up product, what a thing like it typically costs in the US, and its picture.
// The prices are the usual going rate as of late 2026, judged by hand and rounded: no shop's, no brand's.
// Each show moves them a little (priceOf below), so an answer remembered from last time is only a good guess.
// The one price that isn't here is a gallon of gas: that's in games/fill-er-up.js.

export const PAL = { K: '#2b1710', W: '#fff6e2', O: '#e2622b', M: '#f0ac2e', T: '#1f7f78', G: '#7c8f33', B: '#8a4b2a', S: '#cdc6b8', D: '#5d5650', N: '#2d4a6b', I: '#f3b79c', R: '#c23b2a', L: '#9fd0c7' };
const { K, W, O, M, T, G, B, S, D, N, I, R: Z, L: A } = PAL;
const n = v => (Array.isArray(v) ? v.join(' ') : v);
// The pen: rectangle, circle, ellipse, shape, line, lettering. All on a 100 x 100 sheet with the floor at 92.
export const r = (x, y, w, h, f, rx = 2) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${rx}" fill="${f}"/>`;
export const c = (x, y, q, f) => `<circle cx="${x}" cy="${y}" r="${q}" fill="${f}"/>`;
export const e = (x, y, a, b, f) => `<ellipse cx="${x}" cy="${y}" rx="${a}" ry="${b}" fill="${f}"/>`;
export const p = (d, f) => `<path d="${n(d)}" fill="${f}"/>`;
export const l = (d, s, w = 3) => `<path d="${d}" fill="none" stroke="${s}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
export const t = (x, y, s, z, f) => `<text x="${x}" y="${y}" font-size="${z}" fill="${f}" text-anchor="middle" font-family="Shrikhand, serif">${s}</text>`;
const wheel = (x, y, q, hub = S) => c(x, y, q, K) + c(x, y, q * .5, hub);

// tier: 'shelf' groceries and the like, 'handy' $15 to $75, 'good' $80 to $999, 'grand' $1,000 and up
const list = (tier, rows) => rows.map(([id, name, blurb, base, art]) => ({ id, name, blurb, base, tier, art }));

export const ITEMS = [
  ...list('shelf', [
    ['eggs', 'A dozen eggs', 'Large, from Second Fiddle Farms. Laid by hens with nothing to prove.', 2.29, r(12, 58, 76, 28, S, 6) + [0, 1, 2, 3].map(i => e(24 + i * 17.3, 54, 7.5, 11, i % 2 ? W : I)).join('') + r(12, 60, 76, 26, '#b9b0a0', 6) + t(50, 79, 'DOZEN', 12, K)],
    ['milk', 'A gallon of milk', 'Two percent, from Moomaw Dairy.', 4.19, p('M34 30 L34 18 L56 18 L56 30 L72 44 L72 90 L26 90 L26 44Z', W) + r(33, 11, 24, 9, T) + l('M62 40 Q80 44 72 66', '#e4dac2', 6) + r(26, 56, 46, 20, T, 0) + t(49, 71, 'MILK', 13, W)],
    ['bread', 'A loaf of sandwich bread', 'Upper Crust white, twenty ounces, sliced. Good for sandwiches and very little else.', 3.19, p('M10 46 Q10 32 26 34 L74 34 Q92 32 90 48 L88 88 L12 88Z', B) + p('M12 88 L14 50 Q22 42 34 48 L34 88Z', I) + r(40, 52, 42, 22, M) + t(61, 68, 'CRUST', 9.5, K)],
    ['coffee', 'A can of ground coffee', 'Twelve ounces of Previously Asleep medium roast.', 7.99, r(24, 24, 52, 66, Z, 4) + e(50, 25, 26, 7, S) + e(50, 24, 21, 5, D) + c(50, 58, 18, W) + p('M40 52 h17 v10 a8 8 0 0 1 -17 0Z', B) + l('M57 54 q8 1 1 8', B, 3)],
    ['peanut', 'A jar of peanut butter', 'Sticky Situation, creamy, sixteen ounces.', 2.99, r(26, 30, 48, 60, '#c98645', 8) + r(28, 14, 44, 16, Z, 3) + r(26, 44, 48, 30, W, 0) + e(43, 59, 8, 9, M) + e(56, 59, 8, 9, M)],
    ['cereal', 'A box of cereal', 'Frosted Hoopla, twelve ounces. Part of a breakfast.', 4.99, r(22, 12, 56, 78, O) + r(78, 16, 6, 72, B, 0) + t(50, 34, 'HOOPLA', 11, W) + e(50, 68, 21, 12, W) + [[42, 62], [54, 60], [49, 67], [60, 66], [38, 68]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.6" fill="none" stroke="${M}" stroke-width="2.6"/>`).join('')],
    ['bananas', 'Six bananas', 'About two pounds. Green on Monday, brown by Wednesday.', 1.29, l('M24 34 Q26 78 74 80', '#d8921c', 15) + l('M34 28 Q38 66 82 66', M, 14) + l('M44 24 Q52 54 86 50', '#f7c65a', 13) + r(26, 16, 20, 13, B, 4)],
    ['ketchup', 'A bottle of ketchup', 'Thirty-two ounces of Old Reliable. Tap the side.', 4.29, r(32, 34, 36, 56, Z, 9) + r(40, 14, 20, 22, W, 4) + r(32, 50, 36, 24, W, 0) + c(50, 62, 8, Z) + l('M50 54 l4 -4', G, 3)],
    ['macaroni', 'A box of macaroni and cheese', 'Elbow Grease original, seven and a quarter ounces. The orange is a flavor.', 1.29, r(26, 20, 48, 70, N) + t(50, 40, 'ELBOW', 11, W) + r(26, 48, 48, 28, M, 0) + l('M36 66 q0 -10 9 -8 M52 58 q10 -1 9 9 M44 70 q5 3 9 -1', W, 4)],
    ['icecream', 'A tub of ice cream', 'Forty-eight ounces of Cold Shoulder vanilla.', 4.79, p('M20 34 L80 34 L73 90 L27 90Z', A) + r(16, 24, 68, 12, T, 4) + c(41, 60, 11, W) + c(58, 60, 11, I) + p('M34 64 h32 l-16 20Z', M)],
    ['soup', 'A can of chicken noodle soup', 'Fair to Middling, condensed. For when you feel about that good.', 1.49, r(28, 22, 44, 68, O, 4) + e(50, 23, 22, 6, S) + r(28, 44, 44, 26, W, 0) + t(50, 62, 'SOUP', 12, Z) + e(50, 89, 22, 3, B)],
    ['dishsoap', 'A bottle of dish soap', 'Elbow Room lemon, nineteen ounces.', 3.49, p('M34 40 Q34 32 42 30 L42 20 L58 20 L58 30 Q66 32 66 40 L70 90 L30 90Z', M) + r(45, 8, 10, 13, W) + e(50, 64, 14, 14, W) + e(50, 64, 8, 5, G)],
    ['tissue', 'Twelve rolls of toilet paper', 'Cloud Eight, double rolls. One short of the best.', 12.49, [0, 1, 2].map(i => [0, 1].map(j => r(12 + i * 26, 28 + j * 31, 24, 29, W, 5) + e(24 + i * 26, 34 + j * 31, 11, 5, '#e4dac2') + e(24 + i * 26, 34 + j * 31, 4, 2, B)).join('')).join('') + r(12, 52, 76, 14, T, 0) + t(50, 63, 'CLOUD 8', 11, W)],
    ['detergent', 'A jug of laundry detergent', 'Ninety-two ounces of Rinse and Repeat. Sixty-four loads, they say.', 12.99, p('M24 34 L62 28 Q84 34 80 56 L78 90 L22 90Z', O) + r(30, 14, 26, 18, N, 4) + p('M64 38 q12 4 8 24 q-8 2 -10 -6Z', K) + c(44, 64, 15, W) + c(44, 64, 9, T)],
    ['juice', 'A carton of orange juice', 'Fifty-two ounces from Pulp Friction. Some pulp.', 4.79, p('M28 34 L38 16 L62 16 L72 34 L72 90 L28 90Z', W) + r(28, 34, 44, 6, O, 0) + r(36, 10, 28, 8, O) + c(50, 64, 16, O) + c(50, 64, 12, M) + l('M50 53 V75 M39 64 H61 M42 56 L58 72 M58 56 L42 72', W, 2)],
    ['butter', 'A pound of butter', 'Four salted sticks from Spread Thin.', 3.79, r(14, 46, 72, 38, M, 3) + r(14, 46, 72, 12, W, 0) + t(50, 76, 'BUTTER', 14, K) + r(58, 34, 30, 12, '#f8d774')],
    ['pizza', 'A frozen pizza', 'Twelve-inch pepperoni, Lazy Susan’s. She couldn’t be bothered either.', 6.99, r(12, 14, 76, 76, T, 3) + c(50, 54, 30, B) + c(50, 54, 26, M) + [[40, 44], [58, 42], [50, 56], [38, 62], [63, 60], [51, 71]].map(([x, y]) => c(x, y, 5, Z)).join('') + t(50, 21.5, 'SUSAN’S', 8, W)],
    ['soda', 'A twelve-pack of soda', 'Fizzle cola, twelve-ounce cans.', 8.49, r(10, 36, 80, 52, Z, 3) + p('M10 36 L20 24 L90 24 L90 36Z', B) + t(50, 70, 'FIZZLE', 18, W) + r(36, 28, 28, 6, K, 3)],
    ['bulbs', 'Four LED light bulbs', 'Sixty-watt kind, from Bright Idea.', 8.99, r(14, 60, 72, 30, N) + [24, 41.3, 58.7, 76].map(x => c(x, 43, 8.5, M) + c(x - 2, 41, 3, W) + r(x - 4, 50, 8, 11, S)).join('') + t(50, 80, 'BRIGHT', 13, W)],
    ['batteries', 'Eight AA batteries', 'Probably Fine, alkaline. The remote has been waiting.', 9.49, r(12, 18, 76, 72, G, 4) + r(18, 36, 64, 50, W) + [0, 1, 2, 3, 4, 5, 6, 7].map(i => [22 + i % 4 * 15, i < 4 ? 41 : 65]).map(([x, y]) => r(x, y, 11, 18, K) + r(x, y, 11, 6, O) + r(x + 3, y - 3, 5, 3, S, 1)).join('') + t(50, 32, 'AA', 13, W)],
    ['toothpaste', 'A tube of toothpaste', 'Minty Fresh Start, five ounces.', 4.49, p('M10 40 L76 36 L76 66 L10 62Z', W) + r(76, 40, 14, 22, T, 3) + r(8, 36, 6, 30, S, 1) + p('M22 41 L66 38 L66 64 L22 61Z', Z) + t(44, 56, 'MINTY', 9.5, W)],
    ['chips', 'A bag of potato chips', 'Ripple Effect, eight ounces, some of which is air.', 4.29, p('M22 14 L78 14 L74 24 Q84 56 75 82 L79 90 L21 90 L25 82 Q16 56 26 24Z', M) + t(50, 42, 'RIPPLE', 14, Z) + e(42, 64, 13, 9, '#f8d774') + e(58, 68, 13, 9, '#f6cd62') + l('M34 62 q8 6 16 0 M50 67 q8 6 16 0', '#d8921c', 2)],
    ['potatoes', 'Five pounds of potatoes', 'Russets from Spud Lite Growers.', 4.29, p('M26 28 Q50 16 74 28 L82 86 Q50 96 18 86Z', '#d9b98a') + p('M34 12 L66 12 L58 28 L42 28Z', '#c7a472') + l('M40 27 H60', Z, 4) + e(40, 62, 11, 8, B) + e(60, 58, 11, 8, '#9d5a35') + e(52, 74, 12, 8, B)],
    ['tape', 'A roll of duct tape', 'Sticktoitive silver, sixty yards. Fixes most of what’s in the drawer.', 6.99, c(50, 54, 34, S) + c(50, 54, 28, '#b5ada0') + c(50, 54, 17, B) + c(50, 54, 13, W) + p('M70 80 L92 84 L90 92 L62 86Z', S)],
    ['dogtreats', 'A bag of dog biscuits', 'Good Boy Regardless, twenty-four ounces.', 4.99, p('M24 18 L76 18 L80 90 L20 90Z', B) + r(22, 22, 56, 8, K, 0) + r(34, 54, 32, 11, W, 5) + [[35, 53], [35, 66], [65, 53], [65, 66]].map(([x, y]) => c(x, y, 6.5, W)).join('') + t(50, 46, 'GOOD BOY', 10, M)],
    ['pickles', 'A jar of dill pickles', 'In a Pickle, twenty-four ounces, whole.', 3.49, r(26, 26, 48, 64, '#c9d68c', 8) + r(28, 14, 44, 13, G, 3) + r(33, 36, 10, 46, G, 5) + r(45, 34, 10, 50, '#63742a', 5) + r(57, 38, 10, 44, G, 5) + r(26, 52, 48, 18, W, 0) + t(50, 66, 'DILL', 13, G)],
  ]),
  ...list('handy', [
    ['umbrella', 'A folding umbrella', 'Chance of Drizzle, opens by itself, usually outdoors.', 22, p('M12 52 Q14 16 50 14 Q86 16 88 52 Q80 44 70 52 Q60 43 50 52 Q40 43 30 52 Q20 44 12 52Z', T) + p('M50 14 Q34 24 30 52 Q40 43 50 52Z', O) + l('M50 14 V82 q0 8 -8 8 q-7 0 -7 -6', K, 3.5)],
    ['hose', 'Fifty feet of garden hose', 'Kink In It, with brass ends.', 36, `<circle cx="48" cy="54" r="30" fill="none" stroke="${G}" stroke-width="10"/><circle cx="48" cy="54" r="19" fill="none" stroke="#63742a" stroke-width="9"/>` + l('M76 64 L88 82', G, 9) + r(82, 80, 13, 10, M)],
    ['clock', 'A twin-bell alarm clock', 'Five More Minutes. Loud on purpose.', 21, c(50, 58, 30, Z) + c(50, 58, 24, W) + p('M22 32 a12 12 0 0 1 20 -10Z', M) + p('M78 32 a12 12 0 0 0 -20 -10Z', M) + l('M50 58 V42 M50 58 L62 64', K, 3.5) + l('M30 84 L24 92 M70 84 L76 92 M50 26 V16', K, 4)],
    ['hammer', 'A claw hammer', 'Sixteen ounces, hickory handle, from Thumb’s Up.', 19, `<g transform="rotate(35 50 50)">${r(45, 24, 9, 70, '#c98645', 4)}${p('M26 14 L60 14 Q76 14 82 26 Q70 22 62 32 L36 32 L26 32Z', D)}${r(20, 12, 12, 22, S)}</g>`],
    ['skillet', 'A cast-iron skillet', 'Twelve inches of Grandma’s Orders. Never soap it.', 32, l('M66 66 L88 88', K, 10) + c(44, 46, 34, K) + c(44, 46, 28, '#443129') + e(42, 46, 15, 12, W) + c(44, 45, 6, M)],
    ['toaster', 'A two-slice toaster', 'Pop Quiz. Seven settings: one works, six burn.', 34, r(30, 20, 16, 30, '#c98645', 5) + r(54, 20, 16, 30, '#c98645', 5) + r(14, 36, 72, 48, S, 14) + r(20, 60, 60, 5, O, 0) + r(20, 68, 60, 5, M, 0) + r(86, 48, 7, 9, K) + r(20, 84, 12, 6, K) + r(68, 84, 12, 6, K)],
    ['boardgame', 'A board game', 'Read the Rules Again, for two to six players still speaking.', 29, r(10, 46, 80, 40, T, 3) + p('M10 46 L22 30 L78 30 L90 46Z', '#2c9a92') + t(50, 72, 'RULES!', 18, M) + r(58, 14, 16, 16, W, 3) + [[62, 18], [70, 26], [66, 22]].map(([x, y]) => c(x, y, 1.8, K)).join('') + p('M30 30 q-2 -10 6 -12 q8 2 6 12Z', Z) + c(36, 15, 5, Z)],
    ['jigsaw', 'A thousand-piece jigsaw', 'A covered bridge, by Missing Piece. It’s under the couch.', 18, r(16, 14, 68, 74, N) + r(22, 20, 56, 46, A, 0) + p('M22 52 Q50 40 78 52 V66 H22Z', G) + r(38, 42, 24, 16, Z, 0) + p('M34 42 L50 32 L66 42Z', K) + r(45, 47, 10, 11, K, 0) + t(50, 81, '1000', 13, W)],
    ['basketball', 'A basketball', 'Nothing But Net, full size, indoor and out.', 30, c(50, 54, 34, O) + l('M16 54 H84 M50 20 V88 M26 30 Q44 54 26 78 M74 30 Q56 54 74 78', K, 2.5)],
    ['wateringcan', 'A two-gallon watering can', 'Drip Dry, galvanized steel.', 32, p('M30 42 L70 42 L74 88 L26 88Z', S) + l('M30 74 L10 38', S, 7) + p('M2 34 L16 28 L18 38 L8 44Z', D) + l('M66 46 Q96 44 72 78', D, 5) + l('M34 42 Q50 18 66 42', D, 5) + r(26, 60, 48, 5, T, 0)],
    ['flashlight', 'A rechargeable flashlight', 'Bump in the Night, a thousand lumens.', 27, `<g transform="translate(44 52) rotate(-25) scale(.9) translate(-50 -50)">${p('M66 38 L100 18 L100 82 L66 62Z', '#f8d77488')}${r(12, 42, 42, 16, K, 4)}${p('M52 42 L68 34 L68 66 L52 58Z', D)}${r(66, 34, 4, 32, M, 1)}${r(28, 38, 10, 5, O)}</g>`],
    ['lamp', 'A desk lamp', 'Long Night, with an arm that stays where you put it, mostly.', 39, e(40, 88, 22, 5, K) + l('M40 86 L28 52 L58 28', D, 5) + c(28, 52, 5, O) + p('M50 24 L68 14 L88 40 L62 48Z', O) + p('M62 48 L88 40 L94 60 L60 72Z', '#f8d77477')],
    ['beachchair', 'A folding beach chair', 'Sand Everywhere, with a cup holder.', 44, p('M22 20 L36 14 L56 62 L42 68Z', M) + p('M27 32 L41 26 L45 36 L31 42Z M35 51 L49 45 L53 55 L39 61Z', W) + p('M42 60 L84 58 L84 68 L44 70Z', M) + l('M22 18 L48 72 L30 90 M52 66 L74 90 M82 64 L60 90', B, 4)],
    ['kettle', 'An electric kettle', 'Hot Water Club, a liter and three-quarters.', 38, p('M28 34 L68 34 L74 84 L22 84Z', T) + p('M28 44 L12 34 L20 30 L29 36Z', T) + r(34, 26, 28, 8, K, 4) + c(48, 23, 4, O) + l('M68 38 Q92 42 74 74', K, 6) + r(18, 84, 60, 6, K) + r(34, 48, 8, 26, A, 4)],
    ['backpack', 'A backpack', 'Bring a Sweater, thirty liters, eleven pockets.', 58, l('M38 24 Q50 6 62 24', K, 5) + r(22, 20, 56, 68, G, 18) + r(28, 54, 44, 28, '#63742a', 7) + l('M28 62 H72', M, 2.5) + l('M30 40 H70', M, 2.5) + r(47, 60, 6, 9, M)],
    ['stepladder', 'A three-step ladder', 'Easy Does It, folds flat, pinches fingers.', 54, l('M36 16 L20 90 M62 16 L78 90', D, 5) + r(32, 14, 36, 8, O) + r(28, 34, 38, 7, S) + r(24, 54, 42, 7, S) + r(20, 74, 48, 7, S)],
    ['lawndarts', 'A set of lawn darts', 'Plastic tips. The kind they’re allowed to sell now.', 25, [[30, Z], [52, M], [74, T]].map(([x, f]) => r(x - 2, 38, 4, 34, S) + e(x, 79, 6.5, 11, f) + p(`M${x} 44 L${x - 11} 22 L${x} 30 L${x + 11} 22Z`, f)).join('')],
    ['crockpot', 'A six-quart slow cooker', 'Eventually. Dinner at eight, started at eight.', 49, e(50, 34, 32, 9, A) + r(46, 18, 8, 9, K, 3) + p('M16 38 L84 38 L78 84 L22 84Z', O) + r(20, 50, 60, 12, W, 0) + c(50, 72, 6, K) + r(8, 44, 10, 8, K) + r(82, 44, 10, 8, K) + [30, 42, 58, 70].map(x => c(x, 56, 3.5, G)).join('')],
  ]),
  ...list('good', [
    ['blender', 'A countertop blender', 'Blend Ambition, twelve hundred watts.', 129, p('M32 14 L70 14 L64 58 L38 58Z', A) + p('M34 32 L67.500 32 L64 58 L38 58Z', I) + r(30, 8, 42, 7, K) + l('M69 20 Q86 24 67 46', S, 5) + p('M32 60 L68 60 L76 90 L24 90Z', Z) + c(50, 77, 6, W)],
    ['mixer', 'A stand mixer', 'Whisk Taker, five quarts, heavier than it looks.', 379, r(18, 80, 66, 10, T, 5) + r(66, 34, 16, 50, T, 5) + p('M16 26 Q16 14 34 14 L78 14 Q88 26 82 40 L30 40 Q16 40 16 26Z', T) + l('M34 40 V56', S, 4) + p('M16 52 L58 52 Q56 80 37 80 Q18 80 16 52Z', S) + c(74, 27, 4, M)],
    ['sewing', 'A sewing machine', 'Hem and Haw, sixty stitches, fifty-eight of them mysterious.', 229, r(10, 78, 80, 12, B, 3) + p('M20 26 L80 26 Q88 26 88 36 L88 78 L66 78 L66 48 L34 48 L34 58 L20 58Z', W) + l('M27 58 V76', D, 3) + c(88, 48, 9, O) + r(40, 32, 22, 9, T) + r(66, 12, 9, 14, Z) + l('M70 18 Q40 4 28 26', Z, 1.5)],
    ['guitar', 'An acoustic guitar', 'Wonderful Wall, spruce top. You know the one song.', 279, `<g transform="translate(50 55) rotate(28) scale(.9) translate(-50 -50)">${c(50, 72, 21, '#c98645')}${c(50, 47, 15, '#c98645')}${c(50, 60, 7, K)}${r(46, 2, 8, 54, B)}${r(43, -8, 14, 14, K)}${r(41, 76, 18, 4, K)}${l('M48 0 V77 M52 0 V77', W, .8)}</g>`],
    ['microwave', 'A microwave oven', 'Thirty More Seconds, eleven hundred watts.', 139, r(8, 28, 84, 54, D, 4) + r(14, 34, 52, 42, K, 3) + e(40, 66, 16, 4, S) + r(72, 34, 14, 10, G) + [0, 1, 2].map(i => [0, 1].map(j => c(75.500 + j * 7, 52 + i * 8, 2.4, W)).join('')).join('') + r(14, 82, 10, 5, K) + r(76, 82, 10, 5, K)],
    ['vacuum', 'A robot vacuum', 'Under Foot. Knows the floor plan, still finds the sock.', 299, e(50, 64, 40, 20, K) + e(50, 58, 40, 20, D) + e(50, 58, 33, 15, S) + e(50, 54, 9, 5, T) + r(20, 72, 14, 7, O, 3) + l('M80 78 l10 6 M84 74 l10 2', M, 2)],
    ['bicycle', 'A seven-speed bicycle', 'Spoke Too Soon, with a bell and a rack.', 459, [24, 76].map(x => `<circle cx="${x}" cy="68" r="19" fill="none" stroke="${K}" stroke-width="4"/>` + c(x, 68, 3, K)).join('') + l('M24 68 L38 38 L66 38 L48 68 Z M66 38 L76 68 M48 68 L36 32', Z, 4) + l('M28 32 H42 M64 38 L60 26 L74 24', K, 4)],
    ['tv', 'A fifty-five-inch television', 'Nothing’s On, 4K.', 399, r(6, 20, 88, 54, K, 3) + r(9, 23, 82, 48, T, 0) + p('M9 60 Q30 40 50 56 T91 48 V71 H9Z', G) + c(70, 36, 7, M) + l('M28 76 L22 86 M72 76 L78 86', K, 4)],
    ['turntable', 'A record player', 'B Side, belt drive, speakers included.', 189, r(8, 40, 84, 42, B, 4) + e(42, 58, 28, 14, K) + e(42, 58, 10, 5, O) + l('M78 46 L76 60 L60 64', S, 3) + c(78, 47, 4, S) + r(72, 70, 14, 5, M) + p('M8 40 L16 16 L92 16 L92 40Z', '#9fd0c766')],
    ['telescope', 'A backyard telescope', 'Neighborly, five-inch reflector. For the sky.', 299, l('M50 54 L30 90 M50 54 L70 90 M50 54 V88', B, 4) + `<g transform="rotate(-32 50 44)">${r(14, 36, 62, 18, N, 3)}${r(74, 33, 10, 24, M)}${r(6, 40, 9, 10, K)}</g>` + c(50, 54, 5, K)],
    ['grill', 'A three-burner gas grill', 'Medium Well Enough, with side shelves.', 449, p('M20 46 Q22 18 50 18 Q78 18 80 46Z', K) + l('M34 32 H66', S, 4) + r(6, 46, 88, 6, S) + r(20, 52, 60, 14, D) + [32, 50, 68].map(x => c(x, 59, 3.5, O)).join('') + r(24, 66, 52, 18, K) + wheel(30, 87, 5) + wheel(70, 87, 5)],
    ['officechair', 'An office chair', 'Lumbar Jack, mesh back, squeaks after the return window.', 219, r(32, 8, 38, 40, K, 10) + r(36, 12, 30, 32, T, 7) + r(26, 52, 50, 11, K, 5) + l('M50 62 V78 M50 78 L28 86 M50 78 L72 86 M50 78 V88', D, 5) + [28, 50, 72].map(x => c(x, 89, 3.5, K)).join('') + l('M24 40 V52 M78 40 V52', K, 4)],
    ['skateboard', 'A skateboard', 'Road Rash, complete, maple deck.', 89, `<g transform="rotate(-14 50 55)">${l('M10 44 Q16 54 26 54 L74 54 Q84 54 90 44', O, 8)}${l('M12 42 Q18 50 26 50 L74 50 Q82 50 88 42', K, 2)}${c(30, 66, 7, W)}${c(70, 66, 7, W)}${c(30, 66, 2.500, K)}${c(70, 66, 2.500, K)}</g>`],
    ['drill', 'A cordless drill', 'Boring Afternoon, two batteries and a case.', 149, p('M24 26 L68 26 L70 48 L50 48 L54 78 L36 78 L32 48 L24 48Z', M) + r(68, 30, 12, 14, K) + r(80, 35, 16, 4, S, 1) + r(28, 76, 34, 14, K, 3) + r(50, 50, 5, 9, Z)],
    ['espresso', 'An espresso machine', 'Not Before Coffee, with a grinder and a steam wand.', 699, r(16, 14, 68, 24, Z, 5) + r(16, 14, 20, 74, Z, 5) + r(16, 80, 68, 10, K, 3) + r(48, 38, 20, 7, K) + l('M58 46 V56', S, 5) + p('M50 60 h18 v8 a9 9 0 0 1 -18 0Z', W) + l('M78 38 L82 66', S, 3) + c(66, 26, 6, W) + c(48, 26, 3, M)],
    ['tent', 'A four-person tent', 'Bring Two, sleeps four if nobody rolls over.', 139, p('M50 18 L94 86 L6 86Z', O) + p('M50 18 L66 86 L34 86Z', K) + p('M50 18 L50 86 L34 86Z', M) + l('M94 86 L99 91 M6 86 L1 91', B, 3)],
    ['mower', 'A push lawn mower', 'Saturday Morning, battery, twenty-one-inch cut.', 449, l('M46 58 L88 14 M80 12 L94 20', K, 4) + p('M10 60 L62 56 L66 80 L10 80Z', G) + r(22, 44, 28, 16, K, 4) + r(28, 48, 14, 5, M) + wheel(18, 82, 9) + wheel(62, 82, 9)],
    ['recliner', 'A recliner', 'Do Not Disturb, in brown. Of course brown.', 649, p('M22 16 Q40 8 52 18 L60 52 L30 60Z', B) + r(22, 50, 52, 26, '#9d5a35', 8) + r(16, 42, 40, 14, B, 7) + p('M70 58 L96 52 L98 62 L74 72Z', B) + r(26, 76, 40, 8, K) + l('M20 60 L12 50', M, 4)],
    ['kayak', 'A ten-foot kayak', 'Up the Creek. The paddle is included.', 449, p('M4 56 Q50 82 96 56 Q50 50 4 56Z', O) + p('M4 56 Q50 72 96 56 Q50 50 4 56Z', M) + e(50, 57, 13, 4, K) + l('M20 24 L80 84', B, 4) + e(18, 22, 6, 10, T) + e(82, 86, 6, 10, T)],
    ['dishwasher', 'A dishwasher', 'Leave It to Soak, stainless, quiet enough.', 749, r(20, 12, 60, 78, S, 3) + r(20, 12, 60, 13, D, 3) + l('M30 34 H70', K, 4) + [28, 34, 40].map(x => c(x, 18.500, 2, M)).join('') + r(60, 16, 14, 5, G) + r(24, 84, 52, 6, K, 0)],
    ['washer', 'A front-load washer', 'Odd Sock, four and a half cubic feet.', 899, r(18, 10, 64, 80, W, 4) + r(18, 10, 64, 14, S, 4) + c(50, 56, 23, D) + c(50, 56, 18, A) + p('M33 60 Q42 52 50 60 T67 60 A18 18 0 0 1 33 60Z', T) + c(28, 17, 3, O) + r(58, 14, 18, 6, K)],
    ['aircon', 'A window air conditioner', 'Dog Days, ten thousand BTU.', 379, r(8, 24, 84, 52, W, 4) + r(14, 30, 72, 28, S) + [34, 39, 44, 49, 54].map(y => r(16, y, 68, 2, D, 0)).join('') + c(26, 67, 4, O) + c(38, 67, 4, T) + r(60, 63, 24, 8, K) + r(4, 76, 92, 6, B)],
    ['drums', 'A five-piece drum kit', 'Shared Wall, cymbals included.', 799, c(50, 64, 24, Z) + c(50, 64, 20, W) + t(50, 69, 'BOOM', 11, K) + r(26, 26, 20, 16, Z) + r(54, 26, 20, 16, Z) + e(36, 26, 10, 3.5, W) + e(64, 26, 10, 3.5, W) + r(4, 58, 20, 24, Z) + r(76, 58, 20, 24, Z) + e(14, 58, 10, 3.5, W) + e(86, 58, 10, 3.5, W) + e(14, 20, 13, 3, M) + e(86, 20, 13, 3, M) + l('M14 20 V56 M86 20 V56', D, 2)],
  ]),
  ...list('grand', [
    ['fridge', 'A French-door refrigerator', 'Nothing to Eat, with an ice maker.', 1899, r(18, 6, 64, 84, S, 4) + l('M50 6 V58 M18 58 H82', D, 2) + l('M45 22 V46 M55 22 V46 M34 66 H66', K, 3.5) + r(24, 24, 13, 16, K) + r(22, 90, 10, 3, K) + r(68, 90, 10, 3, K)],
    ['sofa', 'A three-seat sofa', 'Loose Change, in mustard. Comes with some.', 1299, r(12, 30, 76, 34, M, 9) + r(4, 44, 18, 36, '#d8921c', 8) + r(78, 44, 18, 36, '#d8921c', 8) + [22, 41, 60].map(x => r(x, 54, 18, 16, '#f7c65a', 4)).join('') + r(18, 68, 64, 12, '#d8921c') + r(14, 80, 6, 9, B) + r(80, 80, 6, 9, B)],
    ['hottub', 'A six-person hot tub', 'Awkward Neighbors, with thirty jets.', 6999, p('M8 48 L92 48 L88 88 L12 88Z', B) + l('M26 50 L28 86 M42 50 V86 M58 50 V86 M74 50 L72 86', K, 1.5) + e(50, 48, 42, 11, W) + e(50, 48, 36, 8, T) + [[36, 46], [52, 50], [64, 46]].map(([x, y]) => c(x, y, 3, A)).join('') + l('M32 34 q-6 -8 0 -14 t0 -14 M52 34 q-6 -8 0 -14 t0 -14 M70 34 q-6 -8 0 -14 t0 -14', S, 2.5)],
    ['piano', 'An upright piano', 'Chopsticks, in walnut. Delivery up the stairs extra.', 5999, r(12, 14, 76, 46, B, 3) + r(6, 50, 88, 12, K) + r(10, 53, 80, 7, W, 0) + Array.from({ length: 11 }, (_, i) => r(14 + i * 7, 53, 3, 4.5, K, 0)).join('') + r(12, 62, 76, 24, '#75391d') + r(10, 60, 7, 30, B) + r(83, 60, 7, 30, B) + r(34, 24, 32, 18, W, 1) + l('M38 30 H62 M38 35 H62', K, 1)],
    ['ridingmower', 'A riding mower', 'King of the Quarter Acre, forty-two-inch deck.', 2499, p('M8 52 L40 46 L46 72 L8 72Z', G) + r(44, 64, 36, 10, G) + p('M58 36 L66 34 L72 58 L86 58 L86 66 L62 66Z', K) + l('M42 46 L52 34 M46 32 L58 38', K, 3.5) + wheel(24, 78, 11, M) + wheel(72, 73, 16, M) + r(32, 76, 28, 8, K)],
    ['ebike', 'An electric bicycle', 'Cheating a Little, forty miles a charge.', 1599, [24, 76].map(x => `<circle cx="${x}" cy="70" r="18" fill="none" stroke="${K}" stroke-width="5"/>` + c(x, 70, 4, K)).join('') + l('M24 70 L36 44 L64 44 L48 70 Z M64 44 L76 70', T, 6) + r(40, 46, 20, 9, K, 3) + l('M36 44 L33 34 M26 34 H40 M64 44 L60 28 L74 26', K, 4) + p('M50 47 l-4 5 h4 l-2 4 l6 -6 h-4 l2 -3Z', M)],
    ['pooltable', 'A pool table', 'Off the Rail, slate, eight feet.', 3199, p('M18 38 L82 38 L96 62 L4 62Z', B) + p('M22 41 L78 41 L89 58 L11 58Z', G) + r(4, 62, 92, 9, '#75391d') + r(12, 71, 9, 19, B) + r(79, 71, 9, 19, B) + [[40, 48, W], [56, 47, M], [62, 51, Z], [54, 53, K]].map(([x, y, f]) => c(x, y, 2.6, f)).join('')],
    ['pinball', 'A pinball machine', 'Full Tilt Boogie, reconditioned.', 5499, r(22, 6, 56, 34, Z, 3) + r(27, 11, 46, 24, M) + t(50, 28, 'BOOGIE', 10, K) + p('M26 42 L74 42 L82 66 L18 66Z', T) + [[42, 50], [58, 50], [50, 56]].map(([x, y]) => c(x, y, 3.6, W) + c(x, y, 1.8, O)).join('') + r(18, 66, 64, 9, B) + l('M22 75 L20 91 M78 75 L80 91', S, 4)],
    ['trip', 'A week in Lisbon for two', 'Flights and a hotel up a hill. They’re all up a hill.', 3999, r(12, 34, 76, 52, B, 6) + l('M38 34 V24 Q38 20 42 20 H58 Q62 20 62 24 V34', K, 5) + r(24, 34, 7, 52, M, 0) + r(69, 34, 7, 52, M, 0) + c(50, 60, 13, T) + p('M41 62 L58 55 L56 60 L60 62 L56 64 L46 66Z', W)],
    ['grandfather', 'A grandfather clock', 'Quarter Past, in cherry. Chimes whether you’re asleep or not.', 2799, p('M32 14 Q50 -2 68 14 V38 H32Z', '#9d3a22') + c(50, 24, 12, W) + l('M50 24 V16 M50 24 L56 27', K, 2) + r(36, 38, 28, 42, '#7c2c18') + r(41, 42, 18, 34, K) + l('M50 42 V62', M, 2) + c(50, 65, 5, M) + r(30, 80, 40, 11, '#9d3a22')],
    ['shed', 'A garden shed', 'Man of the House, ten by eight, cedar.', 3499, p('M8 42 L50 12 L92 42Z', K) + r(14, 42, 72, 48, '#c98645', 0) + l('M26 42 V90 M38 42 V90 M74 42 V90', B, 1.5) + r(42, 54, 24, 36, T) + l('M54 54 V90', K, 1.5) + c(51, 72, 1.8, M) + r(18, 52, 16, 14, W) + l('M26 52 V66 M18 59 H34', B, 1.5)],
    ['scooter', 'A motor scooter', 'Roman Holiday Weekend, 125 cc, in teal.', 3799, p('M20 70 L30 34 L38 34 L38 62 L56 66 L62 46 L88 46 Q94 60 88 72Z', T) + r(58, 38, 32, 9, B, 4) + l('M30 34 L26 22 M18 22 H34', K, 4) + c(26, 34, 5, M) + wheel(22, 80, 11) + wheel(78, 80, 11)],
    ['boat', 'A sixteen-foot fishing boat', 'The Big One, with a trailer and a forty-horse outboard.', 18999, p('M4 46 L84 46 L78 70 L20 70 Q8 60 4 46Z', Z) + p('M4 46 L84 46 L82 53 L8 53Z', W) + r(44, 32, 5, 14, K) + r(38, 28, 14, 5, K) + r(82, 34, 12, 20, K, 3) + r(87, 54, 4, 20, D) + l('M14 76 H76', D, 4) + wheel(54, 82, 9)],
    ['camper', 'A travel trailer', 'Are We There Yet, eighteen feet, sleeps four.', 22999, p('M10 34 Q12 20 28 20 L72 20 Q90 22 90 44 L90 74 L10 74Z', W) + r(10, 48, 80, 9, O, 0) + r(10, 57, 80, 5, M, 0) + r(20, 28, 20, 16, A, 4) + r(68, 28, 14, 14, A, 4) + r(48, 30, 15, 44, T, 3) + c(60, 54, 1.6, M) + l('M90 74 H99', D, 4) + wheel(32, 78, 10)],
    ['car', 'A compact car', 'The Usual, four doors, automatic, in orange.', 24999, p('M4 66 Q4 54 18 52 L30 36 Q34 32 40 32 L62 32 Q68 32 72 37 L82 52 Q96 54 96 66 L96 74 L4 74Z', O) + p('M34 39 L48 39 L48 52 L25 52Z M52 39 L63 39 L73 52 L52 52Z', A) + r(4, 62, 6, 6, M) + r(90, 62, 6, 6, Z) + wheel(24, 75, 11) + wheel(76, 75, 11)],
    ['pickup', 'A pickup truck', 'Helping a Friend Move, crew cab. Now you’re that friend.', 42999, p('M4 48 L30 48 L38 28 L58 28 L58 48 L96 48 L96 74 L4 74Z', N) + p('M40 33 L53 33 L53 48 L34 48Z', A) + r(60, 44, 36, 5, K) + r(4, 54, 7, 7, M) + r(90, 56, 6, 9, Z) + r(4, 68, 92, 5, S, 0) + wheel(24, 76, 12) + wheel(78, 76, 12)],
    ['mattress', 'A queen mattress', 'Wrong Side, medium-firm, hybrid.', 1199, p('M10 54 L26 36 L92 36 L92 54 L78 74 L10 74Z', W) + p('M10 54 L78 54 L92 36 L92 54 L78 74 L10 74Z', '#e4dac2') + l('M10 60 H78 L92 42 M10 68 H78 L92 48', T, 2.5) + r(34, 32, 22, 12, A, 5) + r(62, 32, 22, 12, A, 5)],
    ['treadmill', 'A treadmill', 'Clothes Rack, folds up, incline to twelve percent.', 1199, p('M6 78 L78 70 L82 80 L8 88Z', K) + p('M12 78 L70 72 L72 77 L13 84Z', D) + l('M76 74 L66 22 M66 36 L46 42', S, 5) + r(52, 10, 30, 16, K, 4) + r(57, 14, 20, 8, G)],
    ['jukebox', 'A jukebox', 'One More Quarter, restored, plays forty-fives.', 7999, p('M18 90 V40 Q18 8 50 8 Q82 8 82 40 V90Z', B) + l('M25 86 V40 Q25 15 50 15 Q75 15 75 40 V86', M, 5) + l('M31 86 V42 Q31 22 50 22 Q69 22 69 42 V86', O, 4) + r(36, 40, 28, 14, W) + l('M39 44 H61 M39 49 H61', K, 1.5) + c(50, 32, 6, K) + r(36, 62, 28, 24, K) + l('M41 64 V84 M47 64 V84 M53 64 V84 M59 64 V84', M, 2)],
    ['golfcart', 'A golf cart', 'Mulligan, electric, two seats and a cooler.', 8999, r(18, 12, 62, 7, W, 3) + l('M26 18 L20 52 M74 18 V54', K, 3) + p('M6 62 Q8 48 24 50 L34 64 L52 64 L54 48 L88 48 L90 74 L6 74Z', G) + r(52, 40, 24, 9, W, 4) + r(70, 28, 6, 18, W, 3) + l('M30 50 L38 42', K, 3) + wheel(22, 78, 10) + wheel(76, 78, 10)],
    ['playset', 'A backyard play set', 'Not It, with two swings, a slide and a fort.', 1699, p('M12 26 L30 10 L48 26Z', Z) + r(14, 26, 32, 5, '#c98645') + r(14, 46, 32, 6, '#c98645') + l('M17 28 V90 M43 28 V90 M43 30 H90 M88 30 L80 90 M88 30 L96 90', '#c98645', 4) + l('M14 50 Q6 80 2 88', M, 6) + l('M56 30 V68 M66 30 V68', D, 1.5) + r(53, 67, 16, 4, T)],
  ]),
];

export const byId = Object.fromEntries(ITEMS.map(i => [i.id, i]));
export const pool = (...tiers) => ITEMS.filter(i => tiers.includes(i.tier));
// Whether a thing's still to be had. When the phone's passed round, everybody in a round has prizes of their own, and the prices they're
// dealt with say what's `gone` to the others (goes in show.js).
export const spare = price => i => !price?.gone?.includes(i.id);
export const picture = (item, cls = 'pic') => `<svg class="${cls}" viewBox="0 0 100 100" aria-hidden="true">${item.art}</svg>`;

// What it costs tonight: within a tenth of the usual, ending the way price tags end. rnd is the show's own dice.
export function priceOf(item, rnd) {
  const v = item.base * (.9 + rnd() * .2);
  if (item.tier === 'shelf') return Math.max(.99, Math.round(v * 10) / 10 - .01);
  return Math.max(12, Math.round(v));
}
// An item with a price on it: the show's own, if there's a show (price, from prices() in show.js). The dice are rolled
// either way, so what's drawn next doesn't depend on it.
export const tagged = (item, rnd, price) => { const v = priceOf(item, rnd); return { item, price: price ? price(item) : Math.round(v * 100) / 100 }; };

// n items from the tiers, none twice and none in `not`; with gap, every price at least gap times the next one down. If it can't be done
// it's as near as can be, unless there are other dice to try (goes in show.js).
export function draw(rnd, n, tiers, { not = [], gap = 0, price } = {}) {
  for (let tries = 0; ; tries++) {
    const bag = pool(...tiers).filter(i => !not.includes(i.id)).filter(spare(price));
    const got = [];
    while (got.length < n && bag.length) {
      const it = tagged(bag.splice(Math.floor(rnd() * bag.length), 1)[0], rnd, price);
      if (!gap || (tries > 50 && !price?.gone) || got.every(g => Math.max(g.price, it.price) / Math.min(g.price, it.price) >= gap)) got.push(it);
    }
    if (got.length === n) return got;
    if (tries > 60) throw new Error(`not enough items for ${n} of ${tiers}`);
  }
}
// What it usually costs, the way people say it: $25,000, $3,200, $279, and to the cent for groceries. For the garage's shelves.
export const about = ({ base, tier }) => (base >= 1000 ? Number(base.toPrecision(2)) : tier === 'shelf' ? base : Math.round(base));
