export const groups = ["入门", "F2L", "OLL", "PLL", "ZBLS", "ZBLL"];

export const sampleFormulas = [
  { id: "right-trigger", name: "右手四步", group: "入门", moves: ["R U R' U'"] },
  { id: "left-trigger", name: "左手四步", group: "入门", moves: ["L' U' L U"] },
  { id: "f2l-right", name: "右手插入", group: "F2L", moves: ["U R U' R'"] },
  { id: "f2l-front", name: "从前面插入", group: "F2L", moves: ["U' F' U F"] },
  { id: "oll27", name: "小鱼", group: "OLL", code: "OLL 27", moves: ["R U R' U R U2 R'"] },
  { id: "oll26", name: "反小鱼", group: "OLL", code: "OLL 26", moves: ["R U2 R' U' R U' R'"] },
  { id: "oll45", name: "T 形", group: "OLL", code: "OLL 45", moves: ["F R U R' U' F'"] },
  { id: "pll-t", name: "T 交换", group: "PLL", code: "T Perm", moves: ["R U R' U' R' F R2 U' R' U' R U R' F'"] },
  { id: "pll-h", name: "H 交换", group: "PLL", code: "H Perm", moves: ["M2 U M2 U2 M2 U M2"] },
  // ZBLS case labels follow the linked CubeRoot-derived table. ZBLL S labels follow SpeedCubeDB.
  { id: "zbls-lt", name: "L+ · T 型", group: "ZBLS", code: "L T", moves: ["R U R' U' R U R'"], source: "https://hcubist.com/learn/algorithms/zbls/" },
  { id: "zbls-ll", name: "L+ · L 型", group: "ZBLS", code: "L L", moves: ["U2 F' U F R U R'"], source: "https://hcubist.com/learn/algorithms/zbls/" },
  { id: "zbls-riz", name: "R+ · IZ 型", group: "ZBLS", code: "R IZ", moves: ["R U' B U B' U2 R'"], source: "https://hcubist.com/learn/algorithms/zbls/" },
  { id: "zbll-s1", name: "小鱼 · S1", group: "ZBLL", code: "ZBLL S 1", moves: ["L' U2 L U2 R U' L' U R' L", "U2 R' U2 R U F R' U R U' F' U'"], source: "https://speedcubedb.com/a/3x3/ZBLLS" },
  { id: "zbll-s3", name: "小鱼 · S3", group: "ZBLL", code: "ZBLL S 3", moves: ["R' U R U2 R' U R2 D R' U R D' R'"], source: "https://speedcubedb.com/a/3x3/ZBLLS" },
];

export const zbGroups = ["ZBLS", "ZBLL"];

export const normalizeMoves = (s) => s.replace(/[’′]/g, "'").trim();

export const timeText = (n) => n < 6000
  ? (n / 100).toFixed(2)
  : `${Math.floor(n / 6000)}:${((n % 6000) / 100).toFixed(2).padStart(5, "0")}`;

export function parseAttempts(input, max = 5) {
  const pieces = input.trim().split(/[\s,，、]+/).filter(Boolean);
  if (pieces.length < 1 || pieces.length > max) throw new Error(`请输入 1–${max} 次成绩。`);
  return pieces.map((raw) => {
    const item = raw.toUpperCase();
    if (item === "DNF" || item === "DNS") return { status: item };
    const match = item.match(/^(?:(\d{1,3}):([0-5]?\d)|(\d{1,5}))(?:\.(\d{1,2}))?(\+2)?$/);
    if (!match) throw new Error(`无法识别「${raw}」。示例：15.42、15.09+2、DNF、DNS。`);
    const centis = (match[1] ? 60 * Number(match[1]) + Number(match[2]) : Number(match[3])) * 100
      + Number((match[4] ?? "").padEnd(2, "0"));
    if (centis <= 0 || centis > 24 * 3600 * 100) throw new Error(`「${raw}」不是有效的计时成绩。`);
    return { status: match[5] ? "+2" : "OK", centis };
  });
}

export function attemptText(attempt) {
  if (!("centis" in attempt)) return attempt.status;
  return timeText(attempt.centis) + (attempt.status === "+2" ? "+2" : "");
}

export function roundMetrics(attempts, format) {
  const ranked = attempts.map((attempt) => "centis" in attempt
    ? attempt.centis + (attempt.status === "+2" ? 200 : 0) : Infinity).sort((a, b) => a - b);
  const best = ranked[0];
  const bestText = Number.isFinite(best) ? timeText(best) : (attempts.every((a) => a.status === "DNS") ? "DNS" : "DNF");
  const forMean = format === "Ao5" && ranked.length === 5 ? ranked.slice(1, 4)
    : format === "Mo3" && ranked.length === 3 ? ranked : null;
  const average = forMean?.reduce((sum, n) => sum + n, 0) / 3;
  const avgText = forMean ? (Number.isFinite(average) ? timeText(average < 60000
    ? Math.round(average) : Math.round(average / 100) * 100) : "DNF") : null;
  return { bestText, avgText, bestValue: best, avgValue: Number.isFinite(average) ? average : null };
}

export function roundSummary(attempts, format) {
  const { bestText, avgText } = roundMetrics(attempts, format);
  return { bestText, avgText };
}
