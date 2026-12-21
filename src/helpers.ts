import { DEBUG_MODE } from './constants';

export const getGame = () => {
  if (!game?.keybindings) {
    throw new Error('game is not initialized yet!');
  }
  return game;
};

export const getCanvas = (): foundry.canvas.Canvas => {
  if (!canvas?.ready) {
    throw new Error('canvas is not initialized yet!');
  }
  return canvas;
};

const writeToConsole = (method: 'log' | 'error', ...args: any[]) => {
  console[method]('TableMap Module 🗺️ |', ...args);
};

export const log = (...args: any[]) => {
  writeToConsole('log', ...args);
};

export const debug = (...args: any[]) => {
  if (DEBUG_MODE) {
    writeToConsole('log', ...args);
  }
};

export const logError = (...args: any[]) => {
  writeToConsole('error', ...args);
};
