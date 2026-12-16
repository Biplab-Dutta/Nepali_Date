import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import {Extension} from 'resource:///org/gnome/shell/extensions/extension.js';

import {NepaliDateIndicator} from './indicator.js';

export default class NepaliDateExtension extends Extension {
  enable() {
    this._indicator = new NepaliDateIndicator();

    // Append to the center box, after the clock.
    Main.panel.addToStatusArea(this.uuid, this._indicator, -1, 'center');
  }

  disable() {
    this._indicator?.destroy();
    this._indicator = null;
  }
}
