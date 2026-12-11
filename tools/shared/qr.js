const DATA_CODEWORDS = [0, 19, 34, 55, 80, 108];
const ECC_CODEWORDS = [0, 7, 10, 15, 20, 26];

function multiplyField(left, right) {
  let result = 0;
  let value = left;
  let factor = right;
  while (factor > 0) {
    if (factor & 1) result ^= value;
    value <<= 1;
    if (value & 0x100) value ^= 0x11d;
    factor >>>= 1;
  }
  return result;
}

function reedSolomonDivisor(degree) {
  let result = [1];
  let root = 1;
  for (let index = 0; index < degree; index += 1) {
    const next = Array(result.length + 1).fill(0);
    for (let coefficient = 0; coefficient < result.length; coefficient += 1) {
      next[coefficient] ^= result[coefficient];
      next[coefficient + 1] ^= multiplyField(result[coefficient], root);
    }
    result = next;
    root = multiplyField(root, 2);
  }
  return result;
}

function reedSolomonRemainder(data, degree) {
  const divisor = reedSolomonDivisor(degree);
  const remainder = [...data, ...Array(degree).fill(0)];
  for (let index = 0; index < data.length; index += 1) {
    const factor = remainder[index];
    if (factor === 0) continue;
    for (let coefficient = 0; coefficient < divisor.length; coefficient += 1) {
      remainder[index + coefficient] ^= multiplyField(divisor[coefficient], factor);
    }
  }
  return remainder.slice(data.length);
}

function dataCodewords(bytes, version) {
  const bits = [];
  const append = (value, length) => {
    for (let bit = length - 1; bit >= 0; bit -= 1) bits.push((value >>> bit) & 1);
  };
  append(0b0100, 4);
  append(bytes.length, 8);
  for (const byte of bytes) append(byte, 8);

  const capacity = DATA_CODEWORDS[version] * 8;
  for (let index = 0; index < Math.min(4, capacity - bits.length); index += 1) bits.push(0);
  while (bits.length % 8 !== 0) bits.push(0);
  /** @type {number[]} */
  const codewords = [];
  for (let index = 0; index < bits.length; index += 8) {
    codewords.push(
      bits[index] * 128 +
        bits[index + 1] * 64 +
        bits[index + 2] * 32 +
        bits[index + 3] * 16 +
        bits[index + 4] * 8 +
        bits[index + 5] * 4 +
        bits[index + 6] * 2 +
        bits[index + 7],
    );
  }
  for (let pad = 0; codewords.length < DATA_CODEWORDS[version]; pad += 1) {
    codewords.push(pad % 2 === 0 ? 0xec : 0x11);
  }
  return [...codewords, ...reedSolomonRemainder(codewords, ECC_CODEWORDS[version])];
}

function setFunction(matrix, reserved, row, column, dark) {
  const size = matrix.length;
  if (row < 0 || row >= size || column < 0 || column >= size) return;
  matrix[row][column] = dark;
  reserved[row][column] = true;
}

function drawFinder(matrix, reserved, top, left) {
  for (let rowOffset = -1; rowOffset <= 7; rowOffset += 1) {
    for (let columnOffset = -1; columnOffset <= 7; columnOffset += 1) {
      const inPattern = rowOffset >= 0 && rowOffset <= 6 && columnOffset >= 0 && columnOffset <= 6;
      const dark =
        inPattern &&
        (rowOffset === 0 ||
          rowOffset === 6 ||
          columnOffset === 0 ||
          columnOffset === 6 ||
          (rowOffset >= 2 && rowOffset <= 4 && columnOffset >= 2 && columnOffset <= 4));
      setFunction(matrix, reserved, top + rowOffset, left + columnOffset, dark);
    }
  }
}

function drawAlignment(matrix, reserved, centerRow, centerColumn) {
  for (let rowOffset = -2; rowOffset <= 2; rowOffset += 1) {
    for (let columnOffset = -2; columnOffset <= 2; columnOffset += 1) {
      const dark = Math.max(Math.abs(rowOffset), Math.abs(columnOffset)) !== 1;
      setFunction(matrix, reserved, centerRow + rowOffset, centerColumn + columnOffset, dark);
    }
  }
}

function formatBits(mask) {
  const data = (0b01 << 3) | mask;
  let remainder = data << 10;
  for (let bit = 14; bit >= 10; bit -= 1) {
    if ((remainder >>> bit) & 1) remainder ^= 0x537 << (bit - 10);
  }
  return ((data << 10) | remainder) ^ 0x5412;
}

function drawFormat(matrix, reserved, mask) {
  const size = matrix.length;
  const bits = formatBits(mask);
  for (let index = 0; index <= 5; index += 1) {
    setFunction(matrix, reserved, index, 8, ((bits >>> index) & 1) !== 0);
  }
  setFunction(matrix, reserved, 7, 8, ((bits >>> 6) & 1) !== 0);
  setFunction(matrix, reserved, 8, 8, ((bits >>> 7) & 1) !== 0);
  setFunction(matrix, reserved, 8, 7, ((bits >>> 8) & 1) !== 0);
  for (let index = 9; index < 15; index += 1) {
    setFunction(matrix, reserved, 8, 14 - index, ((bits >>> index) & 1) !== 0);
  }
  for (let index = 0; index < 8; index += 1) {
    setFunction(matrix, reserved, 8, size - 1 - index, ((bits >>> index) & 1) !== 0);
  }
  for (let index = 8; index < 15; index += 1) {
    setFunction(matrix, reserved, size - 15 + index, 8, ((bits >>> index) & 1) !== 0);
  }
  setFunction(matrix, reserved, size - 8, 8, true);
}

function maskBit(mask, row, column) {
  switch (mask) {
    case 0:
      return (row + column) % 2 === 0;
    case 1:
      return row % 2 === 0;
    case 2:
      return column % 3 === 0;
    case 3:
      return (row + column) % 3 === 0;
    case 4:
      return (Math.floor(row / 2) + Math.floor(column / 3)) % 2 === 0;
    case 5:
      return ((row * column) % 2) + ((row * column) % 3) === 0;
    case 6:
      return (((row * column) % 2) + ((row * column) % 3)) % 2 === 0;
    default:
      return (((row + column) % 2) + ((row * column) % 3)) % 2 === 0;
  }
}

function placeData(matrix, reserved, codewords, mask) {
  const size = matrix.length;
  const bits = codewords.flatMap(codeword =>
    Array.from({ length: 8 }, (_, bit) => (codeword >>> (7 - bit)) & 1),
  );
  let bitIndex = 0;
  let upward = true;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right -= 1;
    for (let offset = 0; offset < size; offset += 1) {
      const row = upward ? size - 1 - offset : offset;
      for (let columnOffset = 0; columnOffset < 2; columnOffset += 1) {
        const column = right - columnOffset;
        if (reserved[row][column]) continue;
        const value = bitIndex < bits.length ? bits[bitIndex] : 0;
        matrix[row][column] = Boolean(value ^ Number(maskBit(mask, row, column)));
        bitIndex += 1;
      }
    }
    upward = !upward;
  }
}

function linePenalty(line) {
  let penalty = 0;
  let runColor = line[0];
  let runLength = 1;
  for (let index = 1; index <= line.length; index += 1) {
    if (index < line.length && line[index] === runColor) {
      runLength += 1;
    } else {
      if (runLength >= 5) penalty += 3 + runLength - 5;
      runColor = line[index];
      runLength = 1;
    }
  }
  const padded = [false, false, false, false, ...line, false, false, false, false];
  for (let index = 0; index <= padded.length - 7; index += 1) {
    if (
      padded
        .slice(index, index + 7)
        .every(
          (value, bit) => value === (bit === 0 || bit === 2 || bit === 3 || bit === 4 || bit === 6),
        ) &&
      ((padded.slice(Math.max(0, index - 4), index).length === 4 &&
        padded.slice(Math.max(0, index - 4), index).every(value => !value)) ||
        (padded.slice(index + 7, index + 11).length === 4 &&
          padded.slice(index + 7, index + 11).every(value => !value)))
    ) {
      penalty += 40;
    }
  }
  return penalty;
}

function matrixPenalty(matrix) {
  const size = matrix.length;
  let score = 0;
  for (let row = 0; row < size; row += 1) score += linePenalty(matrix[row]);
  for (let column = 0; column < size; column += 1) {
    score += linePenalty(matrix.map(row => row[column]));
  }
  let darkCount = 0;
  for (let row = 0; row < size; row += 1) {
    for (let column = 0; column < size; column += 1) {
      if (matrix[row][column]) darkCount += 1;
      if (
        row < size - 1 &&
        column < size - 1 &&
        matrix[row][column] === matrix[row + 1][column] &&
        matrix[row][column] === matrix[row][column + 1] &&
        matrix[row][column] === matrix[row + 1][column + 1]
      ) {
        score += 3;
      }
    }
  }
  score += Math.floor(Math.abs((darkCount / (size * size)) * 100 - 50) / 5) * 10;
  return score;
}

/**
 * Create a standards-compliant byte-mode QR matrix (versions 1–5, error level L).
 * @param {string} text
 * @returns {boolean[][]}
 */
export function encodeQr(text) {
  const bytes = [...new TextEncoder().encode(text)];
  if (bytes.length === 0) throw new Error('Enter text or a URL to make a QR code.');
  const version = DATA_CODEWORDS.findIndex(
    (capacity, index) => index > 0 && bytes.length <= capacity - 2,
  );
  if (version < 1 || version > 5) {
    throw new Error('This QR code supports up to 106 UTF-8 bytes. Shorten the text and try again.');
  }
  const codewords = dataCodewords(bytes, version);
  const size = version * 4 + 17;
  let bestMatrix = null;
  let bestScore = Infinity;
  for (let mask = 0; mask < 8; mask += 1) {
    const matrix = Array.from({ length: size }, () => Array(size).fill(false));
    const reserved = Array.from({ length: size }, () => Array(size).fill(false));
    drawFinder(matrix, reserved, 0, 0);
    drawFinder(matrix, reserved, 0, size - 7);
    drawFinder(matrix, reserved, size - 7, 0);
    if (version > 1) drawAlignment(matrix, reserved, size - 7, size - 7);
    for (let index = 8; index < size - 8; index += 1) {
      setFunction(matrix, reserved, 6, index, index % 2 === 0);
      setFunction(matrix, reserved, index, 6, index % 2 === 0);
    }
    drawFormat(matrix, reserved, mask);
    placeData(matrix, reserved, codewords, mask);
    const score = matrixPenalty(matrix);
    if (score < bestScore) {
      bestScore = score;
      bestMatrix = matrix;
    }
  }
  return /** @type {boolean[][]} */ (bestMatrix);
}
