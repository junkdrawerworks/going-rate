// The games, in the order they stand on the floor.
import paddleUp from './paddle-up.js';
import gumdrop from './gumdrop.js';
import highWater from './high-water.js';
import boilingPoint from './boiling-point.js';
import paperOrPlastic from './paper-or-plastic.js';
import measureUp from './measure-up.js';
import peckingOrder from './pecking-order.js';
import wrongNumber from './wrong-number.js';
import goingUp from './going-up.js';
import fillErUp from './fill-er-up.js';
import movingDay from './moving-day.js';

// What each has: a name, a drawing and its rules, and
//   deal(dice, prices, truck)   what's on its shelves (`things`) and everything else its dice settle, before anybody plays
//   play(stage)                 the game itself
export const GAMES = [paddleUp, gumdrop, highWater, boilingPoint, paperOrPlastic, measureUp, peckingOrder, wrongNumber, goingUp, fillErUp, movingDay];
export const game = id => GAMES.find(g => g.id === id);
// The games a prize can be won at, by the shelves each game gives prizes from (its tiers) and what it leaves on them (not).
export const from = item => GAMES.filter(g => g.tiers.includes(item.tier) && !g.not?.includes(item.id));
// The ones that can come up in the middle of a show. It always opens with the auction and closes with the pump and the truck.
export const MIDDLE = [gumdrop, highWater, boilingPoint, paperOrPlastic, measureUp, peckingOrder, wrongNumber, goingUp];
