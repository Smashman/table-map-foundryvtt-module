import { MODULE_NAME } from './constants';
import { getGame, debug } from './helpers';

export const enum ModuleSettings {
  UserID = 'userId',
  DiagonalSize = 'diagonalSize',
  DPIOverride = 'dpiOverride',
  GMDisplayControl = 'gmDisplayControl',
}

type SettingData<T extends ModuleSettings> =
  foundry.helpers.ClientSettings.RegisterData<
    foundry.helpers.ClientSettings.Type,
    typeof MODULE_NAME,
    T
  >;

export const settingsData: {
  [key in ModuleSettings]: SettingData<key>;
} = {
  [ModuleSettings.UserID]: {
    name: 'Display User',
    hint: "User that will have UI hidden and map automatically scaled. Ensure they have a placeholder character and have 'Observer' permissions for all player characters",
    scope: 'world',
    type: String,
    default: '',
    config: true,
  },
  [ModuleSettings.DiagonalSize]: {
    name: 'Diagonal size of display',
    hint: 'Input number in inches. (Used with screen resolution to calculate correct canvas scale, so each map square will be 1 inch)',
    scope: 'world',
    type: Number,
    default: 40,
    config: true,
  },
  [ModuleSettings.DPIOverride]: {
    name: 'Custom DPI override',
    hint: "Force a custom DPI override for scale calculation, if you do not want the module to calculate the DPI (or it's calculating incorrectly)",
    scope: 'world',
    type: Number,
    default: null,
    config: true,
  },
  [ModuleSettings.GMDisplayControl]: {
    name: 'Allow GM to control the display',
    hint: "Lets the GM's pan and scale hotkeys move the display user's map. Requires the socketlib module. Hotkeys pressed on the display itself always work.",
    scope: 'world',
    type: Boolean,
    default: true,
    config: true,
  },
};

export const registerSetting = <T extends ModuleSettings>(
  settingName: T,
  data?: SettingData<T>
): void => {
  if (!data) {
    data = { ...settingsData[settingName] };
  }
  debug(`Registering setting '${settingName}'`, { data });
  getGame().settings.register(MODULE_NAME, settingName, data);
};

export const getSetting = <T extends ModuleSettings>(settingName: T) =>
  getGame().settings.get(MODULE_NAME, settingName);
