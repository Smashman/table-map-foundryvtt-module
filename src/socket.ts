import { debug, getGame, log, logError } from './helpers';
import type { SceneId } from './module';
import TableMap from './TableMap';

export const enum SocketFunctions {
  PanToCentre = 'panToCentre',
  PanToCursor = 'panToCursor',
  ShowEntireMap = 'showEntireMap',
}

export class TableMapSocket {
  socket?: SocketlibSocket;
  tableMap: TableMap;

  constructor(tableMap: TableMap, socket?: SocketlibSocket) {
    this.socket = socket;
    this.tableMap = tableMap;
    if (socket) {
      log('Socket is available');
      this.registerSocketFunctions();
    } else {
      log('Socket is not available');
    }
  }

  registerSocketFunction<T extends SocketFunctions>(
    functionName: T,
    func: Function
  ): void {
    debug(`Registering socket function '${functionName}'`);
    this.socket?.register(functionName, (...params: any[]) => {
      debug(`Socket execution of ${functionName}`, { ...params });
      func(...params);
    });
  }

  registerSocketFunctions(): void {
    debug('Registering socket functions');
    this.registerSocketFunction(
      SocketFunctions.PanToCursor,
      (sceneId: SceneId, x: number, y: number) =>
        this.tableMap.panToCursor(sceneId, x, y)
    );
    this.registerSocketFunction(
      SocketFunctions.PanToCentre,
      (sceneId: SceneId) => this.tableMap.panToCentre(sceneId)
    );
    this.registerSocketFunction(
      SocketFunctions.ShowEntireMap,
      (sceneId: SceneId) => this.tableMap.showEntireMap(sceneId)
    );
  }

  get socketEnabled(): boolean {
    return !!this.socket;
  }

  get displayUserId(): string | null {
    return this.tableMap.displayUserId;
  }

  socketFunctions = {
    [SocketFunctions.PanToCentre]: (sceneId: SceneId) => {
      this.tryToExecuteAsUser(SocketFunctions.PanToCentre, sceneId);
    },
    [SocketFunctions.PanToCursor]: (sceneId: SceneId, x: number, y: number) => {
      this.tryToExecuteAsUser(SocketFunctions.PanToCursor, sceneId, x, y);
    },
    [SocketFunctions.ShowEntireMap]: (sceneId: SceneId) => {
      this.tryToExecuteAsUser(SocketFunctions.ShowEntireMap, sceneId);
    },
  } satisfies {
    [key in SocketFunctions]: (...params: never) => void;
  };

  async tryToExecuteAsUser(functionName: SocketFunctions, ...params: any[]) {
    if (!this.displayUserId) {
      return;
    }
    if (getGame().userId === this.displayUserId) {
      logError(`Attempted to send socket execution of ${functionName} to self`);
      return;
    }
    try {
      await this.socket?.executeAsUser(
        functionName,
        this.displayUserId,
        ...params
      );
    } catch (error) {
      const errorName =
        typeof error === 'object' &&
        error !== null &&
        'name' in error &&
        error.name;

      if (errorName === 'SocketlibInvalidUserError') {
        return;
      } else if (errorName) {
        logError('Socketlib error', { error });
      } else {
        throw error;
      }
    }
  }
}
