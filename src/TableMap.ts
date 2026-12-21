import { CLASS_NAME, DEBUG_MODE } from './constants';
import { logError, getCanvas, getGame, debug, log } from './helpers';
import { ModuleKeybinds, registerKeybind } from './keybinds';
import type { SceneId } from './module';
import {
  getSetting,
  ModuleSettings,
  registerSetting,
  settingsData,
} from './settings';
import { SocketFunctions, TableMapSocket } from './socket';

class TableMap {
  displayUserId: string | null = null;
  diagonalSize: number | null = null;
  dpiOverride: number | null = null;
  gmDisplayControl: boolean = true;
  socket: TableMapSocket;
  private isSetUp = false;
  private lastView:
    | { sceneId: SceneId; size: number; width: number; height: number }
    | undefined;

  constructor(socket?: SocketlibSocket) {
    log(`TableMap initialising${DEBUG_MODE ? ' - Debug' : ''}`);
    this.socket = new TableMapSocket(this, socket);
    this.registerKeybinds();
  }

  /**
   * Needs `game.users`, so cannot run on init or setup. Called from several
   * hooks as canvasInit does not always run; only the first call has an effect.
   */
  setup(): void {
    if (this.isSetUp) {
      return;
    }
    this.isSetUp = true;
    this.registerSettings();
    this.displayUserId = getSetting(ModuleSettings.UserID);
    this.diagonalSize = getSetting(ModuleSettings.DiagonalSize);
    this.dpiOverride = getSetting(ModuleSettings.DPIOverride);
    this.gmDisplayControl = getSetting(ModuleSettings.GMDisplayControl);
    this.runForDisplayUserOnly(() => debug('Current user is the Display User'));
    this.hideUI();
  }

  get isDisplayUser(): boolean {
    return getGame().userId === this.displayUserId;
  }

  get isGM(): boolean {
    return !!getGame().user?.isGM;
  }

  registerKeybinds(): void {
    registerKeybind(
      ModuleKeybinds.PanToCentre,
      this.panToCentreCommand.bind(this)
    );
    registerKeybind(
      ModuleKeybinds.PanToCursor,
      this.panToCursorCommand.bind(this)
    );
    registerKeybind(
      ModuleKeybinds.ShowEntireMap,
      this.showEntireMapCommand.bind(this)
    );
    registerKeybind(
      ModuleKeybinds.Fullscreen,
      this.toggleFullscreen.bind(this)
    );
    registerKeybind(ModuleKeybinds.ToggleUI, this.toggleUI.bind(this));
  }

  registerSettings(): void {
    const choices: Record<string, string> = getGame().users!.reduce(
      (prev: Record<string, string>, user) => {
        if (user.isGM) {
          return { ...prev };
        }
        return { ...prev, [user.id]: user.name };
      },
      { '': '' }
    );

    const userIdData = { ...settingsData[ModuleSettings.UserID], choices };

    registerSetting(ModuleSettings.UserID, userIdData);
    registerSetting(ModuleSettings.DiagonalSize);
    registerSetting(ModuleSettings.DPIOverride);
    registerSetting(ModuleSettings.GMDisplayControl);
  }

  updateSetting(_setting: Setting): void {
    const wasDisplayUser = this.isDisplayUser;

    this.displayUserId = getSetting(ModuleSettings.UserID);
    this.diagonalSize = getSetting(ModuleSettings.DiagonalSize);
    this.dpiOverride = getSetting(ModuleSettings.DPIOverride);
    this.gmDisplayControl = getSetting(ModuleSettings.GMDisplayControl);

    if (wasDisplayUser !== this.isDisplayUser) {
      document.body.classList.toggle(CLASS_NAME, this.isDisplayUser);
    }
  }

  runForDisplayUserOnly(fn: Function): void {
    if (!this.displayUserId) {
      logError('Define a display user to use TableMap');
    }
    if (this.isDisplayUser) {
      fn();
    }
  }

  runForGMOnly(fn: Function): void {
    if (this.isGM) {
      fn();
    }
  }

  calculateDPI(width: number, height: number, diagonalSize: number): number {
    const ratio = height / width;
    const horizontalSize = Math.sqrt(
      Math.pow(diagonalSize, 2) / (1 + Math.pow(ratio, 2))
    );
    return width / horizontalSize;
  }

  hideUI(addOrRemove: 'add' | 'remove' = 'add'): void {
    this.runForDisplayUserOnly(() => {
      debug(`${addOrRemove === 'remove' ? 'Showing' : 'Hiding'} UI`);
      document.body.classList[addOrRemove](CLASS_NAME);
    });
  }

  toggleUI(): void {
    if (document.body.classList.contains(CLASS_NAME)) {
      this.hideUI('remove');
    } else {
      this.hideUI();
    }
  }

  clamp(x: number, y: number): { x: number; y: number } {
    const width = window.screen.width;
    const height = window.screen.height;

    const canvas = getCanvas();
    const dimensions = canvas.dimensions;

    if (dimensions && this.diagonalSize) {
      const dpi =
        this.dpiOverride || this.calculateDPI(width, height, this.diagonalSize);

      const scale = dpi / dimensions.size;

      const [screenWidth, screenHeight] = canvas.screenDimensions;

      const midPointX = screenWidth / 2 / scale;
      const midPointY = screenHeight / 2 / scale;

      const left = midPointX + dimensions.sceneX;
      const top = midPointY + dimensions.sceneY;
      const right = dimensions.sceneX + dimensions.sceneWidth - midPointX;
      const bottom = dimensions.sceneY + dimensions.sceneHeight - midPointY;

      const clampedPosition = { x, y };

      if (x < left) {
        clampedPosition.x = left;
      } else if (x > right) {
        clampedPosition.x = right;
      }

      if (y < top) {
        clampedPosition.y = top;
      } else if (y > bottom) {
        clampedPosition.y = bottom;
      }

      if (screenWidth > dimensions.sceneWidth * scale) {
        clampedPosition.x = dimensions.width / 2;
      }
      if (screenHeight > dimensions.sceneHeight * scale) {
        clampedPosition.y = dimensions.height / 2;
      }

      debug('Clamped position', { clampedPosition });

      return clampedPosition;
    }
    return { x: 0, y: 0 };
  }

  panAndScale(x: number, y: number, animate: boolean = true): void {
    this.runForDisplayUserOnly(() => {
      const width = window.screen.width;
      const height = window.screen.height;
      const canvas = getCanvas();
      const dimensions = canvas.dimensions;

      if (!this.diagonalSize) {
        logError('Define the diagonal size of your screen');
      }

      if (dimensions && this.diagonalSize) {
        const clampedPosition = this.clamp(x, y);
        const dpi =
          this.dpiOverride ||
          this.calculateDPI(width, height, this.diagonalSize);
        const panOptions: foundry.canvas.Canvas.AnimatePanOptions = {
          x: clampedPosition.x,
          y: clampedPosition.y,
          scale: dpi / dimensions.size,
        };
        debug('Pan & Scale', { panOptions, animate });
        canvas[animate ? 'animatePan' : 'pan'](panOptions);
      } else {
        logError('Canvas dimensions are null');
      }
    });
  }

  panToCentreCommand(): void {
    const canvas = getCanvas();
    const sceneId = canvas.scene!.id;

    this.runForGMOnly(() => {
      if (this.gmDisplayControl) {
        this.socket.socketFunctions[SocketFunctions.PanToCentre](sceneId);
      }
    });
    this.panToCentre(sceneId);
  }
  panToCentre(sceneId: SceneId, animate: boolean = true): void {
    const canvas = getCanvas();
    if (canvas.scene!.id !== sceneId) {
      return;
    }
    const dimensions = canvas.dimensions;
    this.runForDisplayUserOnly(() => {
      if (dimensions) {
        const x = dimensions.width / 2;
        const y = dimensions.height / 2;

        this.panAndScale(x, y, animate);
      } else {
        logError('Canvas dimensions are null');
      }
    });
  }

  panToCursorCommand(): void {
    const canvas = getCanvas();
    const sceneId = canvas.scene!.id;
    const mousePosition = canvas.mousePosition;

    debug('Pan to cursor', { mousePosition });

    this.runForGMOnly(() => {
      if (this.gmDisplayControl) {
        this.socket.socketFunctions[SocketFunctions.PanToCursor](
          sceneId,
          mousePosition.x,
          mousePosition.y
        );
      }
    });

    this.panToCursor(sceneId, mousePosition.x, mousePosition.y);
  }
  panToCursor(sceneId: SceneId, positionX: number, positionY: number): void {
    const canvas = getCanvas();
    if (canvas.scene!.id !== sceneId) {
      return;
    }
    this.panAndScale(positionX, positionY);
  }

  showEntireMapCommand(): void {
    debug('Show entire map');
    const canvas = getCanvas();
    const sceneId = canvas.scene!.id;

    this.runForGMOnly(() => {
      if (this.gmDisplayControl) {
        this.socket.socketFunctions[SocketFunctions.ShowEntireMap](sceneId);
      }
    });
    this.showEntireMap(sceneId);
  }
  showEntireMap(sceneId: SceneId): void {
    const canvas = getCanvas();
    if (canvas.scene!.id !== sceneId) {
      return;
    }

    this.runForDisplayUserOnly(() => {
      const canvas = getCanvas();
      const [screenWidth, screenHeight] = canvas.screenDimensions;
      const dimensions = canvas.dimensions;
      if (dimensions) {
        const scaleX = screenWidth / dimensions.sceneWidth;
        const scaleY = screenHeight / dimensions.sceneHeight;

        debug('Scale', { scaleX, scaleY });

        const panOptions: foundry.canvas.Canvas.AnimatePanOptions = {
          x: dimensions.width / 2,
          y: dimensions.height / 2,
          scale: Math.min(scaleX, scaleY),
        };
        canvas.animatePan(panOptions);
      }
    });
  }

  toggleFullscreen(): void {
    this.runForDisplayUserOnly(() => {
      if (!document.fullscreenElement) {
        document.documentElement.requestFullscreen();
      } else {
        if (document.exitFullscreen) {
          document.exitFullscreen();
        }
      }
    });
  }

  canvasChange(): void {
    const canvas = getCanvas();
    const { size, width, height } = canvas.dimensions!;
    const newView = {
      sceneId: canvas.scene!.id,
      size,
      width,
      height,
    };
    if (
      newView.sceneId === this.lastView?.sceneId &&
      newView.size === this.lastView?.size &&
      newView.width === this.lastView?.width &&
      newView.height === this.lastView?.height
    ) {
      return;
    }
    this.panToCentre(newView.sceneId, false);
    this.lastView = newView;
  }
}

export default TableMap;
