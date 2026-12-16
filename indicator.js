// Top panel button that shows today's B.S. date and opens the calendar popup.

import Clutter from 'gi://Clutter';
import GLib from 'gi://GLib';
import GObject from 'gi://GObject';
import St from 'gi://St';

import * as PanelMenu from 'resource:///org/gnome/shell/ui/panelMenu.js';

import * as BS from './nepaliCalendar.js';
import {NepaliCalendar, TodayButton} from './calendarView.js';

// How often to check whether the date has changed.
const REFRESH_INTERVAL_SECONDS = 60;

export const NepaliDateIndicator = GObject.registerClass(
class NepaliDateIndicator extends PanelMenu.Button {
  _init() {
    super._init(0.5, 'Nepali Date');

    this._label = new St.Label({
      style_class: 'nepcal-label',
      y_expand: true,
      y_align: Clutter.ActorAlign.CENTER,
      text: '',
    });
    this.add_child(this._label);

    this._buildMenu();

    this._refresh();
    this._timeoutId = GLib.timeout_add_seconds(
      GLib.PRIORITY_DEFAULT,
      REFRESH_INTERVAL_SECONDS,
      () => {
        this._refresh();
        return GLib.SOURCE_CONTINUE;
      });
  }

  _buildMenu() {
    // Same popover styling as GNOME's own date menu.
    this.menu.box.add_style_class_name('datemenu-popover');

    this._calendar = new NepaliCalendar();
    const todayButton = new TodayButton(this._calendar);

    const box = new St.BoxLayout({
      style_class: 'nepcal-popup',
      orientation: Clutter.Orientation.VERTICAL,
    });
    box.add_child(todayButton);
    box.add_child(this._calendar);
    this.menu.box.add_child(box);

    // Always open on today's month.
    this.menu.connectObject('open-state-changed', (_menu, isOpen) => {
      if (!isOpen)
        return;

      this._refresh();
      this._calendar.goToToday();
    }, this);
  }

  _refresh() {
    const today = BS.adToBs(new Date());

    this._label.text = today
      ? `${BS.MONTH_NAMES[today.month - 1]} ${today.day}, ${today.year} B.S.`
      : 'Date out of range';

    this._calendar.setToday(today);
  }

  destroy() {
    if (this._timeoutId) {
      GLib.Source.remove(this._timeoutId);
      this._timeoutId = null;
    }

    super.destroy();
  }
});
