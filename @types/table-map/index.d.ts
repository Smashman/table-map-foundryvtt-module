import 'fvtt-types/configuration';

declare module 'fvtt-types/configuration' {
  // The module only touches `game` and `canvas` from the init hook onwards
  interface AssumeHookRan {
    init: never;
  }

  interface SettingConfig {
    'table-map.userId': string;
    'table-map.diagonalSize': number | null;
    'table-map.dpiOverride': number | null;
    'table-map.gmDisplayControl': boolean;
  }

  namespace Hooks {
    interface HookConfig {
      'socketlib.ready': () => void;
    }
  }
}
