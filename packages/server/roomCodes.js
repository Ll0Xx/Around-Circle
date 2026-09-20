const CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; // no I, O, 0, 1 to avoid confusion
const CODE_LENGTH = 6;

const activeCodes = new Set();

export function generateRoomCode() {
  let code;
  do {
    code = '';
    for (let i = 0; i < CODE_LENGTH; i++) {
      code += CHARS[Math.floor(Math.random() * CHARS.length)];
    }
  } while (activeCodes.has(code));

  activeCodes.add(code);
  return code;
}

export function releaseRoomCode(code) {
  activeCodes.delete(code);
}
