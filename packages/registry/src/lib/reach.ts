import { plate } from "@/registry/lib/ascii-mesh";

/*
 * Cross sections of two hands in a 603-unit study, from the far fingers
 * towards the viewer. Each section runs from (x, y) to (u, v). The hex
 * digits are light along that section, from 0 in a crease to f in the sun.
 * The curled fingers sit on their own layer so they can flex behind the thumb.
 */
type Section = [x: number, y: number, u: number, v: number, light: string];
type Layer = "palm" | "fingers";

function sculpt() {
  const layers: Layer[] = [];
  const points: number[] = [], light: number[] = [], corners: number[] = [];

  function surface(layer: Layer, sections: Section[]) {
    const start = light.length;
    for (const [a, b, c, d, shades] of sections) {
      const n = shades.length;
      for (let i = 0; i < n; i++) {
        const t = i / (n - 1), at = light.length;
        points.push(a + t * (c - a), 271 - (b + t * (d - b)), layers.length);
        light.push(parseInt(shades[i]!, 16) / 15);
        if (i && at >= start + n) corners.push(at - n - 1, at - n, at, at - n - 1, at, at - 1);
      }
    }
    layers.push(layer);
  }

  // Left little finger
  surface("fingers", [
    [160, 215, 154, 239, "eecbabd"], [191, 226, 183, 245, "cb78c81"], [209, 229, 196, 251, "feed122"],
    [222, 241, 201, 263, "a313478"], [211, 265, 194, 264, "3246543"], [206, 289, 190, 288, "8677763"],
    [204, 298, 192, 300, "667ca89"], [198, 303, 195, 304, "7665543"],
  ]);
  // Left ring finger
  surface("fingers", [
    [183, 226, 174, 244, "b844223"], [204, 232, 192, 251, "ecd1132"], [214, 238, 205, 253, "cb53112"],
    [223, 241, 210, 258, "c111111"], [234, 247, 216, 264, "4567731"], [244, 260, 226, 272, "4345642"],
    [242, 277, 229, 281, "7546231"], [240, 290, 230, 291, "8834584"], [240, 299, 231, 301, "8638995"],
    [239, 304, 234, 305, "4356643"],
  ]);
  // Left middle finger
  surface("fingers", [
    [192, 225, 184, 248, "dc8cb22"], [211, 229, 203, 253, "eeee111"], [226, 236, 213, 257, "ee51111"],
    [240, 241, 224, 265, "ee43216"], [244, 252, 230, 268, "4145782"], [248, 271, 235, 275, "3457783"],
    [253, 283, 243, 288, "3479984"], [256, 296, 245, 300, "4578896"], [258, 303, 251, 305, "3578993"],
    [257, 305, 254, 306, "2446652"],
  ]);
  // Left forearm and back of the hand
  surface("palm", [
    [-160, 262, -160, 393, "ddcdcca654444"], [-66, 240, -66, 348, "ddcdcca654444"], [0, 220, 0, 312, "ddcdcca654444"],
    [16, 214, 16, 303, "ddccbb9644333"], [31, 207, 31, 297, "febbaa8543332"], [48, 202, 48, 288, "eec8974443235"],
    [63, 200, 63, 279, "edb5545354223"], [74, 194, 74, 270, "dec8346353233"], [87, 188, 87, 257, "cffd947546432"],
    [100, 184, 100, 246, "defeeb5264734"], [109, 185, 109, 241, "edddca9723432"], [115, 186, 116, 232, "dcccbcccdca53"],
    [127, 187, 122, 244, "cbbbdeeeddcda"], [142, 190, 129, 252, "dcbbbceeedcce"], [155, 195, 142, 261, "ddeebbcdedc7b"],
    [168, 198, 154, 263, "adeeedbbeefe8"], [179, 200, 166, 257, "cbddcb857beef"], [192, 201, 177, 245, "aa9ceddc84441"],
    [204, 204, 185, 241, "cb8ddefecb9bb"], [211, 208, 194, 239, "8badddfffeca4"], [216, 214, 203, 239, "356bbcdffeeee"],
    [220, 225, 213, 241, "aabcdeeedcccc"],
  ]);
  // Left index
  surface("palm", [
    [167, 200, 162, 226, "adeeeed"], [181, 204, 171, 235, "acdcb84"], [194, 208, 179, 238, "9dedc55"],
    [204, 212, 191, 237, "cddfedd"], [212, 217, 198, 241, "bceeecb"], [220, 224, 211, 244, "bbdecc3"],
    [228, 226, 216, 241, "5bceed7"], [238, 229, 224, 245, "58deee9"], [246, 233, 237, 248, "6aceeea"],
    [251, 235, 242, 249, "6addeed"], [255, 242, 243, 252, "5acedd9"], [260, 249, 248, 259, "9dfedb7"],
    [265, 255, 252, 264, "6dedca5"], [269, 262, 258, 269, "8ddedc6"], [273, 271, 262, 275, "7ddedc7"],
    [278, 276, 267, 280, "7adedd6"], [280, 279, 273, 281, "79abaa5"],
  ]);
  // Left thumb
  surface("palm", [
    [102, 193, 96, 212, "eeeeedb"], [115, 191, 109, 220, "bbccb95"], [128, 193, 115, 227, "bbcded8"],
    [143, 209, 120, 242, "bceedbb"], [154, 224, 129, 254, "acdecce"], [163, 233, 141, 261, "bded8cb"],
    [172, 237, 152, 263, "6ceefe5"], [176, 250, 165, 268, "9abdee6"], [185, 258, 176, 273, "6ceeeea"],
    [194, 264, 184, 280, "6bdddc9"], [200, 269, 191, 287, "9dddee4"], [209, 274, 198, 290, "79acb98"],
    [214, 282, 203, 295, "89deda7"], [217, 289, 208, 300, "67cedc6"], [216, 296, 213, 299, "69aba74"],
  ]);
  // Right little finger
  surface("fingers", [
    [467, 297, 480, 313, "2216bde"], [454, 309, 468, 322, "efd9743"], [448, 328, 465, 326, "6dedba5"],
    [447, 336, 464, 340, "8ba6443"], [449, 346, 463, 344, "eeeee94"], [450, 353, 461, 355, "cefed53"],
    [453, 357, 458, 357, "2333322"],
  ]);
  // Right middle finger
  surface("fingers", [
    [447, 283, 458, 306, "fea31af"], [415, 295, 445, 312, "cee7358"], [407, 310, 426, 316, "ecec841"],
    [406, 327, 422, 328, "dec9633"], [404, 332, 421, 334, "9e95453"], [407, 341, 419, 342, "feeb554"],
    [407, 354, 418, 355, "eeeca76"], [410, 359, 416, 359, "4455443"],
  ]);
  // Right ring finger
  surface("fingers", [
    [440, 300, 457, 307, "211cfef"], [428, 311, 447, 319, "45dda42"], [423, 320, 443, 329, "4d65331"],
    [421, 332, 437, 337, "4deda64"], [423, 340, 434, 343, "a844543"], [419, 354, 432, 354, "affca74"],
    [420, 357, 430, 358, "7bc6532"], [423, 359, 428, 359, "3332221"],
  ]);
  // Right palm and forearm
  surface("palm", [
    [421, 255, 420, 273, "dffffffffffff"], [431, 255, 430, 284, "fffffffe95432"], [437, 254, 438, 285, "cfedba78adb42"],
    [447, 250, 443, 269, "9dffffeeeba75"], [455, 247, 451, 273, "bffffeedb7434"], [462, 244, 456, 284, "afeedbbbefffe"],
    [468, 243, 449, 305, "dfeccdffec43a"], [473, 242, 454, 313, "bfeddedc527fe"], [479, 241, 464, 319, "ffedcc82222cc"],
    [484, 240, 474, 323, "ffddddd811a68"], [490, 239, 483, 322, "feddddc7232e7"], [498, 239, 493, 320, "eedddc8435359"],
    [506, 239, 503, 316, "edc9643344446"], [513, 237, 512, 311, "feee512243444"], [522, 234, 522, 303, "efed785343345"],
    [532, 232, 531, 297, "efec8a9695433"], [545, 231, 543, 295, "dfeb7678b5545"], [560, 227, 559, 300, "efed888959355"],
    [574, 226, 574, 304, "fedaaabb59677"], [589, 226, 589, 307, "fedccccc7a776"], [603, 225, 603, 308, "fedcbbba88655"],
    [664, 216, 664, 322, "eecccccc88655"], [790, 204, 790, 350, "eecccccc88655"],
  ]);
  // Right index
  surface("palm", [
    [474, 244, 461, 270, "ffedddd"], [460, 245, 450, 271, "effec74"], [449, 248, 439, 270, "2ffeea5"],
    [437, 254, 437, 283, "fecace5"], [427, 254, 430, 286, "efff552"], [418, 255, 422, 283, "dffffd4"],
    [411, 255, 413, 276, "9eed952"], [401, 254, 402, 275, "cefe943"], [393, 254, 393, 273, "cefeb62"],
    [389, 254, 389, 273, "eec6544"], [380, 255, 380, 273, "fffea63"], [372, 258, 373, 274, "cffea63"],
    [363, 259, 365, 276, "cffd953"], [356, 261, 357, 277, "affeb73"], [351, 263, 351, 276, "cffeda3"],
    [346, 265, 346, 274, "adedb73"], [344, 269, 344, 272, "9cdcb74"],
  ]);
  // Right thumb
  surface("palm", [
    [484, 263, 491, 290, "ddddda5"], [469, 262, 482, 299, "ddcba51"], [460, 266, 472, 300, "deda222"],
    [454, 272, 462, 301, "efeb323"], [444, 278, 455, 300, "7efd831"], [436, 287, 445, 300, "dffec62"],
    [428, 291, 438, 307, "edca822"], [419, 292, 429, 314, "9eeda93"], [413, 295, 422, 316, "9eedfb5"],
    [406, 299, 416, 317, "aefece6"], [400, 303, 408, 317, "cbdeec7"], [399, 309, 405, 315, "68aaba7"],
  ]);
  return { layers, points: new Float32Array(points), light: new Float32Array(light), corners: new Uint16Array(corners) };
}

const hands = sculpt();
export const HEIGHT = 242;

/** Project the resting hands once at the requested type size, with extra columns for travel. */
export function reachSurface(cols: number, rows: number, span: number, padding = 0) {
  const { layers, corners, light } = hands;
  const points = span > 603 ? hands.points.slice() : hands.points;
  // In a shallow banner, extend the forearms without stretching the fingers.
  if (span > 603) {
    for (let i = 0; i < points.length; i += 3) {
      const x = points[i]!;
      points[i] = x + (Math.min(0, x) + Math.max(0, x - 603)) * (span - 603) / 290;
    }
  }
  const width = span / cols, height = HEIGHT / rows;
  const grid = {
    cols: cols + 2 * padding, rows, width, height,
    left: 301.5 - (span - width) / 2 - padding * width, top: (HEIGHT - height) / 2,
  };
  const { depth, face, u, v } = plate(grid, points, corners, corners.length, 0);
  return (cell: number, layer?: Layer) => {
    const z = depth[cell]!;
    if (z < 0 || (layer && layers[z] !== layer)) return -1;
    const t = face[cell]!, a = u[cell]!, b = v[cell]!;
    return a * light[corners[t]!]! + b * light[corners[t + 1]!]! + (1 - a - b) * light[corners[t + 2]!]!;
  };
}
