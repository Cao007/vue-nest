/** 轻量统一差异工具：按行做 LCS 并输出带上下文的 hunk，供预览页展示。 */

interface DiffOp {
  type: 'equal' | 'add' | 'del';
  line: string;
}

function splitLines(text: string): string[] {
  if (text === '') return [];
  const lines = text.split('\n');
  if (lines.length && lines[lines.length - 1] === '') lines.pop();
  return lines;
}

/** 对两个行数组做 LCS 差异，返回按顺序排列的操作序列 */
function diffLines(oldLines: string[], newLines: string[]): DiffOp[] {
  // 先裁剪公共前后缀，减少 DP 规模
  let start = 0;
  while (start < oldLines.length && start < newLines.length && oldLines[start] === newLines[start])
    start += 1;
  let oldEnd = oldLines.length;
  let newEnd = newLines.length;
  while (oldEnd > start && newEnd > start && oldLines[oldEnd - 1] === newLines[newEnd - 1]) {
    oldEnd -= 1;
    newEnd -= 1;
  }

  const a = oldLines.slice(start, oldEnd);
  const b = newLines.slice(start, newEnd);
  const n = a.length;
  const m = b.length;

  // dp[i][j] 表示 a[i..] 与 b[j..] 的最长公共子序列长度
  const dp: Uint32Array[] = Array.from({ length: n + 1 }, () => new Uint32Array(m + 1));
  for (let i = n - 1; i >= 0; i -= 1) {
    for (let j = m - 1; j >= 0; j -= 1) {
      dp[i][j] = a[i] === b[j] ? dp[i + 1][j + 1] + 1 : Math.max(dp[i + 1][j], dp[i][j + 1]);
    }
  }

  const ops: DiffOp[] = [];
  for (let k = 0; k < start; k += 1) ops.push({ type: 'equal', line: oldLines[k] });
  let i = 0;
  let j = 0;
  while (i < n && j < m) {
    if (a[i] === b[j]) {
      ops.push({ type: 'equal', line: a[i] });
      i += 1;
      j += 1;
    } else if (dp[i + 1][j] >= dp[i][j + 1]) {
      ops.push({ type: 'del', line: a[i] });
      i += 1;
    } else {
      ops.push({ type: 'add', line: b[j] });
      j += 1;
    }
  }
  while (i < n) {
    ops.push({ type: 'del', line: a[i] });
    i += 1;
  }
  while (j < m) {
    ops.push({ type: 'add', line: b[j] });
    j += 1;
  }
  for (let k = oldEnd; k < oldLines.length; k += 1) ops.push({ type: 'equal', line: oldLines[k] });
  return ops;
}

/**
 * 生成统一差异文本；内容一致时返回空串。
 * 每个操作记录旧/新文件中的行号，便于分块时计算 hunk 头。
 */
export function createUnifiedDiff(filePath: string, oldText: string, newText: string, context = 3): string {
  if (oldText === newText) return '';

  const oldLines = splitLines(oldText);
  const newLines = splitLines(newText);
  const ops = diffLines(oldLines, newLines);

  // 为每个操作标注旧/新行号
  let oldLine = 1;
  let newLine = 1;
  const annotated = ops.map((op) => {
    const record = { ...op, oldLine, newLine };
    if (op.type !== 'add') oldLine += 1;
    if (op.type !== 'del') newLine += 1;
    return record;
  });

  // 合并距离小于 2*context 的改动为同一个 hunk
  const changeIndexes = annotated
    .map((op, index) => (op.type === 'equal' ? -1 : index))
    .filter((index) => index >= 0);
  if (changeIndexes.length === 0) return '';

  const hunks: Array<{ start: number; end: number }> = [];
  for (const index of changeIndexes) {
    const start = Math.max(0, index - context);
    const end = Math.min(annotated.length - 1, index + context);
    const last = hunks[hunks.length - 1];
    if (last && start <= last.end + 1) {
      last.end = Math.max(last.end, end);
    } else {
      hunks.push({ start, end });
    }
  }

  const output: string[] = [`--- a/${filePath}`, `+++ b/${filePath}`];
  for (const hunk of hunks) {
    const slice = annotated.slice(hunk.start, hunk.end + 1);
    const oldCount = slice.filter((op) => op.type !== 'add').length;
    const newCount = slice.filter((op) => op.type !== 'del').length;
    const first = slice[0];
    const oldStart = oldCount === 0 ? first.oldLine - 1 : first.oldLine;
    const newStart = newCount === 0 ? first.newLine - 1 : first.newLine;
    output.push(`@@ -${oldStart || 1},${oldCount} +${newStart || 1},${newCount} @@`);
    for (const op of slice) {
      const prefix = op.type === 'equal' ? ' ' : op.type === 'add' ? '+' : '-';
      output.push(`${prefix}${op.line}`);
    }
  }
  return output.join('\n');
}
