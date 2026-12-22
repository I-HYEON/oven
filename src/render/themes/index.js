import { modern } from './modern.js';
import { line } from './line.js';

// 유저가 고를 수 있는 톤. 새 톤은 파일 하나를 만들고 여기에 더하면 된다.
export const THEMES = { modern, line };
export const THEME_LIST = [line, modern]; // 고르는 순서: 선이 먼저
