// 테마들이 함께 쓰는 작은 도구
let gid = 0;
export const nid = (p) => `${p}-${(++gid).toString(36)}`;
export const f1 = (n) => n.toFixed(1);
