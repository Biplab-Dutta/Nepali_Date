// Calendar popup widgets. They mirror GNOME Shell's own date menu
// (js/ui/calendar.js and js/ui/dateMenu.js) and reuse its style classes, so
// the popup follows the active shell theme, light or dark.

import Clutter from 'gi://Clutter';
import GObject from 'gi://GObject';
import St from 'gi://St';

import * as BS from './nepaliCalendar.js';

const WEEKDAY_NAMES = [
  'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday',
];

// 6 weeks, so the popup keeps the same height for every month.
const N_WEEKS = 6;

// Grid rows 0 and 1 hold the month header and the weekday headings.
const FIRST_DAY_ROW = 2;

function _weekday(date) {
  return BS.bsToAd(date.year, date.month, date.day).getDay();
}

// The supported date closest to `today`, for when today itself is outside
// the supported range.
function _nearestSupported(today) {
  if (today)
    return today;

  const first = BS.bsToAd(BS.MIN_YEAR, 1, 1);
  if (new Date() < first)
    return {year: BS.MIN_YEAR, month: 1, day: 1};

  return {
    year: BS.MAX_YEAR,
    month: 12,
    day: BS.daysInMonth(BS.MAX_YEAR, 12),
  };
}

export const NepaliCalendar = GObject.registerClass({
  Signals: {'changed': {}},
}, class NepaliCalendar extends St.Widget {
  _init() {
    super._init({
      style_class: 'calendar',
      layout_manager: new Clutter.GridLayout(),
      reactive: true,
    });

    this._today = null;
    this._selected = _nearestSupported(null);
    this._shownMonth = null;
    this._markedToday = null;
    this._dayButtons = [];
    this._shouldGrabFocus = false;

    this._buildHeader();
    this._update();
  }

  get today() {
    return this._today;
  }

  get selectedDate() {
    return this._selected;
  }

  // `today` is a B.S. date, or null when today is outside the supported range.
  setToday(today) {
    if (BS.sameDay(today, this._today))
      return;

    this._today = today ? {...today} : null;
    this._update();
    this.emit('changed');
  }

  setDate(date) {
    if (BS.sameDay(date, this._selected))
      return;

    this._selected = {...date};
    this._update();
    this.emit('changed');
  }

  goToToday() {
    this.setDate(_nearestSupported(this._today));
  }

  _buildHeader() {
    const layout = this.layout_manager;

    // '‹  Poush  ›'
    const topBox = new St.BoxLayout({style_class: 'calendar-month-header'});
    layout.attach(topBox, 0, 0, 7, 1);

    this._backButton = new St.Button({
      style_class: 'calendar-change-month-back pager-button',
      icon_name: 'pan-start-symbolic',
      accessible_name: 'Previous month',
      can_focus: true,
    });
    this._backButton.connect('clicked', () => {
      this._backButton.grab_key_focus();
      this._changeMonth(-1);
    });
    topBox.add_child(this._backButton);

    this._monthLabel = new St.Label({
      style_class: 'calendar-month-label',
      can_focus: true,
      x_align: Clutter.ActorAlign.CENTER,
      x_expand: true,
      y_align: Clutter.ActorAlign.CENTER,
    });
    topBox.add_child(this._monthLabel);

    this._forwardButton = new St.Button({
      style_class: 'calendar-change-month-forward pager-button',
      icon_name: 'pan-end-symbolic',
      accessible_name: 'Next month',
      can_focus: true,
    });
    this._forwardButton.connect('clicked', () => {
      this._forwardButton.grab_key_focus();
      this._changeMonth(1);
    });
    topBox.add_child(this._forwardButton);

    // 'S M T W T F S', week starts on Sunday.
    WEEKDAY_NAMES.forEach((name, weekday) => {
      const label = new St.Label({
        style_class: 'calendar-day-heading',
        text: name.charAt(0),
        accessible_name: name,
        can_focus: true,
      });
      layout.attach(label, this._column(weekday), 1, 1, 1);
    });
  }

  vfunc_scroll_event(event) {
    switch (event.get_scroll_direction()) {
    case Clutter.ScrollDirection.UP:
    case Clutter.ScrollDirection.LEFT:
      this._changeMonth(-1);
      break;
    case Clutter.ScrollDirection.DOWN:
    case Clutter.ScrollDirection.RIGHT:
      this._changeMonth(1);
      break;
    }
    return Clutter.EVENT_PROPAGATE;
  }

  _column(weekday) {
    return this.get_text_direction() === Clutter.TextDirection.RTL
      ? 6 - weekday
      : weekday;
  }

  // Moves the selection `delta` months, keeping the day where possible
  // (e.g. Shrawan 32 → Bhadra 31).
  _changeMonth(delta) {
    const {year, month, day} = this._selected;
    const target = BS.addMonths(year, month, delta);
    if (!target)
      return;

    this.setDate({
      ...target,
      day: Math.min(day, BS.daysInMonth(target.year, target.month)),
    });
  }

  _update() {
    const {year, month} = this._selected;

    const monthName = BS.MONTH_NAMES[month - 1];
    this._monthLabel.text = this._today?.year === year
      ? monthName
      : `${monthName} ${year}`;

    // Turn the arrows off at the ends of the supported range.
    this._setButtonEnabled(this._backButton, !!BS.addMonths(year, month, -1));
    this._setButtonEnabled(this._forwardButton, !!BS.addMonths(year, month, 1));

    const monthChanged = this._shownMonth?.year !== year ||
      this._shownMonth?.month !== month;
    if (monthChanged || !BS.sameDay(this._today, this._markedToday))
      this._rebuildDays();

    for (const button of this._dayButtons) {
      if (BS.sameDay(button._bsDate, this._selected)) {
        button.add_style_pseudo_class('selected');
        if (this._shouldGrabFocus)
          button.grab_key_focus();
      } else {
        button.remove_style_pseudo_class('selected');
      }
    }
  }

  _setButtonEnabled(button, enabled) {
    if (!enabled && button.has_key_focus())
      this._monthLabel.grab_key_focus();

    button.reactive = enabled;
    button.can_focus = enabled;
  }

  _rebuildDays() {
    this._dayButtons.forEach(b => b.destroy());
    this._dayButtons = [];

    const {year, month} = this._selected;
    this._shownMonth = {year, month};
    this._markedToday = this._today ? {...this._today} : null;

    // Start on the Sunday before the 1st. Like GNOME, show a whole week of the
    // previous month when the 1st is a Sunday, so 6 rows are always filled.
    const first = BS.bsToAd(year, month, 1);
    const leading = first.getDay() || 7;

    const layout = this.layout_manager;

    for (let i = 0; i < N_WEEKS * 7; i++) {
      const adDate = new Date(
        first.getFullYear(), first.getMonth(), first.getDate() - leading + i);
      const bsDate = BS.adToBs(adDate);
      const row = FIRST_DAY_ROW + Math.floor(i / 7);
      const weekday = i % 7;

      // Every day gets 'calendar-weekday': weekends are not dimmed.
      let styleClass = 'calendar-day calendar-weekday';

      // Hack used in lieu of border-collapse, as in GNOME Shell.
      if (row === FIRST_DAY_ROW)
        styleClass = `calendar-day-top ${styleClass}`;
      if (this._column(weekday) === 0)
        styleClass = `calendar-day-left ${styleClass}`;

      let button;
      if (bsDate) {
        if (BS.sameDay(bsDate, this._today))
          styleClass += ' calendar-today';
        else if (bsDate.year !== year || bsDate.month !== month)
          styleClass += ' calendar-other-month';

        button = new St.Button({
          style_class: styleClass,
          label: String(bsDate.day).padStart(2, '0'),
          accessible_name: `${WEEKDAY_NAMES[weekday]} ${BS.formatDate(bsDate)}`,
          can_focus: true,
        });
        button._bsDate = bsDate;
        button.connect('clicked', () => {
          this._shouldGrabFocus = true;
          this.setDate(bsDate);
          this._shouldGrabFocus = false;
        });
      } else {
        // Outside the supported range: an empty, inert cell.
        button = new St.Button({
          style_class: `${styleClass} calendar-other-month`,
          label: '',
          reactive: false,
          can_focus: false,
        });
        button._bsDate = null;
      }

      layout.attach(button, this._column(weekday), row, 1, 1);
      this._dayButtons.push(button);
    }
  }
});

// Header above the calendar: 'Wednesday' / 'Poush 1 2083'. Shows the selected
// date; clicking it returns to today when another day is selected.
export const TodayButton = GObject.registerClass(
class TodayButton extends St.Button {
  _init(calendar) {
    super._init({
      style_class: 'datemenu-today-button',
      x_expand: true,
      can_focus: true,
      reactive: false,
    });

    const box = new St.BoxLayout({
      orientation: Clutter.Orientation.VERTICAL,
      x_expand: true,
    });
    this.child = box;

    this._dayLabel = new St.Label({
      style_class: 'day-label',
      x_align: Clutter.ActorAlign.START,
    });
    box.add_child(this._dayLabel);

    this._dateLabel = new St.Label({style_class: 'date-label'});
    box.add_child(this._dateLabel);

    this._calendar = calendar;
    calendar.connectObject('changed', () => this._sync(), this);
    this._sync();
  }

  vfunc_clicked() {
    this._calendar.goToToday();
  }

  _sync() {
    const date = this._calendar.selectedDate;
    const today = this._calendar.today;
    const dayName = WEEKDAY_NAMES[_weekday(date)];
    const dateText = BS.formatDate(date);

    this._dayLabel.text = dayName;
    this._dateLabel.text = dateText;
    this.accessible_name = `${dayName} ${dateText}`;

    // Clicking does nothing while today is already selected.
    this.reactive = !!today && !BS.sameDay(date, today);
  }
});
